import { Apilogin, Apilogout, ApiCompanyData } from '@/api/user'
import { ApiEventList } from '@/api/algorithm'
const getDefaultState = () => {
  return {
    token: '',
    user: null,
    roles: [],
    avatar: '',
    phone: '',
    email: '',
    messageStatus: null
  }
}

const state = getDefaultState()

const mutations = {
  RESET_STATE: (state) => {
    Object.assign(state, getDefaultState())
  },
  SET_TOKEN: (state, token) => {
    state.token = token
  },
  SET_USER: (state, user) => {
    state.user = user
  },
  SET_ROLES: (state, roles) => {
    state.roles = roles
  },
  SET_AVATAR: (state, avatar) => {
    state.avatar = avatar
  },
  SET_PHONE: (state, phone) => {
    state.phone = phone
  },
  SET_EMAIL: (state, email) => {
    state.email = email
  },
  // 设置未处理事件数量
  SET_MESSAGE_STATUS: (state, messageStatus) => {
    state.messageStatus = messageStatus
  }
}

const actions = {
  // 获取未处理事件数量
  eventStatus({ commit }, data) {
    return ApiEventList(data).then((res) => {
      commit('SET_MESSAGE_STATUS', res.data.length)
    })
  },

  // 拉取公司参数并写入 vuex：登录成功后、以及已登录状态刷新页面时（App.vue 启动）调用。
  // 内部已兜底 catch，调用方无需再处理失败
  fetchCompanyInfo({ commit, state }) {
    const companyId = state.user?.user?.company_id
    if (!companyId) return Promise.resolve()
    return ApiCompanyData({ id: companyId })
      .then((res) => {
        if (res.code === 0) {
          // 原样保存logo地址（完整URL或相对路径），由展示处统一拼接
          commit('gsLogo', res.data.logo || '', { root: true })
          commit('gsName', res.data.company_name || '', {
            root: true
          })
          // 报警弹窗/声音开关（后端 0=关 1=开），严格按后端值同步到 vuex
          commit('gsPopup', !!res.data['pop-up'], { root: true })
          commit('gsSound', !!res.data.sound, { root: true })
        }
      })
      .catch((error) => {
        console.error('获取公司信息失败:', error)
      })
  },

  // user login
  loginFun({ commit, dispatch }, userInfo) {
    return new Promise((resolve, reject) => {
      // 默认读取未读消息

      Apilogin(userInfo)
        .then(async (res) => {
          if (res.code === 0) {
            const { data } = res
            // console.log(data, '登录信息')
            commit('SET_TOKEN', data.access_token)
            commit('SET_USER', data.user)
            commit('SET_ROLES', data.roles)
            localStorage.setItem('userinfo', JSON.stringify(data))

            // 登录成功后获取公司信息并保存到vuex（logo/名称/报警弹窗与声音开关）
            await dispatch('fetchCompanyInfo')

            resolve(res)
          } else {
            reject(res)
          }
        })
        .catch((error) => {
          console.error('Login1 failed:', error)
          reject(error)
        })
    })
  },

  // user logout
  logout({ commit, state }) {
    return new Promise((resolve, reject) => {
      Apilogout(state.token)
        .then(() => {
          // 清除公司名与logo缓存
          commit('gsLogo', '', { root: true })
          commit('gsName', '', { root: true })
          resolve() //
        })
        .catch((error) => {
          reject(error)
        })
    })
  },

  // remove token
  resetToken({ commit }) {
    return new Promise((resolve) => {
      commit('RESET_STATE')
      resolve()
    })
  }
}

export default {
  namespaced: true,
  state,
  mutations,
  actions
}
