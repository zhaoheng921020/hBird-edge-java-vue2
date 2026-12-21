<template>
  <div class="add-device-form">
    <el-form
      ref="deviceFormRef"
      :model="deviceForm"
      :rules="deviceRules"
      label-width="100px"
      size="small"
    >
      <el-form-item label="父设备SN" prop="parent_sn">
        <el-select
          v-model="deviceForm.parent_sn"
          placeholder="不填表示顶级设备"
          filterable
          clearable
        >
          <el-option
            v-for="item in parentDeviceOptions"
            :key="item.device_sn"
            :label="item.device_name + ' (' + item.device_sn + ')'"
            :value="item.device_sn"
          />
        </el-select>
      </el-form-item>
      <el-form-item label="机型" prop="model">
        <el-input v-model="deviceForm.model" placeholder="监控视频码流" />
      </el-form-item>

      <el-form-item label="设备名称" prop="device_name">
        <el-input
          v-model="deviceForm.device_name"
          placeholder="请输入设备名称"
        />
      </el-form-item>

      <el-form-item label="设备昵称" prop="nickname">
        <el-input v-model="deviceForm.nickname" placeholder="请输入设备昵称" />
      </el-form-item>

      <el-form-item label="设备序列号" prop="device_sn">
        <el-input
          v-model="deviceForm.device_sn"
          placeholder="请输入设备序列号"
        />
      </el-form-item>

      <el-form-item label="设备IP" prop="camera_location">
        <el-input
          v-model="deviceForm.camera_location"
          placeholder="请输入设备IP地址"
        />
      </el-form-item>

      <el-form-item label="设备端口" prop="camera_port">
        <el-input
          v-model="deviceForm.camera_port"
          placeholder="请输入设备端口(默认554)"
        />
      </el-form-item>
      <el-form-item label="设备编码" prop="camera_coding">
        <el-input
          v-model="deviceForm.camera_coding"
          placeholder="请输入设备编码"
        />
      </el-form-item>
      <el-form-item label="设备用户名" prop="camera_username">
        <el-input
          v-model="deviceForm.camera_username"
          placeholder="请输入设备用户名"
        />
      </el-form-item>

      <el-form-item label="设备密码" prop="camera_password">
        <el-input
          v-model="deviceForm.camera_password"
          placeholder="请输入设备密码"
          show-password
        />
      </el-form-item>

      <el-form-item class="form-actions">
        <el-button @click="handleCancel">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<script>
import { ApiAddDevice, ApiCameraDevicesList } from '@/api/equipment'
export default {
  name: 'AddDevice',
  props: {
    AddDevicesList: {
      type: Function,
      default: () => {}
    }
  },
  data() {
    return {
      deviceForm: {
        workspace_id: '', // 工作空间ID
        model: '', // 机型
        device_name: '', // 设备名称
        nickname: '', // 设备昵称
        camera_location: '', // 设备ip
        camera_username: '', // 设备用户名
        camera_password: '', // 设备密码
        device_sn: '', // 设备序列号
        parent_sn: '', // 父设备SN
        camera_port: '', // 设备端口 554
        camera_coding: '', // 设备编码 监控设备/cam/realmonitor?channel=1&subtype=0
        type: '100', // 设备类型  不填写为顶级设备   2为无人机  100为摄像头  这里是添加摄像头
        sub_type: '0', // 设备子类型
        skip_mqtt: false, // 正式是上线改为true
        thing_version: '1.1.2',
        domain: '3', // 设备域默认给3
        coding_rtsp: '' //  RTSP地址 为`rtsp://${camera_username}:${camera_password}@${camera_location}:${camera_port}/${camera_coding}`
      },
      deviceRules: {
        model: [{ required: true, message: '请输入机型', trigger: 'blur' }],
        device_name: [
          { required: true, message: '请输入设备名称', trigger: 'blur' }
        ],
        nickname: [
          { required: true, message: '请输入设备昵称', trigger: 'blur' }
        ],
        device_sn: [
          { required: true, message: '请输入设备序列号', trigger: 'blur' }
        ],
        camera_location: [
          { required: true, message: '请输入设备IP地址', trigger: 'blur' }
        ],
        camera_port: [
          { required: true, message: '请输入设备端口', trigger: 'blur' }
        ],
        camera_username: [
          { required: true, message: '请输入设备用户名', trigger: 'blur' }
        ],
        camera_password: [
          { required: true, message: '请输入设备密码', trigger: 'blur' }
        ],
        camera_coding: [
          { required: true, message: '请输入设备编码', trigger: 'blur' }
        ]
      },
      domainOptions: [{ label: '域3', value: 3 }],
      deviceTypeOptions: [
        // { label: "类型2", value: 2 }
      ],
      subTypeOptions: [
        // { label: "子类型0", value: 0 }
      ],
      parentDeviceOptions: [] // 父设备列表
    }
  },
  created() {
    this.getParentDeviceList()
  },
  methods: {
    // 获取父设备列表
    getParentDeviceList() {
      const dataArr = {
        workspace_id: this.$store.state.user.workspace_id,
        device_type: this.$route.meta.typeId,
        parent_sn: '0'
      }
      ApiCameraDevicesList(dataArr).then((res) => {
        if (res.code == 0 && res.data) {
          this.parentDeviceOptions = res.data.list || []
        }
      })
    },

    resetForm() {
      if (this.$refs.deviceFormRef) {
        this.$refs.deviceFormRef.resetFields()
      }
      this.deviceForm = {
        model: '', // 机型
        device_name: '', // 设备名称
        nickname: '', // 设备昵称
        camera_location: '', // 设备ip
        camera_username: '', // 设备用户名
        camera_password: '', // 设备密码
        device_sn: '', // 设备序列号
        parent_sn: '', // 父设备SN
        camera_port: '', // 设备端口 554
        camera_coding: '', // 设备编码 监控设备/cam/realmonitor?channel=1&subtype=0
        type: '100', // 设备类型  不填写为顶级设备   2为无人机  100为摄像头  这里是添加摄像头
        sub_type: '0', // 设备子类型
        skip_mqtt: false, // 正式是上线改为true
        thing_version: '1.1.2',
        domain: '3', // 设备域默认给3
        coding_rtsp: ''
      }
    },
    // 提交表单添加设备
    async handleSubmit() {
      this.deviceForm.workspace_id = this.$store.state.user.workspace_id
      this.$refs.deviceFormRef.validate(async(valid) => {
        this.deviceForm.coding_rtsp = `rtsp://${this.deviceForm.camera_username}:${this.deviceForm.camera_password}@${this.deviceForm.camera_location}:${this.deviceForm.camera_port}/${this.deviceForm.camera_coding}`
        if (valid) {
          const res = await ApiAddDevice(this.deviceForm)
          if (res.code == 0) {
            this.$message.success('设备添加成功！')
            this.resetForm()
            this.$emit('cancel')
            // 刷新父设备列表   this.getDevicesList();
            this.AddDevicesList()
          }
        } else {
          return false
        }
      })
    },
    handleCancel() {
      this.resetForm()
      this.$emit('cancel')
    }
  }
}
</script>

<style lang="scss" scoped>
.add-device-form {
  padding: 20px;
  padding-bottom: 0;
  .el-form-item {
    margin-bottom: 18px;
    ::v-deep .el-select {
      width: 100%;
    }
  }
  :last-child {
    margin-bottom: 0;
  }

  .form-actions {
    text-align: right;
    padding-top: 30px;
    border-top: 1px solid #ebeef5;
    margin-top: 20px;

    .el-button {
      min-width: 80px;
    }
  }
}
</style>
