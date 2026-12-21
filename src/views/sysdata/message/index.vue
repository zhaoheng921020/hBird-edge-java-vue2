<template>
  <div class="alarm-monitor-page">
    <div class="page-body">
      <!-- 左侧告警列表 -->
      <aside class="alarm-sidebar">
        <div class="alarm-tabs">
          <div
            class="alarm-tab"
            :class="{ active: activeTab === 0 }"
            @click="activeTab = 0"
          >
            待处理 <span class="tab-num2">{{ pendingCount }}</span>
          </div>
          <div
            class="alarm-tab"
            :class="{ active: activeTab === 1 }"
            @click="activeTab = 1"
          >
            已处理 <span class="tab-num">{{ handledCount }}</span>
          </div>
        </div>
        <div class="search-box">
          <el-input
            v-model="searchKeyword"
            placeholder="搜索事件名称"
            prefix-icon="el-icon-search"
            clearable
            size="small"
          />
        </div>
        <div class="alarm-list">
          <div
            v-for="item in displayList"
            :id="'alarm-item-' + item.id"
            :key="item.id"
            class="alarm-item"
            :class="{
              active: currentAlarm.id === item.id,
              highlight: highlightId === item.id
            }"
            @click="selectAlarm(item)"
          >
            <div class="item-main">
              <div class="item-title">{{ item.deviceName }}</div>
              <div class="item-code">{{ item.deviceCode }}</div>
              <div class="item-desc">
                <span class="item-type">{{ item.alarmType }}</span>
                <span class="item-time">{{ item.alarmTime }}</span>
              </div>
            </div>
            <i
              v-if="currentAlarm.id === item.id"
              class="el-icon-arrow-left item-icon"
            />
          </div>
        </div>
      </aside>

      <!-- 中间视频区 -->
      <main class="monitor-main">
        <div class="video-panel">
          <div class="page-header">
            <div class="header-title">
              <span class="title-text">{{
                currentAlarm.algorithmName || currentAlarm.algorithmType
              }}</span>
              <span class="title-tag">{{
                currentAlarm.is_handled === 0 ? '待处理' : '已处理'
              }}</span>
              <span class="title-time">{{ currentAlarm.alarmTime || '' }}</span>
            </div>
          </div>

          <div class="video-box">
            <img
              v-if="currentAlarm.eventSnapshot"
              class="video-player"
              :src="currentAlarm.eventSnapshot"
              alt="告警快照"
            />
            <el-empty
              v-else
              description="图片解析失败..."
              :image-size="120"
              class="video-empty"
            />
          </div>
        </div>
      </main>

      <!-- 右侧详情与处理 -->
      <aside class="detail-panel">
        <div class="panel-section">
          <div class="section-title">
            <i class="el-icon-office-building" />
            详细信息
          </div>
          <div class="info-grid">
            <div class="info-row">
              <span class="info-label">事件描述</span>
              <span class="info-value">{{
                currentAlarm.eventDescription ||
                (currentAlarm.algorithmName || currentAlarm.algorithmType) +
                  '事件'
              }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">算法类型</span>
              <span class="info-value">{{
                currentAlarm.algorithmName || currentAlarm.algorithmType
              }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">处理状态</span>
              <span class="info-value">{{ currentAlarm.handleStatus }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">设备ID</span>
              <span class="info-value">{{ currentAlarm.deviceId }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">设备IP</span>
              <span class="info-value">{{ currentAlarm.deviceIp }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">设备地点</span>
              <span class="info-value">{{ currentAlarm.deviceLocation }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">位置</span>
              <span class="info-value">{{ currentAlarm.location }}</span>
            </div>
            <!-- <div class="info-row">
              <span class="info-label">通用标志</span>
              <span class="info-value">{{ currentAlarm.generalFlag }}</span>
            </div> -->
            <!-- <div class="info-row">
              <span class="info-label">通用最小值</span>
              <span class="info-value">{{ currentAlarm.generalMin }}</span>
            </div> -->
            <div class="info-row">
              <span class="info-label">创建时间</span>
              <span class="info-value">{{ currentAlarm.createTime }}</span>
            </div>
          </div>
        </div>
        <div class="level-bar">
          <i class="el-icon-warning" />
          黄金 5 分钟 · 请立即核实并处置
        </div>
        <div class="panel-section handle-section">
          <div class="form-row">
            <span class="form-label">反馈</span>
            <div class="type-tags">
              <span
                v-for="type in handleTypes"
                :key="type.value"
                class="type-tag"
                :class="{ active: handleForm.type === type.value }"
                @click="setHandleType(type.value)"
              >
                {{ type.label }}
              </span>
            </div>
          </div>

          <div class="form-row">
            <span class="form-label">类型</span>
            <div class="type-tags">
              <span
                v-for="type in currentSubTypes"
                :key="type.value"
                class="type-tag"
                :class="{ active: handleForm.reason === type.value }"
                @click="selectSubType(type)"
              >
                {{ type.label }}
              </span>
            </div>
          </div>

          <div class="form-row">
            <span class="form-label">备注</span>
            <el-input
              v-model="handleForm.remark"
              type="textarea"
              :rows="3"
              placeholder="其它说明"
              maxlength="225"
              show-word-limit
              resize="none"
            />
          </div>

          <div class="form-actions">
            <el-button type="primary" size="small" @click="saveHandle"
            disabled
              >提交处理（需求功能开发中...）</el-button
            >
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script>
import {
  ApiAlgorithmEventPage,
  ApiAlgorithmTree,
  ApiEventStatusUpdate
} from '@/api/algorithm'

// algorithm_type -> 算法管理中文名称缓存（跨组件实例复用，同一编码只请求一次）
const algorithmNameMap = {}

export default {
  name: 'Message',

  data() {
    return {
      activeTab: 0,
      searchKeyword: '',
      alarmList: [],
      currentAlarm: {},
      highlightId: null,

      // 查询参数
      requestParams: {
        pageNum: 1,
        pageSize: 12,
        handle_status: null, // 处理状态
        timeRange: null, // 时间范围
        device_ids: [], // 设备ID列表
        algorithm_type: null // 算法类型
      },

      handleTypes: [
        { label: '误报', value: 'false' },
        { label: '真实', value: 'true' }
      ],
      subTypeOptions: {
        false: [
          { label: '现场测试', value: 'scene_test' },
          { label: '环境干扰', value: 'env_interference' },
          { label: '设备故障', value: 'device_fault' }
        ],
        true: [
          { label: '火焰', value: 'flame' },
          { label: '烟雾', value: 'smoke' },
          { label: '抽烟', value: 'smoking' },
          { label: '打架', value: 'fight' },
          { label: '打电话', value: 'phone' },
          { label: '摔倒', value: 'fall' }
        ]
      },
      handleForm: {
        type: 'false',
        reason: '',
        remark: ''
      }
    }
  },

  computed: {
    isFromMessage() {
      return this.$route.params.message === 'message'
    },
    currentSubTypes() {
      return this.subTypeOptions[this.handleForm.type] || []
    },
    // 待处理列表
    pendingList() {
      return this.alarmList.filter((item) => Number(item.is_handled) === 0)
    },
    // 已处理列表
    handledList() {
      return this.alarmList.filter((item) => Number(item.is_handled) === 1)
    },
    // 当前显示的列表（根据tab和搜索关键词过滤）
    displayList() {
      const list = this.activeTab === 0 ? this.pendingList : this.handledList
      if (!this.searchKeyword) return list

      const keyword = this.searchKeyword.toLowerCase().trim()
      return list.filter((item) => {
        const eventName = (item.eventName || '').toLowerCase()
        const deviceName = (item.deviceName || '').toLowerCase()
        return eventName.includes(keyword) || deviceName.includes(keyword)
      })
    },
    // 待处理数量
    pendingCount() {
      return this.pendingList.length
    },
    // 已处理数量
    handledCount() {
      return this.handledList.length
    }
  },

  watch: {
    // 切换tab时，如果当前选中不在列表中，自动选中第一个
    activeTab() {
      this.searchKeyword = ''
      if (this.displayList.length) {
        const exists = this.displayList.find(
          (item) => item.id === this.currentAlarm.id
        )
        if (!exists) {
          this.selectAlarm(this.displayList[0])
        }
      } else {
        this.currentAlarm = {}
      }
    },
    // 搜索关键词变化时，自动选中第一个匹配项
    displayList(newList) {
      if (newList.length) {
        const exists = newList.find((item) => item.id === this.currentAlarm.id)
        if (!exists) {
          this.selectAlarm(newList[0])
        }
      } else {
        this.currentAlarm = {}
      }
    }
  },

  mounted() {
    // 从报警弹窗“立即核实”跳转过来时，默认展示待处理列表
    if (this.$route.query.eventId || this.isFromMessage) {
      this.activeTab = 0
    }
    this.loadAlarmList()
  },

  methods: {
    /* 根据 algorithm_type 反查算法管理中的中文名称（与算法管理页面保持一致，带缓存） */
    resolveAlgorithmName(code) {
      if (!code) return Promise.resolve('')
      if (code in algorithmNameMap) {
        return Promise.resolve(algorithmNameMap[code])
      }
      return ApiAlgorithmTree({
        pageNum: 1,
        pageSize: 1,
        algorithm_code: code
      })
        .then((res) => {
          const record = res.data?.records?.[0]
          const name = record?.algorithm_name || code
          algorithmNameMap[code] = name
          return name
        })
        .catch(() => {
          algorithmNameMap[code] = code
          return code
        })
    },
    // 加载告警列表
    loadAlarmList() {
      const params = {
        pageNum: this.requestParams.pageNum,
        pageSize: this.requestParams.pageSize,
        handle_status: this.requestParams.handle_status,
        algorithm_type: this.requestParams.algorithm_type,
        device_ids:
          this.requestParams.device_ids.length > 0
            ? this.requestParams.device_ids.join(',')
            : null
      }

      // 时间范围
      if (this.requestParams.timeRange?.length === 2) {
        params.receivedStartTime = this.requestParams.timeRange[0]
        params.receivedEndTime = this.requestParams.timeRange[1]
      }

      ApiAlgorithmEventPage(params)
        .then((res) => {
          const records = res.data?.page?.records || []
          // 与报警弹窗一致：多请求一次算法管理接口，把算法名称换成与算法管理页面一致的中文
          const codes = [
            ...new Set(
              records.map((item) => item.algorithm_type).filter(Boolean)
            )
          ]
          return Promise.all(
            codes.map((code) => this.resolveAlgorithmName(code))
          ).then(() => records)
        })
        .then((records) => {
          this.alarmList = records.map((item) => ({
            id: item.id,
            // 左侧列表展示
            deviceName: item.event_name,
            deviceCode: item.device_id || item.event_id,
            alarmType: Number(item.is_handled) === 1 ? '已处理' : '待处理',
            alarmTime: item.created_at,
            // 右侧报警信息
            algorithmType: item.algorithm_type,
            algorithmName:
              algorithmNameMap[item.algorithm_type] || item.algorithm_name,
            generalFlag: item.is_common,
            generalMin: item.common_min,
            createTime: item.created_at,
            deviceId: item.device_id,
            deviceIp: item.device_ip,
            deviceLocation: item.position,
            eventCreateTime: item.event_create_time,
            eventDescription: item.event_description,
            eventId: item.event_id,
            eventName: item.event_name,
            eventSnapshot: item.event_snap_url,
            eventType: item.event_type,
            handleStatus: Number(item.is_handled) === 1 ? '已核实' : '待处理',
            location: item.position,
            receiveTime: item.received_at,
            updateTime: item.updated_at,
            // 逻辑字段
            is_handled: item.is_handled
          }))

          // 优先定位报警弹窗跳转携带的事件ID
          const eventId = this.$route.query.eventId
          const target = eventId
            ? this.alarmList.find(
                (item) => String(item.eventId) === String(eventId)
              )
            : null

          if (target) {
            this.selectAlarm(target)
            this.$nextTick(() => {
              this.scrollToItem(target.id)
              this.highlightItem(target.id)
            })
          } else if (this.displayList.length && !this.currentAlarm.id) {
            this.selectAlarm(this.displayList[0])
          }
        })
        .catch((error) => {
          this.$message.error(
            `获取告警列表失败: ${error.message || '未知错误'}`
          )
        })
    },
    // 选择告警项
    selectAlarm(item) {
      if (!item) return
      this.currentAlarm = { ...item }
      this.resetHandleForm()
    },

    // 滚动到指定事件项
    scrollToItem(itemId) {
      const element = document.getElementById('alarm-item-' + itemId)
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
    },

    // 高亮指定事件项（3秒后自动消失）
    highlightItem(itemId) {
      this.highlightId = itemId
      setTimeout(() => {
        this.highlightId = null
      }, 3000)
    },

    // 处置操作表单重置
    resetHandleForm() {
      this.handleForm = {
        type: 'false',
        reason: '',
        remark: ''
      }
    },
    // 处置操作类型选择
    setHandleType(type) {
      this.handleForm.type = type
      this.handleForm.reason = ''
      this.handleForm.remark = ''
    },
    // 处置操作子类型选择
    selectSubType(type) {
      this.handleForm.reason = type.value
      if (this.handleForm.type === 'true') {
        this.handleForm.remark = `${type.label}识别`
      }
    },

    saveHandle() {
      if (!this.handleForm.reason) {
        this.$message.warning('请选择处理原因')
        return
      }

      const data = {
        id: this.currentAlarm.id,
        is_handled: '1',
        handle_type: this.handleForm.type,
        handle_reason: this.handleForm.reason,
        remark: this.handleForm.remark
      }
      // 处置操作保存
      ApiEventStatusUpdate(data)
        .then(() => {
          this.$message.success('处置保存成功')
          this.loadAlarmList()
        })
        .catch(() => {
          this.$message.error('保存失败，请重试')
        })
    }
  }
}
</script>

<style lang="scss" scoped>
$bg-dark: #0b1120;
$bg-panel: #141d2c;
$bg-hover: #1a263a;
$border-color: #26344a;
$primary: #409eff;
$warn: #ff9c00;
$danger: #f56c6c;
$text-main: #e6edf7;
$text-sub: #8fa0b3;
$green: #67c23a;

.alarm-monitor-page {
  display: flex;
  flex-direction: column;
  background: $bg-dark;
  color: $text-main;
  overflow: hidden;
  height: 100%;
  width: 100%;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 56px;
  padding: 0 20px;
  background: $bg-panel;
  border-bottom: 1px solid $border-color;

  .header-title {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .title-text {
    font-size: 18px;
    font-weight: 600;
    color: #fff;
  }

  .title-tag {
    padding: 2px 8px;
    background: rgba($danger, 0.15);
    color: $danger;
    border: 1px solid rgba($danger, 0.35);
    border-radius: 4px;
    font-size: 12px;
  }

  .title-time {
    color: $text-sub;
    font-size: 13px;
  }
}

.page-body {
  display: flex;
  flex: 1;
  overflow: hidden;
}

.alarm-sidebar {
  width: 280px;
  flex: none;
  display: flex;
  flex-direction: column;
  background: $bg-panel;
  border-right: 1px solid $border-color;
}

.alarm-tabs {
  display: flex;
  height: 46px;
  border-bottom: 1px solid $border-color;

  .alarm-tab {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    cursor: pointer;
    color: $text-sub;
    font-size: 14px;
    transition: all 0.2s;

    &.active {
      color: $text-main;
      background: rgba($primary, 0.1);
      border-bottom: 2px solid $primary;
    }

    .tab-num {
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      background: #555555;
      color: #b9b9b9;
      border-radius: 9px;
      font-size: 12px;
      line-height: 18px;
      text-align: center;
    }
    .tab-num2 {
      min-width: 18px;
      height: 18px;
      padding: 0 5px;
      background: #f56c6c;
      color: #fff;
      border-radius: 9px;
      font-size: 12px;
      line-height: 18px;
      text-align: center;
    }
  }
}

.search-box {
  padding: 10px 12px;
  border-bottom: 1px solid $border-color;

  ::v-deep .el-input__inner {
    background: $bg-dark;
    border-color: $border-color;
    color: $text-main;

    &::placeholder {
      color: #5c6b7f;
    }

    &:focus {
      border-color: $primary;
    }
  }

  ::v-deep .el-input__prefix {
    color: $text-sub;
  }

  ::v-deep .el-input__suffix {
    color: $text-sub;
  }
}

.alarm-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: $border-color;
    border-radius: 2px;
  }

  .alarm-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px;
    margin-bottom: 8px;
    background: $bg-dark;
    border: 1px solid $border-color;
    border-radius: 6px;
    cursor: pointer;
    transition: all 0.2s;

    &:hover,
    &.active {
      background: $bg-hover;
      border-color: rgba($primary, 0.5);
    }

    &.highlight {
      animation: highlight-flash 0.6s ease-in-out 3;
      border-color: $primary;
    }

    @keyframes highlight-flash {
      0%,
      100% {
        background: $bg-hover;
        box-shadow: 0 0 0 rgba($primary, 0);
      }
      50% {
        background: rgba($primary, 0.2);
        box-shadow: 0 0 15px rgba($primary, 0.5);
      }
    }

    .item-title {
      font-size: 14px;
      font-weight: 500;
      color: #fff;
    }

    .item-code {
      margin-top: 4px;
      font-size: 12px;
      color: $text-sub;
    }

    .item-desc {
      margin-top: 8px;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .item-type {
      padding: 1px 6px;
      background: rgba($warn, 0.15);
      color: $warn;
      border-radius: 3px;
      font-size: 12px;
    }

    .item-time {
      color: $text-sub;
      font-size: 12px;
    }

    .item-icon {
      color: $primary;
      font-size: 18px;
    }
  }
}

.monitor-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #000;
  min-width: 0;
}

.video-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 5px;
  min-height: 0;
}

.video-box {
  flex: 1;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #080c14;
  border-radius: 6px;
  overflow: hidden;
  min-height: 0;

  .video-player {
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  .video-empty {
    ::v-deep .el-empty__description {
      color: $text-sub;
    }
  }
}

.detail-panel {
  width: 400px;
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 0px 16px 5px;
  background: $bg-panel;
  border-left: 1px solid $border-color;
  overflow-y: auto;

  > :first-child {
    border: 1px solid #c80000 !important;
  }

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: $border-color;
    border-radius: 2px;
  }
}

.panel-section {
  padding: 14px;
  background: $bg-dark;
  border: 1px solid $border-color;
  border-radius: 6px;
  flex: none;

  .section-title {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 12px;
    color: #fff;
    font-size: 14px;
    font-weight: 600;

    i:first-child {
      color: $primary;
    }
  }
}

.info-grid {
  display: grid;
  gap: 10px;

  .info-row {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    font-size: 13px;
    line-height: 1.5;
  }

  .info-label {
    color: $text-sub;
    flex: none;
    margin-right: 12px;
  }

  .info-value {
    color: $text-main;
    text-align: right;
    word-break: break-all;
  }
}

.level-bar {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: rgba($warn, 0.12);
  border: 1px solid rgba($warn, 0.3);
  border-radius: 4px;
  color: $warn;
  font-size: 13px;

  i {
    font-size: 16px;
  }
}
.handle-section {
  .form-row {
    margin-bottom: 14px;

    &:last-of-type {
      margin-bottom: 0;
    }
  }

  .form-label {
    display: block;
    margin-bottom: 8px;
    color: $text-sub;
    font-size: 13px;
  }

  .type-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .type-tag {
    padding: 5px 12px;
    background: $bg-hover;
    border: 1px solid $border-color;
    border-radius: 4px;
    font-size: 13px;
    color: $text-sub;
    cursor: pointer;
    transition: all 0.2s;

    &:hover,
    &.active {
      background: rgba($primary, 0.15);
      border-color: $primary;
      color: $primary;
    }
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 16px;padding: 3px;

    .el-button {
      
      border-radius: 4px;
    }
  }
}

::v-deep .el-textarea__inner,
::v-deep .el-input__inner {
  background: $bg-dark;
  color: $text-main;
  border-color: $border-color;

  &::placeholder {
    color: #5c6b7f;
  }
}

::v-deep .el-textarea__inner:focus,
::v-deep .el-input__inner:focus {
  border-color: $primary;
}
</style>
