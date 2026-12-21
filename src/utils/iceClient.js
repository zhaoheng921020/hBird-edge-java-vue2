// =====================================================================
// ICE 连接封装层（真实 AlgorithmService.ice 契约对齐版）
// - VUE_APP_ICE_MOCK=true → src/utils/iceMock.js（纯前端模拟）
// - 否则 → WebSocket 直连 C# 算法服务（VUE_APP_ICE_ENDPOINT）
//
// 真实契约接口：IQNSAlgHandle（算法启停）
//   StartSpecialDeviceALG(SDevice sd)   → EErrorCode
//   StopSpecialDeviceALG(string id)     → EErrorCode
//   StopALLDeviceALG()                  → EErrorCode
//   StartAllDeviceALG(SDevice[] sds)    → EErrorCode
//   AlgImageHandle(...)                 → EErrorCode
//
// 业务适配层：保持 startAlgorithm / stopAlgorithm 等语义化方法名，
// 内部构造最小 SDevice 后调真实 Prx；Mock 实现与之对齐。
// =====================================================================
import { iceMockPrx } from './iceMock'

// 生成代码 slice2js 输出是 IIFE 闭包格式，webpack 浏览器环境下闭包把值挂到 window
// （而非 module.exports），所以这里只做副作用 import，然后从 window 取
import '@/ice/generated/AlgorithmService'
const QNServer = window.QNServer

const USE_MOCK = process.env.VUE_APP_ICE_MOCK === 'true'
const ICE_IDENTITY = process.env.VUE_APP_ICE_IDENTITY || 'QNServerAlg'
const ICE_ENDPOINT =
  process.env.VUE_APP_ICE_ENDPOINT || 'ws -h 127.0.0.1 -p 10010'

let _communicator = null
let _algHandlePrx = null // IQNSAlgHandlePrx

// ----------------------------------------------------------------
// 建连（checkedCast 才真正建连 + 对象类型校验）
// ----------------------------------------------------------------
async function getAlgHandlePrx() {
  if (USE_MOCK) return iceMockPrx
  if (_algHandlePrx) return _algHandlePrx
  if (!QNServer || !QNServer.IQNSAlgHandlePrx) {
    throw new Error('生成代码缺失 IQNSAlgHandlePrx：请执行 npm run ice:gen')
  }
  try {
    if (!_communicator) {
      const Ice = window.Ice
      _communicator = Ice.initialize()
    }
    const base = _communicator.stringToProxy(`${ICE_IDENTITY}:${ICE_ENDPOINT}`)
    _algHandlePrx = await QNServer.IQNSAlgHandlePrx.checkedCast(base)
  } catch (e) {
    _algHandlePrx = null
    throw new Error(
      `ICE 连接失败（${e.message || e}），endpoint=${ICE_ENDPOINT}`
    )
  }
  if (!_algHandlePrx) {
    throw new Error(
      `ICE 对象类型校验失败：${ICE_IDENTITY} 不是 IQNSAlgHandle 实现`
    )
  }
  return _algHandlePrx
}

// ----------------------------------------------------------------
// 业务适配层：保持语义化方法名 + 统一 EECSuccess 校验
// ----------------------------------------------------------------

// 构造最小 SDevice（真实契约 StartSpecialDeviceALG 要求完整 SDevice，
// 但服务端 mock 只用到 strID，其他字段用默认值即可）
function makeSDevice(deviceId) {
  const sd = new QNServer.SDevice()
  sd.strID = deviceId
  return sd
}

// EErrorCode.EECSuccess = 0
function isSuccess(code) {
  const success = QNServer.EErrorCode.EECSuccess
  return (
    code === success ||
    code === (success && success.value !== undefined ? success.value : 0)
  )
}

export async function startAlgorithm(deviceId) {
  const prx = await getAlgHandlePrx()
  // Mock 模式：iceMockPrx.startAlgorithm 返回 void；真连接：返回 EErrorCode
  if (prx.StartSpecialDeviceALG) {
    const code = await prx.StartSpecialDeviceALG(makeSDevice(deviceId))
    if (!isSuccess(code))
      throw new Error(`StartSpecialDeviceALG 返回错误码: ${code}`)
  } else {
    await prx.startAlgorithm(deviceId)
  }
}

export async function stopAlgorithm(deviceId) {
  const prx = await getAlgHandlePrx()
  if (prx.StopSpecialDeviceALG) {
    const code = await prx.StopSpecialDeviceALG(deviceId)
    if (!isSuccess(code))
      throw new Error(`StopSpecialDeviceALG 返回错误码: ${code}`)
  } else {
    await prx.stopAlgorithm(deviceId)
  }
}

export async function stopAllDevices() {
  const prx = await getAlgHandlePrx()
  if (prx.StopALLDeviceALG) {
    const code = await prx.StopALLDeviceALG()
    if (!isSuccess(code))
      throw new Error(`StopALLDeviceALG 返回错误码: ${code}`)
  } else if (prx.stopAllDevices) {
    await prx.stopAllDevices()
  }
}

// ----------------------------------------------------------------
// 释放
// ----------------------------------------------------------------
export function destroyIce() {
  _algHandlePrx = null
  if (_communicator) {
    try {
      _communicator.destroy()
    } catch (e) {}
    _communicator = null
  }
}

// =====================================================================
// Vue 插件：this.$ice.*
// =====================================================================
export default {
  install(Vue) {
    Vue.prototype.$ice = {
      isMock: USE_MOCK,
      startAlgorithm,
      stopAlgorithm,
      stopAllDevices,
      destroyIce
    }
  }
}
