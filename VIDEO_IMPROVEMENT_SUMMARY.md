# 视频播放稳定性改进方案

## 📋 改进概览

借鉴 `VideoAlgorithm.vue` 的心跳续约机制，优化 `videos/index.vue` 的视频播放稳定性，同时保留九宫格的批量请求逻辑。

## 🎯 核心设计

### 九宫格模式
- 保持原有的 `ApiBatchStartVideoStream` 批量请求
- 优化心跳保活机制
- 添加续约防抖和失败重试

### 一宫格模式
- 借鉴 `videoPlayer mixin` 的逻辑
- 使用单视频流续约机制
- 添加页面可见性监听

## ✅ 实施的改进

### 1. 数据层改进

#### 新增数据属性
```javascript
data() {
  return {
    // ... 原有属性
    
    // 续约防抖：记录上次续约时间
    lastRenewTime: 0,
    
    // 续约失败计数
    renewFailCount: 0,
    
    // 页面可见性监听标记
    visibilityListenerAdded: false
  }
}
```

### 2. 心跳保活改进

#### 添加续约防抖
```javascript
// 防抖：距上次续约不足 4 秒则跳过
const minInterval = 4000
if (Date.now() - this.lastRenewTime < minInterval) {
  console.log('[心跳] 续约间隔过短，跳过')
  return
}
```

#### 添加失败重试机制
```javascript
// 续约失败
this.renewFailCount++
console.error(`[心跳] 续约失败 (第${this.renewFailCount}次)`, error)

// 连续失败3次后，尝试重新初始化视频流
if (this.renewFailCount >= 3) {
  console.warn('[心跳] 连续失败3次，尝试重新初始化')
  this.renewFailCount = 0
  // 对未存活的视频重新初始化
  slotsToHeartbeat.forEach((slot, idx) => {
    if (slot.device && !this.isVideoActive(slot)) {
      console.log(`[心跳] 重新初始化槽位${idx}`)
      this.playInSlot(idx, slot.device, false)
    }
  })
}
```

#### 区分模式的心跳策略
```javascript
// 收集需要续约的视频流
let slotsToHeartbeat

if (this.gridMode === 'single') {
  // 一宫格模式：只保活当前显示的槽位
  const singleSlotIndex = this.getSingleSlotIndex()
  const singleSlot = this.videoSlots[singleSlotIndex]
  slotsToHeartbeat = singleSlot?.streamParams?.streams ? [singleSlot] : []
} else {
  // 九宫格模式：保活所有有视频的槽位
  slotsToHeartbeat = this.videoSlots.filter((s) => s.streamParams?.streams)
}
```

### 3. 页面可见性监听

#### 添加监听器
```javascript
// 添加页面可见性监听
addVisibilityListener() {
  if (this.visibilityListenerAdded) return

  document.addEventListener('visibilitychange', this.onVisibilityChange)
  document.addEventListener('fullscreenchange', this.onFullscreenChange)
  document.addEventListener('webkitfullscreenchange', this.onFullscreenChange)

  this.visibilityListenerAdded = true
}
```

#### 页面切回时立即续约
```javascript
onVisibilityChange() {
  if (document.visibilityState === 'visible') {
    console.log('[页面切回] 触发续约')
    // 页面切回时立即续约，确保视频流不中断
    this.heartbeatAllSlots()
  } else {
    console.log('[页面切走] 暂停操作')
  }
}
```

### 4. 播放器管理改进

