<template>
  <section class="app-main" :class="{ heightNew: !isListShow }">
    <transition name="fade-transform" mode="out-in">
      <router-view
        :key="key"
        @toggleSidebar="$emit('toggleSidebar', $event)"
      />
    </transition>
  </section>
</template>

<script>
export default {
  name: 'AppMain',
  props: {
    isListShow: {
      type: Boolean,
      default: true
    }
  },
  computed: {
    key() {
      return this.$route.path
    }
  }
}
</script>

<style scoped>
.app-main {
  /*50 = navbar  */
  /* height: calc(100vh - 54px); */
  display: flex;
  flex: 1;
  width: 100%;
  position: relative;
  overflow: hidden;
}
.heightNew {
  height: 100vh;
}
</style>

<style lang="scss">
// fix css style bug in open el-dialog
.el-popup-parent--hidden {
  .fixed-header {
    width: 100%;
    display: flex;
    flex-direction: column;
    // padding-right: 15px;
  }
}
</style>
