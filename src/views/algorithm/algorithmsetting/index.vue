<template>
  <div class="algorithm-setting-page">
    <!-- 页头：标题 + 一键启用全部算法 -->
    <div class="page-header">
      <div class="header-left">
        <span class="page-title">算法设置</span>
      </div>
    </div>

    <!-- 全局设置 -->
    <div class="setting-card">
      <div class="card-title">全局设置</div>
      <div class="setting-row">
        <div class="setting-info">
          <span class="setting-label">算法声音</span>
          <span class="setting-desc">开启后，算法触发报警时播放提示音</span>
        </div>
        <el-switch
          v-model="soundEnabled"
          active-color="#0ea5e9"
          @change="handleSoundChange"
        />
      </div>
      <div class="setting-row">
        <div class="setting-info">
          <span class="setting-label">报警弹窗提醒</span>
          <span class="setting-desc">开启后，算法触发报警时弹出报警弹窗</span>
        </div>
        <el-switch v-model="alarmPopupEnabled" active-color="#0ea5e9" @change="handlePopupChange" />
      </div>
    </div>

    <!-- 一键启用全部算法按钮：已配置算法刷新完成后显示 -->
    <div v-if="listLoaded" class="page-bottom">
      <el-button
        v-if="configRows.length"
        class="enable-all-btn"
        :type="isInCooldown ? 'info' : 'success'"
        :loading="applyAllLoading"
        :disabled="isInCooldown"
        @click="handleEnableAllAlgorithms"
      >
        {{ buttonText }}
      </el-button>
    </div>
    <!-- 已配置算法列表：汇总所有设备已配置的算法 -->
    <div class="setting-card">
      <div class="card-title">
        <span>
          已配置算法
          <span v-if="configRows.length" class="config-summary">
            （{{ configRows.length }} 台设备）
          </span>
        </span>
      </div>

      <div
        v-loading="listLoading"
        element-loading-background="rgba(30, 30, 30, 0.8)"
        class="config-list"
      >
        <template v-if="configRows.length">
          <div
            v-for="row in configRows"
            :key="row.deviceSn"
            class="config-item"
          >
            <div class="device-info">
              <span class="device-icon el-icon-video-camera"></span>
              <div class="device-text">
                <span class="device-name">{{ row.deviceName }}</span>
                <span class="device-sn">
                  {{
                    row.codecType
                      ? `${row.deviceSn}（${row.codecType}）`
                      : row.deviceSn
                  }}
                </span>
              </div>
            </div>
            <div class="algorithm-tags">
              <div
                v-for="algo in row.algorithms"
                :key="algo.name"
                class="algorithm-tag"
                title="点击定位到该设备的当前算法"
                @click="handleTagClick(row, algo)"
              >
                <img
                  :src="getAlgorithmImage(algo.name)"
                  class="tag-image"
                  @error="handleImageError"
                />
                <span class="tag-name">{{ algo.name }}</span>
                <span
                  v-if="algo.params && algo.params.length"
                  class="tag-params"
                >
                  {{ algo.params.join(' · ') }}
                </span>
                <span
                  class="tag-delete el-icon-close"
                  title="删除当前算法"
                  @click.stop="handleDeleteAlgorithm(row, algo)"
                ></span>
              </div>
            </div>
          </div>
        </template>
        <el-empty
          v-else-if="!listLoading"
          description="您还没有配置任何算法"
          :image-size="80"
        />
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import {
  ApiAlgorithmTree,
  ApiAlgorithmConfigList,
  ApiAlgorithmApplyTrigger,
  ApiDeleteAlgorithmConfig
} from '@/api/algorithm'
import { ApiCameraDevicesList } from '@/api/equipment'
import { ApiCompanyUpdate } from '@/api/user'
import {
  getAlgorithmImage,
  getAlgorithmSpecificConfig,
  DEFAULT_ALGORITHM_IMAGE
} from '@/enums/algorithmType'

// 模块级缓存：首次进入路由时加载一次，之后再进入直接复用，不再重复请求
let overviewCache = null

