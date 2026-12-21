/**
 * 视频流共享核心 Mixin
 * 抽取 videos 页与算法配置页（videoPlayer）共用的视频流基础能力：
 * 切换防抖（播放代际号）、心跳定时、流构建、字段提取、单流续约、HlsPlayer 实例化
 *
 * 播放代际号约定：
 * - debouncePlay 每次调用即自增 playSeq，使上一个设备所有在途响应全部过期
 * - 所有续约请求通过 renewSingleStream 发出，响应回来后先做过期守卫再回调
 *
 * 页面差异（由各页面自行实现）：
 * - videos 页：单路视频状态管理、播放请求重试、心跳连续失败重初始化
 * - 算法页（videoPlayer）：加载倒计时、单视频播放状态机
 */
import HlsPlayer from '@/utils/hls'
import { VideoConfig } from '@/utils/video-constants'
import { ApiStartVideoStream } from '@/api/equipment'

export default {
  data() {
    return {
      // 切换防抖：播放代际号（每次切换自增，用于丢弃过期响应）与防抖定时器
      playSeq: 0,
      playDebounceTimer: null,
      // 心跳定时器
      heartbeatTimer: null,
      // 续约防抖：记录上次续约时间
      lastRenewTime: 0,
      // 当前视频会话ID（用于 DeviceTree 关闭 ffmpeg 进程）
      currentSessionId: ''
    }
  },
  beforeDestroy() {
    this.clearPlayDebounce()
    this.stopHeartbeatTimer()
  },
  methods: {
    // ========== 切换防抖 ==========

    // 防抖发起播放：立即自增播放代际号使在途请求全部过期，
    // 防抖窗口内再次调用则重置定时器，只执行最后一次任务
    debouncePlay(task) {
      const seq = ++this.playSeq
      this.clearPlayDebounce()
      this.playDebounceTimer = setTimeout(() => {
        if (seq !== this.playSeq) return
        task(seq)
      }, VideoConfig.SWITCH_DEBOUNCE)
    },

    // 清除切换防抖定时器
    clearPlayDebounce() {
      if (this.playDebounceTimer) {
        clearTimeout(this.playDebounceTimer)
        this.playDebounceTimer = null
      }
    },

    // ========== 心跳定时 ==========

    // 启动心跳定时器（距上次续约不足 4 秒则跳过本轮）
    startHeartbeatTimer(task) {
      this.stopHeartbeatTimer()
      this.heartbeatTimer = setInterval(() => {
        if (Date.now() - this.lastRenewTime < 4000) return
        task()
      }, VideoConfig.HEARTBEAT_INTERVAL)
    },

    // 停止心跳定时器
    stopHeartbeatTimer() {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer)
        this.heartbeatTimer = null
      }
    },

    // ========== 流构建与字段提取 ==========

    // 从设备对象中提取 rtsp 地址
    getRtspUrlFromDevice(device) {
      return (
        (device &&
          (device.stream_url ||
            device.rtsp_url ||
            device.rtsp_main_url ||
            device.rtsp_preview_url)) ||
        ''
      )
    },

    // 从接口返回数据中提取 hls 播放地址
    // 直接使用后端返回的 hls_url，后端返回什么地址就用什么地址
    extractHlsUrl(data) {
      if (!data) return ''
      return data.hls_url || data.hlsUrl || data.playUrl || ''
    },

    // 从接口返回数据中提取 WHEP 低延迟播放地址（可能为空，为空时回落 HLS）
    extractWhepUrl(data) {
      if (!data) return ''
      return data.whep_url || data.whepUrl || ''
    },

    // 从接口响应中提取会话ID（尝试多种可能的字段名）
    extractSessionId(res) {
      return (
        res?.data?.sessionId || res?.data?.session_id || res?.sessionId || ''
      )
    },

    // 构建单路视频流参数（channel 由调用方解析后传入）
    buildStreamForDevice(device, profile, channel) {
      return {
        profile: profile,
        device_sn: device.device_sn,
        rtspUrl: this.getRtspUrlFromDevice(device),
        playbackCodec: 'h264',
        channel: channel,
        // origin: process.env.VUE_APP_BASE_API_LIVE
      }
    },

    // ========== 播放器与续约 ==========

    // 创建带统一预热重试配置的 HlsPlayer 实例
    createHlsPlayer(handlers) {
      return new HlsPlayer({
        maxWarmupRetries: VideoConfig.MAX_WARMUP_RETRIES,
        warmupRetryInterval: VideoConfig.WARMUP_RETRY_INTERVAL,
        ...handlers
      })
    },

    // 续约单路视频流：过期守卫（设备已切换则丢弃响应）+ 记录续约时间
    // renewTime 允许调用方以请求发起时间作为续约时间（默认用响应时间）
    renewSingleStream({ stream, seq, renewTime, onSuccess, onError }) {
      const requestSeq = seq === undefined ? this.playSeq : seq
      return ApiStartVideoStream(stream)
        .then((res) => {
          // 过期守卫：设备已切换，丢弃旧响应，不再播放旧视频流
          if (requestSeq !== this.playSeq) return
          this.lastRenewTime = renewTime || Date.now()
          onSuccess(
            res,
            this.extractHlsUrl(res && res.data),
            this.extractSessionId(res)
          )
        })
        .catch((error) => {
          // 过期守卫：设备已切换，不再处理旧设备的续约失败
          if (requestSeq !== this.playSeq) return
          onError(error)
        })
    }
  }
}
