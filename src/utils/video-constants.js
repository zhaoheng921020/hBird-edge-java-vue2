/**
 * 视频状态枚举
 */
export const VideoState = {
  IDLE: 'idle', // 无视频
  LOADING: 'loading', // 初始加载中
  WARMING_UP: 'warming', // 预热中（HLS 返回 404）
  ALIVE: 'alive', // 已存活（清单返回 200）
  PLAYING: 'playing', // 正在播放
  ERROR: 'error' // 错误状态
}

/**
 * 视频配置常量
 */
export const VideoConfig = {
  // 心跳间隔（毫秒）- 建议为后端 ttlSeconds 的一半
  HEARTBEAT_INTERVAL: 5000,

  // 预热重试配置
  MAX_WARMUP_RETRIES: 10,
  WARMUP_RETRY_INTERVAL: 7000,

  // 致命错误最大重连次数
  MAX_FATAL_RECONNECT: 2,

  // 保活时长（秒）
  TTL_SECONDS: 10,

  // 切换设备防抖（毫秒）：防抖窗口内多次点击，只加载最后一次选中设备的视频流
  // 取较小值避免明显拖慢首帧（首帧链路对每 100ms 都敏感）
  SWITCH_DEBOUNCE: 150
}