export default {
  name: 'AlgorithmSetting',
  data() {
    return {
      // 全局设置（初始值取自 vuex 中登录时保存的公司参数，切换后回写后端）
      soundEnabled: this.$store.state.code.gsSound, // 算法声音开关（对应公司参数 sound）
      alarmPopupEnabled: this.$store.state.code.gsPopup, // 报警弹窗提醒开关（对应公司参数 pop-up）
      // 已配置算法列表
      cameraList: [], // 设备树列表
      algorithmTreeData: [], // 算法树（用于算法名 -> 图片映射）
      configRows: [], // 汇总后的配置行：设备 + 已配置算法
      listLoading: false,
      listLoaded: false, // 已配置算法是否完成过一次加载（控制一键启用按钮显示）
      // 一键启用全部算法
      applyAllLoading: false,
      cooldownTimer: null, // 冷却期定时器
      displayRemainingTime: 0 // 显示用的剩余时间
    }
  },
  computed: {
    ...mapGetters('algorithm', ['isApplyInCooldown', 'applyCooldownRemaining']),

    // 是否在冷却期内
    isInCooldown() {
      return this.isApplyInCooldown
    },

    // 按钮文案
    buttonText() {
      if (this.applyAllLoading) {
        return '启用中...'
      }
      if (this.isInCooldown && this.displayRemainingTime > 0) {
        return `冷却中 (${this.displayRemainingTime}s)`
      }
      return '一键启用全部算法'
    },

    // 监听 store 中的冷却时间变化
    cooldownEndTime() {
      return this.$store.state.algorithm.applyCooldownEndTime
    },

    // 可配置算法的码流节点（与算法配置页一致：有二级取子码流，无二级取设备本身）
    // 子码流节点附带父设备的 codec_type（编码），用于列表展示
    streamNodes() {
      return this.cameraList.flatMap((item) => {
        if (item.children && item.children.length) {
          return item.children.map((child) => ({
            ...child,
            codec_type: child.codec_type || item.codec_type
          }))
        }
        return [{ ...item }]
      })
    }
  },
  watch: {
    // 当 store 中的冷却时间变化时，同步更新本地倒计时
    cooldownEndTime(newVal) {
      if (newVal > Date.now()) {
        this.displayRemainingTime = Math.ceil((newVal - Date.now()) / 1000)
      } else if (newVal > 0) {
        this.$store.dispatch('algorithm/clearApplyCooldown')
        this.displayRemainingTime = 0
      } else {
        this.displayRemainingTime = 0
      }
    }
  },
  mounted() {
    this.initialize()
    // 初始化显示的剩余时间
    this.$nextTick(() => {
      this.displayRemainingTime = this.applyCooldownRemaining
    })
    // 启动冷却期检查定时器（每秒递减倒计时）
    this.cooldownTimer = setInterval(() => {
      if (this.displayRemainingTime > 0) {
        this.displayRemainingTime--
        if (this.displayRemainingTime === 0) {
          this.$store.dispatch('algorithm/clearApplyCooldown')
        }
      }
    }, 1000)
  },
  beforeDestroy() {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer)
      this.cooldownTimer = null
    }
  },
  methods: {
    // ========== 初始化 ==========

    // 强制刷新：清空模块级缓存并重新加载（悬浮面板每次弹出时调用）
    // 同时隐藏一键启用按钮，待本次刷新完成后再显示
    refresh() {
      overviewCache = null
      this.listLoaded = false
      // 面板内容首次挂载后常驻不销毁，每次弹出时重新同步开关状态（vuex 中为最新保存值）
      this.soundEnabled = this.$store.state.code.gsSound
      this.alarmPopupEnabled = this.$store.state.code.gsPopup
      this.initialize()
    },

    async initialize() {
      // 命中缓存：先立即渲染缓存数据（无 loading），后台再静默刷新最新数据
      if (overviewCache) {
        this.cameraList = overviewCache.cameraList
        this.algorithmTreeData = overviewCache.algorithmTreeData
        this.configRows = overviewCache.configRows
        this.fetchOverviewData(true).catch(() => {})
        return
      }

      // 首次加载：显示 loading，完成后写入缓存
      this.listLoading = true
      try {
        await this.fetchOverviewData(false)
      } finally {
        this.listLoading = false
      }
    },

    // 拉取设备/算法/配置数据并写入模块级缓存
    // @param {boolean} silent 静默模式：不显示 loading（用于进入页面后的后台刷新）
    async fetchOverviewData(silent) {
      await Promise.all([this.getDeviceList(), this.getAlgorithmTree()])
      await this.getConfigOverview(silent)
      this.listLoaded = true
      overviewCache = {
        cameraList: this.cameraList,
        algorithmTreeData: this.algorithmTreeData,
        configRows: this.configRows
      }
    },

    // ========== 数据获取 ==========

    // 获取设备树（用于设备名称展示 + 逐台查询配置）
    async getDeviceList() {
      const res = await ApiCameraDevicesList({
        pageNum: 1,
        pageSize: 500,
        isTree: true
      })
      this.cameraList = res.data.records
    },

    // 获取算法树（算法名称与算法配置页一致，用于匹配算法图片）
    async getAlgorithmTree() {
      const res = await ApiAlgorithmTree({ pageNum: 1, pageSize: 20 })
      this.algorithmTreeData = res.data.records
    },

    // 汇总所有设备已配置的算法（仅展示有配置的设备）
    // @param {boolean} silent 静默模式：后台刷新时不显示 loading 遮罩
    async getConfigOverview(silent = false) {
      if (!this.streamNodes.length) {
        this.configRows = []
        return
      }

      if (!silent) {
        this.listLoading = true
      }
      try {
        const results = await Promise.all(
          this.streamNodes.map(async (node) => {
            try {
              const res = await ApiAlgorithmConfigList({
                deviceId: node.device_sn
              })
              return { node, configs: res.data || [] }
            } catch (e) {
              // 单台设备查询失败不影响整体列表
              return { node, configs: [] }
            }
          })
        )

        this.configRows = results
          .filter(({ configs }) => configs.length > 0)
          .map(({ node, configs }) => ({
            deviceSn: node.device_sn,
            deviceName: node.device_name || node.device_sn,
            codecType: node.codec_type || '',
            // 同一算法按名称聚合
            algorithms: this.groupConfigsByAlgorithm(configs)
          }))
      } finally {
        if (!silent) {
          this.listLoading = false
        }
      }
    },

    // 按算法名称聚合配置记录（保留 algorithmId 供删除、解析展示参数）
    groupConfigsByAlgorithm(configs) {
      const grouped = {}
      configs.forEach((item) => {
        const name = item.algorithmName
        if (!grouped[name]) {
          const algorithm = this.findAlgorithmById(item.algorithmId)
          grouped[name] = {
            name,
            algorithmId: item.algorithmId,
            params: this.buildTagParams(configs, algorithm?.algorithm_code)
          }
        }
      })
      return Object.values(grouped)
    },

    // 按算法 ID 在算法树中查找算法记录
    findAlgorithmById(algorithmId) {
      const leafList = this.algorithmTreeData.flatMap(
        (category) => category.children || []
      )
      return (
        leafList.find((algo) => algo.id === algorithmId) ||
        this.algorithmTreeData.find((algo) => algo.id === algorithmId) ||
        null
      )
    },

    // 解析标签展示参数（置信度/算法专属参数等，ROI 坐标数据不展示）
    // 优先取已应用（status=0）的配置，没有则取第一条
    buildTagParams(configs, algorithmCode) {
      const source =
        configs.find((item) => item.status == 0) || configs[0] || {}
      const specific = getAlgorithmSpecificConfig(algorithmCode)
      const params = []

      // 置信度（0-100）
      if (source.minScore != null && source.minScore !== '') {
        params.push(`置信度：${source.minScore}`)
      }

      // 算法专属数值参数：下拉（取选项文案）/滑块/数字输入；未配置枚举时为默认目标尺寸
      const nParamCfg = specific?.nParam
      const nParamKey = nParamCfg?.payloadKey || 'nParam'
      const nParamValue = source[nParamKey]
      if (nParamValue != null && nParamValue !== '') {
        if (nParamCfg && nParamCfg.type === 'select') {
          const opt = nParamCfg.options.find((o) => o.value === nParamValue)
          params.push(`${nParamCfg.label} ${opt ? opt.label : nParamValue}`)
        } else {
          params.push(
            `${nParamCfg ? nParamCfg.label : '目标尺寸'} ${nParamValue}`
          )
        }
      }

      // 颜色识别参数（strParam）：textParam 存 "红/黄" 等多选串；
      // 其余算法的 textParam 为 ROI 绘制数据，不展示
      if (specific?.strParam && source.textParam) {
        params.push(`${specific.strParam.label} ${source.textParam}`)
      }

      return params
    },

    // ========== 全局设置 ==========

    // 算法声音开关：保存到公司参数 sound（0=关 1=开）并同步 vuex，供报警提示音启停读取
    async handleSoundChange(val) {
      try {
        await ApiCompanyUpdate({
          id: this.$store.state.user.user.company_id,
          sound: val ? 1 : 0
        })
        this.$store.commit('gsSound', val)
        this.$message?.success(val ? '算法声音已开启' : '算法声音已关闭')
      } catch (error) {
        // 保存失败回滚开关，避免界面与后端状态不一致
        this.soundEnabled = !val
        this.$message?.error('算法声音设置保存失败')
      }
    },

    // 报警弹窗提醒开关：保存到公司参数 pop-up（0=关 1=开）并同步 vuex，供报警通知启停读取
    async handlePopupChange(val) {
      try {
        await ApiCompanyUpdate({
          id: this.$store.state.user.user.company_id,
          'pop-up': val ? 1 : 0
        })
        this.$store.commit('gsPopup', val)
        this.$message?.success(val ? '报警弹窗提醒已开启' : '报警弹窗提醒已关闭')
      } catch (error) {
        this.alarmPopupEnabled = !val
        this.$message?.error('报警弹窗提醒设置保存失败')
      }
    },

    // ========== 一键启用全部算法（与算法配置页"一键应用算法"逻辑一致） ==========

    async handleEnableAllAlgorithms() {
      this.$confirm(
        '全部设备算法将重新应用，消耗资源较大需等待，确认执行吗？',
        '启用全部算法',
        {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        }
      )
        .then(async () => {
          this.applyAllLoading = true
          try {
            await ApiAlgorithmApplyTrigger()
            this.$message?.success('全局应用算法成功')
            // 通知父页面立即重拉当前设备配置：应用会翻转配置状态（1=预存虚线 → 0=已应用实线），
            // 不重拉的话画布仍按旧数据渲染，预存区域不会切换为实线
            this.$emit('applied')
            // 静默刷新面板列表与缓存，让已配置算法列表同步最新状态
            this.fetchOverviewData(true).catch(() => {})
          } catch (error) {
            this.$message?.error('全局应用算法失败')
          } finally {
            // 无论成功或失败，都启动20秒冷却期
            await this.$store.dispatch('algorithm/startApplyCooldown', 20)
            this.displayRemainingTime = 20
            this.applyAllLoading = false
          }
        })
        .catch(() => {})
    },

    // ========== 算法标签点击定位（通知父页面跳转到对应设备的该算法） ==========

    handleTagClick(row, algo) {
      this.$emit('locate', row.deviceSn, algo.name)
    },

    // ========== 删除单个算法（与算法配置页"删除当前算法"逻辑一致） ==========

    handleDeleteAlgorithm(row, algo) {
      if (!row.deviceSn || !algo.algorithmId) {
        this.$message?.warning('缺少设备或算法信息')
        return
      }
      this.$confirm('确认删除当前算法吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'success'
      })
        .then(async () => {
          try {
            await ApiDeleteAlgorithmConfig({
              algorithmId: algo.algorithmId,
              deviceId: row.deviceSn
            })
            this.$message?.success('算法删除成功')
            // 后台静默刷新列表与缓存
            await this.fetchOverviewData(true)
          } catch (error) {
            this.$message?.error('算法删除失败')
          }
        })
        .catch(() => {})
    },

    // ========== 辅助方法 ==========

    // 算法图片：按算法名称反查算法树的 code/logo，匹配不到用默认图
    getAlgorithmImage(algorithmName) {
      const leafList = this.algorithmTreeData.flatMap(
        (category) => category.children || []
      )
      const matched =
        leafList.find((algo) => algo.algorithm_name === algorithmName) ||
        this.algorithmTreeData.find(
          (algo) => algo.algorithm_name === algorithmName
        )
      if (!matched) return DEFAULT_ALGORITHM_IMAGE
      if (matched.algorithm_logo && matched.algorithm_logo.trim() !== '') {
        return matched.algorithm_logo
      }
      return getAlgorithmImage(matched.algorithm_code)
    },

    // 图片加载失败时显示默认图
    handleImageError(event) {
      event.target.src = DEFAULT_ALGORITHM_IMAGE
    }
  }
}
</script>

