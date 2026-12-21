<template>
  <div class="navbar">
    <div>
      <Hamburger
        :is-active="sidebar.opened"
        class="hamburger-container"
        @toggleClick="toggleSideBar"
      />
      <Breadcrumb class="breadcrumb-container" />
    </div>
    <div class="right">
      <div class="message" @click="goToMessage">
        <span
          v-if="$store.state.user.messageStatus > 0"
          class="message-badge"
          >{{ $store.state.user.messageStatus }}</span
        >
        <i class="el-icon-message-solid" />
      </div>
      <div class="right-text">
        <el-image :src="navbarAvatar" fit="cover">
          <div slot="error" class="image-slot">
            <img :src="touxiang" alt="默认头像" />
          </div>
        </el-image>
        <div class="txtdiv">
          <div>{{ nickname }}</div>
          <div :title="roleName">
            {{ roleName }}
          </div>
        </div>
      </div>
      <div class="right-menu">
        <el-dropdown class="avatar-container" trigger="click">
          <div class="avatar-wrapper">
            <img
              :src="require('@/assets/image/esc.png')"
              class="user-avatar"
              style="width: 25px; height: 25px"
            />
            <!-- <i
              class="el-icon-caret-bottom"
              style="position: relative; top: -5px; left: 7px"
            /> -->
          </div>
          <el-dropdown-menu slot="dropdown" class="user-dropdown">
            <el-dropdown-item divided @click.native="logout">
              <span>退出登录</span>
            </el-dropdown-item>
          </el-dropdown-menu>
        </el-dropdown>
      </div>
    </div>
  </div>
</template>

<script>
import { mapGetters } from 'vuex'
import Breadcrumb from '@/components/Breadcrumb'
import Hamburger from '@/components/Hamburger'
import { getFullFileUrl } from '@/utils/index'
export default {
  components: {
    Breadcrumb,
    Hamburger
  },
  data() {
    return {
      touxiang: require('@/assets/image/touxiang.jpg')
    }
  },
  created() {
    // this.loadAvatar()
  },
  computed: {
    ...mapGetters(['sidebar', 'avatar', 'name']),
    // 顶部栏头像：与个人中心页同步，取 Vuex 中的用户头像，相对路径拼接 MinIO 主机
    navbarAvatar() {
      return (
        getFullFileUrl(this.$store.state.user.user?.avatar) || this.touxiang
      )
    },
    // 防止退出清空状态后 user/roles 为 null 导致模板渲染报错
    nickname() {
      return this.$store.state.user.user?.nickname || '用户未获取'
    },
    roleName() {
      return this.$store.state.user.roles?.[0]?.role_name || ''
    }
  },
  mounted() {
    const el = document.querySelector('html')
    el.setAttribute('class', localStorage.getItem('THEME') ?? 'base')
  },
  methods: {
    // 切换侧边栏
    toggleSideBar() {
      this.$store.dispatch('app/toggleSideBar')
    },
    goToMessage() {
      this.$router.push('/sysdata/message')
    },
    async logout() {
      try {
        // 先调退出接口（此时 token 还在）
        await this.$store.dispatch('user/logout')
      } catch (error) {
        // 接口失败（网络异常/token 失效等）也继续本地退出，避免卡死
        console.error('退出接口失败:', error)
      }
      localStorage.removeItem('vuex') // 清除 vuex-persistedstate 持久化的数据
      localStorage.removeItem('userinfo') // 清除本地存储中的用户信息
      this.$message({
        message: '退出成功',
        type: 'success'
      })
      // 先跳转登录页，路由切换完成（旧页面组件已卸载）后再清空状态，
      // 避免布局内组件（如 UserProfile）在 user/roles 被清空后渲染报错导致页面错乱
      const cleanup = () => {
        this.$store.dispatch('user/resetToken')
        this.$store.commit('routesShow', false) // 重置路由渲染标记，下次登录重建路由
      }
      // 当前 vue-router 版本 push 不返回 Promise，需用回调形式
      this.$router.push('/login', cleanup, cleanup)
    }
  }
}
</script>

<style lang="scss" scoped>
.navbar {
  height: 50px;
  overflow: hidden;
  position: relative;
  background: #0c1f35; //#000000
  display: flex;
  justify-content: space-between;
  box-shadow: 0 1px 4px rgba(0, 21, 41, 0.08);

  .hamburger-container {
    line-height: 46px;
    height: 100%;
    float: left;
    cursor: pointer;
    transition: background 0.3s;
    -webkit-tap-highlight-color: transparent;

    &:hover {
      background: rgba(0, 0, 0, 0.025);
    }
  }

  .breadcrumb-container {
    float: left;
  }

  .right {
    display: flex;
    align-items: center;
    height: 100%;
    gap: 20px;
    .message {
      position: relative;
      margin-right: 10px;
      margin-top: 5px;
      cursor: pointer;
      .message-badge {
        position: absolute;
        top: -5px;
        right: -10px;
        width: 20px;
        height: 20px;
        line-height: 20px;
        border-radius: 50%;
        text-align: center;
        display: inline-block;
        color: #fff;
        background: #f85353;
        font-size: 12px;
        cursor: pointer;
      }
      i {
        color: #fff;
        cursor: pointer;
        font-size: 24px !important;
      }
    }
  }

  .right-text {
    color: var(--menuText);
    display: flex;
    height: 40px;
    // background: #f8f8f8;

    border-radius: 33px;

    ::v-deep {
      .el-image {
        width: 40px;
        height: 40px;
        border-radius: 50%;
      }
    }

    .txtdiv {
      margin-left: 10px;
      font-size: 14px;

      > div:nth-of-type(1) {
        padding-top: 2px;
        font-weight: 500;
        color: #97a8be;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      > div:nth-of-type(2) {
        padding-top: 3px;
        color: #999999;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    .image-slot {
      img {
        width: 100%;
        height: 100%;
      }
    }
  }

  .right-menu {
    // position: fixed;
    // top: 10px;
    // right: 10px;
    padding-right: 10px;

    i {
      padding: 10px;
      font-size: 16px !important;
      color: #ccc;
    }

    &:focus {
      outline: none;
    }

    .right-menu-item {
      display: inline-block;
      padding: 0 8px;
      height: 100%;
      font-size: 18px;
      color: #5a5e66;
      vertical-align: text-bottom;

      &.hover-effect {
        cursor: pointer;
        transition: background 0.3s;

        &:hover {
          background: rgba(0, 0, 0, 0.025);
        }
      }
    }

    .avatar-container {
      .avatar-wrapper {
        position: relative;
        display: flex;
        justify-content: center;
        border-radius: 5px;
        border: 2px solid #3fb7da;
        align-items: center;
        padding: 1px;
        .user-avatar {
          cursor: pointer;
          width: 40px;
          height: 40px;
          border-radius: 10px;
        }

        .el-icon-caret-bottom {
          cursor: pointer;
          position: absolute;
          right: -20px;
          top: 25px;
          font-size: 12px;
        }
      }
    }
  }
}

.el-dropdown-menu__item--divided:before {
  height: 1px !important;
  background-color: rgba(10, 26, 50, 0.2);
  color: red;
}

.el-dropdown-menu__item--divided:nth-of-type(1) {
  margin-top: 0px !important;
  border-top: 0px !important;
}

.el-dropdown-menu__item--divided:nth-of-type(1):before {
  background-color: #fff;
  height: 0px !important;
}

::v-deep {
  .el-drawer {
    z-index: 1000;
    background: #f2f2f2;

    .el-drawer__header {
      color: #000;
      font-weight: 600;
    }
  }
}
</style>
