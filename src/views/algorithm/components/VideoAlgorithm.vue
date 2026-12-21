<template>
  <div class="video-algorithm">
    <div class="main-content">
      <!-- 视频区域 -->
      <div class="video-section">
        <div class="video-wrapper">
          <div ref="videoBox" class="video-box">
            <video
              ref="videoEl"
              autoplay
              muted
              playsinline
              webkit-playsinline
              class="hide-progress"
              @loadedmetadata="onVideoLoaded"
              @playing="onVideoPlaying"
              @error="onVideoError"
            ></video>
            <canvas
              ref="drawCanvas"
              class="draw-canvas"
              :class="{ 'draw-active': isAnyRoiDrawing }"
            ></canvas>
            <!-- 加载遮罩层（绘制模式下不显示，避免挡住画布无法盲绘） -->
            <div
              v-if="
                (videoState === 'loading' || videoState === 'warming') &&
                !isAnyRoiDrawing
              "
              class="loading-overlay"
            >
              <div class="loading-content">
                <div class="loading-text">
                  {{
                    videoState === 'warming'
                      ? '视频正在预热中，倒计时 ' + countdown + 's...'
                      : '视频正在加载中...'
                  }}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="operation">
          <!-- 设备信息 + 绘制功能 -->
          <div class="right">
            <!-- 算法应用开关 -->
            <div v-if="algorithmConfig.algorithmId" class="control-item">
              <label class="switch-label">
                <el-switch
                  v-model="algorithmApplySwitch"
                  active-color="#13ce66"
                  inactive-color="#ff4949"
                  :disabled="isInCooldown || firstLoad"
                  @change="handleAlgorithmApplySwitchChange"
                ></el-switch>
                <small v-if="isInCooldown"
                  >（冷却中，{{ displayCooldownTime }}s 后可操作）</small
                >
                <small v-else
                  >（当前{{
                    algorithmApplySwitch ? '已开启' : '已关闭'
                  }}）</small
                >
              </label>
            </div>

            <!-- 绘制功能区域 -->
            <div v-if="algorithmConfig.algorithmId" class="flex">
              <div class="draw-controls">
                <div class="bottom-controls">
                  <!-- 四边形 ROI：绘制交互与图层渲染封装在组件内 -->
                  <box-roi
                    ref="boxRoi"
                    :disabled="firstLoad"
                    :default-roi-list="algorithmConfig.defaultRoiList"
                    :preset-roi-list="presetRoiList"
                    :redraw-fn="redrawAll"
                    @state-change="handleRoiStateChange('boxRoi', $event)"
                    @draft-change="algorithmConfig.shapeList = $event"
                    @delete-preset="handleDeletePresetRoi"
                  ></box-roi>

                  <!-- 平行线 ROI：绘制交互与图层渲染封装在组件内 -->
                  <parallel-lines-roi
                    ref="parallelRoi"
                    :disabled="firstLoad"
                    :default-parallel-line-list="
                      algorithmConfig.defaultParallelLineList
                    "
                    :preset-parallel-line-list="presetParallelLineList"
                    :redraw-fn="redrawAll"
                    @state-change="handleRoiStateChange('parallelRoi', $event)"
                    @draft-change="algorithmConfig.parallelLineList = $event"
                    @delete-preset="handleDeletePresetParallelLine"
                  ></parallel-lines-roi>
                </div>
                <div class="bottom-controls">
                  <div class="control-item flex gap-30">
                    <el-button
                      v-if="firstLoad"
                      type="success"
                      @click="handleInitData"
                      >初始化数据</el-button
                    >
                    <el-button
                      v-if="showSaveConfig"
                      type="success"
                      @click="saveAlgorithmConfig"
                      >保存配置</el-button
                    >
                    <el-button v-if="showSaveConfig" @click="handleBack"
                      >返回</el-button
                    >

                    <el-button
                      v-if="defaultConfigId && !showSaveConfig"
                      type="danger"
                      @click="handleClearAlgorithmCoords"
                      >删除当前算法</el-button
                    >
                  </div>
                </div>
                <!-- 线段功能暂时下线，恢复时去掉 v-if -->
                <div v-if="false" class="line-controls">
                  <div v-for="i in 2" :key="i" class="control-item">
                    <span>绘制线段 - {{ i }}</span>
                    <button
                      class="icon-btn"
                      :class="{
                        active: isLineDrawMode && currentLineIndex === i - 1
                      }"
                      @click="startLineDraw(i - 1)"
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20">
                        <line
                          x1="4"
                          y1="18"
                          x2="20"
                          y2="6"
                          stroke="#fff"
                          stroke-width="2"
                        />
                        <circle cx="4" cy="18" r="3" fill="#fff" />
                        <circle cx="20" cy="6" r="3" fill="#fff" />
                      </svg>
                    </button>
                    <el-button
                      v-if="hasLineSegment(i - 1)"
                      type="danger"
                      icon="el-icon-delete"
                      circle
                      size="mini"
                      @click="handleClearLine(i - 1)"
                    ></el-button>
                  </div>
                </div>
              </div>

              <div class="right-controls">
                <div class="slider-item time-range-item">
                  <span class="item-text">选择周期：</span>
                  <div></div>
                </div>
                <!-- 时间段选择：48 个半小时格时间轴，支持点击/拖拽多选时间段（静态布局阶段，保存链路待后端参数确定后接入） -->
                <div class="slider-item time-range-item">
                  <span class="item-text">报警时间段：</span>
                  <div class="time-range-panel">
                    <!-- 半小时格时间轴：点击切换，按下拖动可批量刷选 -->
                    <div
                      class="strip-cells"
                      :class="{ 'is-disabled': firstLoad }"
                    >
                      <div
                        v-for="(selected, index) in timeCells"
                        :key="index"
                        class="strip-cell"
                        :class="{ selected }"
                        :title="getCellTitle(index)"
                        @mousedown="handleCellMouseDown(index)"
                        @mouseenter="handleCellEnter(index)"
                      ></div>
                    </div>
                    <!-- 小时刻度（每 2 小时一个） -->
                    <div class="strip-labels">
                      <span
                        v-for="label in timeLabels"
                        :key="label"
                        class="strip-label"
                        :style="{ left: (label / 24) * 100 + '%' }"
                        >{{ label }}</span
                      >
                    </div>
                    <!-- 已选时间段（连续格子自动合并），右侧为快捷操作 -->
                    <div class="range-chips">
                      <span
                        v-for="range in selectedRanges"
                        :key="range.label"
                        class="range-chip"
                      >
                        {{ range.label }}
                        <i
                          class="el-icon-close chip-close"
                          @click="removeTimeRange(range)"
                        ></i>
                      </span>
                      <span v-if="!selectedRanges.length" class="chips-empty"
                        >未选择时间段</span
                      >
                      <span class="chip-actions">
                        <button
                          class="strip-action"
                          :disabled="firstLoad"
                          @click="selectAllTimeRanges"
                        >
                          全天
                        </button>
                        <button
                          class="strip-action"
                          :disabled="firstLoad"
                          @click="clearTimeRanges"
                        >
                          清空
                        </button>
                      </span>
                    </div>
                  </div>
                </div>

                <div class="slider-container">
                  <!--默认都有 置信度滑块（0-100，步长5） -->
                  <div class="slider-item">
                    <span class="item-text">置信度：</span>
                    <el-slider
                      v-model="algorithmConfig.minScore"
                      :disabled="firstLoad"
                      :step="5"
                      :min="0"
                      :max="100"
                      show-input
                      :show-input-controls="false"
                      @change="saveConfigChange"
                    ></el-slider>
                  </div>
                  <!-- HumanLeavePostionDetect  离岗检测 人员离开位置检测：间隔时间（s） -->
                  <div v-if="false" class="slider-item">
                    <span class="item-text">间隔时间（s）：</span>
                    <el-slider
                      v-model="algorithmConfig.intervalFrame"
                      :disabled="firstLoad"
                      :step="5"
                      :min="0"
                      :max="60"
                      show-input
                      :show-input-controls="false"
                      @change="saveConfigChange"
                    ></el-slider>
                  </div>

                  <!-- OccupationOfFireLanes 通道占用检测：占用比例滑块（0-100，步长5） -->
                  <div v-if="nParamType === 'slider'" class="slider-item">
                    <span class="item-text"
                      >{{ algorithmSpecificConfig.nParam.label }}：</span
                    >
                    <el-slider
                      v-model="algorithmConfig.nParam"
                      :disabled="firstLoad"
                      :step="algorithmSpecificConfig.nParam.step"
                      :min="algorithmSpecificConfig.nParam.min"
                      :max="algorithmSpecificConfig.nParam.max"
                      show-input
                      :show-input-controls="false"
                      @change="saveConfigChange"
                    ></el-slider>
                  </div>
                  <!-- nParam 下拉框：人员流量统计的检测方向 -->
                  <div v-else-if="nParamType === 'select'" class="slider-item">
                    <span class="item-text"
                      >{{ algorithmSpecificConfig.nParam.label }}：</span
                    >
                    <el-select
                      v-model="algorithmConfig.nParam"
                      class="n-param-select"
                      :disabled="firstLoad"
                      @change="saveConfigChange"
                    >
                      <el-option
                        v-for="opt in algorithmSpecificConfig.nParam.options"
                        :key="opt.value"
                        :label="opt.label"
                        :value="opt.value"
                      />
                    </el-select>
                  </div>
                  <!-- nParam 数字输入框：次数限制 -->
                  <div
                    v-else-if="nParamType === 'inputNumber'"
                    class="slider-item"
                  >
                    <span class="item-text"
                      >{{ algorithmSpecificConfig.nParam.label }}：</span
                    >
                    <el-input-number
                      v-model="algorithmConfig.nParam"
                      class="n-param-input-number"
                      :disabled="firstLoad"
                      :min="algorithmSpecificConfig.nParam.min"
                      :max="algorithmSpecificConfig.nParam.max"
                      :step="algorithmSpecificConfig.nParam.step"
                      @change="saveConfigChange"
                    ></el-input-number>
                  </div>
                  <!-- nParam 目标尺寸滑块（50-500，步长50）通道占用检测 -->
                  <div v-else class="slider-item">
                    <span class="item-text">目标尺寸：</span>
                    <el-slider
                      v-model="algorithmConfig.nParam"
                      :disabled="firstLoad"
                      :step="50"
                      :min="50"
                      :max="500"
                      show-input
                      :show-input-controls="false"
                      @change="saveConfigChange"
                    ></el-slider>
                  </div>
                  <!-- 颜色识别（区域非正常闯入）：保存时拼接为 textParam 字符串，如 "红/黄"-->
                  <div v-if="strParamType === 'select'" class="slider-item">
                    <span class="item-text"
                      >{{ algorithmSpecificConfig.strParam.label }}：</span
                    >
                    <el-select
                      v-model="algorithmConfig.strParam"
                      class="n-param-select"
                      :multiple="!!algorithmSpecificConfig.strParam.multiple"
                      :disabled="firstLoad"
                      @change="saveConfigChange"
                    >
                      <el-option
                        v-for="opt in algorithmSpecificConfig.strParam.options"
                        :key="opt.value"
                        :label="opt.label"
                        :value="opt.value"
                      />
                    </el-select>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import {
  ApiAlgorithmConfigAdd,
  ApiAlgorithmConfigDeleteDraft,
  ApiAlgorithmConfigSaveDraft,
  ApiAlgorithmDisable,
  ApiAlgorithmEnable,
  ApiDeleteAlgorithmConfig
} from '@/api/algorithm'
import { getCanvasCoords, pointToRel } from '../utils/roiDrawing'
import { getAlgorithmSpecificConfig } from '@/enums/algorithmType'
import BoxRoi from '../event/box.vue'
import ParallelLinesRoi from '../event/parallelLines.vue'
import videoPlayer from '../mixins/videoPlayer'

