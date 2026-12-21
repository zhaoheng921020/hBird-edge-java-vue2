import request from '@/utils/request'

// 摄像头设备列表
export function ApiCameraDevicesList(data) {
  return request({
    url: '/api/v1/edge-device/page',
    method: 'POST',
    params: {
      pageNum: data.pageNum,
      pageSize: data.pageSize,
      isTree: true
    },
    data: {
      device_name: data.device_name,
      online_status: data.online_status
    },
    hideLoading: true
  })
}

// 添加设备
export function ApiAddDevice(data) {
  return request({
    url: '/api/v1/edge-device/add',
    method: 'POST',
    data
  })
}

// 删除设备
export function ApiDeleteDevice(data) {
  return request({
    url: '/api/v1/edge-device/delete/batch',
    method: 'DELETE',
    data
  })
}

// 更新设备
export function ApiUpdateDevice(data) {
  return request({
    url: '/api/v1/edge-device/update/' + data.id,
    method: 'PUT',
    data
  })
}

// 开始播放单个视频流  首页
export function ApiStartVideoStream(data) {
  return request({
    url: '/api/streams/start',
    method: 'POST',
    data,
    hideLoading: true
  })
}

// 暂时全部用单个批量开始播放视频流
export function ApiBatchStartVideoStream(data) {
  return
  return request({
    url: '/api/streams/batch',
    method: 'POST',
    data,
    hideLoading: true
  })
}

// 获取设备回放配置
export function ApiGetProfile(data) {
  const { deviceSn, ...body } = data
  return request({
    url: `/api/v1/edge-device/${deviceSn}/playback-profile`,
    method: 'PUT',
    data: body,
    hideLoading: true
  })
}

// 关闭ffmpeg进程
export function ApiCloseFfmpegProcess(data) {
  return request({
    url: '/api/streams/close',
    method: 'POST',
    data: {
      sessionId: data?.sessionId || ''
    },
    hideLoading: true
  })
}
