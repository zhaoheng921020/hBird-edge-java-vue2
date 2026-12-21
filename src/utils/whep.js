/**
 * WHEP (WebRTC-HTTP Egress Protocol) 低延迟播放器工具类
 *
 * 播放方式由后端探测决定（后端按浏览器 UA 返回播放地址）：
 *   - 谷歌浏览器：后端返回 whepUrl，走 WHEP 低延迟链路（端到端 200~800ms）
 *   - 360 及其它浏览器：后端只返回 hlsUrl，前端直接走 HLS（见 hls.js）
 * 前端不做浏览器能力探测：后端返回 whepUrl 才走 WHEP，流程与后端 play.html 一致：
 *   1) createOffer → setLocalDescription → 等 ICE 候选收集完成（500ms 上限）
 *   2) POST offer SDP 到后端 whepUrl（Content-Type: application/sdp）
 *   3) 服务端返回 201 Created + answer SDP + Location 头
 *   4) setRemoteDescription(answer) 完成协商，ontrack 收到流后自动播放
 *   5) 销毁时 DELETE Location 释放服务端会话
 *
 * 失败语义：任何协商失败（HTTP 非 201 / 协商异常 / 连接 failed/disconnected）
 * 一次性触发 onFatal，由业务层回落 HLS 兜底，本类不做重试。
 *
 * 用法：
 *   const player = new WhepPlayer({
 *     onFirstFrame: () => { ... },  // 首个视频 track 到达（视频已可播放）
 *     onFatal: (error) => { ... }   // WHEP 不可用（业务层应回落 HLS）
 *   })
 *   player.play(whepUrl, videoEl)
 *   player.destroy()                // 关闭 RTCPeerConnection 并 DELETE 会话
 */
export default class WhepPlayer {
  constructor(options = {}) {
    this.pc = null
    this.video = null
    this.whepUrl = null
    this.sessionUrl = null // WHEP 会话 Location，用于 DELETE 释放
    this.destroyed = false
    this.options = options
    // ICE 候选收集等待上限。
    // ZLM 要求 offer 内携带候选（非 trickle），但默认路由的 host 候选通常
    // 几十毫秒内就绪；多网卡机器（Hyper-V/WSL/VPN 虚拟网卡）枚举全部接口
    // 可能耗时 2s+，等满 play.html 的 2s 上限会白白增加首帧延迟，因此收紧到 500ms
    this.iceGatherTimeout = options.iceGatherTimeout || 500
    // SDP 请求超时
    this.httpTimeout = options.httpTimeout || 10000
  }

  /**
   * 将直播主机地址转换为代理路径，避免 CORS（逻辑与 HlsPlayer.toProxyUrl 一致）
   */
  static toProxyUrl(url) {
    let proxyUrl = url
    const liveHost = process.env.VUE_APP_BASE_API_LIVE
    if (liveHost && url.includes(liveHost)) {
      try {
        const parsed = new URL(url)
        // 开发环境使用 /dev 前缀走代理，生产环境维持相对路径由服务器反代处理
        const apiPrefix = process.env.NODE_ENV === 'development' ? '/dev' : ''
        proxyUrl = apiPrefix + parsed.pathname + parsed.search
      } catch (e) {
        console.error('[WHEP] URL解析失败:', e)
      }
    }
    return proxyUrl
  }

  /**
   * 发起 WHEP 播放（单次协商，失败即触发 onFatal 由业务层回落 HLS）
   * @param {string} whepUrl 后端返回的 WHEP 地址
   * @param {HTMLVideoElement} video video 元素
   * @returns {Promise<boolean>} 协商是否成功（false 表示需回落 HLS）
   */
  async play(whepUrl, video) {
    if (!whepUrl || !video) return false
    this.video = video
    this.whepUrl = whepUrl

    if (typeof RTCPeerConnection === 'undefined') {
      console.warn('[WHEP] 浏览器不支持 WebRTC，需回落 HLS')
      this._fatal({ reason: 'webrtc_unsupported' })
      return false
    }

    this.pc = new RTCPeerConnection({ iceServers: [] })
    this.pc.addTransceiver('video', { direction: 'recvonly' })
    this.pc.addTransceiver('audio', { direction: 'recvonly' })

    const remoteStream = new MediaStream()
    this.pc.ontrack = (evt) => {
      if (this.destroyed) return
      remoteStream.addTrack(evt.track)
      this.video.srcObject = remoteStream
      this.video.play().catch(() => {})
      if (evt.track.kind === 'video' && typeof this.options.onFirstFrame === 'function') {
        this.options.onFirstFrame()
      }
    }

    this.pc.onconnectionstatechange = () => {
      if (this.destroyed || !this.pc) return
      const st = this.pc.connectionState
      if (st === 'failed' || st === 'disconnected') {
        console.warn(`[WHEP] WebRTC 连接异常: ${st}，需回落 HLS`)
        this._fatal({ reason: `connection_${st}` })
      }
    }

    try {
      const offer = await this.pc.createOffer()
      if (this.destroyed) return false
      await this.pc.setLocalDescription(offer)
      // 等 ICE 候选收集完成，确保 offer 里带上全部候选
      await this._waitIceGathering(this.pc)
      if (this.destroyed) return false

      return await this._negotiate()
    } catch (e) {
      if (!this.destroyed) {
        console.error('[WHEP] 协商异常，需回落 HLS:', e)
        this._fatal({ reason: 'negotiate_error', message: e.message })
      }
      return false
    }
  }

