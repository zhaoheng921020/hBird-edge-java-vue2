<template>
  <!-- 报警通知已改为右上角 Notification 弹出，本组件不再渲染界面 -->
  <div></div>
</template>

<script>
import { wsService } from '@/utils/websocket'
import { ApiAlgorithmTree } from '@/api/algorithm'
import alarmAudioSrc from '@/assets/mp3/bj.mp3'

// 模块级变量：路由切换会销毁重建组件，实例级变量会丢失导致去重失效
// 各设备上次弹窗时间
const devicePopupTimeMap = {}
// algorithm_type -> 算法管理中文名称缓存（跨组件实例复用，同一编码只请求一次）
const algorithmNameMap = {}
// 上次刷新页面时间（防止短时间内重复刷新）
let lastRefreshTime = 0
// 当前正在显示的报警通知（模块级：路由切换销毁重建组件后仍能关闭旧通知）
let currentNotify = null

export default {
  name: 'AlarmDialog',
  data() {
    return {
      alarmData: {}, // 报警数据

      // WebSocket 相关
      streamUrl: `ws://${process.env.VUE_APP_SERVER_HOST}/ws/edge-algorithm-events`
    }
  },

  watch: {
    // 算法设置面板关闭声音开关时，立即停止正在循环播放的提示音
    '$store.state.code.gsSound'(val) {
      if (!val) {
        this.stopAlarmSound()
      }
    }
  },

  // 生命周期钩子
  created() {
    // 报警提示音不常驻创建，由 vuex 中的算法声音开关控制并在首次播放时惰性创建（见 playAlarmSound）

    // 注册为监听器，接收全局 WebSocket 消息
    wsService.addListener(this.handleWSMessage)
  },

  beforeDestroy() {
    // 组件销毁时移除 WS 监听器，避免僵尸实例重复处理报警（重复播放提示音）
    wsService.removeListener(this.handleWSMessage)
    // 组件销毁时停止报警提示音
    this.stopAlarmSound()
  },

  mounted() {
    // 建立 WebSocket 连接（后端已取消 token 验证）
    if (this.streamUrl) {
      wsService.connect(this.streamUrl)
    }

    // 监听登录状态变化（退出登录时关闭连接）
    this.$store.subscribe((mutation) => {
      // 退出登录
      if (mutation.type === 'user/SET_TOKEN' && !mutation.payload) {
        wsService.close()
      }
    })
  },
  methods: {
    /* 根据 algorithm_type 反查算法管理中的中文名称（与算法管理页面保持一致，带缓存） */
    resolveAlgorithmName(code) {
      if (!code) return Promise.resolve('')
      if (code in algorithmNameMap) {
        return Promise.resolve(algorithmNameMap[code])
      }
      return ApiAlgorithmTree({
        pageNum: 1,
        pageSize: 1,
        algorithm_code: code
      })
        .then((res) => {
          const record = res.data?.records?.[0]
          const name = record?.algorithm_name || code
          algorithmNameMap[code] = name
          return name
        })
        .catch(() => {
          algorithmNameMap[code] = code
          return code
        })
    },

    /* 展示报警通知：右上角 Notification（无图片），2s 后自动关闭，点击通知跳转核实 */
    showAlarmNotify() {
      const d = this.alarmData
      // Notification 的 message 只接受字符串/VNode，直接传渲染函数会被原样打印成文字，需用 $createElement 先生成 VNode
      const h = this.$createElement
      // 同一时刻只显示一条报警：新通知弹出前先关闭上一条
      if (currentNotify) {
        currentNotify.close()
      }
      const notify = this.$notify({
        title: '报警通知',
        type: 'error',
        duration: 2000,
        customClass: 'alarm-notify',
        message: h('div', { class: 'alarm-notify-body' }, [
          h('p', { class: 'alarm-notify-item' }, [
            h('span', { class: 'alarm-notify-label' }, '算法名称：'),
            h('span', null, d.algorithm_name || '-')
          ]),
          h('p', { class: 'alarm-notify-item' }, [
            h('span', { class: 'alarm-notify-label' }, '设备IP：'),
            h('span', null, d.device_ip || '-')
          ]),
          h('p', { class: 'alarm-notify-item' }, [
            h('span', { class: 'alarm-notify-label' }, '发生时间：'),
            h('span', null, d.created_at || '-')
          ]),
          h('p', { class: 'alarm-notify-item' }, [
            h('span', { class: 'alarm-notify-label' }, '事件描述：'),
            h('span', null, d.event_description || '-')
          ]),
          h('p', { class: 'alarm-notify-tip' }, '点击本条通知立即核实')
        ]),
        onClick: () => {
          notify.close()
          currentNotify = null
          this.handleConfirm()
        }
      })
      currentNotify = notify
    },

    /* 立即核实：跳转到消息管理页，定位当前待处理事件 */
    handleConfirm() {
      // 只使用事件ID（event_id），如果没有则提示错误
      const eventId = this.alarmData.event_id
      if (!eventId) {
        console.error('[AlarmDialog] 没有找到事件ID，请检查 alarmData 数据')
        this.$message.warning('未找到事件ID，无法跳转')
        return
      }

      this.$router.push({
        name: 'message',
        params: { message: 'message' },
        query: { eventId }
      })
    },

    /* 播放报警提示音（循环）——算法声音开关关闭时为空操作，开启时惰性创建实例 */
    playAlarmSound() {
      if (!this.$store.state.code.gsSound) return
      if (!this.alarmAudio) {
        this.alarmAudio = new Audio(alarmAudioSrc)
        this.alarmAudio.loop = true
      }
      this.alarmAudio.currentTime = 0
      this.alarmAudio.play().catch(() => {
        // 浏览器自动播放策略拦截时，等待用户首次点击页面后补播
        // console.warn('[AlarmDialog] 报警提示音被浏览器拦截，等待用户交互后播放')
        const unlock = () => {
          document.removeEventListener('click', unlock)
          this.alarmAudio.play().catch(() => {})
        }
        document.addEventListener('click', unlock)
      })
    },

    /* 停止报警提示音 —— 无实例时直接返回 */
    stopAlarmSound() {
      if (!this.alarmAudio) return
      if (!this.alarmAudio.paused) {
        this.alarmAudio.pause()
      }
      this.alarmAudio.currentTime = 0
    },

    /* 处理 WebSocket 收到报警消息 */
    handleWSMessage(data) {
      const newData = data.data

      // 只有新的报警（未处理状态）才处理后续逻辑
      if (!newData.id || newData.is_handled !== 0) {
        return
      }

      // 如果路由在 /sysdata/message 页面，收到新报警刷新页面（10秒内防抖）
      if (this.$route.name === 'message') {
        const now = Date.now()
        if (now - lastRefreshTime > 10 * 1000) {
          lastRefreshTime = now
          this.$router.go(0)
        }
      }

      // 同一设备 10s 内不重复弹窗（不更新弹窗数据）
      const lastPopupTime = devicePopupTimeMap[newData.device_id]
      if (lastPopupTime && Date.now() - lastPopupTime < 10 * 1000) {
        return
      }

      // 多请求一次算法管理接口，把算法名称转成与算法管理一致的中文后再弹窗
      this.resolveAlgorithmName(newData.algorithm_type).then((name) => {
        this.alarmData = {
          ...newData,
          algorithm_name: name || newData.algorithm_name || newData.algorithm_type
        }
        devicePopupTimeMap[newData.device_id] = Date.now()
        // 右上角 Notification 弹出报警通知（报警弹窗开关关闭时跳过）
        if (this.$store.state.code.gsPopup) {
          this.showAlarmNotify()
        }
        // 播放报警提示音（循环）——算法声音开关关闭时为空操作
        this.playAlarmSound()
        // 重新获取未处理消息数量
        this.$store.dispatch('user/eventStatus')
      })
    }
  }
}
</script>

<style lang="scss">
// 报警 Notification 样式：通知挂在 body 下，必须用全局样式（不能 scoped）
.alarm-notify {
  // 压缩 Element 默认内边距，降低通知整体高度
  padding: 8px 18px 8px 10px;

  .el-notification__title {
    color: #f56c6c;
    font-weight: bold;
    font-size: 13px;
    line-height: 1.4;
  }

  .el-notification__content {
    margin-top: 4px;
    font-size: 12px;
    line-height: 1.4;
  }

  .el-notification__closeBtn {
    top: 10px;
    right: 8px;
    font-size: 12px;
  }

  .alarm-notify-item {
    margin: 0 0 3px;
    font-size: 12px;
    line-height: 1.4;
    color: #303133;
  }

  .alarm-notify-label {
    color: #909399;
  }

  .alarm-notify-tip {
    margin-top: 4px;
    font-size: 12px;
    color: #f56c6c;
    cursor: pointer;
  }
}
</style>
