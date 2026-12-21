<template>
  <div class="algorithm-tree">
    <div class="section-title">算法选择</div>
    <el-tree
      ref="algorithmTree"
      :data="algorithms"
      node-key="id"
      :check-strictly="false"
      @node-click="handleNodeClick"
    >
      <div
        slot-scope="{ node, data }"
        class="custom-tree-node"
        :class="{ 'algorithm-selected': node.isCurrent }"
      >
        <img
          :src="getAlgorithmImage(data)"
          class="tree-node-image"
          @error="handleImageError"
        />
        <span class="tree-node-label">{{ data.algorithm_name }}</span>
      </div>
    </el-tree>
  </div>
</template>

<script>
import {
  getAlgorithmImage,
  DEFAULT_ALGORITHM_IMAGE
} from '@/enums/algorithmType'

export default {
  name: 'AlgorithmTree',
  props: {
    algorithms: {
      type: Array,
      default: () => []
    }
  },
  methods: {
    // 获取算法图片：优先使用数据中的图片，否则根据 algorithm_code 匹配枚举图片
    getAlgorithmImage(data) {
      // 1. 优先使用接口返回的图片（如果存在且有效）
      if (data.algorithm_logo && data.algorithm_logo.trim() !== '') {
        return data.algorithm_logo
      }
      // 2. 根据 algorithm_code 匹配枚举图片，匹配不到返回默认图
      return getAlgorithmImage(data.algorithm_code)
    },

    // 图片加载失败时显示默认图
    handleImageError(event) {
      event.target.src = DEFAULT_ALGORITHM_IMAGE
    },

    // 点击算法节点，选中该算法进行配置
    handleNodeClick(data) {
      this.setCurrentKey(data.id)
      this.$emit('select', data)
    },

    // 设置当前高亮的节点
    setCurrentKey(id) {
      this.$refs.algorithmTree?.setCurrentKey(id)
    },

    // 清空选中状态
    clearCurrent() {
      this.$refs.algorithmTree?.setCurrentKey(null)
    }
  }
}
</script>

<style lang="scss" scoped>
.algorithm-tree {
  width: 16%;
  min-width: 225px;
  flex: none;
  background: #1e1e1e;
  padding: 16px 12px;
  overflow-y: auto;
  border-right: 1px solid #0f3460;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: #0f3460;
    border-radius: 2px;
  }

  .section-title {
    color: #fff;
    font-size: 16px;
    font-weight: 600;
    margin-bottom: 16px;
    padding: 0 4px;
  }

  // ======== 核心块状样式改造 ========
  ::v-deep .el-tree {
    background: transparent !important;
    color: #fff;
    width: 100%;

    // 隐藏所有连接线
    .el-tree-node__expand-icon.is-leaf {
      display: none !important;
      &::before {
        content: none;
      }
    }

    .el-tree-node::before,
    .el-tree-node::after {
      display: none !important;
    }

    // ---- 父节点（分类）块状卡片 ----
    > .el-tree-node {
      background: #1a2937;
      border-radius: 5px;
      border: 1px solid #2a3a5c;
      margin-bottom: 8px;
      padding: 0 5px;
      &.is-current {
        border: 1px solid #0ea5e9;
      }

      .el-tree-node__content {
        transition: all 0.3s ease;
        height: auto !important;

        &:hover {
          border-color: #3b5998 !important;
          box-shadow: 0 2px 8px rgba(59, 89, 152, 0.25);
        }

        // 展开状态高亮边框
        &.is-current,
        &[aria-expanded='true'] {
          border-color: #0ea5e9 !important;
          box-shadow: 0 0 12px rgba(14, 165, 233, 0.15);
        }

        // 展开图标
        .el-tree-node__expand-icon {
          color: #0ea5e9;
          font-size: 13px;
          margin-right: 2px;
          position: relative;
          top: 1px;

          &.is-leaf {
            visibility: hidden;
          }
        }
      }
      // 隐藏父级checkbox
      .el-checkbox {
        display: none;
      }

      // 自定义节点内容区
      .el-tree-node__label,
      .custom-tree-container {
        flex: 1;
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
      }
    }

    // ---- 子节点（算法项）块状卡片 ----
    ::v-deep .el-tree-node__children {
      margin-left: 30px !important;

      .el-tree-node {
        margin-bottom: 0px;

        &:last-child {
          margin-bottom: 0;
        }

        .el-tree-node__content {
          height: auto !important;

          padding: 5px;
          background: #2a2a2c !important;
          border-radius: 10px !important;
          border: 1px solid #3e3e3e !important;
          transition: all 0.25s ease;
          margin-bottom: 0px;

          &:hover {
            background: #2d2d45 !important;
            border-color: #4a4a70 !important;
          }

          &.is-checked {
            background: #1e3a5f !important;
            border-color: #fff !important;
            box-shadow: 0 0 12px rgba(255, 255, 255, 0.2);
          }

          // 当前选中的节点高亮样式
          &.is-current {
            background: #2d2d45 !important;
            border-color: #0ea5e9 !important;
            box-shadow: 0 0 12px rgba(14, 165, 233, 0.3);
          }

          // 子节点展开图标隐藏
          .el-tree-node__expand-icon {
            display: none;
          }

          // checkbox样式调整
          .el-checkbox {
            padding-right: 20px;

            .el-checkbox__inner {
              width: 16px;
              height: 16px;
              border-radius: 4px;
              background: transparent;
              border-color: #555580;
            }

            .el-checkbox__input.is-checked .el-checkbox__inner {
              border: 1px solid #fff;
            }
          }

          // 子节点标签区域
          .el-tree-node__label,
          .custom-tree-container {
            flex: 1;
            display: flex;
            align-items: center;
            gap: 10px;
          }

          // 隐藏子节点checkbox
          .el-checkbox {
            display: none;
          }
        }
      }
    }
  }

  .custom-tree-node {
    padding: 10px;
    display: flex;
    align-items: center;
    gap: 10px;
    flex: 1;
    overflow: hidden;
    cursor: pointer;

    &.algorithm-selected {
      // 算法勾选样式
      .tree-node-label {
        color: #fff;
        font-weight: 600;
      }
    }

    .tree-node-image {
      width: 24px;
      border-radius: 8px;
      object-fit: cover;
      flex-shrink: 0;
    }

    .tree-node-label {
      font-size: 14px;
      color: #e2e8f0;
      font-weight: 500;
    }

    .selected-badge {
      margin-left: auto;
      padding: 2px 8px;
      background: rgba(255, 255, 255, 0.15);
      border: 1px solid rgba(255, 255, 255, 0.3);
      border-radius: 4px;
      font-size: 11px;
      color: #fff;
      white-space: nowrap;
    }
    span {
      width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
}

::v-deep .el-tooltip__popper.is-dark {
  overflow: auto;
}
@media screen and (max-width: 1599px) {
  .algorithm-tree {
    width: 20%;
  }
}
</style>
