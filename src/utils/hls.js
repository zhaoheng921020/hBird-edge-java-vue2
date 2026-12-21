import Hls from 'hls.js'
import { VideoConfig } from './video-constants'

// 导出 Hls 错误类型常量，便于业务层判断错误类型
export const HlsErrorTypes = Hls.ErrorTypes

/**
 * HLS 播放器工具类
 * 只需传入 m3u8 地址和 video 元素即可调用播放
 *
 * 用法：
 *   const player = new HlsPlayer({
 *     maxWarmupRetries: 10,           // 预热最大重试次数（默认 10）
 *     warmupRetryInterval: 7000,      // 预热重试间隔（默认 7000ms）
 *     onParsed: () => { ... },          // 清单解析完成（可用于重置重连计数）
 *     onAlive: () => { ... }            // 清单加载成功（视频已存活，可直接播放）
 *     onError: (data) => { ... },       // 致命错误回调，返回 false 可跳过默认恢复逻辑
 *     onFatal: (data) => { ... }        // 无法恢复的致命错误（可用于业务层重连）
 *     onWarmup: (retryCount) => { ... } // 视频预热中回调（404 时触发，retryCount 为重试次数）
 *     onWarmupSuccess: () => { ... }    // 预热成功回调
 *   })
 *   player.play(m3u8Url, videoEl)       // 播放
 *   player.destroyHls()                 // 仅销毁 HLS 实例（保留 video，便于复用）
 *   player.destroy()                    // 销毁 HLS 实例并清理 video
 */
export default class HlsPlayer {
  constructor(options = {}) {
    this.hls = null
    this.video = null
    this.options = options
    this.warmupRetryTimer = null
    this.warmupRetryCount = 0
    // 从配置读取参数，支持自定义
    this.maxWarmupRetries =
      options.maxWarmupRetries || VideoConfig.MAX_WARMUP_RETRIES
    this.warmupRetryInterval =
      options.warmupRetryInterval || VideoConfig.WARMUP_RETRY_INTERVAL
    this.currentSrc = null
    this.isWarmingUp = false
    // 保存事件处理函数引用，便于移除
    this._eventHandlers = {
      manifestLoaded: null,
      manifestParsed: null,
      error: null
    }
  }

  /**
   * 将直播主机地址转换为 Vue 代理路径，避免 CORS
   * 直播服务器地址来自环境变量 VUE_APP_BASE_API_LIVE
   */
  static toProxyUrl(hlsUrl) {
    let proxyUrl = hlsUrl
    const liveHost = process.env.VUE_APP_BASE_API_LIVE
    if (liveHost && hlsUrl.includes(liveHost)) {
      try {
        const url = new URL(hlsUrl)
        // 开发环境使用 /dev 前缀走代理，生产环境维持相对路径由服务器反代处理
        const apiPrefix = process.env.NODE_ENV === 'development' ? '/dev' : ''
        proxyUrl = apiPrefix + url.pathname + url.search
      } catch (e) {
        console.error('URL解析失败:', e)
      }
    }
    return proxyUrl
  }

