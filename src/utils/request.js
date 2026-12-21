import axios from 'axios'
import { Message, Loading } from 'element-ui'
import store from '@/store'
import router from '@/router'
var count = 0

// create an axios instance
const service = axios.create({
  baseURL: process.env.VUE_APP_BASE_API, // url = base url + request url
  timeout: 30000 // request timeout
})
let loading = null
let pendingRequest = new Map() // 使用 Map 存储请求：key -> cancel 函数

// 全局 loading 控制开关
let globalHideLoading = false

/**
 * 设置全局 loading 显示状态
 * @param {boolean} hide - true: 隐藏所有 loading; false: 恢复正常 loading 显示
 */
export const setGlobalLoading = (hide) => {
  globalHideLoading = hide
  if (hide && loading) {
    // 如果正在显示 loading，立即关闭
    loading.close()
    loading = null
  }
}

/**
 * 获取当前全局 loading 状态
 * @returns {boolean}
 */
export const getGlobalLoadingStatus = () => globalHideLoading

// 生成请求唯一标识（URL + 请求方法 + 参数）
function getRequestKey(config) {
  const { url, method, data, params } = config
  // 简单序列化参数作为 key
  const dataStr = data ? JSON.stringify(data) : ''
  const paramsStr = params ? JSON.stringify(params) : ''
  return `${method || 'get'}_${url}_${dataStr}_${paramsStr}`
}

// request interceptor
service.interceptors.request.use(
  (config) => {
    // 取消相同的未完成请求（心跳场景：旧请求未响应时，新请求取消旧请求）
    const requestKey = getRequestKey(config)
    removePendingRequest(requestKey)
    addPendingRequest(config, requestKey)

    if (
      !globalHideLoading && // 全局隐藏 loading 开关
      !config.hideLoading && // 单个请求隐藏 loading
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

    if (store.state.user.token) {
      // 每个请求都携带token
      config.headers['authorization'] = store.state.user.token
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
    if (res.code !== 0 && res.code !== 200) {
      // Message({
      //   message: res.msg || '服务器错误',
      //   type: 'error',
      //   duration: 5 * 1000,
      //   showClose: true
      // })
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
      // 非终止的请求异常才报错   心跳请求等特殊场景不显示超时错误（预热等待属于正常）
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
// 添加请求（存储到 Map）
function addPendingRequest(config, requestKey) {
  config.cancelToken =
    config.cancelToken ||
    new axios.CancelToken((cancel) => {
      if (!pendingRequest.has(requestKey)) {
        pendingRequest.set(requestKey, cancel)
      }
    })
}

// 移除指定的未完成请求
function removePendingRequest(requestKey) {
  if (pendingRequest.has(requestKey)) {
    const cancel = pendingRequest.get(requestKey)
    // cancel && cancel(`取消重复请求: ${requestKey}`)
    pendingRequest.delete(requestKey)
  }
}

/** 终止所有请求的公用方法 */
export const axiosCancel = (excludeKeys = []) => {
  pendingRequest.forEach((cancel, key) => {
    // 排除不需要取消的请求（如权限、用户信息等关键请求）
    const shouldExclude = excludeKeys.some((excludeKey) =>
      key.includes(excludeKey)
    )
    if (!shouldExclude) {
      cancel && cancel(`取消所有请求: ${key}`)
      pendingRequest.delete(key)
    }
  })
}

/** 清空 pendingRequest Map 中已完成的请求（用于清理） */
export const clearPendingRequest = () => {
  pendingRequest.clear()
}

export default service
