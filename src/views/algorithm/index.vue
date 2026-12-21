<template>
  <div class="algorithm-page">
    <!-- 设备列表 -->
    <DeviceTree
      ref="deviceTree"
      :devices="cameraList"
      :current-session-id="currentSessionId"
      @select="handleDeviceSelect"
      @stop-heartbeat="handleStopHeartbeat"
    />

    <!-- 算法选择树 -->
    <AlgorithmTree
      ref="algorithmTree"
      :algorithms="AlgorithmTreeData"
      @select="handleAlgorithmSelect"
    />

    <!-- 右侧内容区域 -->
    <div class="main-content">
      <div class="content-wrapper">
        <VideoAlgorithm
          ref="videoAlgorithm"
          :first-load="firstLoad"
          @config-saved="onConfigSaved"
          @session-change="onSessionChange"
        />
      </div>
      <!-- 算法设置悬浮面板：点击底部栏弹出/收起，点击遮罩或外部关闭 -->
      <transition name="settings-fade">
        <div
          v-show="showSettingPanel"
          class="setting-mask"
          @click="closeSettingPanel"
        ></div>
      </transition>
      <transition name="settings-slide">
        <div
          v-show="showSettingPanel"
          ref="settingPanel"
          class="setting-panel"
        >
          <!-- 关闭按钮：悬浮于面板右上角 -->
          <span
            class="panel-close-btn el-icon-close"
            title="关闭"
            @click="closeSettingPanel"
          ></span>
          <AlgorithmSetting
            v-if="settingPanelMounted"
            ref="algorithmSetting"
            @locate="handleLocateAlgorithm"
            @applied="onGlobalApplied"
          />
        </div>
      </transition>

      <div
        ref="settingBar"
        class="postion-bottom"
        @click="toggleSettingPanel"
      >
        算法应用
        <!-- 外层包裹元素承载上浮渐隐动画，避免与图标自身的旋转过渡冲突 -->
        <span class="arrow-hint" :class="{ 'is-paused': showSettingPanel }">
          <span
            class="el-icon-d-arrow-left"
            :class="{ 'is-open': showSettingPanel }"
          ></span>
        </span>
      </div>
    </div>
  </div>
</template>

<script>
import { ApiCameraDevicesList } from '@/api/equipment'
import { ApiAlgorithmTree, ApiAlgorithmConfigList } from '@/api/algorithm'

import DeviceTree from './components/DeviceTree.vue'
import AlgorithmTree from './components/AlgorithmTree.vue'
import VideoAlgorithm from './components/VideoAlgorithm.vue'
import AlgorithmSetting from './algorithmsetting/index.vue'

