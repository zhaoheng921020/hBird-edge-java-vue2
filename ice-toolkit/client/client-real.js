// 真实契约测试：调 QNServer.IQNSAlgHandlePrx
// 运行前先：node ../iceGen.js  生成 AlgorithmService.js 到 ../generated/
const Ice = require('ice').Ice
require('../generated/AlgorithmService.js')

const QNServer = Ice._ModuleRegistry.module('QNServer')

const SERVER_IP = '192.168.0.103'
const IDENTITY = 'QNServerAlg' // 你指定的
const ENDPOINT = `tcp -h ${SERVER_IP} -p 10010` // Node.js 用 tcp

;(async () => {
  console.log('=== 真实 AlgorithmService.ice 契约测试 ===\n')
  console.log(`接口: IQNSAlgHandle`)
  console.log(`Identity: ${IDENTITY}`)
  console.log(`Endpoint: ${ENDPOINT}\n`)

  let comm = null
  try {
    comm = Ice.initialize()
    const base = comm.stringToProxy(`${IDENTITY}:${ENDPOINT}`)
    console.log('正在 checkedCast → IQNSAlgHandle ...')
    const prx = await QNServer.IQNSAlgHandlePrx.checkedCast(base)
    if (!prx)
      throw new Error(
        '对象类型校验失败: ' + IDENTITY + ' 不是 IQNSAlgHandle 实现'
      )
    console.log('✅ checkedCast 成功!\n')

    // 构造最小 SDevice（只填 strID）
    const sd = new QNServer.SDevice()
    sd.strID = 'CAM-0101'

    // 调 StartSpecialDeviceALG(SDevice)
    const code1 = await prx.StartSpecialDeviceALG(sd)
    console.log(
      `[StartSpecialDeviceALG("CAM-0101")] → ${code1} (EECSuccess=${QNServer.EErrorCode.EECSuccess})`
    )

    // 调 StopSpecialDeviceALG(string)
    const code2 = await prx.StopSpecialDeviceALG('CAM-0101')
    console.log(`[StopSpecialDeviceALG("CAM-0101")] → ${code2}`)

    // 调 StopALLDeviceALG
    const code3 = await prx.StopALLDeviceALG()
    console.log(`[StopALLDeviceALG] → ${code3}`)

    console.log(
      '\n🎉🎉🎉 全链路通了！Vue 前端只要把 ws 换 tcp + 方法名对齐就能用'
    )
  } catch (e) {
    console.error('\n❌ 失败:', e.message || e)
    console.error('   name:', e.name)
  } finally {
    if (comm) comm.destroy()
  }
})()