  /**
   * 用当前 offer SDP 发起一次 WHEP 协商
   * @returns {Promise<boolean>} 协商是否成功
   */
  async _negotiate() {
    if (this.destroyed || !this.pc) return false
    const offerSdp = this.pc.localDescription
      ? this.pc.localDescription.sdp
      : null
    if (!offerSdp) {
      this._fatal({ reason: 'no_offer' })
      return false
    }

    try {
      const controller = new AbortController()
      const httpTimer = setTimeout(() => controller.abort(), this.httpTimeout)
      let resp
      try {
        resp = await fetch(WhepPlayer.toProxyUrl(this.whepUrl), {
          method: 'POST',
          headers: { 'Content-Type': 'application/sdp' },
          body: offerSdp,
          signal: controller.signal,
          cache: 'no-store'
        })
      } finally {
        clearTimeout(httpTimer)
      }

      if (this.destroyed) return false

      if (resp.status !== 201 && !resp.ok) {
        let detail = ''
        try {
          detail = (await resp.text()).trim().slice(0, 200)
        } catch (e) {
          /* 忽略响应体读取失败 */
        }
        console.error(`[WHEP] HTTP ${resp.status}`, detail)
        this._fatal({ reason: `http_${resp.status}`, status: resp.status, detail })
        return false
      }

      const answerSdp = await resp.text()
      this.sessionUrl = this._rewriteLocation(
        resp.headers.get('Location'),
        this.whepUrl
      )
      if (this.destroyed) return false

      await this.pc.setRemoteDescription({ type: 'answer', sdp: answerSdp })
      return true
    } catch (e) {
      if (!this.destroyed) {
        console.error('[WHEP] 协商异常:', e)
        this._fatal({ reason: 'negotiate_error', message: e.message })
      }
      return false
    }
  }

  /**
   * 等待 ICE 候选收集完成（或超时后直接使用已收集的候选）
   */
  _waitIceGathering(peer) {
    return new Promise((resolve) => {
      if (!peer || peer.iceGatheringState === 'complete') {
        resolve()
        return
      }
      const startedAt = Date.now()
      const finish = () => {
        peer.removeEventListener('icegatheringstatechange', finish)
        clearTimeout(timer)
        // console.log(
        //   `[WHEP] ICE 候选收集耗时 ${Date.now() - startedAt}ms`
        // )
        resolve()
      }
      const timer = setTimeout(finish, this.iceGatherTimeout)
      peer.addEventListener('icegatheringstatechange', finish)
    })
  }

  /**
   * 修正 ZLM 返回的 Location 回环地址：
   * Location 可能形如 http://127.0.0.1:8891/index/api/delete_webrtc?...，
   * 浏览器直接 DELETE 会打到本机 → 失败 → 服务端会话泄漏。
   * 这里把回环主机改写为 WHEP 请求所用的主机（该主机已被证明可达）。
   * Location 头被 CORS 隐藏时返回 null，服务端会话由后端租约到期自动回收。
   */
  _rewriteLocation(location, whepUrl) {
    if (!location) return null
    try {
      const loc = new URL(location, window.location.origin)
      let base
      try {
        base = new URL(whepUrl, window.location.origin)
      } catch (e) {
        base = new URL(window.location.origin)
      }
      const loopback = ['127.0.0.1', 'localhost', '0.0.0.0', '::1', '[::1]']
      if (loopback.includes(loc.hostname)) {
        loc.protocol = base.protocol
        loc.hostname = base.hostname
        loc.port = base.port
      }
      // 与请求走同一代理前缀（whepUrl 可能已被 toProxyUrl 转为相对路径）
      return WhepPlayer.toProxyUrl(loc.toString())
    } catch (e) {
      return null
    }
  }

  _fatal(error) {
    if (this.destroyed) return
    if (typeof this.options.onFatal === 'function') {
      this.options.onFatal(error)
    }
  }

  /**
   * 销毁播放器：关闭 RTCPeerConnection、DELETE 服务端 WHEP 会话、清理 video
   */
  destroy() {
    this.destroyed = true
    if (this.sessionUrl) {
      const url = this.sessionUrl
      this.sessionUrl = null
      fetch(url, { method: 'DELETE', cache: 'no-store' }).catch(() => {
        // DELETE 失败时服务端会话由租约超时自动回收
      })
    }
    if (this.pc) {
      try {
        this.pc.close()
      } catch (e) {
        /* 忽略 */
      }
      this.pc = null
    }
    if (this.video) {
      this.video.srcObject = null
      this.video = null
    }
  }
}