export default {
  name: 'Algorithm',
  components: {
    DeviceTree,
    AlgorithmTree,
    VideoAlgorithm,
    AlgorithmSetting
  },
  data() {
    return {
      AlgorithmTreeData: [],
      cameraList: [],
      currentDeviceSn: '',
      currentConfigList: [],
      viewingAlgorithm: null,
      firstLoad: true,
      currentSessionId: '', // 当前视频会话ID
      // 算法设置悬浮面板
      showSettingPanel: false, // 面板是否弹出
      settingPanelMounted: false, // 面板内容是否已挂载（首次点击才加载，之后保留状态）
      globalApplyRefreshTimer: null // 全局应用后的兜底刷新定时器
    }
  },
  computed: {
    // 所有叶子算法节点（扁平化）
    allAlgorithms() {
      const leafList = this.AlgorithmTreeData.flatMap(
        (category) => category.children || []
      )
      return leafList.length ? leafList : this.AlgorithmTreeData
    },

    // 当前查看算法的配置信息
    currentAlgorithmConfigs() {
      if (!this.viewingAlgorithm?.algorithm?.algorithm_name) {
        return { config: null, presetConfigs: [] }
      }

      const algorithmName = this.viewingAlgorithm.algorithm.algorithm_name
      const matched = this.currentConfigList.filter(
        (item) => item.algorithmName === algorithmName
      )

      return {
        config: matched.find((item) => item.status == 0) || null,
        presetConfigs: matched.filter((item) => item.status == 1)
      }
    }
  },
  mounted() {
    this.initialize()
    // 点击面板与底部栏以外的区域时关闭面板
    document.addEventListener('mousedown', this.handleDocClick)
  },
  beforeDestroy() {
    document.removeEventListener('mousedown', this.handleDocClick)
    if (this.globalApplyRefreshTimer) {
      clearTimeout(this.globalApplyRefreshTimer)
      this.globalApplyRefreshTimer = null
    }
  },
  methods: {
    // ========== 初始化 ==========

    async initialize() {
      await this.getDeviceList()
      await this.$nextTick()
      await this.getAlgorithmTree()
      this.loadFirstDevice()
    },

    // ========== 数据获取 ==========

    async getDeviceList() {
      const res = await ApiCameraDevicesList({
        pageNum: 1,
        pageSize: 500,
        isTree: true
      })
      this.cameraList = res.data.records
    },

    async getAlgorithmTree() {
      const res = await ApiAlgorithmTree({ pageNum: 1, pageSize: 20 })
      this.AlgorithmTreeData = res.data.records
    },

    // ========== 配置管理 ==========

    // 获取设备的算法配置列表
    async getAlgorithmConfigList(deviceSn) {
      this.currentDeviceSn = deviceSn

      const algorithmId = this.viewingAlgorithm?.algorithm?.id || ''
      const res = await ApiAlgorithmConfigList({
        deviceId: deviceSn,
        algorithmId
      })

      this.currentConfigList = res.data || []
      this.firstLoad = this.currentConfigList.length === 0

      if (!this.viewingAlgorithm) return

      this.updateViewingAlgorithm()
      this.loadAlgorithmToVideo()
    },

    // 更新当前查看的算法信息
    updateViewingAlgorithm() {
      const { config } = this.currentAlgorithmConfigs
      this.viewingAlgorithm = {
        ...this.viewingAlgorithm,
        config,
        device: this.getCurrentDevice()
      }
    },

    // 加载算法配置到视频组件
    loadAlgorithmToVideo() {
      const { config, presetConfigs } = this.currentAlgorithmConfigs
      const presetRoiList = presetConfigs.reduce(
        (list, item) => list.concat(item.roiList || []),
        []
      )
      const presetConfig = presetConfigs[0] || null

      this.$refs.videoAlgorithm?.loadAlgorithmConfig(
        config,
        this.viewingAlgorithm.algorithm,
        this.currentDeviceSn,
        presetRoiList,
        presetConfig
      )
    },

    // ========== 设备选择 ==========

    // 切换设备（共用方法）
    switchDevice(item, shouldClearAlgorithm = true) {
      this.$refs.videoAlgorithm?.startAndView(item, 'main')
      this.$refs.videoAlgorithm?.clearDraw()

      if (shouldClearAlgorithm) {
        this.viewingAlgorithm = null
      }
    },

    // 处理设备选择
    async handleDeviceSelect(item) {
      this.switchDevice(item, true)
      await this.getAlgorithmConfigList(item.device_sn)
      this.selectFirstAlgorithmForDevice()
    },

    // 处理 sessionId 变化
    onSessionChange(sessionId) {
      this.currentSessionId = sessionId
    },

    // 停止视频心跳（关闭ffmpeg进程前调用，防止心跳再次唤醒）
    handleStopHeartbeat() {
      this.$refs.videoAlgorithm?.stopHeartbeat()
    },

    // 加载第一个设备
    loadFirstDevice() {
      if (!this.cameraList.length) return

      const firstDevice = this.cameraList[0]
      const hasChildren = !!(firstDevice.children && firstDevice.children.length)

      // 有二级：默认选第一个子码流；无二级：默认选设备本身
      const firstStream = hasChildren ? firstDevice.children[0] : firstDevice
      const selectedKey = hasChildren ? '0-0' : 'l-0'

      this.$refs.deviceTree?.setSelectedKey(selectedKey)
      this.$refs.deviceTree?.setExpandedKey(0, true)

      this.switchDevice(firstStream, false)
      this.currentDeviceSn = firstStream.device_sn

      const firstAlgorithm = this.findFirstAlgorithm()
      if (firstAlgorithm) {
        this.selectAlgorithm(firstAlgorithm)
      } else {
        this.getAlgorithmConfigList(firstStream.device_sn)
      }
    },

    // ========== 算法选择 ==========

    // 选择第一个算法（优先已配置的）
    selectFirstAlgorithmForDevice() {
      if (!this.AlgorithmTreeData.length) return

      let firstAlgorithm = null

      if (this.currentConfigList.length > 0) {
        const firstConfig =
          this.currentConfigList.find((item) => item.status == 0) ||
          this.currentConfigList[0]
        firstAlgorithm = this.findAlgorithmByName(firstConfig.algorithmName)
      }

      if (!firstAlgorithm) {
        firstAlgorithm = this.findFirstAlgorithm()
      }

      if (firstAlgorithm) {
        this.selectAlgorithm(firstAlgorithm)
      }
    },

    // 选择算法（统一入口）
    selectAlgorithm(algorithm) {
      this.$nextTick(() => {
        this.$refs.algorithmTree?.setCurrentKey(algorithm.id)
        this.viewingAlgorithm = {
          algorithm,
          device: this.getCurrentDevice(),
          config: null
        }
        this.getAlgorithmConfigList(this.currentDeviceSn)
      })
    },

    // 处理算法点击
    handleAlgorithmSelect(data) {
      this.viewingAlgorithm = {
        algorithm: data,
        device: this.getCurrentDevice(),
        config: null
      }

      return this.getAlgorithmConfigList(this.currentDeviceSn)
    },

    // ========== 算法设置悬浮面板 ==========

    // 全局应用算法成功后重拉配置：应用会翻转配置状态（1=预存虚线 → 0=已应用实线），
    // 画布需按最新数据重绘才能看到虚线切换为实线
    onGlobalApplied() {
      this.refreshCurrentConfig()
      // 应用为异步耗时操作（20s 冷却期的由来），后端可能延迟翻转状态，
      // 冷却期结束后再兜底刷新一次；期间用户切换设备/保存配置也会自然刷新
      if (this.globalApplyRefreshTimer) {
        clearTimeout(this.globalApplyRefreshTimer)
      }
      this.globalApplyRefreshTimer = setTimeout(() => {
        this.globalApplyRefreshTimer = null
        this.refreshCurrentConfig()
      }, 20000)
    },

    // 按最新后端数据重绘当前算法图层；用户绘制中时不打断（保存/切换时会自然刷新）
    refreshCurrentConfig() {
      if (!this.currentDeviceSn) return
      if (this.$refs.videoAlgorithm?.isAnyRoiDrawing) return
      this.getAlgorithmConfigList(this.currentDeviceSn)
    },

    // 处理弹窗内算法标签点击：定位到对应设备的该算法
    handleLocateAlgorithm(deviceSn, algorithmName) {
      const located = this.findStreamNodeBySn(deviceSn)
      if (!located) {
        this.$message?.warning('未找到对应设备')
        return
      }
      const algorithm = this.findAlgorithmByName(algorithmName)
      if (!algorithm) {
        this.$message?.warning('未找到对应算法')
        return
      }

      const { parentIndex, childIndex, streamNode } = located
      this.$refs.deviceTree?.setExpandedKey(parentIndex, true)
      // 无二级子码流的设备为叶子节点（l-{index}），有二级的为子码流节点（{index}-{cIndex}）
      this.$refs.deviceTree?.setSelectedKey(
        childIndex == null ? `l-${parentIndex}` : `${parentIndex}-${childIndex}`
      )

      // 切换视频画面并加载该算法（selectAlgorithm 内部会拉取配置并加载到视频组件）
      this.switchDevice(streamNode, false)
      this.currentDeviceSn = streamNode.device_sn
      this.selectAlgorithm(algorithm)

      this.closeSettingPanel()
    },

    // 按码流 SN 在设备树中定位节点（返回父/子下标与码流节点）
    findStreamNodeBySn(deviceSn) {
      for (let i = 0; i < this.cameraList.length; i++) {
        const item = this.cameraList[i]
        if (item.device_sn === deviceSn) {
          return { parentIndex: i, childIndex: null, streamNode: item }
        }
        const childIndex = (item.children || []).findIndex(
          (child) => child.device_sn === deviceSn
        )
        if (childIndex !== -1) {
          return {
            parentIndex: i,
            childIndex,
            streamNode: item.children[childIndex]
          }
        }
      }
      return null
    },

    toggleSettingPanel() {
      if (this.showSettingPanel) {
        this.closeSettingPanel()
      } else {
        this.openSettingPanel()
      }
    },

    openSettingPanel() {
      this.settingPanelMounted = true
      this.showSettingPanel = true
      // 每次弹出时强制重新拉取最新配置数据
      this.$nextTick(() => {
        this.$refs.algorithmSetting?.refresh()
      })
    },

    closeSettingPanel() {
      this.showSettingPanel = false
    },

    handleDocClick(event) {
      if (!this.showSettingPanel) return
      const panel = this.$refs.settingPanel
      const bar = this.$refs.settingBar
      if (panel?.contains(event.target) || bar?.contains(event.target)) return
      // ElementUI 确认框（$confirm/MessageBox）挂在 body 下且 wrapper 盖满全屏，
      // 点它的按钮或遮罩不算"点击面板外部"，否则删除算法确认框一点就把面板关了
      if (event.target.closest?.('.el-message-box__wrapper, .v-modal')) return
      this.closeSettingPanel()
    },

    // ========== 辅助方法 ==========

    findFirstAlgorithm() {
      return this.allAlgorithms[0] || null
    },

    findAlgorithmByName(algorithmName) {
      return (
        this.allAlgorithms.find(
          (algo) => algo.algorithm_name === algorithmName
        ) || null
      )
    },

    getCurrentDevice() {
      if (!this.cameraList.length) return null

      const deviceTree = this.$refs.deviceTree
      if (!deviceTree?.selectedKey) return null

      const [parentIndex, childIndex] = deviceTree.selectedKey.split('-')
      const parentItem = this.cameraList[parentIndex]

      return parentItem?.children?.[childIndex] || null
    },

    async onConfigSaved() {
      await this.getAlgorithmConfigList(this.currentDeviceSn)
    }
  }
}
</script>