  /**
   * 播放 m3u8 流
   * @param {string} m3u8Url m3u8 地址
   * @param {HTMLVideoElement} video video 元素
   */
  play(m3u8Url, video) {
    if (!m3u8Url || !video) return
    this.video = video
    this.currentSrc = m3u8Url
    this.warmupRetryCount = 0
    this.clearWarmupTimer()
    // 先销毁已有 HLS 实例（保留 video 元素以便复用）
    this.destroyHls()

    const proxyUrl = HlsPlayer.toProxyUrl(m3u8Url)
    // 调试：打印后端原始地址 vs 实际加载地址，便于排查生产环境代理是否生效
    // console.log(
    //   '%c[HLS 调试]',
    //   'color:#faad14;font-weight:bold',
    //   '\n后端返回的 hlsUrl:',
    //   m3u8Url,
    //   '\n实际加载的地址:',
    //   proxyUrl,
    //   '\n当前页面地址:',
    //   window.location.origin,
    //   '\n环境变量 VUE_APP_BASE_API_LIVE:',
    //   process.env.VUE_APP_BASE_API_LIVE
    // )

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        maxBufferLength: 2,
        maxMaxBufferLength: 3,
        backBufferLength: 3,
        liveSyncDurationCount: 2,
        liveMaxLatencyDurationCount: 3,
        liveDurationInfinity: true,
        highBufferWatchdogPeriod: 1
      })
      this.hls = hls
      hls.loadSource(proxyUrl)
      hls.attachMedia(video)

      // 监控视频编解码器变化
      hls.on(Hls.Events.BUFFER_CODECS, (_event, data) => {
        console.log(
          '%c[编解码器检测]',
          'color: #00bcea; font-weight: bold',
          '\n视频编码:', data.video?.container, data.video?.codec,
          '\n音频编码:', data.audio?.container, data.audio?.codec
        )
        // 检测 H.265 编码
        const videoCodec = data.video?.codec || ''
        if (videoCodec.includes('hvc1') || videoCodec.includes('hev1')) {
          console.warn(
            '%c[警告] 检测到 H.265/HEVC 编码，浏览器可能不支持！',
            'color: #ff4d4f; font-weight: bold'
          )
        }
      })

      // 创建命名事件处理函数（便于销毁时移除）
      this._eventHandlers.manifestLoaded = () => {
        // console.log('HLS 清单加载成功，视频已存活')
        // 清单加载成功，说明视频已存活，触发 onAlive 回调
        if (typeof this.options.onAlive === 'function') {
          this.options.onAlive()
        }
      }

      this._eventHandlers.manifestParsed = () => {
        // 清单解析完成，预热成功
        if (this.isWarmingUp) {
          this.isWarmingUp = false
          this.clearWarmupTimer()
          if (typeof this.options.onWarmupSuccess === 'function') {
            this.options.onWarmupSuccess()
          }
        }
        // 清单解析完成回调（业务层可在此重置重连计数）
        if (typeof this.options.onParsed === 'function') {
          this.options.onParsed()
        }
        video.play().catch((e) => {
          console.warn('自动播放被阻止:', e)
        })
      }

      this._eventHandlers.error = (_event, data) => {
        console.error('HLS 错误:', data)
        if (!data.fatal) return

        // 检测不支持的编解码器错误（如 H.265/HEVC）
        if (data.details === 'bufferAddCodecError') {
          const codec = data.mimeType || ''
          const isHevc = codec.includes('hvc1') || codec.includes('hev1') || codec.includes('HEVC')
          console.error(
            `[编解码器错误] 浏览器不支持此视频编码: ${codec}`,
            isHevc ? '检测到 H.265/HEVC 编码，浏览器 MSE 不支持，请使用 H.264 编码' : ''
          )
          // 直接触发致命错误，不尝试恢复（编解码器不支持无法恢复）
          if (typeof this.options.onFatal === 'function') {
            this.options.onFatal({
              ...data,
              isUnsupportedCodec: true,
              codecType: isHevc ? 'HEVC' : 'UNKNOWN',
              suggestion: isHevc ? '请联系后端配置 H.264 编码的视频流' : '请检查视频编码格式'
            })
          }
          return
        }

        // 仅当初始 m3u8 清单加载返回 404 时判定为预热中
        // 注意：LEVEL_LOAD_ERROR 在播放中切换清晰度也可能触发，必须排除，避免误判预热
        const is404Error = data.response && data.response.code === 404
        const isManifestLoadError =
          data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR

        if (is404Error && isManifestLoadError) {
          // 404 错误：视频正在预热中，7 秒后重试
          this.handleWarmupRetry()
          return
        }

        // 先调用业务层错误回调，返回 false 表示业务层已自行处理，跳过默认恢复逻辑
        if (typeof this.options.onError === 'function') {
          if (this.options.onError(data) === false) return
        }
        switch (data.type) {
          case Hls.ErrorTypes.NETWORK_ERROR:
            console.log('网络错误，尝试恢复...')
            setTimeout(() => {
              if (this.hls) {
                this.hls.startLoad()
              }
            }, 10000)
            break
          case Hls.ErrorTypes.MEDIA_ERROR:
            console.log('媒体错误，尝试恢复...')
            hls.recoverMediaError()
            break
          default:
            console.log('无法恢复的错误，需业务层重连')
            if (typeof this.options.onFatal === 'function') {
              this.options.onFatal(data)
            }
            break
        }
      }

      // 绑定事件
      hls.on(Hls.Events.MANIFEST_LOADED, this._eventHandlers.manifestLoaded)
      hls.on(Hls.Events.MANIFEST_PARSED, this._eventHandlers.manifestParsed)
      hls.on(Hls.Events.ERROR, this._eventHandlers.error)
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari 原生支持 HLS
      video.src = proxyUrl
      video.addEventListener('loadedmetadata', () => {
        video.play().catch((e) => {
          console.warn('自动播放被阻止:', e)
        })
      })
    }
  }

  handleWarmupRetry() {
    if (this.warmupRetryCount >= this.maxWarmupRetries) {
      console.warn('预热重试已达上限，触发致命错误')
      if (typeof this.options.onFatal === 'function') {
        this.options.onFatal({ type: 'warmup_timeout' })
      }
      return
    }

    this.isWarmingUp = true
    this.warmupRetryCount++
    console.log(
      `视频预热中，${this.warmupRetryInterval / 1000}秒后第 ${this.warmupRetryCount} 次重试...`
    )

    // 通知业务层预热状态
    if (typeof this.options.onWarmup === 'function') {
      this.options.onWarmup(this.warmupRetryCount)
    }

    this.clearWarmupTimer()
    this.warmupRetryTimer = setTimeout(() => {
      if (!this.hls || !this.currentSrc || !this.video) return
      // 重新加载 source
      const proxyUrl = HlsPlayer.toProxyUrl(this.currentSrc)
      this.hls.loadSource(proxyUrl)
    }, this.warmupRetryInterval)
  }

  clearWarmupTimer() {
    if (this.warmupRetryTimer) {
      clearTimeout(this.warmupRetryTimer)
      this.warmupRetryTimer = null
    }
  }

  /**
   * 仅销毁 HLS 实例（保留 video 元素，用于切换流地址时复用）
   */
  destroyHls() {
    this.clearWarmupTimer()
    this.isWarmingUp = false
    this.warmupRetryCount = 0

    if (this.hls) {
      // 移除所有事件监听，防止内存泄漏
      if (this._eventHandlers.manifestLoaded) {
        this.hls.off(
          Hls.Events.MANIFEST_LOADED,
          this._eventHandlers.manifestLoaded
        )
      }
      if (this._eventHandlers.manifestParsed) {
        this.hls.off(
          Hls.Events.MANIFEST_PARSED,
          this._eventHandlers.manifestParsed
        )
      }
      if (this._eventHandlers.error) {
        this.hls.off(Hls.Events.ERROR, this._eventHandlers.error)
      }

      this.hls.destroy()
      this.hls = null
    }

    // 清空事件处理函数引用
    this._eventHandlers = {
      manifestLoaded: null,
      manifestParsed: null,
      error: null
    }
  }

  /**
   * 销毁 HLS 实例并清理 video 元素
   */
  destroy() {
    this.destroyHls()
    this.currentSrc = null
    if (this.video) {
      this.video.pause()
      this.video.removeAttribute('src')
      this.video.load()
      this.video = null
    }
  }
}
