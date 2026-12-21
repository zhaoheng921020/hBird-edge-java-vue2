import Vue from 'vue'
import Router from 'vue-router'
Vue.use(Router)
import Layout from '@/layout'
/**
 * constantRoutes
 * 没有权限要求的基本页
 * 可以访问所有角色
 */
export const constantRoutes = [
  {
    path: `/`, // 这个表示的是根目录，即一进入的页面
    redirect: 'login' // 设置页面一进来就显示的页面
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/login/index'),
    hidden: true
  },
  {
    path: '/404',
    component: () => import('@/views/404'),
    hidden: true
  },
  {
    // ICE 算法服务调用测试页（临时，免登录，联调完成后删除此路由与 src/views/ceshi）
    path: '/ice',
    name: 'ice-ceshi',
    component: () => import('@/views/ceshi/index'),
    hidden: true
  }
]

/**
 * asyncRoutes
 * 需要根据用户角色动态加载的路由
 */
export const asyncRoutes = [
  {
    path: '/home',
    component: Layout,
    noCache: false,
    children: [
      {
        path: '',
        component: () => import('@/views/home/index'),
        name: 'home',
        meta: { title: '首页', icon: 'el-icon-s-home' }
      }
    ]
  },
  {
    path: '/videos',
    component: Layout,
    noCache: false,
    children: [
      {
        path: '',
        component: () => import('@/views/videos/index'),
        name: 'videos',
        meta: { title: '值守视频', icon: 'el-icon-video-play' }
      }
    ]
  },
  {
    path: '/device',
    component: Layout,
    noCache: false,
    children: [
      {
        path: '',
        component: () => import('@/views/device/index'),
        name: 'device',
        meta: { title: '设备管理', icon: 'el-icon-video-camera-solid' }
      }
    ]
  },
  {
    path: '/algorithm',
    component: Layout,
    noCache: false,
    meta: { title: '算法管理', icon: 'el-icon-cpu' },
    children: [
      {
        path: '',
        component: () => import('@/views/algorithm/index'),
        name: 'algorithm',
        meta: { title: '算法配置', icon: 'el-icon-cpu' }
      }
    ]
  },
  {
    path: '/sysdata',
    component: Layout,
    noCache: false,
    children: [
      {
        path: '',
        component: () => import('@/views/sysdata/index'),
        name: 'data',
        meta: { title: '数据管理', icon: 'el-icon-picture' }
      },
      {
        path: '/sysdata/message',
        component: () => import('@/views/sysdata/message/index'),
        name: 'message',
        hidden: true,
        meta: { title: '消息管理', icon: 'el-icon-message' }
      }
    ]
  },
  // {
  //   path: "/peopleFace",
  //   component: Layout,
  //   noCache: false,
  //   children: [
  //     {
  //       path: "",
  //       component: () => import("@/views/peopleFace/index"),
  //       name: "peopleface",
  //       meta: { title: "人脸库管理", icon: "el-icon-s-custom" },
  //     },
  //   ],
  // },
  {
    path: '/system',
    component: Layout,
    noCache: false,
    children: [
      {
        path: '',
        component: () => import('@/views/system/index'),
        name: 'system',
        meta: { title: '系统配置', icon: 'el-icon-s-tools', noCache: true }
        // children: [
        //   {
        //     path: "/log",
        //     component: () => import("@/views/system/components/log/index"),
        //     name: "log",
        //     meta: { title: "日志查询", icon: "el-icon-document", roles: [6] },
        //   },
        // ],
      }
    ]
  },

  // 404 page must be placed at the end !!!
  { path: '*', redirect: '/404', hidden: true }
]

const createRouter = () =>
  new Router({
    // mode: 'history', // require service support
    scrollBehavior: () => ({ y: 0 }),
    routes: constantRoutes
  })

const router = createRouter()

// Detail see: https://github.com/vuejs/vue-router/issues/1234#issuecomment-357941465
export function resetRouter() {
  const newRouter = createRouter()
  router.matcher = newRouter.matcher // reset router
}

export default router
