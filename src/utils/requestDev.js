import axios from 'axios'
import { Message, Loading } from 'element-ui'
import store from '@/store'
import router from '@/router'
var count = 0

// create an axios instance
const service = axios.create({
  baseURL: process.env.VUE_APP_BASE_API_DEV, // url = base url + request url
  timeout: 30000 // request timeout
})
let loading = null
let pendingRequest = [] // 请求的接口
// request interceptor
service.interceptors.request.use(
  (config) => {
    addPendingRequest(config) // 添加请求接口
    if (
      !config.url.includes('/yuqing/da_ping/daPing') &&
      !config.url.includes('/yuqing/clue/editQs') &&
      !config.url.includes('/yuqing/ban_ci/ajaxBc') &&
      !config.url.includes('/yuqing/bao_shan_orders/isDownBsOrder')
    ) {
      loading = Loading.service({
        lock: true,
        text: '加载中,请稍等...',
        spinner: 'el-icon-loading'
      })
    }
    console.log(store.state.user.token, 'token')
    if (store.state.user.token) {
      // let each request carry token
      // ['X-Token'] is a custom headers key
      // please modify it according to the actual situation
      config.headers['token'] = store.state.user.token
    }
    count++
    removeEmptyProp(config.data)
    return config
  },
  (error) => {
    // do something with request error
    console.log(error) // for debug
    return Promise.reject(error)
  }
)

// response interceptor
service.interceptors.response.use(
  (response) => {
    count--
    if (count == 0 && loading) {
      loading.close()
    }
    const res = response.data
    // if the custom code is not 20000, it is judged as an error.
    if (res.code !== 0) {
      Message({
        message: res.msg || '服务器错误',
        type: 'error',
        duration: 5 * 1000,
        showClose: true
      })
      // 50008: Illegal token; 50012: Other clients logged in; 50014: Token expired;
      if (res.code * 1 === 1001) {
        setTimeout(() => {
          store.dispatch('user/resetToken').then(() => {
            router.push({ path: '/' }) // 车辆管理
          })
        }, 3000)
      }
      return Promise.reject(res)
    } else {
      return res
    }
  },
  (error) => {
    count--
    if (loading) {
      loading.close()
    }
    if (!axios.isCancel(error)) {
      // 非终止的请求异常才报错
      // 心跳请求等特殊场景不显示超时错误（预热等待属于正常）
      if (!error.config?.hideTimeoutError) {
        Message({
          message: '当前网络不稳定，请求超时！',
          type: 'error',
          duration: 3 * 1000,
          showClose: true
        })
      }
    }
    return Promise.reject(error)
  }
)
// 清空数据为空的字段
function removeEmptyProp(data) {
  if (typeof data === 'object') {
    if (Array.isArray(data)) {
      for (let i = 0; i < data.length; i++) {
        data[i] = removeEmptyProp(data[i])
      }
    } else {
      for (let key in data) {
        if (data[key] == null || data[key] == undefined) {
          // 添加对undefined的判断
          data[key] = ''
        } else if (typeof data[key] === 'object') {
          data[key] = removeEmptyProp(data[key])
        }
      }
    }
  }
  return data
}
// 添加请求
function addPendingRequest(config) {
  // console.log(config.url)
  config.cancelToken =
    config.cancelToken ||
    new axios.CancelToken((cancel) => {
      pendingRequest.push(cancel)
    })
}
/** 终止所有请求的公用方法 */
export const axiosCancel = () => {
  for (const cancel of pendingRequest) {
    cancel()
  }
  pendingRequest = []
}

export default service
