<template>
  <div class="addvideostreamform">
    <div class="videoT">
      <span class="el-icon-data-analysis"></span>添加视频流
    </div>
    <el-form
      ref="deviceFormRef"
      :rules="deviceRules"
      :model="deviceForm"
      label-width="100px"
      size="small"
    >
      <el-form-item label="设备名称：">
        {{ deviceSnList[0].device_name }}
        <span>-（序列号：{{ deviceSnList[0].device_sn }}）</span>
      </el-form-item>

      <el-form-item label="ip/端口：">
        {{ deviceSnList[0].ip_addr + ':' + deviceSnList[0].port }}
      </el-form-item>
      <el-form-item label="码流名称" prop="device_name">
        <el-input
          v-model="deviceForm.device_name"
          placeholder="如：高清主码流 / 标清子码流"
        />
      </el-form-item>
      <el-form-item label="rtsp流地址" prop="rtsp_main_url">
        <el-input
          v-model="deviceForm.rtsp_main_url"
          placeholder="请输入rtsp地址"
        />
      </el-form-item>
      <el-form-item label="流码" prop="stream_code">
        <el-input
          v-model="deviceForm.stream_code"
          placeholder="如：main/preview"
        />
      </el-form-item>
      <el-form-item label="设备序列号" prop="device_sn">
        {{ deviceForm.device_sn }}
      </el-form-item>
    </el-form>

    <div class="add-device-btn">
      <el-button @click="handleCloseVideoStreamCancel">取消</el-button>
      <el-button type="primary" @click="handleSubmit">确定</el-button>
    </div>
  </div>
</template>

<script>
import { ApiAddDevice } from '@/api/equipment'

export default {
  name: 'AddDevice',
  props: {
    deviceSnList: {
      type: Array,
      default: () => []
    }
  },
  data() {
    return {
      tabIndex: 0,
      deviceForm: {
        device_sn: '',
        parent_id: '',
        device_name: '',
        ip_addr: '',
        port: '',
        rtsp_main_url: '',
        stream_code: ''
      },
      deviceFormCopy: {
        device_sn: '',
        parent_id: '',
        ip_addr: '',
        port: '',
        device_name: '',
        rtsp_main_url: '',
        stream_code: ''
      },
      deviceRules: {
        device_name: [
          { required: true, message: '请输入码流名称', trigger: 'blur' }
        ],
        // ip校验规则
        stream_code: [
          { required: true, message: '请输入流码', trigger: 'blur' }
        ],
        rtsp_main_url: [
          { required: true, message: '请输入rtsp地址', trigger: 'blur' }
        ]
      }
    }
  },
  watch: {
    'deviceForm.stream_code': {
      handler(val) {
        if (val) {
          this.deviceForm.device_sn = `CAMERA_${this.deviceSnList[0].ip_addr}_${val}`
        } else {
          this.deviceForm.device_sn = ''
        }
      },
      immediate: true
    }
  },
  mounted() {
    this.initFormData()
  },

  methods: {
    // 添加视频流弹窗取消
    handleCloseVideoStreamCancel() {
      this.$emit('closeVideoStream')
      this.deviceForm = { ...this.deviceFormCopy }
    },

    initFormData() {
      if (this.deviceSnList && this.deviceSnList.length > 0) {
        const device = this.deviceSnList[0]
        this.deviceForm.device_sn = device.device_sn
        this.deviceForm.parent_id = device.id
        this.deviceForm.ip_addr = device.ip_addr
        this.deviceForm.port = device.port
      }
    },

    // handleSubmit
    handleSubmit() {
      this.$refs.deviceFormRef.validate((valid) => {
        if (valid) {
          ApiAddDevice(this.deviceForm).then((res) => {
            if (res.code == 0) {
              this.$message({
                message: '添加成功',
                type: 'success'
              })
              this.$emit('closeVideoStream')
              this.clearForm()
              this.$emit('getDevicesClick')
            } else {
              this.$message({
                message: res.msg || '添加失败',
                type: 'error'
              })
            }
          })
        } else {
          this.$message({
            message: '请填写完整信息',
            type: 'warning'
          })
        }
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.videoT {
  margin-bottom: 40px;
  display: block;
  font-size: 18px;
  color: #333;

  span {
    font-size: 20px;
    color: #409eff;
    font-weight: bold;
    margin-right: 8px;
  }
}
.el-form-item {
  span {
    font-size: 12px;
  }
}
.add-device-btn {
  text-align: right;
}
</style>
