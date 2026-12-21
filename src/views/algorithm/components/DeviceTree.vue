<template>
  <div class="device-sidebar" :class="{ 'show-width': showWidth }">
    <div v-if="showTitle" class="section-title">{{ title }}</div>
    <div class="device-list">
      <template v-for="(item, index) in devices">
        <!-- 有子级的父级分组 -->
        <div
          v-if="item.children && item.children.length"
          :key="'p-' + index"
          class="camera-group"
        >
          <div
            class="camera-item parent-item"
            :class="{ expanded: isParentSelected(index) }"
            @click="handleParentClick(index)"
          >
            <div
              class="camera-icon parent-icon"
              @click.stop="toggleExpand(index)"
            >
              <span
                :class="
                  expandedKeys[index]
                    ? 'el-icon-arrow-down'
                    : 'el-icon-arrow-right'
                "
              ></span>
            </div>
            <div class="camera-info">
              <el-tooltip effect="dark" placement="right">
                <div slot="content">
                  <div class="tooltip-item">
                    设备名称：{{ item.device_name }}
                  </div>
                  <div class="tooltip-item">
                    默认编码：
                    {{ item.codec_type }}
                    ( <span style="color: #c80000">rtsp流</span>点击画面可查看 )
                  </div>
                  <div class="tooltip-item">
                    访问地址： {{ item.ip_addr }}:{{ item.port }}
                  </div>
                </div>
                <span>
                  <div class="camera-name">
                    <span>{{ item.device_name }}</span>
                  </div>
                  <div class="camera-spec">
                    ip：{{ item.ip_addr }}:{{ item.port }} ({{
                      item.codec_type
                    }})
                  </div></span
                >
              </el-tooltip>
            </div>
            <div class="expand-badge">{{ item.children.length }}</div>
          </div>
          <transition name="slide">
            <div v-show="expandedKeys[index]" class="children-list">
              <div
                v-for="(child, cIndex) in item.children"
                :key="index + '-' + cIndex"
                class="camera-item child-item"
                :class="{ expanded: selectedKey === `${index}-${cIndex}` }"
                @click.stop="handleChildClick(child, index, cIndex)"
              >
                <div class="camera-icon child-icon">
                  <span class="el-icon-video-camera"></span>
                </div>
                <div class="camera-info">
                  <div class="camera-name">
                    {{ child.device_sn }}
                  </div>
                  <div class="camera-spec">
                    {{ child.device_name }} ({{ item.codec_type }})
                  </div>
                </div>
                <div
                  class="camera-status"
                  :class="child.status || 'online'"
                ></div>
              </div>
            </div>
          </transition>
        </div>
        <!-- 无子级的叶子设备 -->
        <div
          v-else
          :key="'l-' + index"
          class="camera-item leaf-item"
          :class="{ expanded: selectedKey === 'l-' + index }"
          @click="handleLeafClick(item, index)"
        >
          <div class="camera-icon leaf-icon">
            <span class="el-icon-video-camera"></span>
          </div>
          <div class="camera-info">
            <div class="camera-name">
              {{
                item.codec_type
                  ? `${item.device_name}`
                  : item.device_name
              }}
            </div>
            <div class="camera-spec">
             IP: {{item.ip_addr }} ({{  item.codec_type }})
            </div>
          </div>
          <div class="camera-status" :class="item.status || 'online'"></div>
        </div>
      </template>
    </div>
  </div>
</template>

<script>
import { ApiCloseFfmpegProcess } from '@/api/equipment'

