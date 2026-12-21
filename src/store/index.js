import Vue from 'vue'
import Vuex from 'vuex'
import getters from './getters'
// import app from "./modules/app";
// import permission from "./modules/permission";
// import settings from "./modules/settings";
// import user from "./modules/user";
import createPersistedState from 'vuex-persistedstate' // 持久化

Vue.use(Vuex)

const modulesFiles = require.context('./modules', true, /\.js$/)
const modules = modulesFiles.keys().reduce((modules, modulePath) => {
  const moduleName = modulePath.replace(/^\.\/(.*)\.\w+$/, '$1')
  const value = modulesFiles(modulePath)
  modules[moduleName] = value.default
  return modules
}, {})

const store = new Vuex.Store({
  // modules: {
  //   app,
  //   permission,
  //   settings,
  //   user,
  //   module
  // },
  modules,
  getters,
  plugins: [createPersistedState()]
})

// vuex-persistedstate 在构造函数内同步恢复状态：
// 刷新页面后若 localStorage 里有未过期的冷却时间戳，这里按剩余时长补排自动解锁定时器，
// 否则冷却期内路由跳走导致倒计时组件销毁时，冷却 getter 会永久缓存 true（按钮无法再点击）
store.dispatch('algorithm/restoreApplyCooldown')

export default store