<style lang="scss" scoped>
.algorithm-setting-page {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 20px;
  background: #1a1a1a;
  overflow-y: auto;
  box-sizing: border-box;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: #0f3460;
    border-radius: 2px;
  }
}

.page-bottom{
  display: flex;
  justify-content: flex-end;
}
// 页头：标题居左 + 一键启用全部算法按钮居右
.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;

  .header-left {
    display: flex;
    align-items: baseline;
    gap: 12px;
    min-width: 0;
  }

  .page-title {
    color: #fff;
    font-size: 18px;
    font-weight: 600;
  }
}

// 设置卡片
.setting-card {
  background: #1e1e1e;
  border: 1px solid #2a3a5c;
  border-radius: 8px;
  padding: 16px 20px;
  margin-bottom: 30px;
  margin-top: 10px;

  .card-title {
    color: #fff;
    font-size: 15px;
    font-weight: 600;
    margin-bottom: 14px;
    padding-bottom: 10px;
    border-bottom: 1px solid #2a3a5c;
  }
}

// 全局设置行
.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 8px;
  border-radius: 6px;
  transition: background 0.25s ease;

  &:hover {
    background: #23272e;
  }

  & + .setting-row {
    border-top: 1px solid #262a33;
  }

  .setting-info {
    display: flex;
    flex-direction: column;
    gap: 4px;

    .setting-label {
      color: #e2e8f0;
      font-size: 14px;
      font-weight: 500;
    }

    .setting-desc {
      color: #64748b;
      font-size: 12px;
    }
  }
}

