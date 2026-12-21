import request from '@/utils/request'

// 获取算法树
export function ApiAlgorithmTree(data) {
  const { pageNum, pageSize, ...body } = data
  return request({
    url: '/api/v1/edge-algorithm/page',
    method: 'POST',
    params: { pageNum, pageSize },
    data: body,
    hideLoading: true
  })
}

// 获取算法事件分页列表
export function ApiAlgorithmEventPage(data) {
  return request({
    url: `/api/v1/edge-algorithm-event/page?pageNum=${data.pageNum}&pageSize=${data.pageSize}`,
    method: 'POST',
    data,
    hideLoading: true
  })
}

// 更新算法事件状态
export function ApiEventStatusUpdate(data) {
  return request({
    url: `/api/v1/edge-algorithm-event/${data.id}/handle-status`,
    method: 'PUT',
    data,
    hideLoading: true
  })
}

// 获取算法事件列表
export function ApiEventList(data) {
  return request({
    url: '/api/v1/edge-algorithm-event/list',
    method: 'GET',
    params: data,
    hideLoading: true
  })
}

// 更新算法事件配置状态
export function ApiEventConfigUpdate(data) {
  return request({
    url: `/api/v1/edge-algorithm-config/${data.id}/handle-status`,
    method: 'PUT',
    data,
    hideLoading: true
  })
}

// 修改算法事件
export function ApiAlgorithmConfigUpdate(data) {
  return request({
    url: `/api/v1/edge-algorithm-config/add?deviceId=${data[0].deviceId}`,
    method: 'POST',
    data,
    hideLoading: true
  })
}

// 新增算法事件
export function ApiAlgorithmEventAdd(data) {
  return request({
    url: '/api/v1/edge-algorithm-event/add',
    method: 'POST',
    data,
    hideLoading: true
  })
}

// 根据id删除算法事件
export function ApiAlgorithmConfigDelete(id) {
  return request({
    url: `/api/v1/edge-algorithm-event/delete/${id}`,
    method: 'DELETE'
  })
}

// 查询设备算法配置
export function ApiAlgorithmConfigGet(deviceSn) {
  return request({
    url: `/api/v1/edge-algorithm-config/get/${deviceSn}`,
    method: 'GET',
    hideTimeoutError: true // 请求失败时不弹出超时错误提示
  })
}

// ************算法配置************

// 查询设备算法配置列表
export function ApiAlgorithmConfigList(data) {
  // console.log(data, 'data')
  return request({
    url: '/api/v1/edge-algorithm-config/list',
    method: 'GET',
    params: data,
    hideLoading: true
  })
}

// 新增修改设备算法配置
export function ApiAlgorithmConfigAdd(data) {
  return request({
    url: '/api/v1/edge-algorithm-config/add',
    method: 'POST',
    hideLoading: true,
    data
  })
}

// 保存草稿
export function ApiAlgorithmConfigSaveDraft(data) {
  const params = data[0]
  return request({
    url: `/api/v1/edge-algorithm-config/save-draft?deviceId=${params.deviceId}`,
    method: 'POST',
    hideLoading: true,
    data: params
  })
}

// /api/v1/edge-algorithm-config/delete-draft 删除草稿
export function ApiAlgorithmConfigDeleteDraft(data) {
  const params = data[0]
  return request({
    url: `/api/v1/edge-algorithm-config/delete-draft?deviceId=${params.deviceId}&id=${params.id}`,
    method: 'DELETE',
    hideLoading: true,
    data: params
  })
}
// 删除设备算法配置
export function ApiDeleteAlgorithmConfig(data) {
  return request({
    url: `/api/v1/edge-algorithm-config/delete?id=${data.deviceId}`,
    method: 'DELETE',
    hideLoading: true,
    data
  })
}

// 触发算法应用 x-www-form-urlencoded  /api/v1/algorithm-apply/trigger
export function ApiAlgorithmApplyTrigger() {
  return request({
    url: `/api/v1/algorithm-apply/trigger`,
    method: 'POST',
    hideLoading: true
  })
}

// 禁用算法 /api/v1/edge-algorithm/{id}/disable
//   "deviceId": "CAMERA_192_168_1_221_MAIN",
//   "algorithmIds": [
//     1,
//     2,
//     3
//   ]
// }
export function ApiAlgorithmDisable(data) {
  return request({
    url: `/api/v1/edge-algorithm/device/disable`,
    method: 'PUT',
    hideLoading: true,
    data
  })
}

// 启用算法 /api/v1/edge-algorithm/{id}/enable
export function ApiAlgorithmEnable(data) {
  return request({
    url: `/api/v1/edge-algorithm/device/enable`,
    method: 'PUT',
    hideLoading: true,
    data
  })
}