// 算法开关切换后的锁定时长（s），等待算法侧生效
const SWITCH_LOCK_SECONDS = 20

export default {
  components: {
    BoxRoi,
    ParallelLinesRoi
  },
  mixins: [videoPlayer],
  props: {
    // 当前设备/算法暂无配置（显示"初始化数据"按钮，同时禁用绘制/滑块/开关）
    firstLoad: {
      type: Boolean,
      default: true
    }
  },
  data() {
    return {
      // 算法应用开关
      algorithmApplySwitch: false,
      // 算法配置
      algorithmConfig: {
        deviceId: null, // 设备SN
        algorithmId: null, // 算法ID
        enabled: false, // 是否开启
        intervalFrame: null, // 间隔时间（s）
        minScore: null, // 置信度
        lineList: [], // 已保存的线段坐标（textParam.lineList 透传保留，功能已下线）
        shapeList: [], // 本次新绘制的四边形草稿（由 box-roi 组件经 draft-change 事件同步）
        parallelLineList: [], // 本次新绘制的平行线组草稿（由 parallel-lines-roi 组件同步）
        defaultRoiList: [], // status=0配置对象的roiList（蓝色实线渲染，固定不变）
        defaultParallelLineList: [], // status=0配置对象的line坐标（实线渲染，固定不变）
        nParam: null, // 目标尺寸
        strParam: null // 颜色识别本地多选模型（保存时多选值用 / 拼接为字符串放入 textParam，如 "红/黄"）
      },
      // 预存点位（status=1 配置的 roiList）
      presetRoiList: [],
      // 预存平行线组（status=1 配置的 line 坐标，虚线渲染）
      presetParallelLineList: [],
      // status=0 配置的 id（"清空算法坐标"删除点位时传给后端）
      defaultConfigId: null,
      // status=1 配置对象
      presetConfig: null,
      // 显示用的冷却倒计时（秒）
      displayCooldownTime: 0,
      // 冷却倒计时定时器
      cooldownTimer: null,
      // 当前激活（绘制中）的 ROI 组件 ref 名：'boxRoi' / 'parallelRoi'，null 表示未在绘制
      activeRoi: null,
      // Canvas 尺寸（setupCanvas 时按视频框实际尺寸设置）
      canvasW: '100%',
      canvasH: '100%',
      canvasBoundFlag: false,
      // 当前算法编码（algorithm_code）：用于匹配枚举 AlgorithmSpecificConfig 中的算法专属配置
      currentAlgorithmCode: '',
      // 时间段选择：48 个半小时格（00:00-24:00），true=选中，默认全天；与后端 runTimeList 双向同步
      timeCells: Array.from({ length: 48 }, () => true),
      // 时间轴刷选状态：是否正在拖拽 + 本次刷选的目标状态（true=选中 false=取消）
      timePainting: false,
      timePaintValue: true
    }
  },
  computed: {
    ...mapGetters('algorithm', ['isApplyInCooldown', 'applyCooldownRemaining']),
    // 当前算法的专属配置（来自 enums/algorithmType 的 AlgorithmSpecificConfig），未配置返回 null
    algorithmSpecificConfig() {
      return getAlgorithmSpecificConfig(this.currentAlgorithmCode)
    },
    // 当前算法的 nParam 控件类型：'select' 下拉框 / 'slider' 专用滑块 / 'inputNumber' 数字输入框 / 'default' 默认目标尺寸滑块
    nParamType() {
      const type = this.algorithmSpecificConfig?.nParam?.type
      if (type === 'select' || type === 'slider' || type === 'inputNumber')
        return type
      return 'default'
    },
    // 当前算法的 nParam 是否渲染为下拉框（如人员流量统计的检测方向），否则显示目标尺寸滑块
    nParamIsSelect() {
      return this.nParamType === 'select'
    },
    // 当前算法的 strParam 控件类型：目前仅 'select' 下拉框，未配置返回 null（不渲染）
    strParamType() {
      const type = this.algorithmSpecificConfig?.strParam?.type
      return type === 'select' ? type : null
    },
    // 小时刻度文本（0-24，每 2 小时一个）
    timeLabels() {
      return Array.from({ length: 13 }, (_, i) => i * 2)
    },
    // 已选时间段：连续选中的格子合并为区间 [{ start, end, label }]，start/end 为半小时格序号（end=48 即 24:00）
    selectedRanges() {
      const ranges = []
      let start = -1
      for (let i = 0; i <= this.timeCells.length; i++) {
        const on = i < this.timeCells.length && this.timeCells[i]
        if (on && start < 0) {
          start = i
        } else if (!on && start >= 0) {
          ranges.push({
            start,
            end: i,
            label: `${this.formatCell(start)}-${this.formatCell(i)}`
          })
          start = -1
        }
      }
      return ranges
    },
    // 是否有 ROI 组件处于绘制模式（四边形/平行线/后续新增的 ROI 类型）
    isAnyRoiDrawing() {
      return !!this.activeRoi
    },
    // 保存配置按钮：绘制中/已画未保存时显示，其余时候隐藏
    showSaveConfig() {
      return (
        this.isAnyRoiDrawing ||
        this.algorithmConfig.shapeList.length > 0 ||
        this.algorithmConfig.parallelLineList.length > 0
      )
    },
    // 是否在冷却期
    isInCooldown() {
      return this.isApplyInCooldown
    },
    // 监听 store 中的冷却时间变化
    cooldownEndTime() {
      return this.$store.state.algorithm.applyCooldownEndTime
    }
  },
  watch: {
    // 绘制状态（保存/返回按钮显示中）同步给父组件，用于隐藏"一键应用算法"按钮
    showSaveConfig(val) {
      this.$emit('draw-state-change', val)
    },
    // 监听 sessionId 变化，同步给父组件（用于 DeviceTree 关闭 ffmpeg 进程）
    currentSessionId(val) {
      this.$emit('session-change', val)
    },
    // 当 store 中的冷却时间变化时，同步更新本地倒计时
    cooldownEndTime(newVal) {
      if (newVal > Date.now()) {
        this.displayCooldownTime = Math.ceil((newVal - Date.now()) / 1000)
      } else if (newVal > 0) {
        // 如果冷却时间已过期但 store 中还有值，立即清除
        this.$store.dispatch('algorithm/clearApplyCooldown')
        this.displayCooldownTime = 0
      } else {
        this.displayCooldownTime = 0
      }
    }
  },
  mounted() {
    // 初始化 canvas 尺寸并绑定绘制事件：不依赖视频加载，视频未播放时也可盲绘
    this.setupCanvas()
    // 初始化冷却倒计时
    this.displayCooldownTime = this.applyCooldownRemaining
    // 每秒递减倒计时
    this.cooldownTimer = setInterval(() => {
      if (this.displayCooldownTime > 0) {
        this.displayCooldownTime--
        // 如果倒计时结束，清除 store 中的冷却状态
        if (this.displayCooldownTime === 0) {
          this.$store.dispatch('algorithm/clearApplyCooldown')
        }
      }
    }, 1000)
    // 时间轴刷选：全局监听 mouseup，拖出时间轴后松开也能结束刷选
    document.addEventListener('mouseup', this.endTimePaint)
  },
  beforeDestroy() {
    if (this.cooldownTimer) {
      clearInterval(this.cooldownTimer)
      this.cooldownTimer = null
    }
    document.removeEventListener('mouseup', this.endTimePaint)
  },
  methods: {
    // 初始化 canvas 尺寸并绑定绘制事件（与视频加载无关）
    setupCanvas() {
      const videoBox = this.$refs.videoBox
      const canvas = this.$refs.drawCanvas
      if (!videoBox || !canvas) return
      this.canvasW = videoBox.clientWidth
      this.canvasH = videoBox.clientHeight
      canvas.width = this.canvasW
      canvas.height = this.canvasH
      this.canvasBoundFlag = false
      this.bindCanvasEvents()
      // 设置 canvas 宽高会清空画布，必须重绘，否则先画好的四边形会被抹掉
      this.redrawAll()
    },

    // 视频加载完成后同步 canvas 尺寸（画布区域不变，仅兜底重绘）
    onVideoLoaded() {
      this.setupCanvas()
    },

    // ===== ROI 组件协调 =====

    // 绘制环境：画布尺寸 + 是否有绘制中的 ROI + 画布上下文，传给各 ROI 组件渲染/预览使用
    getDrawEnv() {
      const canvas = this.$refs.drawCanvas
      return {
        canvasW: this.canvasW,
        canvasH: this.canvasH,
        anyDrawing: !!this.activeRoi,
        ctx: canvas ? canvas.getContext('2d') : null
      }
    },

    // 当前激活（绘制中）的 ROI 组件
    getActiveRoi() {
      return this.activeRoi ? this.$refs[this.activeRoi] : null
    },

    // ROI 组件绘制状态变化：记录激活组件，并保证互斥（同一时间只有一种 ROI 在绘制）
    handleRoiStateChange(name, drawing) {
      if (drawing) {
        this.activeRoi = name
        Object.keys(this.$refs).forEach((key) => {
          const comp = this.$refs[key]
          if (key !== name && comp && typeof comp.exitDrawMode === 'function') {
            comp.exitDrawMode()
          }
        })
      } else if (this.activeRoi === name) {
        this.activeRoi = null
      }
    },

    // 重绘所有图形：清空画布后依次调用各 ROI 组件渲染各自图层
    // （新增 ROI 类型时在模板中注册组件即可自动纳入重绘与互斥管理）
    redrawAll() {
      const env = this.getDrawEnv()
      if (!env.ctx) return
      env.ctx.clearRect(0, 0, env.canvasW, env.canvasH)
      this.$refs.boxRoi?.draw(env.ctx, env)
      this.$refs.parallelRoi?.draw(env.ctx, env)
    },

    // 退出所有 ROI 绘制模式（保留草稿；index 页切换设备时调用）
    clearDraw() {
      this.$refs.boxRoi?.exitDrawMode()
      this.$refs.parallelRoi?.exitDrawMode()
      this.redrawAll()
    },

    // 清空所有 ROI 组件的草稿并重绘
    clearDraft() {
      this.$refs.boxRoi?.clearDraft()
      this.$refs.parallelRoi?.clearDraft()
      this.redrawAll()
    },

    // ===== Canvas 事件路由（原始事件转发给当前激活的 ROI 组件）=====

    // canvas 点击事件处理
    handleCanvasClick(e) {
      e.stopPropagation()
      const roi = this.getActiveRoi()
      if (!roi) return
      const coords = getCanvasCoords(this.$refs.drawCanvas, e)
      if (!coords) return
      roi.handleCanvasClick(coords)
    },

    // canvas 鼠标移动事件处理
    handleCanvasMouseMove(e) {
      const roi = this.getActiveRoi()
      if (!roi) return
      const coords = getCanvasCoords(this.$refs.drawCanvas, e)
      if (!coords) return
      roi.handleCanvasMouseMove(coords, this.getDrawEnv())
    },

    // canvas 右键菜单事件处理
    handleCanvasContextMenu(e) {
      e.preventDefault()
      this.getActiveRoi()?.handleCanvasContextMenu()
    },

    // 绑定 canvas 事件
    bindCanvasEvents() {
      const canvas = this.$refs.drawCanvas
      if (!canvas || this.canvasBoundFlag) return
      this.canvasBoundFlag = true

      // 先移除可能存在的旧事件监听器
      canvas.removeEventListener('click', this.handleCanvasClick)
      canvas.removeEventListener('mousemove', this.handleCanvasMouseMove)
      canvas.removeEventListener('contextmenu', this.handleCanvasContextMenu)

      // 使用命名方法绑定事件
      canvas.addEventListener('click', this.handleCanvasClick)
      canvas.addEventListener('mousemove', this.handleCanvasMouseMove)
      canvas.addEventListener('contextmenu', this.handleCanvasContextMenu)
    },

    // ===== 通用工具 =====

    // 统一请求封装：try/catch + message==='success' 判断 + 成功/失败 toast，返回是否成功
    async callWithToast(apiFn, data, successMsg, errorMsg) {
      try {
        const response = await apiFn(data)
        if (response && response.message === 'success') {
          if (successMsg) this.$message?.success(successMsg)
          return true
        }
        this.$message?.error(`${errorMsg}：${response?.message || '未知错误'}`)
        return false
      } catch (error) {
        const body = error?.response?.data
        const detail =
          body?.message ||
          body?.msg ||
          JSON.stringify(body || error?.message || '未知错误')
        console.error(`${errorMsg}:`, error, body)
        this.$message?.error(`${errorMsg}：${detail}`)
        return false
      }
    },

    // 校验设备/算法信息，缺失时提示并返回 false
    ensureDeviceAndAlgorithm() {
      if (this.algorithmConfig.deviceId && this.algorithmConfig.algorithmId) {
        return true
      }
      this.$message?.warning('缺少设备或算法信息')
      return false
    },

    // 配置公共载荷（滑块/开关即时保存用）
    baseConfigPayload() {
      const c = this.algorithmConfig
      const payload = {
        deviceId: c.deviceId,
        algorithmId: c.algorithmId,
        intervalFrame: c.intervalFrame,
        minScore: c.minScore
      }
      // 数值参数：默认字段 nParam，个别算法（如起夜检测的次数限制）后端要求 numberParam
      const nParamKey =
        this.algorithmSpecificConfig?.nParam?.payloadKey || 'nParam'
      payload[nParamKey] = c.nParam
      // 颜色识别参数：后端以 textParam 字符串承载（多选值用 / 拼接，如 "红/黄"）
      if (this.strParamType === 'select') {
        payload.textParam = (c.strParam || []).join('/')
      }
      return payload
    },

    // 构建 textParam：颜色识别算法为颜色字符串（如 "红/黄"）；
    // 其余算法为绘制数据 JSON（lineList/shapeList/parallelLineList 透传）
    buildTextParam(drawingData) {
      if (this.strParamType === 'select') {
        return (this.algorithmConfig.strParam || []).join('/')
      }
      return JSON.stringify(drawingData)
    },

    // 初始化数据：重置配置状态为初始值
    async handleInitData() {
      const payload = {
        deviceId: this.algorithmConfig.deviceId,
        algorithmId: this.algorithmConfig.algorithmId,
        intervalFrame: 0,
        minScore: 50,
        runTimeList: [{ start: '00:00:00', end: '23:59:59' }],
        init: true
      }
      console.log('[DEBUG] handleInitData payload:', JSON.stringify(payload))
      const ok = await this.callWithToast(
        ApiAlgorithmConfigAdd,
        payload,
        '配置初始化完成',
        '配置初始化失败'
      )
      if (ok) {
        // 重新加载配置列表
        this.$emit('config-saved')
      }
    },

    // 算法应用开关：开启调 enable、关闭调 disable；点击后 20s 内禁止再次点击
    // 冷却时间戳存 store（vuex-persistedstate 持久化），刷新浏览器后锁定状态不丢失
    async handleAlgorithmApplySwitchChange(val) {
      // 双重保险：冷却期内拒绝操作并把开关还原
      if (this.isInCooldown) {
        this.algorithmApplySwitch = !val
        this.$message?.warning(
          `冷却中，请 ${this.displayCooldownTime}s 后再操作`
        )
        return
      }
      if (!this.ensureDeviceAndAlgorithm()) {
        this.algorithmApplySwitch = !val
        return
      }

      // 启动 20 秒冷却期（与一键应用按钮共享）
      this.$store.dispatch('algorithm/startApplyCooldown', SWITCH_LOCK_SECONDS)
      this.displayCooldownTime = SWITCH_LOCK_SECONDS

      const payload = {
        deviceId: this.algorithmConfig.deviceId,
        algorithmIds: [this.algorithmConfig.algorithmId]
      }
      const apiFn = val ? ApiAlgorithmEnable : ApiAlgorithmDisable
      const ok = await this.callWithToast(
        apiFn,
        payload,
        val ? '算法已开启' : '算法已关闭',
        val ? '算法开启失败' : '算法关闭失败'
      )
      if (!ok) {
        // 失败：还原开关状态，但保持锁定20秒
        this.algorithmApplySwitch = !val
      }
    },

    // 即时保存当前算法配置（拖动置信度/间隔时间滑块后立即保存，拉到哪个位置就调一次 add 接口）
    async saveConfigChange(extraPayload = null) {
      if (!this.algorithmConfig.deviceId || !this.algorithmConfig.algorithmId) {
        return
      }
      const payload = extraPayload
        ? { ...this.baseConfigPayload(), ...extraPayload }
        : this.baseConfigPayload()
      await this.callWithToast(
        ApiAlgorithmConfigAdd,
        payload,
        '配置已保存',
        '配置保存失败'
      )
    },

    // ===== 时间段选择（与后端 runTimeList 双向同步）=====

    // 半小时格序号 → 时间文本（48 → 24:00），用于 chip 显示 label
    formatCell(index) {
      const minutes = index * 30
      if (minutes >= 1440) return '24:00'
      const h = Math.floor(minutes / 60)
      const m = minutes % 60
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    },

    // 半小时格序号 → "HH:MM:SS" 格式（后端 runTimeList 载荷，00:00:00 - 23:59:59）
    // index=48 即 24:00 边界 → 回退为 23:59:59（后端严格校验拒绝 24:xx:xx）
    formatCellSeconds(index) {
      if (index >= 48) return '23:59:59'
      const minutes = index * 30
      const h = Math.floor(minutes / 60)
      const m = minutes % 60
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
    },

    // 格子悬浮提示：该格代表的半小时区间
    getCellTitle(index) {
      return `${this.formatCell(index)} - ${this.formatCell(index + 1)}`
    },

    // 按下格子：开始刷选，本次拖拽统一刷成按下格子的新状态（选中或取消）
    handleCellMouseDown(index) {
      if (this.firstLoad) return
      this.timePainting = true
      this.timePaintValue = !this.timeCells[index]
      this.$set(this.timeCells, index, this.timePaintValue)
    },

    // 拖拽经过的格子：统一刷成按下时确定的目标状态
    handleCellEnter(index) {
      if (!this.timePainting || this.firstLoad) return
      if (this.timeCells[index] !== this.timePaintValue) {
        this.$set(this.timeCells, index, this.timePaintValue)
      }
    },

    // 全局 mouseup：结束刷选（拖出时间轴后松开也能正常结束）
    // 无论单击还是拖拽连选，最终只在 mouseup 时触发一次保存
    endTimePaint() {
      if (this.timePainting) {
        this.timePainting = false
        this.saveTimeConfig()
      } else {
        this.timePainting = false
      }
    },

    // 删除一个已选时间段：取消该区间内的所有格子
    async removeTimeRange(range) {
      if (this.firstLoad) return
      for (let i = range.start; i < range.end; i++) {
        this.$set(this.timeCells, i, false)
      }
      await this.saveTimeConfig()
    },

    // 快捷操作：全天（全 true）/ 清空（全 false，发空数组给后端）
    async selectAllTimeRanges() {
      if (this.firstLoad) return
      this.timeCells = this.timeCells.map(() => true)
      await this.saveTimeConfig()
    },
    async clearTimeRanges() {
      if (this.firstLoad) return
      // 全 false → buildRunTimeList() 产出 []，由后端决定该空数组的语义（清空字段 / 不限时段）
      this.timeCells = this.timeCells.map(() => false)
      await this.saveTimeConfig()
    },

    // 时间段变更专用保存：只在时间轴相关操作时调用，显式附带 runTimeList
    saveTimeConfig() {
      const rtl = this.buildRunTimeList()
      console.log('[DEBUG] saveTimeConfig runTimeList:', JSON.stringify(rtl))
      this.saveConfigChange({ runTimeList: rtl })
    },

    // 前端已选区间 → 后端 runTimeList 载荷
    // selectedRanges 每段 { start, end, label }，start/end 是半小时格索引
    buildRunTimeList() {
      return this.selectedRanges.map((range) => ({
        start: this.formatCellSeconds(range.start),
        end: this.formatCellSeconds(range.end)
      }))
    },
    applyRunTimeList(runTimeList) {
      if (
        runTimeList == null ||
        !Array.isArray(runTimeList) ||
        runTimeList.length === 0
      ) {
        this.timeCells = Array.from({ length: 48 }, () => false)
        return
      }
      // 精确回显：先全 false，再把每段 [start, end) 内的格子置 true
      // start 向下取整（时间落在哪个格子区间内），end 向上取整（覆盖到哪个格子为止）
      const cells = Array.from({ length: 48 }, () => false)
      runTimeList.forEach((item) => {
        const sIdx = this.timeStrToCellIndex(item.start)
        const eIdx = this.timeStrToCellIndexCeil(item.end)
        if (sIdx < 0 || eIdx < 0 || sIdx >= eIdx) return
        for (let i = sIdx; i < eIdx && i < 48; i++) {
          cells[i] = true
        }
      })
      this.timeCells = cells
    },

    // "HH:MM:SS" / "HH:MM" → 半小时格索引（向下取整），非法值返回 -1
    // 例: 04:29:59 → 8, 04:30:00 → 9
    timeStrToCellIndex(timeStr) {
      if (!timeStr || typeof timeStr !== 'string') return -1
      const parts = timeStr.split(':').map((v) => parseInt(v, 10))
      if (parts.length < 2 || parts.some((v) => isNaN(v))) return -1
      const [h, m] = parts
      const totalMinutes = h * 60 + m
      if (totalMinutes < 0 || totalMinutes > 1440) return -1
      return Math.floor(totalMinutes / 30)
    },

    // end 时间专用 → 半小时格索引（向上取整，最小覆盖到该时间所在格子之后）
    // 例: 04:30:00 → 9, 04:31:00 → 10, 23:59:59 → 48（全天末尾）
    timeStrToCellIndexCeil(timeStr) {
      if (!timeStr || typeof timeStr !== 'string') return -1
      const parts = timeStr.split(':').map((v) => parseInt(v, 10))
      if (parts.length < 2 || parts.some((v) => isNaN(v))) return -1
      const [h, m, s = 0] = parts
      const totalSeconds = h * 3600 + m * 60 + s
      if (totalSeconds < 0 || totalSeconds > 86400) return -1
      // 23:59:30 之后都算全天末尾（48）
      if (totalSeconds >= 86370) return 48
      // 24:00:00 边界
      if (totalSeconds >= 86400) return 48
      return Math.ceil(totalSeconds / 1800) // 1800 = 30分钟秒数
    },

    // ===== 删除已保存的预存草稿（status=1）=====
    // 四边形和平行线存在同一个草稿对象里，delete-draft 按对象删除会把两者一起删掉。
    // 部分删除流程：先 delete-draft 删掉整条草稿，再按 saveAlgorithmConfig 相同的载荷结构
    // （不带 id，走新增路径）把要保留的部分重新存一份，避免后端按 id 更新时丢 textParam/line

    // 从预存草稿 textParam 解析 JSON 对象（颜色字符串或解析失败返回空对象）
    parsePresetTextParam() {
      const raw = this.presetConfig?.textParam
      // 颜色识别算法为颜色字符串（如 "红/黄"），直接返回空对象
      if (this.strParamType === 'select') return {}
      if (!raw || !String(raw).trim().startsWith('{')) return {}
      try {
        return JSON.parse(raw) || {}
      } catch (error) {
        console.error('解析预存草稿 textParam 失败:', error)
        return {}
      }
    },

    // 删除整条预存草稿对象（delete-draft 按 id 删除，静默执行，结果由外层统一提示）
    async deletePresetDraftObject() {
      try {
        const res = await ApiAlgorithmConfigDeleteDraft([
          {
            id: this.presetConfig.id,
            deviceId: this.algorithmConfig.deviceId
          }
        ])
        return res && res.message === 'success'
      } catch (error) {
        console.error('删除草稿失败:', error)
        return false
      }
    },

    // 部分删除预存草稿：确认 → delete-draft 删整条 → 有保留数据时重新 save-draft 入库
    confirmAndRebuildPresetDraft(
      confirmMsg,
      keptPayload,
      successMsg,
      errorMsg,
      clearLocal
    ) {
      this.$confirm(confirmMsg, '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
        .then(async () => {
          const deleted = await this.deletePresetDraftObject()
          if (!deleted) {
            this.$message?.error(errorMsg)
            return
          }
          // 草稿里没有需要保留的数据时，删除整条即可，不再存空草稿
          if (!keptPayload) {
            if (clearLocal) clearLocal()
            this.presetRoiList = []
            this.presetParallelLineList = []
            this.presetConfig = null
            this.redrawAll()
            this.$emit('config-saved')
            return
          }
          const ok = await this.callWithToast(
            ApiAlgorithmConfigSaveDraft,
            [keptPayload],
            successMsg,
            errorMsg
          )
          if (ok) {
            if (clearLocal) clearLocal()
            this.redrawAll()
            this.$emit('config-saved')
          }
        })
        .catch(() => {
          // 用户点击取消，只关闭弹窗
        })
    },

    // 删除已保存的四边形：整条草稿删除后，把已保存的平行线重新存一份
    handleDeletePresetRoi() {
      if (!this.presetConfig?.id) return
      // 预存平行线组（含 textParam/line1/line 多来源解析），无有效数据时不重建草稿
      const keptGroups = this.parseParallelLineList(this.presetConfig)
      const keptPayload = keptGroups.length
        ? {
            ...this.baseConfigPayload(),
            roiListOverridden: true,
            roiList: [], // 四边形清空
            status: 1, // 1=仅入库没应用算法
            line: this.presetConfig.line || {
              start: { x: 0, y: 0 },
              end: { x: 0, y: 0 }
            },
            textParam: this.buildTextParam({
              lineList: [],
              shapeList: [],
              parallelLineList: keptGroups
            })
          }
        : null
      this.confirmAndRebuildPresetDraft(
        '确认删除已保存的四边形吗？',
        keptPayload,
        '已删除保存的四边形',
        '删除保存的四边形失败',
        () => {
          this.presetRoiList = []
        }
      )
    },

    // 删除已保存的平行线：整条草稿删除后，把已保存的四边形重新存一份
    handleDeletePresetParallelLine() {
      if (!this.presetConfig?.id) return
      const keptRoiList = this.presetConfig.roiList || []
      const textParamObj = this.parsePresetTextParam()
      const keptPayload = keptRoiList.length
        ? {
            ...this.baseConfigPayload(),
            roiListOverridden: true,
            roiList: keptRoiList, // 四边形原样保留
            status: 1, // 1=仅入库没应用算法
            // 零值兜底表示无平行线（与保存时未画平行线的处理一致）
            line: { start: { x: 0, y: 0 }, end: { x: 0, y: 0 } },
            textParam: this.buildTextParam({
              lineList: [],
              shapeList: textParamObj.shapeList || keptRoiList,
              parallelLineList: []
            })
          }
        : null
      this.confirmAndRebuildPresetDraft(
        '确认删除已保存的平行线吗？',
        keptPayload,
        '已删除保存的平行线',
        '删除保存的平行线失败',
        () => {
          this.presetParallelLineList = []
        }
      )
    },

    // 返回：绘制中放弃本次绘制，清掉草稿退出绘制状态并重新拉取配置
    handleBack() {
      this.clearDraw()
      this.clearDraft()
      // 重新拉取配置列表，预存点位等显示一并恢复
      this.$emit('config-saved')
    },

    // 删除全部算法：删除该设备 status=0 已应用的算法配置（四边形 + 平行线一并删除）
    handleClearAlgorithmCoords() {
      this.$confirm('确认删除当前算法吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'success'
      })
        .then(async () => {
          const ok = await this.callWithToast(
            ApiDeleteAlgorithmConfig,
            {
              algorithmId: this.algorithmConfig.algorithmId,
              deviceId: this.algorithmConfig.deviceId
            },
            '算法坐标已清空',
            '清空算法坐标失败'
          )
          if (ok) {
            // 只清除本地 status=0 渲染层（蓝色默认ROI + 实线平行线），status=1 预存点位不动
            this.algorithmConfig.defaultRoiList = []
            this.algorithmConfig.defaultParallelLineList = []
            this.redrawAll()
            // 重新拉取配置列表，按后端真实数据刷新"删除全部算法"按钮显隐
            this.$emit('config-saved')
          }
        })
        .catch(() => {
          // 用户点击取消，只关闭弹窗
        })
    },

    // 保存配置：将本次绘制的点位作为 status=1 预存入库
    async saveAlgorithmConfig() {
      if (!this.ensureDeviceAndAlgorithm()) return

      // 四边形和平行线存在同一个预存草稿对象（status=1）里，本次只重绘其中一种时，
      // 另一种未重绘的数据必须从预存草稿带回来一起保存，否则会被空数据覆盖而丢失
      const hasNewShape = this.algorithmConfig.shapeList.length > 0
      const hasNewParallel = this.algorithmConfig.parallelLineList.length > 0
      const presetRoiList = this.presetConfig?.roiList || []
      const presetParallelGroups = this.presetConfig
        ? this.parseParallelLineList(this.presetConfig)
        : []

      // 区域：本次画了用新数据（像素坐标转为 0~1000 整数比例值传参）；
      // 未重绘时保留预存草稿里已保存的区域（后端已是相对坐标，原样透传）
      const roiList = hasNewShape
        ? this.algorithmConfig.shapeList.map((shape) => ({
            ...shape,
            points: (shape.points || []).map((p) =>
              pointToRel(p, this.canvasW, this.canvasH)
            )
          }))
        : presetRoiList

      // 平行线组（textParam 透传）：本次画了用新数据（像素转 0~1000 千分位，与 roiList 格式统一）；
      // 未重绘时保留预存草稿里的平行线组（后端已是相对坐标，原样透传）
      const parallelLineList = hasNewParallel
        ? this.algorithmConfig.parallelLineList.map((group) => ({
            ...group,
            points: (group.points || []).map((p) =>
              pointToRel(p, this.canvasW, this.canvasH)
            )
          }))
        : presetParallelGroups

      // 平行线 line 字段：本次新绘制→像素转相对坐标；
      // 未重绘但预存草稿有平行线→沿用预存 line 字段；都没有→零值兜底表示无平行线
      let line
      if (hasNewParallel) {
        const pxPoints = this.algorithmConfig.parallelLineList[0]?.points || []
        const lineStartPx = pxPoints[0] || { x: 0, y: 0 }
        const lineEndPx = pxPoints[1] || { x: 0, y: 0 }
        line = {
          start: pointToRel(lineStartPx, this.canvasW, this.canvasH),
          end: pointToRel(lineEndPx, this.canvasW, this.canvasH)
        }
      } else if (
        presetParallelGroups.length &&
        this.presetConfig?.line?.start &&
        this.presetConfig?.line?.end
      ) {
        line = this.presetConfig.line
      } else {
        line = { start: { x: 0, y: 0 }, end: { x: 0, y: 0 } }
      }

      const data = {
        ...this.baseConfigPayload(),
        roiListOverridden: true,
        // 只带本次绘制的四边形（或预存草稿保留的），不拷贝 status=0 的 roiList（查看预存点位时不关联蓝框点位）
        roiList,
        status: 1, // 1=仅入库没应用算法，0=已应用算法
        line,
        runTimeList: this.buildRunTimeList(),
        textParam: this.buildTextParam({
          lineList: this.algorithmConfig.lineList,
          shapeList: roiList,
          parallelLineList
        })
      }
      const ok = await this.callWithToast(
        ApiAlgorithmConfigSaveDraft,
        [data],
        '配置保存成功',
        '配置保存失败'
      )
      if (!ok) return

      // 保存后清除本地草稿并重新拉取配置，否则草稿和已保存的图形会叠成两套
      this.clearDraft()
      this.$emit('config-saved')
    },

    // 解析绘制坐标数据（textParam 为颜色字符串如 "红/黄" 时不是绘制数据，直接返回空）
    parseDrawingData(textParam, fieldName) {
      if (!textParam || !String(textParam).trim().startsWith('{')) return []
      try {
        const drawingData = JSON.parse(textParam)
        return drawingData[fieldName] || []
      } catch (error) {
        console.error('解析绘制坐标失败:', error)
        return []
      }
    },

    // 解析后端配置里的平行线组点位：textParam 优先，无则回退 line1（绝对坐标）/ line（相对坐标）字段
    parseParallelLineList(config) {
      // 两点重合（含只画四边形保存时的 0,0 零值兜底）无法构成平行线组，视为无平行线
      const isValidGroup = (points) =>
        Array.isArray(points) &&
        points.length >= 2 &&
        !(points[0].x === points[1].x && points[0].y === points[1].y)
      const fromTextParam = this.parseDrawingData(
        config.textParam,
        'parallelLineList'
      ).filter((group) => isValidGroup(group?.points))
      if (fromTextParam.length) return fromTextParam
      if (
        config.line1?.start &&
        config.line1?.end &&
        isValidGroup([config.line1.start, config.line1.end])
      ) {
        return [{ points: [config.line1.start, config.line1.end] }]
      }
      if (
        config.line?.start &&
        config.line?.end &&
        isValidGroup([config.line.start, config.line.end])
      ) {
        // 相对坐标（千分位整数 163 或小数 0.163 均归一为 0~1），redrawAll 渲染时经 normalizePoints 转像素
        const toRel = (p) =>
          p.x > 1 || p.y > 1 ? { x: p.x / 1000, y: p.y / 1000 } : p
        return [{ points: [toRel(config.line.start), toRel(config.line.end)] }]
      }
      return []
    },

    // 加载算法配置
    loadAlgorithmConfig(
      config,
      algorithmInfo,
      deviceSn,
      presetRoiList = [],
      presetConfig = null
    ) {
      // 记录当前算法编码：匹配枚举中的算法专属配置（如人员流量统计的 nParam 下拉框）
      this.currentAlgorithmCode = algorithmInfo?.algorithm_code || ''
      // 预存点位：status=1 配置的 roiList
      this.presetRoiList = presetRoiList
      // 预存平行线组：status=1 配置的 line 坐标（虚线渲染）
      this.presetParallelLineList = presetConfig
        ? this.parseParallelLineList(presetConfig)
        : []
      // status=0 配置的 id（"清空算法坐标"删除点位时传给后端）
      this.defaultConfigId = config?.id || null
      // status=1 配置对象
      this.presetConfig = presetConfig

      // 如果没有算法信息，重置为默认配置
      if (!algorithmInfo) {
        this.algorithmApplySwitch = false
        this.presetRoiList = []
        this.presetParallelLineList = []
        this.algorithmConfig = {
          ...this.algorithmConfig,
          deviceId: null,
          algorithmId: null,
          enabled: false,
          intervalFrame: 0,
          minScore: 50,
          lineList: [],
          shapeList: [],
          parallelLineList: [],
          defaultRoiList: [],
          defaultParallelLineList: [],
          nParam: 50,
          strParam: null
        }
        this.defaultConfigId = null
        this.presetConfig = null
        // 时间段回显：无算法信息时重置为默认全天
        this.applyRunTimeList(null)
        this.clearDraft()
        this.$nextTick(() => this.redrawAll())
        return
      }

      // 优先读取 status=0 配置，没有时回退 status=1 预存对象，都没有则用默认值
      const source = config || presetConfig || {}
      this.algorithmConfig = {
        ...this.algorithmConfig,
        deviceId: config?.deviceId || deviceSn,
        algorithmId: config?.algorithmId || algorithmInfo.id,
        enabled: source.enabled === true,
        intervalFrame: source.interval || 0,
        minScore: source.minScore || 50,
        // 默认只显示蓝色框（status=0 的 roiList），不显示绿色框；绿色仅在本次新绘制时出现
        lineList: config
          ? this.parseDrawingData(config.textParam, 'lineList')
          : [],
        // 草稿：始终从空开始，已保存的按 status=0（实线）/status=1（虚线）单独渲染
        parallelLineList: [],
        shapeList: [],
        // 蓝色默认ROI固定为 status=0 配置对象的 roiList，不随用户绘制变化（固定死）
        defaultRoiList: config?.roiList || [],
        // status=0 配置对象的 line 坐标（实线渲染，算法正在使用）
        defaultParallelLineList: config
          ? this.parseParallelLineList(config)
          : []
      }
      // nParam 按算法差异化回显（载荷字段默认 nParam，起夜检测等为 numberParam）：
      // 下拉框型校验有效性后用枚举默认值兜底；
      // 专用滑块（如通道占用比例 0-100）按配置的 min 判断；数字输入框（如报警人数）校验 min/max 区间；
      // 默认目标尺寸滑块 < 50 时重置
      const nParamCfg = this.algorithmSpecificConfig?.nParam
      const nParamKey = nParamCfg?.payloadKey || 'nParam'
      if (nParamCfg?.type === 'select') {
        const saved = source[nParamKey]
        const isValid = nParamCfg.options.some((opt) => opt.value === saved)
        this.algorithmConfig.nParam = isValid ? saved : nParamCfg.defaultValue
      } else if (nParamCfg?.type === 'slider') {
        const saved = source[nParamKey]
        const min = nParamCfg.min ?? 50
        this.algorithmConfig.nParam =
          saved != null && saved >= min ? saved : nParamCfg.defaultValue
      } else if (nParamCfg?.type === 'inputNumber') {
        const saved = source[nParamKey]
        const isValid =
          saved != null && saved >= nParamCfg.min && saved <= nParamCfg.max
        this.algorithmConfig.nParam = isValid ? saved : nParamCfg.defaultValue
      } else if (this.algorithmConfig.nParam < 50) {
        this.algorithmConfig.nParam = 50
      }
      // 颜色识别回显：后端在 textParam 存颜色字符串（如 "红/黄"），按 / 拆分后逐项校验，
      // 有效值回显，无效时用枚举默认值兜底；算法未配置该控件则置空
      const strParamCfg = this.algorithmSpecificConfig?.strParam
      if (strParamCfg?.type === 'select') {
        const savedList = String(source.textParam || '')
          .split('/')
          .map((v) => v.trim())
          .filter((v) => strParamCfg.options.some((opt) => opt.value === v))
        if (strParamCfg.multiple) {
          this.algorithmConfig.strParam = savedList.length
            ? savedList
            : strParamCfg.defaultValue
        } else {
          this.algorithmConfig.strParam =
            savedList[0] || strParamCfg.defaultValue
        }
      } else {
        this.algorithmConfig.strParam = null
      }
      // 开关状态读取 list 数据：enabled: true 开启，反之关闭
      this.algorithmApplySwitch = this.algorithmConfig.enabled

      // 时间段回显：优先 status=0 配置的 runTimeList，没有则回退 status=1 预存对象，都没有默认全天
      this.applyRunTimeList(source.runTimeList)

      // 清空各 ROI 组件的本地草稿（组件通过 draft-change 事件同步回 algorithmConfig）
      this.clearDraft()
      this.$nextTick(() => this.redrawAll())
    }
  }
}
</script>

