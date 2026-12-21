# ice-toolkit

**ZeroC ICE 算法服务工具包** — 可独立复制到任意项目使用的纯契约 + 生成 + 服务端 + 客户端测试全套。

## 目录结构

```
ice-toolkit/
├── README.md                          ← 本文件
├── AlgorithmService.ice               ← 唯一信源契约
├── iceGen.js                          ← slice2js 生成脚本
├── generated/                         ← 生成产物（默认输出目录）
│   └── AlgorithmService.js            ← 运行 iceGen.js 后生成
├── HelloIceServer/                    ← C# .NET 10 算法模拟服务端
│   ├── AlgorithmService.ice           ← 与根目录同一份（MSBuild 自动 slice2cs）
│   ├── HelloIceServer.csproj
│   └── Program.cs                     ← 实现 IQNSAlgHandle 接口
└── client/                            ← Node.js 客户端测试
    └── client-real.js                 ← 真实契约 + 真连接 + tcp endpoint
```

## 契约

`AlgorithmService.ice` 定义算法启停接口：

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

## 快速上手（其他项目怎么用）

### 1. 拷贝必要文件

从本包拷出：
```
ice-toolkit/
├── AlgorithmService.ice           ← 契约（slice2js/slice2cs 的输入）
├── iceGen.js                      ← 生成脚本
└── generated/AlgorithmService.js  ← 浏览器/Node 都能用的代理代码
```

### 2. 安装依赖

```bash
npm install ice@3.7.120 slice2js@3.7.110
```

浏览器还需要 `<script src="Ice.js">`（`public/static/ice/Ice.js` 随 Ice npm 包一起分发）。

### 3. 生成（可选，仓库已提交了产物）

```bash
# 输出到默认目录 ice-toolkit/generated/
node iceGen.js

# 或指定输出目录（比如项目内 src/ice/generated/）
node iceGen.js --out src/ice/generated
```

### 4. 浏览器端使用

```js
import '@/ice/generated/AlgorithmService'  // 副作用 import，挂 window.QNServer
const QNServer = window.QNServer

// 建连
const Ice = window.Ice
const comm = Ice.initialize()
const base = comm.stringToProxy('QNServerAlg:ws -h <host> -p <wsPort>')
const prx = await QNServer.IQNSAlgHandlePrx.checkedCast(base)

// 调接口
const sd = new QNServer.SDevice(); sd.strID = 'dev001'
const code = await prx.StartSpecialDeviceALG(sd)
if (code === QNServer.EErrorCode.EECSuccess) {
  console.log('✅ 算法启动成功')
}
```

### 5. Node.js 端使用

```js
const Ice = require('ice').Ice
require('./generated/AlgorithmService.js')   // Node 端直接注册到 Ice._ModuleRegistry

const QNServer = Ice._ModuleRegistry.module('QNServer')
const comm = Ice.initialize()
const base = comm.stringToProxy('QNServerAlg:tcp -h <host> -p 10010')  // Node 用 tcp
const prx = await QNServer.IQNSAlgHandlePrx.checkedCast(base)
// ...
```

## C# 服务端

### 启动

```bash
cd HelloIceServer
dotnet run
```

默认同时监听两个传输层（**必须不同端口**）：
- `tcp:10010` — Node.js / 原生 TCP 客户端
- `ws:10011` — 浏览器 ice.js 客户端

Identity：`QNServerAlg`（客户端 stringToProxy 必须一致）

### endpoint 说明

Ice 3.7 的 `tcp` 和 `ws` 是**独立传输层**，不能绑同一端口。Object Adapter endpoint 字符串：
```csharp
"tcp -h 0.0.0.0 -p 10010:ws -h 0.0.0.0 -p 10011"
```

## 常见坑

| 现象 | 根因 | 修复 |
|---|---|---|
| 生成代码挂 window 而非 module.exports | slice2js IIFE 闭包判断 `typeof(global)`，浏览器端 exports=window | 用副作用 `import` + `window.QNServer` 取 |
| ConnectFailedException | C# 端只监听了 tcp，浏览器 ws 连不上 | 加 `ws -h 0.0.0.0 -p 10011` endpoint |
| ws / tcp 不能绑同一端口 | 独立传输层各自开 socket | 用不同端口 |
| Node 端只能用 tcp | Ice for JavaScript Node.js 版本有原生 TCP socket | 不要用 ws endpoint |

## 与宿主项目的关系

本工具包**不依赖**任何前端项目代码。宿主项目只需：
1. `import '@/ice/generated/AlgorithmService'`（Vue 调用层保留）
2. `.env.development` 里配 `VUE_APP_ICE_ENDPOINT = 'ws -h <host> -p 10011'`

契约改动时更新流程：**改 AlgorithmService.ice → iceGen.js 重新生成 → 同步 HelloIceServer/AlgorithmService.ice → dotnet build + run C# 端**。
