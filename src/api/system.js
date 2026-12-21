import request from '@/utils/request'
function getWorkspaceId() {
  const userinfo = JSON.parse(localStorage.getItem('userinfo'))
  return userinfo?.workspace_id
}
// 更新系统信息;form-data格式

export function ApiUploadSystemInfo(data) {
  // console.log(data, 'formData')
  const formData = new FormData()
  formData.append('platformName', data.platformName)
  formData.append('siteDescription', data.siteDescription)
  formData.append('file', data.file)
  return request({
    url: `/manage/api/v1/workspaces/update/${getWorkspaceId()}`,
    method: 'POST',
    data: formData
  })
}

// 用户信息查询
export function ApiSystemInfo() {
  return request({
    url: `/manage/api/v1/workspaces/get/${getWorkspaceId()}`,
    method: 'GET'
  })
}

/** nav导航接口*/
// export function ApiMenuList(token) {
//   return request({
//     url: '/api/v1/sys-menu/list',
//     method: 'GET',
//       headers: {
//       'x-auth-token':  token || ''
//     }
//   })
// }

/** nav导航树接口*/
export function ApiMenuList(token) {
  return request({
    url: '/api/v1/sys-menu/tree',
    method: 'GET'
  })
}

// 日志查询接口
export function ApiLogList(data) {
  return request({
    url: '/common/logs/search',
    method: 'POST',
    data
  })
}

// 删除日志
export function ApiLogDelete(data) {
  return request({
    url: `/api/v1/sys-dict-relation/delete-dict/${data.id}`,
    method: 'DELETE'
  })
}

// 业务字典列表
export function ApiDictionaryList(data) {
  return request({
    url: '/api/v1/sys-dict/page',
    method: 'POST',
    data
  })
}

// 业务字典树查询
export function ApiDictionaryTree() {
  return request({
    url: '/api/v1/sys-dict/tree',
    method: 'GET'
  })
}

// 业务字典新增
export function ApiDictionaryAdd(data) {
  return request({
    url: '/api/v1/sys-dict-relation/add',
    method: 'POST',
    data
  })
}

// 业务字典修改
export function ApiDictionaryUpdate(data) {
  return request({
    url: `/api/v1/sys-dict/update/${data.id}`,
    method: 'PUT',
    data
  })
}

// 业务字典删除
export function ApiDictionaryDelete(id) {
  return request({
    url: `/api/v1/sys-dict-relation/delete-dict/${id}`,
    method: 'DELETE'
  })
}
// 解除字典关系
export function ApiUnbindRelation(id) {
  return request({
    url: `/api/v1/sys-dict/delete/${id}`,
    method: 'DELETE'
  })
}
