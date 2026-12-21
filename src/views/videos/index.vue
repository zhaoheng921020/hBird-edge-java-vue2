<template>
  <div class="video-page">
    <!-- 左侧设备列表 -->
    <DeviceTree
      ref="deviceTree"
      :devices="cameraList"
      :show-width="isListShow"
      :current-session-id="currentSessionId"
      @select="selectCamera"
      @stop-heartbeat="handleStopHeartbeat"
    />

    <!-- 侧边栏切换按钮 -->
    <span
      :class="{
        isList: true,
        'el-icon-d-arrow-right': !isListShow,
        'el-icon-d-arrow-left': isListShow
      }"
      @click="toggleSidebar"
    ></span>

    <!-- 右侧视频区域 -->
    <div class="main-content flex">
      <!-- 单路视频播放区（全页仅播放一路视频） -->
      <div class="video-single">
        <div
          ref="singleVideoContainer"
          :class="{
            'video-item-single': true,
            active: !!currentVideo.device,
            empty: !currentVideo.device
          }"
          @wheel.prevent="handleSingleWheel"
          @mousedown="handleSingleMouseDown"
          @mousemove="handleSingleMouseMove"
          @mouseup="handleSingleMouseUp"
          @mouseleave="handleSingleMouseUp"
          @click="handleVideoClick"
        >
          <video
            ref="videoSingle"
            class="video-player hide-controls"
            :style="{
              display:
                currentVideo.device || isVideoLoading()
                  ? 'block'
                  : 'none',
              transform: getSingleVideoTransform()
            }"
            muted
            playsinline
            webkit-playsinline
          ></video>
          <!-- 加载状态遮罩 -->
          <div
            v-if="isVideoLoading() || isSwitchingVideo"
            class="warmup-overlay"
          >
            <div class="warmup-content">
              <i class="el-icon-loading"></i>
              <div class="warmup-text">正在加载视频...</div>
            </div>
          </div>
          <!-- 空提示 -->
          <div v-if="!currentVideo.device" class="empty-slot">
            <i class="el-icon-video-camera-solid"></i>
            <span>请选择视频</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ApiCameraDevicesList, ApiStartVideoStream } from '@/api/equipment'
import { VideoState, VideoConfig } from '@/utils/video-constants'
import videoStreamCore from '@/mixins/videoStreamCore'
import WhepPlayer from '@/utils/whep'
import DeviceTree from '@/views/algorithm/components/DeviceTree.vue'

