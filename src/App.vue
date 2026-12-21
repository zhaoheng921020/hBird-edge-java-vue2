<template>
  <div id="app">
    <router-view />
  </div>
</template>

<script>
import { setWaterMark, removeWatermark } from '@/components/watermark' // 水印
export default {
  name: 'App',
  watch: {
    '$store.state.code.watermark_enable'() {
      this.updateWatermark()
    },
    '$store.state.code.gsName'() {
      this.updateWatermark()
    }
  },
  mounted() {
    this.updateWatermark()
    // 已登录状态刷新页面不会重新走登录动作，公司参数（logo/名称/报警弹窗与声音开关）
    // 不会随登录重拉，这里启动时补拉一次同步到 vuex（未登录时 action 内部直接跳过）
    this.$store.dispatch('user/fetchCompanyInfo')
  },
  methods: {
    updateWatermark() {
      if (this.$store.state.code.watermark_enable) {
        setWaterMark(this.$store.state.code.gsName || '', '') // 水印
      } else {
        removeWatermark()
      }
    }
  }
}
</script>
<style lang="scss">
* {
  box-sizing: border-box;
}
.flex {
  display: flex;
}
.flex-col {
  flex-direction: column;
}
.flex-center {
  align-items: center;
}
.flex-between {
  justify-content: space-between;
}
.flex-around {
  justify-content: space-around;
}
.flex-wrap {
  flex-wrap: wrap;
}
.flex-1 {
  flex: 1;
}
.flex-n {
  flex: none;
}
.align-center {
  align-items: center;
}
.justify-center {
  justify-content: center;
}
.justify-between {
  justify-content: space-between;
}
.app-main {
  background: #f8f8f8;
}

.el-range-editor--mini .el-range-separator,
.el-range-editor--mini .el-range__close-icon {
  line-height: 22px !important;
}

.el-loading-mask {
  z-index: 9999 !important;
}

.contentDiv {
  text-overflow: -o-ellipsis-lastline;
  overflow: hidden;
  text-overflow: ellipsis;
  -webkit-line-clamp: 1;
  line-clamp: 1;
  -webkit-box-orient: vertical;
  word-break: break-all;
  word-wrap: break-word;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.el-tree {
  display: inline-block;
  min-width: 160px;
}

.el-tree-node__expand-icon.is-leaf {
  border-left: 1px solid #ebeef5;
}

.el-tree-node:focus > .el-tree-node__content {
  background-color: transparent; //背景色
  cursor: default;
}

.el-tree-node__content {
  &:hover {
    background: transparent;
    cursor: default;
  }
}

/**滚动条样式---------------------开始 */
.scrollHide {
  overflow: auto;
}

.scrollHide::-webkit-scrollbar {
  width: 0px;
  height: 0px;
}

.scroll {
  overflow: auto;
}

.scroll::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.scroll0::-webkit-scrollbar {
  width: 0px;
  height: 10px;
}

.scroll::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 2px;
}

.scroll::-webkit-scrollbar-thumb {
  background: #e0e0e0;
  border-radius: 10px;
}

.scroll::-webkit-scrollbar-thumb:hover {
  background: #999;
}

.scroll::-webkit-scrollbar-corner {
  background: #179a16;
}

/**滚动条样式---------------------结束 */

/** 修复最小按钮在表格中最上面一个像素显示不出来问题 */
.el-button--mini {
  margin-top: 1px;
}

// 图片放大查看按钮样式----------结束
.el-image-viewer__wrapper {
  z-index: 9999 !important;

  .el-image-viewer__close,
  .el-image-viewer__actions {
    background-color: #333;
  }

  .el-image-viewer__prev {
    background-color: #333;
    left: 20%;
  }

  .el-image-viewer__next {
    background-color: #333;
    right: 20%;
  }
}

.el-image-viewer__mask {
  opacity: 1;
}

// 图片放大查看按钮样式----------结束
// 点击显示信息提示样式重置-普通文本的
.popoverTxt {
  button {
    padding: 0 !important;
    border: 0;
    background: rgba(0, 0, 0, 0);
    white-space: pre-wrap !important;
    word-break: break-all;
  }
}

// 移入显示信息提示样式重置-普通文本的
.tooltipTxt {
  padding: 0 !important;
  border: 0;
  background: rgba(0, 0, 0, 0);
  white-space: pre-wrap !important;
  word-break: break-all;
  margin: 0 !important;
}

// 修复移入显示更多弹窗宽度问题
.el-tooltip__popper {
  max-width: 90%;
  max-height: 500px;
  overflow-y: auto;
  font-size: 15px;

  &::-webkit-scrollbar {
    display: none;
  }
}

.el-popover {
  max-width: calc(100% - 100px);
  max-height: calc(100% - 100px);
  overflow-y: auto;
}

// 清空按钮颜色
.el-select__caret {
  color: red;
}
</style>
