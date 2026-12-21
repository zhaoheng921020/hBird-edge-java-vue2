// =====================================================================
// L1 纯前端 ICE 模拟 Proxy
// 实现真实 AlgorithmService.ice 契约存在的接口：
//   startAlgorithm / stopAlgorithm / stopAllDevices
// 通过 VUE_APP_ICE_MOCK=true 启用（见 src/utils/iceClient.js），
// 业务代码经 iceClient.js 调用，Mock 与真连接可无感切换。
// =====================================================================

class IceMockPrx {
  constructor() {
    // deviceId -> { running }
    this._sessions = new Map()
  }

  _session(deviceId) {
    if (!this._sessions.has(deviceId)) {
      this._sessions.set(deviceId, { running: false })
    }
    return this._sessions.get(deviceId)
  }

  // Mock 语义：iceClient.js 内部会优先调真实 Prx 的 StartSpecialDeviceALG，
  // 仅当 prx.StartSpecialDeviceALG 不存在时（即 Mock 模式）才回落到这个方法。
  // 所以这是适配层，不是真实契约方法。
  startAlgorithm(deviceId) {
    this._session(deviceId).running = true
    return Promise.resolve()
  }

  stopAlgorithm(deviceId) {
    this._session(deviceId).running = false
    return Promise.resolve()
  }

  stopAllDevices() {
    this._sessions.forEach((s) => (s.running = false))
    return Promise.resolve()
  }
}

export const iceMockPrx = new IceMockPrx()
