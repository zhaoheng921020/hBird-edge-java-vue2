/**
 * 视频播放管理 Mixin（算法配置页）
 * 提供 HLS 视频流播放、心跳续约、加载倒计时、状态管理功能
 * 公共能力（切换防抖、心跳定时、单流续约、播放器实例化）由 videoStreamCore 提供
 */
import { VideoState } from '@/utils/video-constants'
import videoStreamCore from '@/mixins/videoStreamCore'
import WhepPlayer from '@/utils/whep'
import testVideoUrl from '@/assets/tdzy.mp4'

// 本地测试设备名：设备树中点击该设备时播放内置 mp4，不拉真实码流（无真实 RTSP 时测试画线用）
const LOCAL_TEST_DEVICE_NAME = '测试MP4'

export default {
  mixins: [videoStreamCore],
  data() {
    return {
      // 视频状态
      videoState: VideoState.IDLE,

      // 视频流管理
      currentVisibleStreams: [],
      hlsPlayer: null,
      currentHlsUrl: '',
      whepPlayer: null, // WHEP 低延迟播放器（优先使用）
      currentWhepUrl: '',

      // 加载倒计时
      countdown: 9,
      countdownTimer: null
    }
  },
  beforeDestroy() {
    this.stopLoadingCountdown()
    this.destroyPlayer()
    document.removeEventListener('visibilitychange', this.onVisibilityChange)
  },
  methods: {
    // ========== 视频流管理 ==========

    // 开始播放视频流
    startAndView(item, isMain) {
      // 切换设备时，清除上一个设备可能遗留的倒计时、心跳与待发出的播放请求
      this.stopLoadingCountdown()
      this.stopHeartbeat()
      this.clearPlayDebounce()

      // 本地测试设备：递增播放代际号使上一设备在途的续约响应全部过期（防止真实流覆盖 mp4），
      // 然后直接播放内置 mp4，不构建码流、不起心跳
      if (item && String(item.device_name || '').includes(LOCAL_TEST_DEVICE_NAME)) {
        this.playSeq++
        this.playLocalTestVideo()
        return
      }

      // 构建当前流信息
      this.currentVisibleStreams = [this.buildStreamForDevice(item, isMain, 1)]

      // 初始续约 & 启动心跳机制
      this.videoState = VideoState.LOADING
      this.currentHlsUrl = ''
      this.lastRenewTime = Date.now()

      // 防抖：期间再次点击则重置定时器，只加载最后一次选中设备的视频流
      this.debouncePlay((seq) => {
        // 启动统一心跳
        this.startHeartbeat()
        // 开始播放视频流
        this.renew(seq)
      })

      // 监听页面可见性变化
      document.removeEventListener('visibilitychange', this.onVisibilityChange)
      document.addEventListener('visibilitychange', this.onVisibilityChange)
    },

    // 播放本地测试视频（设备树中的"测试MP4"设备）：不走 WHEP/HLS，无心跳无会话
    playLocalTestVideo() {
      // 停掉真实流播放器并清空会话状态，避免遗留心跳/ffmpeg 引用
      this.destroyPlayer()
      this.currentVisibleStreams = []
      this.currentHlsUrl = ''
      this.currentWhepUrl = ''
      this.currentSessionId = ''

      const video = this.$refs.videoEl
      if (!video) return
      // 清掉可能存在的 WebRTC 流，再挂本地 mp4（srcObject 优先级高于 src，必须显式置空）
      video.srcObject = null
      video.src = testVideoUrl
      video.play().catch(() => {})
      this.videoState = VideoState.PLAYING
    },

    // HLS 播放
    playHls(hlsUrl) {
      this.currentHlsUrl = hlsUrl
      this.currentWhepUrl = ''
      this.videoState = VideoState.LOADING

      const video = this.$refs.videoEl
      if (!video) return

      // 销毁已有实例
      this.destroyHls()

      // 创建 HlsPlayer 实例
      this.hlsPlayer = this.createHlsPlayer({
        onAlive: () => {
          this.videoState = VideoState.ALIVE
          this.stopLoadingCountdown()
        },
        onParsed: () => {
          this.stopLoadingCountdown()
          this.videoState = VideoState.ALIVE
        },
        onWarmup: (retryCount) => {
          this.videoState = VideoState.WARMING_UP
          if (retryCount === 1) {
            this.startLoadingCountdown()
          }
        },
        onWarmupSuccess: () => {
          this.stopLoadingCountdown()
          this.videoState = VideoState.ALIVE
        },
        onError: () => {
          this.videoState = VideoState.ERROR
        },
        onFatal: () => {
          this.videoState = VideoState.ERROR
          this.destroyHls()
        }
      })

      this.hlsPlayer.play(hlsUrl, video)
    },

    // 销毁 HLS 实例
    destroyHls() {
      if (this.hlsPlayer) {
        this.hlsPlayer.destroy()
        this.hlsPlayer = null
      }
    },

    // 销毁 WHEP 实例（关闭 RTCPeerConnection 并 DELETE 服务端会话）
    destroyWhep() {
      if (this.whepPlayer) {
        this.whepPlayer.destroy()
        this.whepPlayer = null
      }
    },

    // 销毁全部播放器实例
    destroyPlayer() {
      this.destroyWhep()
      this.destroyHls()
    },

    // WHEP 优先 + HLS 兜底播放（与视频页面同一策略，逻辑与后端 play.html 一致）
    // 播放方式由后端探测（按浏览器 UA）：谷歌浏览器返回 whepUrl 走 WHEP，
    // 360 及其它浏览器只返回 hlsUrl；WHEP 协商失败自动回落 HLS
    playStream(hlsUrl, whepUrl) {
      const video = this.$refs.videoEl
      if (!video) return

      if (!whepUrl || typeof RTCPeerConnection === 'undefined') {
        this.playHls(hlsUrl)
        return
      }

      this.currentHlsUrl = hlsUrl
      this.currentWhepUrl = whepUrl
      this.videoState = VideoState.LOADING

      // 销毁已有播放器（兼容 HLS 与 WHEP 实例）
      this.destroyPlayer()

      this.whepPlayer = new WhepPlayer({
        onFirstFrame: () => {
          this.stopLoadingCountdown()
          this.videoState = VideoState.PLAYING
        },
        onFatal: (error) => {
          console.error('[WHEP] 不可用，回落 HLS:', error)
          this.destroyWhep()
          this.currentWhepUrl = ''
          if (hlsUrl) {
            this.playHls(hlsUrl)
          } else {
            this.videoState = VideoState.ERROR
          }
        }
      })

      this.whepPlayer.play(whepUrl, video)
    },

    // ========== 心跳/续约管理 ==========

    // 启动心跳
    startHeartbeat() {
      this.startHeartbeatTimer(() => this.renew())
    },

    // 停止心跳（父组件经 $refs 调用，保持方法名不变）
    stopHeartbeat() {
      this.stopHeartbeatTimer()
    },

    // 续约视频流（seq 为播放代际号；未传时取当前代际，设备切换后旧响应直接丢弃）
    renew(seq) {
      if (!this.currentVisibleStreams.length) return Promise.resolve()
      return this.renewSingleStream({
        stream: this.currentVisibleStreams[0],
        seq,
        onSuccess: (res, hlsUrl, sessionId) => {
          // 调试：打印返回数据
          // console.log('[续约] 返回数据:', res)
          // 保存会话ID
          if (sessionId) {
            this.currentSessionId = sessionId
            // console.log('[续约] 保存sessionId:', this.currentSessionId)
          }

          const whepUrl = this.extractWhepUrl(res && res.data)

          // 对齐后端 play.html 的 renewSession 语义：续约只刷新租约，
          // 从不重启仍在工作的 WHEP 播放器；仅当地址变化才重新拉流。
          // HLS 模式维持原恢复逻辑不变。
          const isWhepPlayerAlive =
            this.currentWhepUrl &&
            this.whepPlayer &&
            !this.whepPlayer.destroyed
          if (isWhepPlayerAlive) {
            if (
              hlsUrl !== this.currentHlsUrl ||
              whepUrl !== this.currentWhepUrl
            ) {
              this.playStream(hlsUrl, whepUrl)
            }
          } else if (
            hlsUrl &&
            (hlsUrl !== this.currentHlsUrl ||
              this.videoState !== VideoState.PLAYING)
          ) {
            this.playStream(hlsUrl, whepUrl)
          }
        },
        onError: (error) => {
          console.error('[续约] 失败:', error)
        }
      })
    },

    // 页面可见性变化回调
    onVisibilityChange() {
      if (
        document.visibilityState === 'visible' &&
        this.currentVisibleStreams.length
      ) {
        this.renew()
      }
    },

    // ========== 倒计时管理 ==========

    // 启动加载倒计时
    startLoadingCountdown() {
      if (this.countdownTimer) {
        clearInterval(this.countdownTimer)
      }
      this.countdownTimer = setInterval(() => {
        this.countdown--
        if (this.countdown <= 0) {
          this.stopLoadingCountdown()
        }
      }, 1000)
    },

    // 停止加载倒计时
    stopLoadingCountdown() {
      this.countdown = 9
      if (this.countdownTimer) {
        clearInterval(this.countdownTimer)
        this.countdownTimer = null
      }
    },

    // 视频开始播放时触发
    onVideoPlaying() {
      this.videoState = VideoState.PLAYING
      this.stopLoadingCountdown()
    },

    // 视频元素错误
    onVideoError(e) {
      console.error('视频播放错误:', e)
      this.stopLoadingCountdown()
      this.videoState = VideoState.ERROR
    }
  }
}
