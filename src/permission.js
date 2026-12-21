import router, { resetRouter } from './router'
import store from './store'
import { Message } from 'element-ui'
import NProgress from 'nprogress' // progress bar
import 'nprogress/nprogress.css' // progress bar style
import getPageTitle from '@/utils/get-page-title'
import { axiosCancel } from '@/utils/request'

NProgress.configure({ showSpinner: false }) // NProgress配置

const whiteList = ['/login', '/ice'] // 没有重定向白名单（/ice 为 ICE 调用测试页）

// 需要排除取消的关键请求（这些请求在路由切换时不会被取消）
const EXCLUDE_CANCEL_KEYS = ['permission', 'user/info', 'roles']

// eslint-disable-next-line space-before-function-paren
router.beforeEach(async (to, from, next) => {
  // 路由切换时，取消上个页面的所有未完成请求（排除关键请求）
  if (from.path !== '/' && from.path !== '/login') {
    axiosCancel(EXCLUDE_CANCEL_KEYS)
  }

  // start progress bar
  NProgress.start()

  // set page title
  document.title = getPageTitle(to.meta.title)
  // 门户登录js立即清除之前的token
  if (to.query.autoCode && to.path !== '/login') {
    store.dispatch('user/resetToken')
  }

  // 确认用户是否已登录
  if (store.state.user.token) {
    // console.log(to.path);
    if (to.path === '/login') {
      // if is logged in, redirect to the home page
      next()
      // next({ path: "/baseConfig/home" });
      NProgress.done()
    } else {
      // 如果已登录，则重定向到主页

      // console.log(store.state.code.routesShow, '路由导航是否渲染')
      if (store.state.code.routesShow) {
        // 有名字就表示用户已经登录，直接进入路由
        next()
      } else {
        // 没有名字组装路由
        try {
          // 注意:角色必须是一个对象数组!例如:['admin']或['developer'，'editor']
          // console.log(
          //   "这里是渲染路由导航，然后赋值用户名，上面判断用户名就不为空了，直接加载页面"
          // );!!!!!!!!!!!!!
          const roles = store.state.user.roles // 获取权限
          // 根据角色生成可访问路由图
          // generateRoutes store里面的动态路由方法
          const accessRoutes = await store.dispatch(
            'permission/generateRoutes',
            roles
          )
          // 动态添加可访问路由
          const arr = []
          accessRoutes.forEach((v) => {
            if (v && v.children && v.children.length > 0) {
              arr.push(v)
            }
          })
          arr.push(accessRoutes[accessRoutes.length - 1])
          resetRouter() // 先清掉旧动态路由，避免重复登录后路由重复定义
          router.addRoutes(arr)
          store.commit('routesShow', true) // 标记路由导航为已渲染
          next({ ...to, replace: true }) // 设置 replace: true，这样导航就不会留下历史记录
        } catch (error) {
          console.log('去登录11111111')
          // 获取用户权限出现异常直接去登录页
          // remove token and 然后转到登录页面重新登录
          await store.dispatch('user/resetToken')
          Message.error(error || 'Has Error')
          next(`/login`)
          NProgress.done()
        }
      }
    }
  } else {
    /* has no token*/
    if (whiteList.indexOf(to.path) !== -1) {
      // 在免费登录白名单中，直接进入
      next()
    } else {
      // 其他没有访问权限的页面被重定向到登录页面
      next(
        `/login?redirect=${to.path}&autoCode=${to.query.autoCode}&headimg=${to.query.headimg}`
      ) // 带上免登录的值
      NProgress.done()
    }
  }
})

router.afterEach(() => {
  // finish progress bar
  NProgress.done()
})
