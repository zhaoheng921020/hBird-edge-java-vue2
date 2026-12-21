/**
 * 全局 WebSocket 服务
 * 用于管理跨页面的长连接，避免组件销毁导致连接丢失
 */
class WebSocketService {
  constructor() {
    this.ws = null
    this.reconnectAttempts = 0 // 重连次数
    this.maxReconnectAttempts = 5 // 最大重连次数
    this.listeners = new Set() // 监听器集合
    this.url = null // WebSocket 地址
    this.isConnecting = false // 是否正在连接中
  }

  /**
   * 连接 WebSocket
   * @param {string} url - WebSocket 地址
   */
  connect(url) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      // console.log('[GlobalWS] 已存在连接，跳过')
      return
    }

    if (this.isConnecting) {
      // console.log('[GlobalWS] 正在连接中，跳过')
      return
    }

    this.url = url
    this.isConnecting = true

    try {
      this.ws = new WebSocket(url)

      this.ws.onopen = () => {
        this.reconnectAttempts = 0
        this.isConnecting = false
      }

      this.ws.onmessage = (event) => {
        try {
          const rawData = JSON.parse(event.data)
          // 通知所有监听器
          this.notifyListeners(rawData)
        } catch (error) {
          console.error('[GlobalWS] 解析消息失败:', error)
        }
      }

      this.ws.onerror = (error) => {
        console.error('[GlobalWS] 连接错误:', error)
        this.isConnecting = false
        this.reconnect()
      }

      this.ws.onclose = () => {
        this.isConnecting = false
      }
    } catch (error) {
      console.error('[GlobalWS] 创建连接失败:', error)
      this.isConnecting = false
    }
  }

  /**
   * 重连
   */
  reconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts && this.url) {
      this.reconnectAttempts++
      const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000)
      // console.log(
      //   `[GlobalWS] 第${this.reconnectAttempts}次重连，${delay / 1000}秒后执行`
      // )

      setTimeout(() => {
        this.connect(this.url)
      }, delay)
    }
  }

  /**
   * 关闭连接
   */
  close() {
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
    this.reconnectAttempts = 0
    this.isConnecting = false
    // console.log('[GlobalWS] 连接已关闭')
  }

  /**
   * 添加监听器
   * @param {Function} callback - 回调函数
   */
  addListener(callback) {
    this.listeners.add(callback)
    // console.log(`[GlobalWS] 添加监听器，当前共 ${this.listeners.size} 个`)
  }

  /**
   * 移除监听器
   * @param {Function} callback - 回调函数
   */
  removeListener(callback) {
    this.listeners.delete(callback)
    // console.log(`[GlobalWS] 移除监听器，当前共 ${this.listeners.size} 个`)
  }

  /**
   * 通知所有监听器
   * @param {Object} data - 数据
   */
  notifyListeners(data) {
    this.listeners.forEach((callback) => {
      try {
        callback(data)
      } catch (error) {
        console.error('[GlobalWS] 监听器执行错误:', error)
      }
    })
  }

  /**
   * 获取连接状态
   */
  isConnected() {
    return this.ws && this.ws.readyState === WebSocket.OPEN
  }
}

// 导出单例
export const wsService = new WebSocketService()

export default wsService