export default {
  name: 'Videos',
  components: {
    DeviceTree
  },
  mixins: [videoStreamCore],
  data() {
    return {
      cameraList: [],
      isListShow: true,
      // 当前播放的单路视频（全页仅此一路流，device 存在即代表有流）
      currentVideo: this.createEmptyVideo(),
      // 心跳进行中标记（防止并发心跳）
      heartbeatInProgress: false,
      // 续约失败计数
      renewFailCount: 0,
      // 编解码器不支持的设备列表（跳过心跳重试）
      unsupportedCodecDevices: new Set(),
      // 视频缩放状态
      singleZoom: {
        scale: 1,
        panX: 0,
        panY: 0,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0
      },
      // 视频切换状态
      isSwitchingVideo: false,
      // 页面可见性监听标记
      visibilityListenerAdded: false,
      // 视频信息通知实例（防止重复叠加）
      videoInfoNotify: null
    }
  },
  computed: {
    // 当前播放视频的信息（无播放设备时为 null）
    currentStreamInfo() {
      if (!this.currentVideo.device) return null
      const stream = this.buildStream(this.currentVideo.device)
      return {
        deviceName: this.currentVideo.device.device_name || '-',
        deviceSn: this.currentVideo.device.device_sn || '-',
        rtspUrl: stream.rtspUrl || '-',
        hlsUrl: this.currentVideo.currentHlsUrl || '-'
      }
    }
  },
  mounted() {
    this.getAlgorithmTree()
    this.startHeartbeat()
    this.$emit('toggleSidebar', this.isListShow)
    // 添加页面可见性监听
    this.addVisibilityListener()
  },
  beforeDestroy() {
    this.clearHeartbeat()
    this.stopVideo()
    // 移除页面可见性监听
    this.removeVisibilityListener()
  },

  methods: {
    // 停止视频心跳（关闭ffmpeg进程前调用，防止心跳再次唤醒）
    handleStopHeartbeat() {
      this.clearHeartbeat()
    },
    // ========== 初始化方法 ==========
    // 创建单路视频的初始状态对象
    createEmptyVideo() {
      return {
        device: null,
        player: null,
        streamParams: null,
        state: VideoState.IDLE,
        currentHlsUrl: '',
        currentWhepUrl: '', // 当前 WHEP 低延迟播放地址（可能为空）
        sessionId: '', // 当前视频会话ID
        lastPlayAttemptTime: 0,
        fatalReconnectCount: 0
      }
    },

    // ========== 工具方法 ==========
    buildStream(device) {
      const deviceUrl = this.getRtspUrlFromDevice(device)
      let channel = '1'
      try {
        if (deviceUrl && deviceUrl.includes('channel')) {
          const channelPart = deviceUrl.split('channel')[1]
          const channelValue = channelPart.split('&')[0].split('=')[1]
          channel = channelValue
        }
      } catch (error) {
        console.error('[buildStream] 解析 channel 失败:', error)
      }

      return {
        profile: 'main',
        channel: channel,
        rtspUrl: deviceUrl,
        device_sn: device.device_sn,
        playbackCodec: 'h264',
        // origin: process.env.VUE_APP_BASE_API_LIVE
      }
    },
    buildStreamParams(streams) {
      return {
        ttlSeconds: VideoConfig.TTL_SECONDS,
        realMachine: true,
        streams
      }
    },
    isVideoActive() {
      return (
        this.currentVideo.state === VideoState.PLAYING ||
        this.currentVideo.state === VideoState.ALIVE
      )
    },
    isVideoLoading() {
      return (
        this.currentVideo.state === VideoState.WARMING_UP ||
        this.currentVideo.state === VideoState.LOADING
      )
    },

    // ========== 视频缩放功能 ==========
    getSingleVideoTransform() {
      const { scale, panX, panY } = this.singleZoom
      if (scale === 1) return ''
      return `scale(${scale}) translate(${panX}px, ${panY}px)`
    },

    handleSingleWheel(e) {
      const delta = e.deltaY > 0 ? -0.1 : 0.1
      this.singleZoom.scale = Math.max(
        1,
        Math.min(5, this.singleZoom.scale + delta)
      )

      if (this.singleZoom.scale > 1) {
        const maxPan = (this.singleZoom.scale - 1) * 50
        this.singleZoom.panX = Math.max(
          -maxPan,
          Math.min(maxPan, this.singleZoom.panX)
        )
        this.singleZoom.panY = Math.max(
          -maxPan,
          Math.min(maxPan, this.singleZoom.panY)
        )
      }
    },

    handleSingleMouseDown(e) {
      this.singleZoom.dragged = false
      if (this.singleZoom.scale <= 1) return
      this.singleZoom.isDragging = true
      // 降低灵敏度：使用系数 0.5
      this.singleZoom.dragStartX = e.clientX - this.singleZoom.panX / 0.5
      this.singleZoom.dragStartY = e.clientY - this.singleZoom.panY / 0.5
      if (this.$refs.singleVideoContainer) {
        this.$refs.singleVideoContainer.style.cursor = 'grabbing'
      }
    },

    handleSingleMouseMove(e) {
      if (!this.singleZoom.isDragging) return

      this.singleZoom.dragged = true

      // 降低灵敏度：乘以 0.5 系数
      this.singleZoom.panX = (e.clientX - this.singleZoom.dragStartX) * 0.5
      this.singleZoom.panY = (e.clientY - this.singleZoom.dragStartY) * 0.5

      const maxPan = (this.singleZoom.scale - 1) * 50
      this.singleZoom.panX = Math.max(
        -maxPan,
        Math.min(maxPan, this.singleZoom.panX)
      )
      this.singleZoom.panY = Math.max(
        -maxPan,
        Math.min(maxPan, this.singleZoom.panY)
      )
    },

    handleSingleMouseUp() {
      this.singleZoom.isDragging = false
      if (this.$refs.singleVideoContainer) {
        this.$refs.singleVideoContainer.style.cursor =
          this.singleZoom.scale > 1 ? 'grab' : 'default'
      }
    },

    resetSingleZoom() {
      this.singleZoom = {
        scale: 1,
        panX: 0,
        panY: 0,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0
      }
    },

    // 点击当前播放的视频：通知显示设备名称与视频流信息
    // 放大拖拽后的 click 不触发
    handleVideoClick() {
      if (this.singleZoom.dragged) {
        this.singleZoom.dragged = false
        return
      }
      if (!this.currentVideo.device) return
      this.showVideoInfoNotify()
    },

    // 使用 $notify 展示当前视频信息
    showVideoInfoNotify() {
      const info = this.currentStreamInfo
      if (!info) return

      // 已有通知则先关闭，避免重复叠加
      if (this.videoInfoNotify) {
        this.videoInfoNotify.close()
        this.videoInfoNotify = null
      }

      const h = this.$createElement
      this.videoInfoNotify = this.$notify({
        title: '视频信息',
        message: h('div', { class: 'video-info-notify' }, [
          h('div', { class: 'info-row' }, [
            h('span', { class: 'info-label' }, '设备名称'),
            h('span', { class: 'info-value' }, info.deviceName)
          ]),
          h('div', { class: 'info-row' }, [
            h('span', { class: 'info-label' }, '设备序列号'),
            h('span', { class: 'info-value' }, info.deviceSn)
          ]),
          h('div', { class: 'info-row' }, [
            h('span', { class: 'info-label' }, '视频流地址'),
            h('span', { class: 'info-value' }, info.rtspUrl)
          ]),
          h('div', { class: 'info-row' }, [
            h('span', { class: 'info-label' }, '播放地址'),
            h('span', { class: 'info-value' }, info.hlsUrl)
          ])
        ]),
        duration: 5000,
        onClose: () => {
          this.videoInfoNotify = null
        }
      })
    },

    // ========== 播放 ==========
    // 播放当前视频
    // 回调中通过闭包引用 current（捕获对象引用）：
    // 切换设备时 selectCamera 会换用全新状态对象并销毁旧播放器，
    // 旧对象上 player 为 null，旧回调闭包全部失效，不会误伤新流
    playHls(hlsUrl) {
      const video = this.$refs.videoSingle
      const current = this.currentVideo

      if (!video) {
        console.warn('[播放] 视频元素无效，跳过播放')
        return
      }

      // 地址未变化且正在播放，跳过
      if (
        current.player &&
        !current.player.destroyed &&
        current.currentHlsUrl === hlsUrl &&
        this.isVideoActive()
      ) {
        return
      }

      // 销毁旧播放器
      if (current.player && !current.player.destroyed) {
        current.player.destroy()
        current.player = null
      }

      current.currentHlsUrl = hlsUrl
      current.lastPlayAttemptTime = Date.now()
      current.state = VideoState.LOADING

      current.player = this.createHlsPlayer({
        onAlive: () => {
          if (current.player && !current.player.destroyed) {
            current.state = VideoState.ALIVE
            this.isSwitchingVideo = false
          }
        },
        onParsed: () => {
          if (current.player && !current.player.destroyed) {
            current.fatalReconnectCount = 0
            current.state = VideoState.ALIVE
            this.isSwitchingVideo = false
          }
        },
        onWarmup: (retryCount) => {
          if (current.player && !current.player.destroyed) {
            current.state = VideoState.WARMING_UP
          }
        },
        onWarmupSuccess: () => {
          if (current.player && !current.player.destroyed) {
            current.state = VideoState.ALIVE
            this.isSwitchingVideo = false
          }
        },
        onError: (error) => {
          console.error('[播放] 播放错误:', error)
          if (current.player && !current.player.destroyed) {
            current.state = VideoState.ERROR
          }
        },
        onFatal: (error) => {
          console.error('[播放] 致命错误:', error)
          if (current.player && !current.player.destroyed) {
            current.state = VideoState.ERROR

            // 检测不支持的编解码器错误（如 H.265/HEVC）
            // 此类错误无法通过重连解决，直接提示用户
            if (error.isUnsupportedCodec) {
              console.error(
                `[播放] 编解码器不支持: ${error.codecType}`,
                error.suggestion
              )
              // 记录编解码器不支持的设备，心跳不再重试
              if (current.device?.device_sn) {
                this.unsupportedCodecDevices.add(current.device.device_sn)
              }
              this.$notify({
                title: '视频编码不支持',
                message: `该视频使用 ${error.codecType || '不兼容'} 编码，浏览器无法播放。${error.suggestion || ''}`,
                type: 'error',
                duration: 5000
              })
              // 不重试，直接返回
              this.isSwitchingVideo = false
              return
            }

            // 其他致命错误：尝试重新连接
            current.fatalReconnectCount =
              (current.fatalReconnectCount || 0) + 1

            if (
              current.fatalReconnectCount <= VideoConfig.MAX_FATAL_RECONNECT
            ) {
              setTimeout(() => {
                // 闭包引用旧状态对象：设备已切换时其 device 已被清空，不会重连
                if (current.device && current.currentHlsUrl) {
                  this.playHls(current.currentHlsUrl)
                }
              }, 2000)
            } else {
              console.error('[播放] 重连失败次数已达上限，停止重连')
            }

            this.isSwitchingVideo = false
          }
        }
      })

      current.player.play(hlsUrl, video)

      video.onplaying = () => {
        if (current.player && !current.player.destroyed) {
          current.state = VideoState.PLAYING
          this.isSwitchingVideo = false
        }
      }
      video.onpause = () => {
        current.state = VideoState.ALIVE
      }
      video.onerror = (e) => {
        console.error('[播放] 视频元素错误:', e)
        current.state = VideoState.ERROR
      }
    },

    // WHEP 优先 + HLS 兜底播放（逻辑与后端 play.html 一致）
    // 播放方式由后端探测（按浏览器 UA）：谷歌浏览器返回 whepUrl 走 WHEP
    // （端到端延迟 0.2~0.8s），360 及其它浏览器只返回 hlsUrl 直接走 HLS
    // 前端只看响应：有 whepUrl 才协商 WHEP，协商失败 / 连接断开时自动回落 HLS
    // 心跳续约、重连、防抖逻辑与 HLS 方案完全共用，无需区分协议
    playStream(hlsUrl, whepUrl) {
      const current = this.currentVideo
      const video = this.$refs.videoSingle

      if (!video) {
        console.warn('[播放] 视频元素无效，跳过播放')
        return
      }

      // 后端未返回 whepUrl（如 360 等浏览器）或浏览器不支持 WebRTC → 直接走 HLS
      if (
        !whepUrl ||
        typeof RTCPeerConnection === 'undefined'
      ) {
        this.playHls(hlsUrl)
        return
      }

      // 相同地址且播放器存活，跳过（心跳防重复拉流）
      if (
        current.player &&
        !current.player.destroyed &&
        current.currentHlsUrl === hlsUrl &&
        current.currentWhepUrl === whepUrl &&
        this.isVideoActive()
      ) {
        return
      }

      // 销毁旧播放器（兼容旧 HLS 播放器与 WHEP 播放器）
      if (current.player && !current.player.destroyed) {
        current.player.destroy()
        current.player = null
      }

      current.currentHlsUrl = hlsUrl
      current.currentWhepUrl = whepUrl
      current.lastPlayAttemptTime = Date.now()
      current.state = VideoState.LOADING

      current.player = new WhepPlayer({
        onFirstFrame: () => {
          if (current.player && !current.player.destroyed) {
            current.fatalReconnectCount = 0
            current.state = VideoState.PLAYING
            this.isSwitchingVideo = false
          }
        },
        onFatal: () => {
          // 仅当仍是本播放器会话时才回落，避免切换设备后误伤新流
          if (
            current.player &&
            !current.player.destroyed &&
            current.currentWhepUrl === whepUrl
          ) {
            current.player.destroy()
            current.player = null
            current.currentWhepUrl = ''
            if (hlsUrl) {
              this.playHls(hlsUrl)
            } else {
              current.state = VideoState.ERROR
              this.isSwitchingVideo = false
            }
          }
        }
      })

      current.player.play(whepUrl, video)

      video.onplaying = () => {
        if (current.player && !current.player.destroyed) {
          current.state = VideoState.PLAYING
          this.isSwitchingVideo = false
        }
      }
      video.onpause = () => {
        current.state = VideoState.ALIVE
      }
      video.onerror = (e) => {
        console.error('[播放] 视频元素错误:', e)
        current.state = VideoState.ERROR
      }
    },

    // ========== 侧边栏 ==========
    toggleSidebar() {
      this.isListShow = !this.isListShow
      this.$emit('toggleSidebar', this.isListShow)
    },

    // ========== 设备列表 ==========
    getAlgorithmTree() {
      ApiCameraDevicesList({ pageNum: 1, pageSize: 500, isTree: true }).then(
        (res) => {
          this.cameraList = res.data.records

          this.$nextTick(() => {
            // 自动播放第一个设备：有二级选第一个子码流，无二级选设备本身
            if (this.cameraList.length > 0) {
              this.$nextTick(() => {
                const firstDevice = this.cameraList[0]
                const hasChildren = !!(
                  firstDevice.children && firstDevice.children.length
                )
                if (this.$refs.deviceTree) {
                  this.$refs.deviceTree.expandFirstGroup()
                  if (hasChildren) {
                    this.$refs.deviceTree.handleParentClick(0)
                  } else {
                    this.$refs.deviceTree.handleLeafClick(firstDevice, 0)
                  }
                }
              })
            }
          })
        }
      )
    },

    // ========== 视频播放核心 ==========
    // 选择摄像头（DeviceTree @select）：
    // 点击后立即清旧流、显示 loading，请求经防抖延迟发出；期间再点则重置，
    // 只加载最后一次选中设备的视频流
    selectCamera(item) {
      // 清除该设备的编解码器不支持标记（允许重新尝试）
      if (item.device_sn) {
        this.unsupportedCodecDevices.delete(item.device_sn)
      }

      // ===== 切换设备前先停止所有心跳，避免旧视频流继续存活 =====
      this.clearHeartbeat()
      this.clearPlayDebounce()

      // 停止并清理上一个设备的流，换用全新状态对象（旧回调闭包随之失效）
      this.stopVideo()
      this.currentVideo = this.createEmptyVideo()

      // 显示切换加载状态
      this.isSwitchingVideo = true

      // ===== 立即标记为加载中（先显示 loading 遮罩，不发网络请求） =====
      this.currentVideo.device = item
      this.currentVideo.state = VideoState.LOADING

      // ===== 防抖：期间再次点击则重置定时器，只加载最后一次选中设备的视频流 =====
      this.debouncePlay((seq) => {
        // 播放新设备
        this.playVideo(item, false, seq)
        // 播放后重新启动心跳
        this.startHeartbeat()
      })
    },

    // 播放指定设备（isReconnect 为重连场景标识）
    playVideo(device, isReconnect = false, seq = this.playSeq) {
      if (!isReconnect) this.currentVideo.fatalReconnectCount = 0

      this.stopVideo()
      this.currentVideo.device = device
      this.currentVideo.state = VideoState.LOADING

      const stream = this.buildStream(device)
      this.currentVideo.lastPlayAttemptTime = Date.now()

      // 记录本次播放的流参数
      this.currentVideo.streamParams = this.buildStreamParams([stream])

      this.requestPlayWithRetry(device, stream, 0, seq)
    },

    // 请求播放并重试（seq 为播放代际号：设备切换后丢弃旧响应，不再为旧设备重试）
    requestPlayWithRetry(device, stream, attempt, seq) {
      const maxRetries = 3

      ApiStartVideoStream(stream)
        .then((res) => {
          // 过期守卫：设备已切换，丢弃旧响应，不播放旧视频流
          if (seq !== this.playSeq) {
            return
          }

          // 保存会话ID（当前视频与页面各存一份，供 DeviceTree 关闭 ffmpeg 进程）
          const sessionId = this.extractSessionId(res)
          if (sessionId) {
            this.currentVideo.sessionId = sessionId
            this.currentSessionId = sessionId
          }

          // 直接使用后端返回的播放地址
          const hlsUrl = this.extractHlsUrl(res && res.data)

          if (!hlsUrl) {
            console.error('[播放请求] 未获取到播放地址')
            this.currentVideo.state = VideoState.ERROR
            return
          }

          // streamParams 已在 playVideo 中设置，这里无需重复设置
          // WHEP 优先，协商失败自动回落 HLS
          const whepUrl = this.extractWhepUrl(res && res.data)
          this.playStream(hlsUrl, whepUrl)
        })
        .catch((error) => {
          // 过期守卫：设备已切换，不再为旧设备重试
          if (seq !== this.playSeq) {
            return
          }

          console.error(
            `播放请求失败 (第${attempt + 1}次):`,
            error
          )

          if (attempt < maxRetries - 1) {
            const retryDelay = 3000 * (attempt + 1) // 递增重试延迟
            setTimeout(
              () => this.requestPlayWithRetry(device, stream, attempt + 1, seq),
              retryDelay
            )
          } else {
            console.error('[播放请求] 播放请求失败次数已达上限')
            this.currentVideo.state = VideoState.ERROR
            // 记录失败次数，供心跳重试使用
            this.currentVideo.fatalReconnectCount =
              (this.currentVideo.fatalReconnectCount || 0) + 1
          }
        })
    },

    stopVideo() {
      this.currentVideo.state = VideoState.IDLE

      // 销毁播放器实例
      if (this.currentVideo.player) {
        if (!this.currentVideo.player.destroyed) {
          this.currentVideo.player.destroy()
        }
        this.currentVideo.player = null
      }

      // 清理视频元素
      const video = this.$refs.videoSingle

      if (video) {
        video.pause()
        // 清理 WebRTC 流（WHEP 播放时使用 srcObject）
        video.srcObject = null
        video.removeAttribute('src')
        video.load()
        // 清理视频元素事件监听
        video.onplaying = null
        video.onpause = null
        video.onerror = null
      }

      // 重置状态
      // 清除编解码器不支持标记
      if (this.currentVideo.device?.device_sn) {
        this.unsupportedCodecDevices.delete(this.currentVideo.device.device_sn)
      }
      this.currentVideo.device = null
      this.currentVideo.streamParams = null
      this.currentVideo.fatalReconnectCount = 0
      this.currentVideo.currentHlsUrl = ''
      this.currentVideo.currentWhepUrl = ''
      this.currentVideo.lastPlayAttemptTime = 0
    },

    // ========== 心跳保活 ==========

    // 启动心跳定时器
    startHeartbeat() {
      this.startHeartbeatTimer(() => this.renewCurrentVideo())
    },

    // 清除心跳定时器
    clearHeartbeat() {
      this.stopHeartbeatTimer()
    },

    // 核心心跳逻辑：续约当前视频流
    renewCurrentVideo() {
      // 防抖：距上次续约不足 4 秒则跳过
      // （页面切回时 onVisibilityChange 也会直接调用本方法，同样受此防抖保护）
      const minInterval = 4000
      if (Date.now() - this.lastRenewTime < minInterval) {
        return
      }

      // 防止并发心跳
      if (this.heartbeatInProgress) {
        return
      }

      const current = this.currentVideo
      if (!current.device) {
        return
      }

      // 跳过编解码器不支持的设备
      if (this.unsupportedCodecDevices.has(current.device.device_sn)) {
        return
      }

      this.heartbeatInProgress = true
      const startTime = Date.now()
      // 捕获当前播放代际号，用于丢弃切换设备后的过期续约响应
      const seq = this.playSeq

      // 使用 ApiStartVideoStream 单视频流请求（类似算法配置页面）
      this.renewSingleStream({
        stream: this.buildStream(current.device),
        seq,
        renewTime: startTime,
        onSuccess: (res, hlsUrl, sessionId) => {
          this.renewFailCount = 0

          // 保存会话ID（当前视频与页面各存一份，供 DeviceTree 关闭 ffmpeg 进程）
          if (sessionId) {
            current.sessionId = sessionId
            this.currentSessionId = sessionId
          }

          if (!hlsUrl) {
            console.error('[心跳] 未获取到播放地址')
            current.state = VideoState.ERROR
            return
          }

          const whepUrl = this.extractWhepUrl(res && res.data)

       
          const isWhepPlayerAlive =
            current.currentWhepUrl &&
            current.player &&
            !current.player.destroyed
          if (isWhepPlayerAlive) {
            if (
              hlsUrl !== current.currentHlsUrl ||
              whepUrl !== current.currentWhepUrl
            ) {
              this.playStream(hlsUrl, whepUrl)
            }
          } else if (
            hlsUrl !== current.currentHlsUrl ||
            current.state !== VideoState.PLAYING
          ) {
            this.playStream(hlsUrl, whepUrl)
          }
        },
        onError: (error) => {
          this.renewFailCount++
          console.error(`续约失败 (第${this.renewFailCount}次)`, error)

          // 连续失败3次后，尝试重新初始化
          if (this.renewFailCount >= 3) {
            console.warn('连续失败3次，重新初始化')
            this.renewFailCount = 0
            this.playVideo(current.device, false, this.playSeq)
          }
        }
      }).finally(() => {
        this.heartbeatInProgress = false
      })
    },

    // ========== 页面可见性监听 ==========

    // 添加页面可见性监听
    addVisibilityListener() {
      if (this.visibilityListenerAdded) return

      document.addEventListener('visibilitychange', this.onVisibilityChange)

      this.visibilityListenerAdded = true
    },

    // 移除页面可见性监听
    removeVisibilityListener() {
      if (!this.visibilityListenerAdded) return

      document.removeEventListener('visibilitychange', this.onVisibilityChange)

      this.visibilityListenerAdded = false
    },

    // ========== 页面可见性 ==========
    onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        // 页面切回时立即续约，确保视频流不中断
        this.renewCurrentVideo()
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.video-page {
  width: 100%;
  display: flex;
  height: 100%;
  background: #1a1a1a;
  overflow: hidden;
  position: relative;

  .isList {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    color: #fff;
    cursor: pointer;
    left: 23%;
    font-size: 20px;
    z-index: 999;
    transition: 0.25s;
    background: #272733;
    border-radius: 50%;
    padding: 8px 9px 8px 7px;

    &.el-icon-d-arrow-right {
      color: #fff;
      left: -10px;
      padding: 7px 5px 7px 12px;
    }
  }
  @media screen and (max-width: 1599px) {
    .show-width{
      min-width: 34% !important;
    }
    .isList {
      left: 33%;
    }
  }
}

// 右侧视频区域
.main-content {
  flex: 1;
  background: #000;
  overflow-y: auto;
  width: 100%;
  height: 100%;
  position: relative;
  align-items: center;
  justify-content: center;
  .video-single {
    height: 100%;
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;

    .video-item-single {
      position: relative;
      width: 100%;
      height: 100%;
      cursor: pointer;
      box-sizing: border-box;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;

      &.empty {
        background: #0a0a0a;
      }

      &.active {
        border: none;
      }

      video {
        max-width: 100%;
        max-height: 100%;
        width: auto;
        height: auto;
        object-fit: contain;
        background: #000;
        transform-origin: center center;
        transition: transform 0.1s ease-out;
      }

      .hide-controls::-webkit-media-controls {
        display: none !important;
      }

      .warmup-overlay {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: rgba(0, 0, 0, 0.85);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10;
        pointer-events: none;

        .warmup-content {
          text-align: center;
          color: #fff;

          .warmup-spinner {
            width: 40px;
            height: 40px;
            border: 3px solid rgba(255, 255, 255, 0.2);
            border-top-color: #00bcea;
            border-radius: 50%;
            margin: 0 auto 12px;
            animation: warmup-spin 1s linear infinite;
          }

          .warmup-text {
            font-size: 14px;
            font-weight: 500;
            margin-bottom: 6px;
            color: #e0e0e0;
            user-select: none;
            -webkit-user-select: none;
            -moz-user-select: none;
            -ms-user-select: none;
          }
        }
      }

      .empty-slot {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: #444;
        font-size: 14px;
        pointer-events: none;

        i {
          font-size: 36px;
          margin-bottom: 8px;
          color: #2a2a2a;
        }
      }

      .video-player {
        max-width: 100%;
        max-height: 100%;
        width: auto;
        height: auto;
        object-fit: contain;
      }
    }
  }
}

@keyframes warmup-spin {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

</style>

<style>
.el-notification {
  width: auto !important;
  min-width: 380px;
  max-width: 520px;
}
.video-info-notify .info-row {
  display: flex;
  margin-bottom: 10px;
  font-size: 13px;
  line-height: 1.5;
}
.video-info-notify .info-row:last-child {
  margin-bottom: 0;
}
.video-info-notify .info-label {
  flex-shrink: 0;
  width: 90px;
  color: #909399;
}
.video-info-notify .info-value {
  color: #303133;
  word-break: break-all;
  user-select: text;
}
</style>
