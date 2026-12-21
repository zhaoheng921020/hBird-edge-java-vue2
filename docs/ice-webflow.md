# ICE 算法服务链路文档

## 1. 总览

```
slice/AlgorithmService.ice          ← 唯一信源契约
  │
  ├── C# 服务端 (zeroc.ice.net 3.7.12)
  │     Program.cs
  │     监听: tcp:10010 + ws:10011
  │     Identity: QNServerAlg
  │
  └── 前端
        public/static/ice/Ice.js   ← Ice.js 浏览器运行时（挂 window.Ice）
        src/ice/generated/AlgorithmService.js  ← slice2js 生成（挂 window.QNServer）
        src/utils/iceClient.js       ← 业务封装层（this.$ice.*）
        src/utils/iceMock.js         ← Mock 模式实现（纯前端模拟）
```

## 2. 契约

`slice/AlgorithmService.ice` 定义算法启停接口：

```slice
module QNServer {
  interface IQNSAlgHandle {
    EErrorCode StartSpecialDeviceALG(SDevice sd);
    EErrorCode StopSpecialDeviceALG(string strDeviceID);
    EErrorCode StopALLDeviceALG();
    EErrorCode StartAllDeviceALG(SDevice[] sds);
    EErrorCode AlgImageHandle(SDevice sd, byte[] seqImg, SAlgConfig sac);
  };
  enum EErrorCode { EECSuccess=0, EECFail=1, ... };
  struct SDevice { strID, strPos, strRtspUrl, ... };
};
```

## 3. C# 服务端

**文件**：`hello-ice-test/HelloIceServer/Program.cs` + `.csproj`

**关键配置**：

- NuGet：`zeroc.ice.net 3.7.12` + `zeroc.icebuilder.msbuild 5.0.9`
- MSBuild 自动 slice2cs（`<IceCompile Include="AlgorithmService.ice" />`）
- Identity：`QNServerAlg`
- Endpoint（两种传输，**不同端口**）：
  ```csharp
  "tcp -h 0.0.0.0 -p 10010:ws -h 0.0.0.0 -p 10011"
  ```

**⚠️ Ice 3.7 的 tcp / ws 是独立传输层**，tcp endpoint 只接原生 TCP，ws endpoint 才接浏览器 WebSocket，**不能绑同一端口**。

**启动**：

```powershell
cd C:\Users\admin\hello-ice\HelloIceServer
dotnet run
# 期望输出：
#   TCP  监听: tcp://0.0.0.0:10010
#   WS   监听: ws://0.0.0.0:10011
```

## 4. 前端依赖

### 4.1 Ice.js 浏览器运行时

`public/index.html` 通过 `<script>` 引入：

```html
<script src="/static/ice/Ice.js"></script>
```

挂载到 `window.Ice`，前端代码通过 `window.Ice.initialize()` 创建 Communicator。

### 4.2 生成代码

`src/ice/generated/AlgorithmService.js` 由 `slice2js` 生成，格式是 IIFE 闭包：

```js
(function(module, require, exports) {
  // ... 定义 QNServer.SDevice, QNServer.EErrorCode, QNServer.IQNSAlgHandlePrx ...
  exports.QNServer = QNServer;
})(/* module */, /* require */, window)  // ← 浏览器端 exports = window
```

**⚠️ webpack 不会把它当 ES module 导出**，所以 `import * as gen` 拿不到值。必须用副作用 import + 从 `window.QNServer` 取：

```js
import '@/ice/generated/AlgorithmService' // 只执行（挂 window）
const QNServer = window.QNServer // 从 window 取
```

## 5. 业务封装层

**文件**：`src/utils/iceClient.js`

### 5.1 环境变量

`.env.development`：

```
VUE_APP_ICE_MOCK = false          # false=真连接 WebSocket
VUE_APP_ICE_IDENTITY = QNServerAlg
VUE_APP_ICE_ENDPOINT = ws -h 192.168.0.103 -p 10011
```

### 5.2 建连流程

```
getAlgHandlePrx()
  ├─ USE_MOCK → 直接返回 iceMockPrx
  └─ 真连接路径：
       1. Ice.initialize() → Communicator
       2. communicator.stringToProxy("QNServerAlg:ws -h ...") → 基础代理
       3. QNServer.IQNSAlgHandlePrx.checkedCast(base) → 类型校验 + 真正建连
       4. 失败抛 "ICE 连接失败" / "对象类型校验失败"
```

### 5.3 业务方法

封装层保持语义化方法名，内部做 SDevice 构造 + EECSuccess 校验：

| 语义化方法                 | 真实契约调用                                                | 返回校验     |
| -------------------------- | ----------------------------------------------------------- | ------------ |
| `startAlgorithm(deviceId)` | `prx.StartSpecialDeviceALG(new SDevice { strID=deviceId })` | `EECSuccess` |
| `stopAlgorithm(deviceId)`  | `prx.StopSpecialDeviceALG(deviceId)`                        | `EECSuccess` |
| `stopAllDevices()`         | `prx.StopALLDeviceALG()`                                    | `EECSuccess` |

### 5.4 Vue 插件注册

`src/main.js`：

```js
import icePlugin from '@/utils/iceClient'
Vue.use(icePlugin)
// 业务代码里直接 this.$ice.startAlgorithm(deviceId)
```

`this.$ice` 暴露：`isMock / startAlgorithm / stopAlgorithm / stopAllDevices / destroyIce`

## 6. Mock 层

**文件**：`src/utils/iceMock.js`

`VUE_APP_ICE_MOCK=true` 时走 Mock，不需要任何后端服务。Mock 实现的方法名与业务层一致（`startAlgorithm / stopAlgorithm / stopAllDevices`），内部仅维护 `_sessions = new Map()` 状态。

## 7. 链路时序

```
Vue 组件 this.$ice.startAlgorithm('dev001')
  │
  ├─ iceClient.getAlgHandlePrx() 懒加载
  │   └─ Ice.initialize() → communicator.stringToProxy("QNServerAlg:ws -h 192.168.0.103 -p 10011")
  │   └─ IQNSAlgHandlePrx.checkedCast()
  │       └─ 浏览器发起 WebSocket Upgrade → ws://192.168.0.103:10011/
  │           └─ C# Ice 运行时握手成功 → 返回代理实例
  │
  ├─ makeSDevice('dev001') → new QNServer.SDevice() + sd.strID='dev001'
  │
  ├─ prx.StartSpecialDeviceALG(sd)
  │   └─ 序列化 Ice 协议消息 → 经 WebSocket 发送
  │       └─ C# MockAlgHandle.StartSpecialDeviceALG() → return EECSuccess
  │           └─ 控制台打印 "[StartSpecialDeviceALG] device=dev001"
  │
  └─ isSuccess(EECSuccess) → true → void
```

## 8. 常见坑

| 现象                          | 根因                                                | 修复                                     |
| ----------------------------- | --------------------------------------------------- | ---------------------------------------- |
| 生成代码缺失 IQNSAlgHandlePrx | `import * as gen` 从 IIFE 闭包拿不到 module.exports | 改用 `import` 副作用 + `window.QNServer` |
| ConnectFailedException        | C# 端只监听了 tcp，没有 ws endpoint                 | 加 `ws -h 0.0.0.0 -p 10011` endpoint     |
| ws / tcp 不能绑同一端口       | Ice 3.7 不同传输是独立 socket                       | 用不同端口                               |
| C# 服务端没打印 ws 监听       | Program.cs 没重启到新版本                           | Ctrl+C → dotnet build → dotnet run       |
