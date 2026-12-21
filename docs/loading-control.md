# Loading 遮罩层控制说明

## 概述

在长连接（WebSocket、轮询等）场景下，你可能希望禁用 HTTP 请求的 loading 遮罩层，避免频繁闪烁影响用户体验。

## 使用方式

### 方式一：单个请求隐藏 loading

在调用 API 时传递 `{ hideLoading: true }` 配置：

```javascript
import { ApiAlgorithmConfigGet } from '@/api/algorithm'

// 查询设备算法配置时不显示 loading
ApiAlgorithmConfigGet(deviceId, { hideLoading: true })
```

### 方式二：全局控制 loading 显示

在长连接建立期间，可以全局禁用所有请求的 loading：

```javascript
import { setGlobalLoading } from '@/utils/request'

// 建立 WebSocket 连接前，全局禁用 loading
setGlobalLoading(true)

// ... 建立 WebSocket 连接 ...
wsService.connect(url)

// 连接关闭后，恢复正常 loading 显示
setGlobalLoading(false)
```

## 完整示例

### WebSocket 场景

```javascript
import { wsService } from '@/utils/websocket'
import { setGlobalLoading } from '@/utils/request'

export default {
  methods: {
    connectWebSocket() {
      // 连接前禁用 loading
      setGlobalLoading(true)

      const url = `ws://${process.env.VUE_APP_SERVER_HOST}/ws/edge-algorithm-events`

      wsService.connect(url)

      // 监听连接状态
      // 连接成功或失败后恢复 loading
      setTimeout(() => {
        setGlobalLoading(false)
      }, 1000)
    },

    disconnectWebSocket() {
      wsService.close()
      // 恢复 loading
      setGlobalLoading(false)
    }
  }
}
```

### 轮询场景

```javascript
import { setGlobalLoading } from '@/utils/request'

export default {
  data() {
    return {
      pollingTimer: null
    }
  },

  methods: {
    startPolling() {
      // 开始轮询前禁用 loading
      setGlobalLoading(true)

      this.pollingTimer = setInterval(() => {
        this.fetchData()
      }, 5000)
    },

    stopPolling() {
      if (this.pollingTimer) {
        clearInterval(this.pollingTimer)
        this.pollingTimer = null
      }
      // 恢复 loading
      setGlobalLoading(false)
    }
  }
}
```

## 注意事项

1. **记得恢复 loading**：使用全局控制后，一定要在适当时机恢复 loading 显示，否则后续所有请求都不会显示 loading
2. **优先级**：`setGlobalLoading(true)` 会覆盖单个请求的 `hideLoading: false` 配置
3. **自动清理**：如果页面组件销毁，建议在 `beforeDestroy` 钩子中恢复 loading 状态

## 已支持的 API

所有 API 函数都已支持传递 config 参数：

- ✅ 所有 `src/api/algorithm.js` 中的 API
- ✅ 所有 `src/api/equipment.js` 中的 API
- ✅ 其他 API 文件需要自行添加 `config = {}` 参数支持