<style scoped lang="scss">
.video-algorithm {
  background-color: #000;
  color: #fff;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
}

.main-content {
  padding: 10px;
  display: flex;
  gap: 20px;
}

.video-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 10px;
  .operation {
    display: flex;
    gap: 20px;
    .right {
      flex: none;
      width: 100%;
      max-width: 960px;
      display: flex;
      flex-direction: column;
      gap: 20px;
      margin-bottom: 60px;
    }
    @media screen and (max-width: 1599px) {
      .right {
        margin-bottom: 60px;
      }
      .flex {
        flex-direction: column !important;
      }
    }
  }
}

.video-wrapper {
  flex: none;
  position: relative;
}

.video-box {
  width: 100%;
  max-width: 960px;
  max-height: 540px;
  aspect-ratio: 16 / 9;
  background: linear-gradient(180deg, #1a1a2e 0%, #0d0d1a 50%, #363636 100%);
  border-radius: 4px;
  position: relative;
  overflow: hidden;

  video {
    object-fit: cover;
    width: 100%;
    height: 100%;
  }
}

.loading-overlay {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
}

.loading-content {
  text-align: center;
}

.loading-text {
  color: #fff;
  font-size: 18px;
  font-weight: bold;
  text-shadow: 1px 1px 2px rgba(0, 0, 0, 0.8);
}

.bottom-controls {
  align-items: center;
}

.line-controls {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 5px;
}

.control-item {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #fff;
  font-size: 14px;
  margin-top: 20px;
}

.icon-btn {
  background: transparent;
  border: 1px solid #666;
  border-radius: 3px;
  cursor: pointer;
  padding: 2px 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    border-color 0.2s,
    opacity 0.2s;

  &:hover {
    border-color: #999;
  }

  &.active {
    border-color: #4a90d9;
    opacity: 0.8;
  }

  &.disabled,
  &:disabled {
    border-color: #444;
    cursor: not-allowed;
    opacity: 0.4;
    pointer-events: none;

    svg {
      opacity: 0.4;
    }
  }
}

.draw-canvas {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  z-index: 5;
  cursor: default;
  pointer-events: none;

  &.draw-active {
    pointer-events: auto;
    z-index: 9999999;
    cursor: crosshair;
  }
}

.draw-controls {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 260px;
}
.right-controls {
  flex: 1;
}
.slider-container {
  width: 100%;
  display: flex;
  padding-right: 20px;
  flex-direction: column;
  gap: 15px;
}

.item-text {
  color: #fff;
  font-size: 15px;
  white-space: nowrap;
  min-width: 85px;
}

.switch-label {
  display: flex;
  > small {
    display: inline-block;
    line-height: 20px;
  }
  gap: 8px;
  cursor: pointer;
  font-size: 15px;
  color: #fff;
}

::v-deep.slider-item {
  overflow: inherit;
  .el-slider {
    flex: 1;
    ::v-deep .el-slider__button-wrapper {
      cursor: pointer;
    }
    .el-slider__input {
      width: 40px;
    }
    .el-slider__runway.show-input {
      margin-right: 70px;
      width: auto;
    }
    .el-input-number--small {
      .el-input__inner {
        width: 60px;
      }
    }
  }
}

.hide-progress::-webkit-media-controls-timeline,
.hide-progress::-webkit-media-controls-playback-rate,
.hide-progress::-webkit-media-controls-toggle-closed-captions-button,
.hide-progress::-webkit-media-controls-picture-in-picture-button,
.hide-progress::-webkit-media-controls-overflow-button,
.hide-progress::-webkit-media-controls-fullscreen-button {
  display: none !important;
}

::v-deep .el-input-number__increase,
::v-deep .el-input-number__decrease {
  display: none !important;
}

::v-deep .el-popper.is-dark {
  overflow-y: hidden !important;
  max-width: 100%;
}

::v-deep .el-select {
  .el-input__inner {
    background-color: rgba(255, 255, 255, 0.1);
    border-color: #666;
    color: #fff;
    padding: 0px !important;
    &:hover {
      border-color: #999;
    }
    &::placeholder {
      color: #999;
    }
  }
}
::v-deep .el-select-dropdown {
  background-color: #2a2a2a;
  border-color: #666;
  .el-select-dropdown__item {
    color: #fff;
    &:hover {
      background-color: rgba(74, 144, 217, 0.2);
    }
    &.selected {
      color: #4a90d9;
      background-color: rgba(74, 144, 217, 0.1);
    }
  }
}
// nParam 下拉框（人员流量统计检测方向）：宽度固定，覆盖上方 .el-select 的 padding:0，给文字留边距
::v-deep .n-param-select {
  width: 200px;
  flex: none;
  .el-input__inner {
    padding: 0 10px !important;
  }
}
// nParam 数字输入框（夜间频繁起夜检测报警人数）：宽度固定 + 暗色主题
::v-deep .n-param-input-number {
  width: 150px;
  flex: none;
  .el-input__inner {
    background-color: rgba(255, 255, 255, 0.1);
    border-color: #666;
    color: #fff;
    padding: 0 10px !important;
    &:hover {
      border-color: #999;
    }
  }
  // 恢复 +/- 步进按钮（上方全局规则隐藏了所有 el-input-number 的步进按钮）
  .el-input-number__increase,
  .el-input-number__decrease {
    display: block !important;
    background-color: rgba(255, 255, 255, 0.1);
    color: #fff;
    border-color: #666;
    &:hover {
      color: #4a90d9;
    }
  }
}
// 时间段选择：48 个半小时格时间轴
.time-range-item {
  display: flex;
  align-items: flex-start;
  flex-direction: column;
  gap: 15px;
  margin-bottom: 30px;
}

.time-range-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
}

