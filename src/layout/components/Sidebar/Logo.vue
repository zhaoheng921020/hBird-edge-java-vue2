<template>
  <div class="sidebar-logo-container" :class="{ collapse: collapse }">
    <transition name="sidebarLogoFade">
      <!-- <router-link key="expand" class="sidebar-logo-link" to="/map"> -->
      <router-link key="expand" class="sidebar-logo-link" to="">
        <img v-if="computedLogo" :src="computedLogo" class="sidebar-logo" />
        <h1 class="sidebar-title">{{ title }}</h1>
      </router-link>
    </transition>
  </div>
</template>

<script>
import { getFullFileUrl } from '@/utils'

export default {
  name: 'SidebarLogo',
  props: {
    collapse: {
      type: Boolean,
      required: true
    }
  },
  data() {
    return {
      defaultLogo: require('@/assets/image/logo.png')
    }
  },
  computed: {
    // 从vuex获取公司名
    title() {
      return this.$store.state.code.gsName || '鸿鸟智能云'
    },
    // 从vuex获取logo并处理，没有则使用默认logo
    computedLogo() {
      const logoPath = this.$store.state.code.gsLogo
      return getFullFileUrl(logoPath) || this.defaultLogo
    }
  }
}
</script>

<style lang="scss" scoped>
.sidebarLogoFade-enter-active {
  transition: opacity 1.5s;
}

.sidebarLogoFade-enter,
.sidebarLogoFade-leave-to {
  opacity: 0;
}

.sidebar-logo-container {
  position: relative;
  width: 100%;
  height: 50px;
  line-height: 50px;
  background: var(--subMenuBg);
  text-align: center;
  overflow: hidden;
  border-bottom: 1px solid var(--menuHover);

  & .sidebar-logo-link {
    height: 100%;
    width: 100%;
    text-align: left;

    & .sidebar-logo {
      width: 30px;
      height: 29px;
      vertical-align: middle;
    }

    & .sidebar-title {
      font-weight: 600;
      display: inline-block;
      margin: 0;
      color: var(--subMenuActiveText);
      line-height: 50px;
      font-size: 20px;
      font-family:
        Avenir,
        Helvetica Neue,
        Arial,
        Helvetica,
        sans-serif;
      vertical-align: middle;
      margin-left: 10px;
    }
  }

  &.collapse {
    .sidebar-logo {
      margin-right: 0px;
    }
  }

  .suojin {
    font-size: 30px;
    color: #333;
    position: absolute;
    right: 5px;
    top: 25px;
  }

  .suojin:hover {
    color: #1026f1;
  }
}
</style>