<style lang="scss" scoped>
.algorithm-page {
  display: flex;
  width: 100%;
  height: 100%;
  background: #1a1a1a;
  overflow: hidden;
}

.main-content {
  flex: 1;
  position: relative;
  background: #000;
  padding: 15px 15px 0px;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .content-wrapper {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overflow-x: hidden;
    // 形成独立层叠上下文，将内部元素的高 z-index（如 el-slider 滑块的 1001）
    // 限制在本区域内，避免穿透盖住算法设置面板
    position: relative;
    z-index: 1;
    // 影藏滚动条
    &::-webkit-scrollbar {
      display: none;
    }
  }

  // 半透明黑色遮罩：面板弹出时盖住整个内容区
  > .setting-mask {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    bottom: 0;
    z-index: 19; // 低于面板与触发栏，高于视频内容
    background: rgba(0, 0, 0, 0.45);
    cursor: pointer;
  }

  // 算法设置悬浮面板：宽度撑满 main-content，高度为整个区域 80%，盖在内容区上方
  > .setting-panel {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0px; // 预留底部触发栏高度
    height: 80%;
    z-index: 99;
    background: #1a1a1a;
    border-bottom: 1px dashed #fff;
    box-shadow: 0 -10px 30px rgba(0, 0, 0, 0.5);
    overflow: visible; // 允许关闭按钮悬浮到面板上方

    // 面板内页面自带滚动，接管全部高度
    > .algorithm-setting-page {
      height: 100%;
    }

    // 关闭按钮：面板右上角上方（视频区域内）
    .panel-close-btn {
      position: absolute;
      top: -52px;
      right: 2px;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.5);
      background: rgba(0, 0, 0, 0.5);
      color: #fff;
      font-size: 16px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all 0.2s ease;

      &:hover {
        border-color: #ffffff;
        color: #ffffff;
      }
    }
  }

  // 弹出/收起动画
  .settings-slide-enter-active,
  .settings-slide-leave-active {
    transition: transform 0.25s ease, opacity 0.25s ease;
  }

  .settings-slide-enter,
  .settings-slide-leave-to {
    transform: translateY(100%);
    opacity: 0;
  }

  // 遮罩淡入/淡出动画
  .settings-fade-enter-active,
  .settings-fade-leave-active {
    transition: opacity 0.25s ease;
  }

  .settings-fade-enter,
  .settings-fade-leave-to {
    opacity: 0;
  }

  > .postion-bottom {
    position: relative;
    z-index: 20; // 高于遮罩，弹出时仍可点击收起
    flex-shrink: 0;
    line-height: 45px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-top: 1px dashed #fff;
    color: #c7c7c7;
    cursor: pointer;

    // 箭头上浮提示动画：从下往上流动、渐隐渐现循环
    .arrow-hint {
      display: inline-block;
      margin-left: 6px;
      animation: arrow-float 2s cubic-bezier(0.4, 0, 0.2, 1) infinite;
      will-change: transform, opacity, filter;

      // 面板弹出时暂停动画，仅作为打开前的提示
      &.is-paused {
        animation-play-state: paused;
      }
    }

    @keyframes arrow-float {
      0% {
        transform: translateY(10px);
        opacity: 0;
        filter: drop-shadow(0 0 0 rgba(14, 165, 233, 0));
      }

      25% {
        transform: translateY(0);
        opacity: 1;
        filter: drop-shadow(0 0 6px rgba(14, 165, 233, 0.9));
      }

      // 停顿：停在文字中间对齐的位置，持续 1s
      75% {
        transform: translateY(0);
        opacity: 1;
        filter: drop-shadow(0 0 6px rgba(14, 165, 233, 0.9));
      }

      85% {
        transform: translateY(-3px);
        opacity: 0;
        filter: drop-shadow(0 0 0 rgba(14, 165, 233, 0));
      }

      100% {
        transform: translateY(10px);
        opacity: 0;
        filter: drop-shadow(0 0 0 rgba(14, 165, 233, 0));
      }
    }

    .el-icon-d-arrow-left {
      display: inline-block;
      transform: rotate(90deg);
      transition: transform 0.25s ease;

      // 面板弹出时箭头翻转向上
      &.is-open {
        transform: rotate(-90deg);
      }
    }
  }
}
@media screen and (max-width: 1599px) {
  .main-content {
    padding: 10px 15px 0px!important;
  }
}
</style>