export default {
  name: 'DeviceTree',
  props: {
    devices: {
      type: Array,
      default: () => []
    },
    showTitle: {
      type: Boolean,
      default: true
    },
    title: {
      type: String,
      default: '设备列表'
    },
    showWidth: {
      type: Boolean,
      default: true
    },
    // 当前视频会话ID，用于切换设备时关闭旧视频
    currentSessionId: {
      type: String,
      default: ''
    }
  },
  data() {
    return {
      expandedKeys: {},
      selectedKey: ''
    }
  },
  methods: {
    // 判断父级是否被选中
    isParentSelected(index) {
      const item = this.devices[index]
      if (!item?.children?.length) return false
      return item.children.some(
        (_, cIndex) => this.selectedKey === `${index}-${cIndex}`
      )
    },

    // 切换树节点展开状态（只控制展开/收缩，不影响选中）
    toggleExpand(index) {
      this.$set(this.expandedKeys, index, !this.expandedKeys[index])
    },

    // 关闭 ffmpeg 进程
    async closeFfmpegProcess() {
      if (!this.currentSessionId) {
        // console.log('[DeviceTree] 无sessionId，跳过关闭ffmpeg')
        return
      }
      try {
        // 先通知父组件停止心跳，防止心跳再次唤醒进程
        this.$emit('stop-heartbeat')
        // console.log(
        //   '[DeviceTree] 关闭ffmpeg进程, sessionId:',
        //   this.currentSessionId
        // )
        await ApiCloseFfmpegProcess({ sessionId: this.currentSessionId })
        // console.log('[DeviceTree] 关闭ffmpeg成功')
      } catch (error) {
        console.error('[DeviceTree] 关闭ffmpeg失败:', error)
      }
    },

    // 点击父级设备（手风琴效果 + 选中第一个子设备）
    handleParentClick(index) {
      const item = this.devices[index]
      if (!item?.children?.length) return

      // 手风琴效果：收起其他项
      Object.keys(this.expandedKeys).forEach((key) => {
        if (key != index) {
          this.$set(this.expandedKeys, key, false)
        }
      })

      // 展开当前项
      this.$set(this.expandedKeys, index, true)

      // 选中第一个子设备（closeFfmpegProcess 由 handleChildClick 内部调用）
      const firstChild = item.children[0]
      this.handleChildClick(firstChild, index, 0)
    },

    // 点击子级设备（不触发展开/收）
    async handleChildClick(item, index, cIndex) {
      // 切换设备前，先关闭上一个视频的 ffmpeg 进程
      await this.closeFfmpegProcess()

      this.selectedKey = `${index}-${cIndex}`
      this.$emit('select', item, index, cIndex)
    },

    // 点击叶子设备
    async handleLeafClick(item, index) {
      // 切换设备前，先关闭上一个视频的 ffmpeg 进程
      await this.closeFfmpegProcess()

      this.selectedKey = 'l-' + index
      this.$emit('select', item, index, -1)
    },

    // 外部调用：设置选中的设备
    setSelectedKey(key) {
      this.selectedKey = key
    },

    // 外部调用：设置展开状态
    setExpandedKey(index, expanded) {
      this.$set(this.expandedKeys, index, expanded)
    },

    // 外部调用：默认展开第一个分组
    expandFirstGroup() {
      if (this.devices.length > 0) {
        this.$set(this.expandedKeys, 0, true)
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.device-sidebar {
  flex: none;
  width: 0px;
  transition: 0.3s;
  height: 100%;
  background: linear-gradient(180deg, #252525 0%, #1a1a1a 100%);
  display: flex;
  flex-direction: column;
  border-right: 1px solid #333;
  box-shadow: 4px 0 20px rgba(0, 0, 0, 0.3);
  overflow: hidden;

  &.show-width {
    padding: 16px 12px;
    width: 24%;
    .section-title{
      display: none;
    }
  }

  .section-title {
    color: #e0e0e0;
    font-size: 16px;
    font-weight: 600;
    letter-spacing: 0.5px;
    margin-bottom: 12px;
  }

  .device-list {
    flex: 1;
    overflow-y: auto;

    &::-webkit-scrollbar {
      width: 5px;
    }

    &::-webkit-scrollbar-track {
      background: transparent;
    }

    &::-webkit-scrollbar-thumb {
      background: #444;
      border-radius: 3px;
    }

    // 父级分组
    .camera-group {
      margin-bottom: 8px;

      .parent-item {
        background: linear-gradient(135deg, #2d2d3a 0%, #252530 100%);
        border-radius: 10px;
        margin-bottom: 0;
        border: 1.5px solid transparent;

        &:hover {
          background: linear-gradient(135deg, #363645 0%, #2d2d38 100%);
          box-shadow: -4px 4px 14px rgba(0, 0, 0, 0.35);
        }

        &.expanded {
          border-color: #00bcea;
          background: linear-gradient(
            135deg,
            rgba(124, 92, 252, 0.12) 0%,
            #252530 100%
          );
          box-shadow: 0 0 16px rgba(124, 92, 252, 0.15);

          .parent-icon {
            background: linear-gradient(135deg, #00b4d8 0%, #0077b6 100%);
          }
        }

        .parent-icon {
          width: 36px;
          height: 36px;
          border-radius: 8px;
          background: linear-gradient(135deg, #00b4d8 0%, #0077b6 100%);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          transition: all 0.3s ease;

          span {
            font-size: 14px;
            color: #fff;
            transition: all 0.3s ease;
          }
        }

        .expand-badge {
          min-width: 18px;
          height: 18px;
          padding: 0 6px;
          border-radius: 12px;
          background: #00e67786;
          color: #fff;
          font-size: 11px;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
      }

      // 子级列表容器
      .children-list {
        overflow: hidden;
        padding-left: 20px;
        margin-top: 6px;
      }
    }

    // 所有 camera-item 基础样式
    .camera-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 10px;
      background: #242430;
      border-radius: 8px;
      margin-bottom: 6px;
      cursor: pointer;
      transition: all 0.28s ease;
      border: 1.5px solid transparent;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;

      &:hover {
        background: #2e2e3c;
        box-shadow: -4px 4px 12px rgba(0, 0, 0, 0.3);
      }

      .camera-icon {
        width: 38px;
        height: 38px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: all 0.3s ease;

        span {
          font-size: 18px;
          color: #fff;
        }
      }

      .camera-info {
        flex: 1;
        min-width: 0;

        .camera-name {
          font-size: 14px;
          font-weight: 600;
          color: #e8e8f0;
          margin: 2px 0px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          width: 100%;
        }

        .camera-spec {
          font-size: 12px;
          color: #999;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
      }

      .camera-status {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;

        &.online {
          background: #00e676;
          box-shadow: 0 0 8px rgba(0, 230, 118, 0.5);
        }

        &.offline {
          background: #ff5252;
          box-shadow: 0 0 8px rgba(255, 82, 82, 0.5);
        }

        &.standby {
          background: #ffa726;
          animation: pulse 2s infinite;
        }
      }
    }

    // 子级设备样式
    .child-item {
      background: rgba(255, 255, 255, 0.03);
      border-radius: 8px;
      border: 1px solid rgba(255, 255, 255, 0.05);

      &:hover {
        background: rgba(0, 212, 255, 0.06);
        border-color: rgba(0, 212, 255, 0.2);
      }

      &.expanded {
        border-color: #00bcea;
        background: linear-gradient(
          135deg,
          rgba(0, 188, 234, 0.12) 0%,
          rgba(255, 255, 255, 0.03) 100%
        );
        box-shadow: 0 0 16px rgba(0, 188, 234, 0.15);

        .child-icon {
          background: linear-gradient(135deg, #00b4d8 0%, #0077b6 100%);
          box-shadow: 0 0 10px rgba(0, 180, 216, 0.4);
        }
      }

      .child-icon {
        width: 32px;
        height: 32px;
        border-radius: 6px;
        background: linear-gradient(135deg, #00d4ff 0%, #0099cc 100%);

        span {
          font-size: 15px;
        }
      }

      .camera-name {
        font-size: 12.5px !important;
      }

      .camera-spec {
        font-size: 10.5px !important;
      }
    }

    // 叶子设备样式
    .leaf-item {
      border-radius: 10px;
      margin-bottom: 8px;

      &:hover {
        background: #2e2e3c;
        border-color: rgba(0, 212, 255, 0.25);
      }

      &.expanded {
        border-color: #00bcea;
        background: linear-gradient(
          135deg,
          rgba(0, 188, 234, 0.12) 0%,
          #242430 100%
        );
        box-shadow: 0 0 16px rgba(0, 188, 234, 0.15);

        .leaf-icon {
          background: linear-gradient(135deg, #00b4d8 0%, #0077b6 100%);
          box-shadow: 0 0 10px rgba(0, 180, 216, 0.4);
        }
      }

      .leaf-icon {
        background: linear-gradient(135deg, #00d4ff 0%, #0099cc 100%);
      }
    }
  }
}

// 展开/收起动画
.slide-enter-active,
.slide-leave-active {
  transition: all 0.3s ease;
  max-height: 500px;
}

.slide-enter,
.slide-leave-to {
  opacity: 0;
  max-height: 0;
  transform: translateY(-8px);
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.4;
  }
}

@media screen and (max-width: 1599px) {
  .device-sidebar.show-width {
    width: 20%;
  }
}
.tooltip-item {
  margin-bottom: 5px;
  font-size: 14px;
  color: #a5a5a5;
}
</style>
