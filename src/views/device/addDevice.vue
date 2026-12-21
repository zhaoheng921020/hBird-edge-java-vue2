<template>
  <div class="addvideostreamform">
    <div class="videoT">
      <span class="el-icon-data-analysis"></span>添加设备
    </div>
    <el-form
      ref="deviceFormRef"
      :model="deviceForm"
      :rules="deviceRules"
      label-width="100px"
      size="small"
    >
      <el-form-item label="设备名称" prop="device_name">
        <el-input
          v-model="deviceForm.device_name"
          placeholder="请输入设备名称(必填)"
        />
      </el-form-item>

      <el-form-item label="ip" prop="ip_addr">
        <el-input v-model="deviceForm.ip_addr" placeholder="请输入ip" />
      </el-form-item>
      <el-form-item label="端口" prop="port">
        <el-input v-model="deviceForm.port" placeholder="请输入端口" />
      </el-form-item>
      <el-form-item label="rtsp地址" prop="rtsp_url">
        <el-input v-model="deviceForm.rtsp_url" placeholder="请输入地址" />
      </el-form-item>
      <el-form-item label="视频流编码">
        <el-radio-group
          v-model="deviceForm.codec_type"
          @change="handleCodecTypeChange"
        >
          <el-radio label="H265">H265</el-radio>
          <el-radio label="H264">H264</el-radio>
        </el-radio-group>
      </el-form-item>
      <el-form-item label="设备序列号" prop="device_sn">
        {{ deviceForm.ip_addr ? `CAMERA_${deviceForm.ip_addr}` : '' }}
      </el-form-item>
    </el-form>

    <div class="add-device-btn">
      <el-button @click="handleAddCancel">取消</el-button>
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
        device_name: '',
        ip_addr: '',
        port: '',
        rtsp_url: '',
        codec_type: 'H265'
      },
      deviceFormCopy: {
        device_sn: '',
        device_name: '',
        ip_addr: '',
        port: '',
        rtsp_url: '',
        codec_type: ''
      },
      deviceRules: {
        device_name: [
          { required: true, message: '请输入设备名称', trigger: 'blur' }
        ],
        rtsp_url: [
          { required: true, message: '请输入rtsp地址', trigger: 'blur' }
        ],
        ip_addr: [{ required: true, message: '请输入ip', trigger: 'blur' }],
        port: [{ required: true, message: '请输入端口', trigger: 'blur' }]
      }
    }
  },

  methods: {
    handleAddCancel() {
      this.$emit('cancel')
      this.deviceForm = { ...this.deviceFormCopy }
    },
    handleCodecTypeChange() {
      this.deviceForm.codec_type = this.deviceForm.codec_type
    },

    // handleSubmit
    handleSubmit() {
      this.$refs.deviceFormRef.validate((valid) => {
        if (valid) {
          if (this.tabIndex == 0) {
            this.deviceForm.parent_id = null
          }
          console.log(this.deviceForm, this.tabIndex)
          this.deviceForm.device_sn = `CAMERA_${this.deviceForm.ip_addr}` // 拼接ip地址作为设备序列号
          ApiAddDevice(this.deviceForm).then((res) => {
            if (res.code == 0) {
              this.$message.success('设备添加成功！')
              this.$emit('cancel')
              this.deviceForm = { ...this.deviceFormCopy }
              this.$emit('getDevicesClick')
            }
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
