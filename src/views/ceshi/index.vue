<template>
  <div class="ice-ceshi">
    <el-card shadow="never">
      <div slot="header" class="header">
        <span>ICE 算法服务调用测试</span>
        <el-tag :type="$ice.isMock ? 'warning' : 'success'" size="small">
          {{ $ice.isMock ? '模拟 Mock（无真实连接）' : '真连接 ICE（WebSocket）' }}
        </el-tag>
      </div>

      <el-form :inline="true" size="small" class="form">
        <el-form-item label="设备ID">
          <el-input v-model="deviceId" style="width: 160px" placeholder="如 dev001" />
        </el-form-item>
      </el-form>

      <div class="actions">
        <el-button type="success" size="small" @click="onStart">启动算法</el-button>
        <el-button type="danger" size="small" @click="onStop">停止算法</el-button>
        <el-button type="text" size="small" icon="el-icon-delete" @click="clearAll">清空日志</el-button>
      </div>

      <div class="logs">
        <div v-for="(item, i) in logs" :key="logs.length - i" class="log-line">
          <span class="log-time">{{ item.time }}</span>
          <el-tag :type="tagType(item.type)" size="mini">{{ item.type }}</el-tag>
          <span class="log-text">{{ item.text }}</span>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script>
// ICE 调用测试组件（临时页面）：全部通过 this.$ice（Vue 插件，见 src/utils/iceClient.js）
// 只暴露真实 AlgorithmService.ice 契约中存在的方法：startAlgorithm / stopAlgorithm / stopAllDevices
export default {
  name: 'IceCeshi',
  data() {
    return {
      deviceId: 'dev001',
      logs: []
    }
  },
  methods: {
    tagType(type) {
      return type === '成功' ? 'success' : type === '失败' ? 'danger' : 'info'
    },
    log(type, text) {
      this.logs.unshift({ time: new Date().Format('hh:mm:ss'), type, text })
      if (this.logs.length > 60) this.logs.pop()
    },
    async run(methodName, fn) {
      this.log('调用', methodName)
      try {
        const result = await fn()
        this.log('成功', `${methodName} → ${result === undefined ? 'void' : JSON.stringify(result)}`)
        return result
      } catch (e) {
        this.log('失败', `${methodName} → ${e.message || e}`)
        throw e
      }
    },
    async onStart() {
      try {
        await this.run(`startAlgorithm(${this.deviceId})`, () =>
          this.$ice.startAlgorithm(this.deviceId)
        )
      } catch (e) {
        // 失败已在日志区展示
      }
    },
    async onStop() {
      try {
        await this.run(`stopAlgorithm(${this.deviceId})`, () =>
          this.$ice.stopAlgorithm(this.deviceId)
        )
      } catch (e) {}
    },
    clearAll() {
      this.logs = []
    }
  }
}
</script>

<style lang="scss" scoped>
.ice-ceshi {
  padding: 20px;
  max-width: 960px;
  margin: 0 auto;
}
.header {
  display: flex;
  align-items: center;
  gap: 12px;
}
.actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 12px;
}
.logs {
  margin-top: 12px;
  max-height: 200px;
  overflow: auto;
  background: #f5f7fa;
  border-radius: 4px;
  padding: 8px 12px;
  font-size: 12px;
  line-height: 22px;
}
.log-time {
  color: #909399;
  margin-right: 8px;
}
.log-text {
  margin-left: 8px;
  word-break: break-all;
}
</style>
