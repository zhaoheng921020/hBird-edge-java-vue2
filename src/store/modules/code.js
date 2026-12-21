export default {
  state: {
    depart_id: '',
    depart_name: '',
    groups_id: '',
    roles: [], // 权限
    routesShow: false, // 路由导航是否渲染
    nickname: '', // 用户名
    gsId: false, // 是管理员
    adminType: '', // 公司id
    gsState: '', // 公司状态
    gsName: localStorage.getItem('gsName') || '', // 公司名
    gsLogo: localStorage.getItem('gsLogo') || '', // 公司logo（相对路径）
    gsPopup: false, // 报警弹窗开关（默认关，登录/启动拉取公司参数后按后端 pop-up 覆盖）
    gsSound: false, // 报警声音开关（默认关，登录/启动拉取公司参数后按后端 sound 覆盖）
    gongGaoShow: false, // 公告展开
    town_id: '', // 街道id
    add: false, // 创建任务
    clue_paiming: '', // 当前区县排名
    clue_paiming_total: '', // 当前区县总数
    user_id: '', // 后台账号id
    rocket_user_id: '', // 对应的用户id（空值 代表未绑定）
    rocket_user_token: '', // 对应的登录验证token（空值 代表未绑定）
    password_simple: false, // 密码简单？
    watermark_enable: false // 水印开关
  },
  mutations: {
    roles(state, z) {
      state.roles = z
    },
    groups_id(state, z) {
      state.groups_id = z
    },
    depart_id(state, z) {
      state.depart_id = z
    },
    depart_name(state, z) {
      state.depart_name = z
    },
    routesShow(state, z) {
      state.routesShow = z
    },
    nickname(state, z) {
      state.nickname = z
    },
    adminType(state, z) {
      state.adminType = z
    },
    gsId(state, z) {
      state.gsId = z
    },
    gsState(state, z) {
      state.gsState = z
    },
    gsName(state, z) {
      state.gsName = z
      localStorage.setItem('gsName', z || '')
    },
    gsLogo(state, z) {
      state.gsLogo = z
      localStorage.setItem('gsLogo', z || '')
    },
    gsPopup(state, z) {
      state.gsPopup = !!z
    },
    gsSound(state, z) {
      state.gsSound = !!z
    },
    gongGaoShow(state, z) {
      state.gongGaoShow = z
    },
    town_id(state, z) {
      state.town_id = z
    },
    add(state, z) {
      state.add = z
    },
    clue_paiming(state, z) {
      state.clue_paiming = z
    },
    clue_paiming_total(state, z) {
      state.clue_paiming_total = z
    },
    user_id(state, z) {
      state.user_id = z
    },
    rocket_user_id(state, z) {
      state.rocket_user_id = z
    },
    rocket_user_token(state, z) {
      state.rocket_user_token = z
    },
    password_simple(state, z) {
      state.password_simple = z
    },
    watermark_enable(state, z) {
      state.watermark_enable = z
    }
  }
}
