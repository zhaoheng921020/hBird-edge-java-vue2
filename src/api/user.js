import request from '@/utils/request'

// 获取验证码
export function Apicaptcha() {
  return request({
    url: '/api/v1/captcha/image',
    method: 'get'
  })
}
/** 登录接口 */
export function Apilogin(data) {
  return request({
    url: '/api/v1/users/login',
    method: 'post',
    data
  })
}

// 修改用户信息
export function ApiUserUpdate(data) {
  return request({
    url: `/api/v1/users/update/${data.company_id}`,
    method: 'put',
    data
  })
}

// 修改用户密码接口
export function ApiUserPasswordUpdate(data) {
  return request({
    url: `/api/v1/users/password/change`,
    method: 'POST',
    data
  })
}
// 修改用户头像/api/v1/users/avatar/upload    form-data格式
export function ApiUserAvatarUpload(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request({
    url: `/api/v1/users/avatar/upload`,
    method: 'POST',
    data: formData
  })
}

// 退出登录
export function Apilogout(data) {
  // console.log(data)
  return request({
    url: '/api/v1/users/logout',
    method: 'post',
    headers: {
      'x-auth-token': data || ''
    }
  })
}

// 公司接口

// 根据id查询单位公司参数
export function ApiCompanyData(data) {
  return request({
    url: `/api/v1/sys-company/get/${data.id}`,
    method: 'GET',
    hideLoading: true
  })
}

// 单位公司logo上传
export function ApiCompanyLogoUpload(data) {
  const formData = new FormData()
  formData.append('file', data.file)
  return request({
    url: `/api/v1/sys-company/${data.company_id}/logo/upload`,
    method: 'POST',
    data: formData
  })
}

// 单位公司参数修改
export function ApiCompanyUpdate(data) {
  return request({
    url: `/api/v1/sys-company/update/${data.id}`,
    method: 'put',
    data
  })
}