#### 添加致命错误重连机制
```javascript
onFatal: (error) => {
  console.error(`[播放] 槽位${slotIndex}致命错误:`, error)
  if (slot.player && !slot.player.destroyed) {
    this.$set(slot, 'state', VideoState.ERROR)
    // 致命错误时尝试重新连接
    slot.fatalReconnectCount = (slot.fatalReconnectCount || 0) + 1

    if (slot.fatalReconnectCount <= VideoConfig.MAX_FATAL_RECONNECT) {
      console.log(`[播放] 槽位${slotIndex}尝试重新连接 (第${slot.fatalReconnectCount}次)`)
      setTimeout(() => {
        if (slot.device && slot.currentHlsUrl) {
          this.playHlsInSlot(slotIndex, slot.currentHlsUrl)
        }
      }, 2000)
    } else {
      console.error(`[播放] 槽位${slotIndex}重连失败次数已达上限，停止重连`)
    }
  }
}
```

#### 清理视频元素事件监听
```javascript
// 清理视频元素事件监听
video.onplaying = null
video.onpause = null
video.onerror = null
```

### 5. 日志改进

#### 添加清晰的状态日志前缀
- `[心跳]` - 心跳相关操作
- `[播放]` - 播放器相关操作
- `[预热]` - 预热相关操作
- `[播放请求]` - API 请求相关操作
- `[停止]` - 停止播放相关操作
- `[选择摄像头]` - 摄像头选择相关操作
- `[页面切回]` / `[页面切走]` - 页面可见性相关操作

### 6. 错误处理改进

#### 添加递增重试延迟
```javascript
const retryDelay = 1500 * (attempt + 1) // 递增重试延迟
console.log(`[预热] ${retryDelay}ms 后重试`)
```

#### 更完善的错误状态处理
```javascript
if (!hlsUrl) {
  console.error(`[播放请求] 槽位${slotIndex} 未获取到播放地址`)
  this.$set(this.videoSlots[slotIndex], 'state', VideoState.ERROR)
  return
}
```

## 📊 改进效果

### 稳定性提升
- ✅ 避免频繁续约导致的性能问题（4秒防抖）
- ✅ 自动恢复失败的视频流（连续失败3次重新初始化）
- ✅ 页面切回时视频流不中断（立即续约）
- ✅ 致命错误自动重连（最多2次）
- ✅ 清理视频元素事件监听，避免内存泄漏

### 可维护性提升
- ✅ 清晰的日志输出，便于调试
- ✅ 统一的错误处理机制
- ✅ 完善的状态管理

### 兼容性保持
- ✅ 九宫格模式保持原有的批量请求逻辑
- ✅ 一宫格模式借鉴 videoPlayer mixin 的逻辑
- ✅ 不影响现有功能和用户体验

## 🔧 技术细节

### 心跳间隔
- 心跳间隔：8秒（`VideoConfig.HEARTBEAT_INTERVAL`）
- 续约防抖：4秒
- 失败重试阈值：3次

### 重连机制
- 预热重试：最多3次，递增延迟（1.5秒、3秒、4.5秒）
- 播放请求重试：最多3次，递增延迟（3秒、6秒、9秒）
- 致命错误重连：最多2次，固定延迟（2秒）

### 播放器配置
- 最大预热重试次数：10次（`VideoConfig.MAX_WARMUP_RETRIES`）
- 预热重试间隔：7秒（`VideoConfig.WARMUP_RETRY_INTERVAL`）
- 致命错误最大重连次数：2次（`VideoConfig.MAX_FATAL_RECONNECT`）

## 📝 注意事项

1. **日志输出**：改进后的代码包含详细的日志输出，生产环境可根据需要调整日志级别。

2. **性能影响**：防抖机制可以避免频繁续约，减少不必要的 API 请求。

3. **错误恢复**：自动重连机制可以在网络波动等情况下自动恢复视频播放，无需用户手动刷新。

4. **内存管理**：完善的事件监听清理可以避免内存泄漏，特别是在频繁切换视频的场景下。

## 🎉 总结

通过借鉴 `VideoAlgorithm.vue` 的优秀实践，我们在保留原有功能的基础上，显著提升了视频播放的稳定性。改进后的代码具有更好的容错能力、更完善的错误处理机制、更清晰的日志输出，同时保持了良好的兼容性和可维护性。