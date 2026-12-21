/* eslint-disable no-extend-native */
import Vue from 'vue'
import VueCompositionAPI from '@vue/composition-api'
import icePlugin from '@/utils/iceClient' // ICE 算法服务插件（this.$ice）

Vue.use(VueCompositionAPI)
Vue.use(icePlugin)

import 'normalize.css/normalize.css' // A modern alternative to CSS resets

import 'element-ui/lib/theme-chalk/index.css'
import ElementUI from 'element-ui'
Vue.use(ElementUI, { size: 'small', zIndex: 3000 })

import '@/styles/index.scss' // global css

import App from './App'
import store from './store'
store.commit('routesShow', false) // 当网页重新渲染时，标记路由导航为未渲染
// console.log(store.state.code.routesShow, '路由渲染初始')
import router from './router'

import { Boot } from '@wangeditor/editor'
import attachmentModule from '@wangeditor/plugin-upload-attachment'
// 注册。要在创建编辑器之前注册，且只能注册一次，不可重复注册。
Boot.registerModule(attachmentModule)

import '@/icons' // icon
import '@/permission' // permission control

Vue.config.productionTip = false

// new Date().Format(`yyyy-MM-dd hh:mm:ss`)
Date.prototype.Format = function (fmt) {
  var o = {
    'M+': this.getMonth() + 1, // 月份
    'd+': this.getDate(), // 日
    'h+': this.getHours(), // 小时
    'm+': this.getMinutes(), // 分
    's+': this.getSeconds(), // 秒
    'q+': Math.floor((this.getMonth() + 3) / 3), // 季度
    S: this.getMilliseconds() // 毫秒
  }
  if (/(y+)/.test(fmt)) {
    fmt = fmt.replace(
      RegExp.$1,
      (this.getFullYear() + '').substr(4 - RegExp.$1.length)
    )
  }
  for (var k in o) {
    if (new RegExp('(' + k + ')').test(fmt)) {
      fmt = fmt.replace(
        RegExp.$1,
        RegExp.$1.length === 1 ? o[k] : ('00' + o[k]).substr(('' + o[k]).length)
      )
    }
  }
  return fmt
}

// eslint-disable-next-line space-before-function-paren
Vue.prototype.now =
  Date.now ||
  function () {
    return new Date().getTime()
  }

new Vue({
  el: '#app',
  router,
  store,
  render: (h) => h(App)
})
