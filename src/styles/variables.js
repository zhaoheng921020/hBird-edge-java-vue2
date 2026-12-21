// 菜单主题变量 - JavaScript 版本
// 用于替代 variables.scss 的 :export，解决 Vue CLI 5 打包后失效问题

export default {
  // 基础主题（默认）
  base: {
    menuText: '#bbb',
    menuActiveText: '#2D8DF1',
    subMenuActiveText: '#333',
    menuBg: '#000000',
    menuHover: '#cccccc',
    subMenuBg: '#fff',
    subMenuHover: '#000'
  },
  // 深色主题
  dark: {
    menuText: '#bfcbd9',
    menuActiveText: '#2D8DF1',
    subMenuActiveText: '#5151a3ff',
    menuBg: '#304156',
    menuHover: '#263445',
    subMenuBg: '#1f2d3d',
    subMenuHover: '#001528'
  },
  // 导航宽度
  sideBarWidth: '240px'
}