// 已配置数量摘要
.config-summary {
  color: #64748b;
  font-size: 12px;
  font-weight: 400;
}

// 配置列表
.config-list {
  min-height: 120px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

// 配置行：设备 + 已配置算法
.config-item {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 16px;
  background: #1a2937;
  border: 1px solid #2a3a5c;
  border-radius: 8px;
  transition: all 0.25s ease;

  &:hover {
    border-color: #0ea5e9;
    box-shadow: 0 0 12px rgba(14, 165, 233, 0.15);
  }

  .device-info {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 240px;
    flex-shrink: 0;
    overflow: hidden;

    .device-icon {
      width: 36px;
      height: 36px;
      border-radius: 8px;
      background: linear-gradient(135deg, #00b4d8 0%, #0077b6 100%);
      color: #fff;
      font-size: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .device-text {
      display: flex;
      flex-direction: column;
      gap: 2px;
      overflow: hidden;

      .device-name {
        color: #e2e8f0;
        font-size: 14px;
        font-weight: 500;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .device-sn {
        color: #64748b;
        font-size: 11px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
    }
  }

  .algorithm-tags {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
  }
}

// 算法标签
.algorithm-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 6px;
  font-size: 12px;
  border: 1px solid rgba(14, 165, 233, 0.45);
  background: rgba(14, 165, 233, 0.12);
  color: #7dd3fc;
  cursor: pointer;
  transition: all 0.2s ease;

  &:hover {
    border-color: #0ea5e9;
    background: rgba(14, 165, 233, 0.25);
  }

  .tag-image {
    width: 18px;
    height: 18px;
    border-radius: 4px;
    object-fit: cover;
    flex-shrink: 0;
  }

  .tag-name {
    white-space: nowrap;
  }

  .tag-params {
    color: rgba(125, 211, 252, 0.65);
    font-size: 11px;
    white-space: nowrap;
  }

  .tag-delete {
    margin-left: 2px;
    font-size: 12px;
    line-height: 1;
    cursor: pointer;
    color: inherit;
    opacity: 0.65;
    transition: all 0.2s ease;
    flex-shrink: 0;

    &:hover {
      opacity: 1;
      color: #f87171;
    }
  }
}

// 一键启用全部算法按钮：位于页头右侧
.enable-all-btn {
  flex-shrink: 0;
}

@media screen and (max-width: 1599px) {
  .algorithm-setting-page {
    padding: 15px;
  }

  .config-item {
    .device-info {
      width: 200px;
    }
  }
}
</style>
