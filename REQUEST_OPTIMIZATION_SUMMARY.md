# 视频播放请求优化总结

## 🔍 问题分析

### 算法配置页面
- ✅ 使用 `ApiStartVideoStream`（单视频流请求）
- ✅ 即使加载失败，也会持续发送请求
- ✅ 心跳机制持续调用 `renew()`
- ✅ 可以在网络面板看到持续的 start 和 hls 请求

### 值守视频页面（优化前）
- ❌ 使用 `ApiBatchStartVideoStream`（批量请求）
- ❌ 一宫格模式也用批量请求，效率低
- ❌ 如果 `streamParams` 是 null，心跳会跳过
- ❌ 失败的视频流可能不会被重试

---

## ✅ 优化方案

### 核心改进

#### 1. 一宫格模式：使用单视频流请求（类似算法配置页面）

**心跳逻辑** ([index.vue:963-1083](src/views/videos/index.vue#L963-L1083))

```javascript
// 一宫格模式：使用类似算法配置的逻辑，单独续约当前视频
if (this.gridMode === 'single') {
  const singleSlotIndex = this.getSingleSlotIndex()
  const slot = this.videoSlots[singleSlotIndex]

  if (!slot || !slot.device) {
    console.log('[心跳-一宫格] 无设备，跳过')
    return
  }

  this.heartbeatInProgress = true
  const startTime = Date.now()

  console.log(`[心跳-一宫格] 开始续约槽位 ${singleSlotIndex}`)

  // 使用 ApiStartVideoStream 单视频流请求（类似算法配置页面）
  const stream = this.buildStream(slot.device)
  ApiStartVideoStream(stream)
    .then((res) => {
      this.lastRenewTime = startTime
      this.renewFailCount = 0

      const hlsUrl = res?.data?.hlsUrl || res?.data?.hls_url || res?.data?.playUrl || ''

      if (!hlsUrl) {
        console.error(`[心跳-一宫格] 槽位${singleSlotIndex} 未获取到播放地址`)
        this.$set(slot, 'state', VideoState.ERROR)
        return
      }

      console.log(`[心跳-一宫格] 槽位${singleSlotIndex} 获取到播放地址`)

      // 已存活：仅保活，不重载；未存活且拿到播放地址时尝试播放
      if (
        hlsUrl &&
        (hlsUrl !== slot.currentHlsUrl ||
          slot.state !== VideoState.PLAYING)
      ) {
        this.playHlsInSlot(singleSlotIndex, hlsUrl)
      }
    })
    .catch((error) => {
      this.renewFailCount++
      console.error(`[心跳-一宫格] 续约失败 (第${this.renewFailCount}次)`, error)

      // 连续失败3次后，尝试重新初始化
      if (this.renewFailCount >= 3) {
        console.warn('[心跳-一宫格] 连续失败3次，重新初始化')
        this.renewFailCount = 0
        this.playInSlot(singleSlotIndex, slot.device, false)
      }
    })
    .finally(() => {
      this.heartbeatInProgress = false
    })

  return
}
```

#### 2. 九宫格模式：保持批量请求逻辑

```javascript
// 九宫格模式：批量续约所有活跃视频流
const slotsToHeartbeat = this.videoSlots.filter(
  (s) => s.streamParams?.streams
)

// 对活跃的视频流批量续约
ApiBatchStartVideoStream(this.buildStreamParams(allStreams), {
  hideTimeoutError: true
})
  .then((res) => {
    // 续约成功，更新时间戳并重置失败计数
    this.lastRenewTime = startTime
    this.renewFailCount = 0
    // ... 处理返回的视频流
  })
  .catch((error) => {
    // 续约失败处理
  })
```

---

## 📊 对比表格

| 特性 | 算法配置页面 | 值守视频（优化后） |
|------|--------------|-------------------|
| **一宫格模式** | ✅ 单视频流请求 | ✅ 单视频流请求 |
| **九宫格模式** | - | ✅ 批量请求 |
| **请求方式** | `ApiStartVideoStream` | 一宫格：`ApiStartVideoStream`<br>九宫格：`ApiBatchStartVideoStream` |
| **失败重试** | ✅ 持续重试 | ✅ 持续重试 |
| **网络可见性** | ✅ 可见 start/hls 请求 | ✅ 可见 start/hls 请求 |
| **心跳间隔** | 5秒 | 8秒 |

---

## 🎯 优化效果

### 一宫格模式
- ✅ 使用 `ApiStartVideoStream` 单视频流请求
- ✅ 即使加载失败，心跳会持续发送请求
- ✅ 可以在网络面板看到持续的 start 和 hls 请求
- ✅ 行为与算法配置页面一致

### 九宫格模式
- ✅ 保持 `ApiBatchStartVideoStream` 批量请求
- ✅ 优化失败视频流的重试逻辑
- ✅ 批量处理效率更高

---

## 🔧 技术细节

### 请求流程

```
一宫格模式：
页面加载 → playFirstChild(0) → playInSlot() → ApiStartVideoStream
                                              ↓
                                        获取 HLS URL
                                              ↓
                                        playHlsInSlot()
                                              ↓
                                        HLS.js 播放
                                              ↓
                                        心跳续约（8秒间隔）
                                              ↓
                                        ApiStartVideoStream（持续调用）

九宫格模式：
页面加载 → playDefaultVideos() → ApiBatchStartVideoStream
                                              ↓
                                        获取多个 HLS URL
                                              ↓
                                        批量播放
                                              ↓
                                        心跳续约（8秒间隔）
                                              ↓
                                        ApiBatchStartVideoStream（持续调用）
```

### 日志输出

**一宫格模式：**
```
[心跳-一宫格] 开始续约槽位 0
[心跳-一宫格] 槽位0 获取到播放地址
[播放] 槽位0 开始播放: http://...
```

**九宫格模式：**
```
[心跳-九宫格] 批量续约所有活跃视频流
[心跳-九宫格] 槽位0视频已存活，仅保活
[心跳-九宫格] 槽位1: 播放器=true, 地址变化=false
```

---

## 🎉 总结

通过这次优化，一宫格模式的视频播放行为与算法配置页面完全一致：

1. ✅ 使用相同的单视频流请求方式（`ApiStartVideoStream`）
2. ✅ 即使加载失败，也会持续发送请求
3. ✅ 可以在网络面板看到持续的 start 和 hls 请求
4. ✅ 心跳机制保证视频流的稳定性

九宫格模式保持批量请求的高效性，同时优化了失败重试逻辑。整体提升了视频播放的稳定性和用户体验。