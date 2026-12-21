<template>
  <div :class="classObj" class="app-wrapper">
    <!-- <div v-if="device === 'mobile' && sidebar.opened" class="drawer-bg" @click="handleClickOutside" /> -->
    <sidebar class="sidebar-container" />
    <div class="main-container">
      <div v-show="isListShow" :class="{ 'fixed-header': fixedHeader }">
        <navbar />
      </div>
      <app-main
        :is-list-show="isListShow"
        @toggleSidebar="
          (val) => {
            isListShow = val
          }
        "
      />
    </div>
    <!-- 全局报警弹窗 -->
    <alarm-dialog ref="alarmDialog" @confirm="handleAlarmConfirm" />
  </div>
</template>

<script>
import { Navbar, Sidebar, AppMain } from './components'
import AlarmDialog from './components/AlarmDialog.vue'
import ResizeMixin from './mixin/ResizeHandler'

export default {
  name: 'Layout',
  components: {
    Navbar,
    Sidebar,
    AppMain,
    AlarmDialog
  },
  mixins: [ResizeMixin],
  data() {
    return {
      isListShow: true
    }
  },
  computed: {
    sidebar() {
      return this.$store.state.app.sidebar
    },
    device() {
      return this.$store.state.app.device
    },
    fixedHeader() {
      return this.$store.state.settings.fixedHeader
    },
    classObj() {
      return {
        hideSidebar: !this.sidebar.opened,
        openSidebar: this.sidebar.opened,
        withoutAnimation: this.sidebar.withoutAnimation
        // mobile: this.device === 'mobile'//没有移动端
      }
    }
  },
  mounted() {
    this.token()
  },
  methods: {
    token() {
      return this.$store.state.user.token
    },

    handleClickOutside() {
      this.$store.dispatch('app/closeSideBar', { withoutAnimation: false })
    },

    handleAlarmConfirm() {
      this.$message.success('事件已核实')
    }
  }
}
</script>

<style lang="scss" scoped>
@import '~@/styles/mixin.scss';
@import '~@/styles/variables.scss';

.app-wrapper {
  @include clearfix;
  position: relative;
  height: 100%;
  width: 100%;
  display: flex;
  min-width: 1024px;

  &.mobile.openSidebar {
    position: fixed;
    top: 0;
  }
}

.drawer-bg {
  background: #000;
  opacity: 0.3;
  width: 100%;
  top: 0;
  height: 100%;
  position: absolute;
  z-index: 999;
}

.fixed-header {
  // position: fixed;
  // top: 0;
  // right: 0;
  z-index: 9;
  width: calc(100% - 54px);
  width: 100%;
  transition: width 0.28s;
  position: inherit;
  flex: none;
}

.hideSidebar .fixed-header {
  width: 100%;
}

.mobile .fixed-header {
  width: 100%;
}
</style>