.strip-cells {
  display: grid;
  grid-template-columns: repeat(48, 1fr);
  grid-auto-rows: 18px;
  gap: 1px;
  user-select: none;

  &.is-disabled {
    opacity: 0.4;
    pointer-events: none;
  }
}

.strip-cell {
  background-color: rgba(255, 255, 255, 0.12);
  border-radius: 2px;
  cursor: pointer;
  transition: background-color 0.15s;

  &:hover {
    background-color: rgba(255, 255, 255, 0.3);
  }

  &.selected {
    background-color: #4a90d9;

    &:hover {
      background-color: #6aa5e0;
    }
  }
}

.strip-labels {
  position: relative;
  height: 14px;
}

.strip-label {
  position: absolute;
  top: 0;
  transform: translateX(-50%);
  font-size: 11px;
  line-height: 14px;
  color: #999;
}

.range-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.range-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 8px;
  font-size: 12px;
  color: #9cc3ee;
  background-color: rgba(74, 144, 217, 0.15);
  border: 1px solid rgba(74, 144, 217, 0.45);
  border-radius: 3px;
}

.chip-close {
  cursor: pointer;
  font-size: 12px;

  &:hover {
    color: #fff;
  }
}

.chips-empty {
  font-size: 12px;
  color: #999;
}

.chip-actions {
  margin-left: auto;
  display: inline-flex;
  gap: 10px;
}

.strip-action {
  padding: 0;
  background: transparent;
  border: none;
  font-size: 12px;
  color: #4a90d9;
  cursor: pointer;

  &:hover {
    color: #6aa5e0;
  }

  &:disabled {
    color: #666;
    cursor: not-allowed;
  }
}

@media screen and (max-width: 1599px) {
  .draw-controls {
    flex-direction: row;
    justify-content: space-between;
    margin-bottom: 50px;

    width: 100%;
  }
}
::v-deep .el-select-dropdown__item {
  font-weight: bold !important;
}
</style>
