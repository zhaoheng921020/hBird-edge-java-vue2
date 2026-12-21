<template>
  <el-drawer
    title="设备详情"
    :visible.sync="drawerVisible"
    :with-header="false"
    @close="handleClose"
  >
    <div class="drawer-content">
      <div class="flex-n flex justify-between">
        <div class="titlename flex-1">设备详情</div>
        <div
          :class="['el-buttonBox', { 'el-buttonBox--disabled': !isEditing }]"
        >
          <el-button
            v-if="isEditing"
            size="mini"
            type="success"
            @click="saveEdit"
            >保存</el-button
          >
          <el-button size="mini" type="primary" @click="toggleEdit">
            {{ isEditing ? '取消' : '修改' }}
          </el-button>
        </div>
      </div>

      <div class="flex-1">
        <el-table :data="detailData" border style="width: 100%">
          <el-table-column
            prop="label"
            label="字段名称"
            width="120"
            align="center"
          />
          <el-table-column label="值" align="left">
            <template slot-scope="scope">
              <!-- 设备名称（带在线状态） -->
              <span v-if="scope.row.variable === 'device_name'">
                {{ scope.row.value }}
                <span
                  :style="{
                    color: scope.row.onlineStatus ? '#67C23A' : '#F56C6C',
                    fontWeight: 'bold'
                  }"
                >
                  {{ scope.row.onlineStatus ? '（在线）' : '（离线）' }}
                </span>
              </span>

              <!-- 普通文本 -->
              <span v-else-if="!scope.row.isJson && !scope.row.editable">{{
                scope.row.value
              }}</span>

              <!-- 可编辑输入框 -->
              <el-input
                v-else-if="scope.row.editable && !scope.row.isSelect"
                v-model="scope.row.value"
                :disabled="!isEditing"
                style="width: 300px"
              />

              <!-- 可编辑下拉框 -->
              <el-select
                v-else-if="scope.row.isSelect"
                v-model="scope.row.value"
                :disabled="!isEditing"
                style="width: 300px"
                placeholder="请选择"
                popper-class="select-black-text"
              >
                <el-option
                  v-for="item in scope.row.options"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>

              <!-- JSON 复制按钮 -->
              <el-button
                v-else
                type="text"
                size="small"
                @click="copyJson(scope.row.value)"
              >
                复制JSON
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
  </el-drawer>
</template>

<script>
import { ApiUpdateDevice, ApiGetProfile } from '@/api/equipment'

export default {
  name: 'EditDevice',
  props: {
    deviceData: {
      type: Object,
      default: () => ({})
    }
  },

  data() {
    return {
      drawerVisible: false,
      isEditing: false,
      detailData: []
    }
  },

  methods: {
    // 打开抽屉
    open() {
      this.initDetailData()
      this.drawerVisible = true
    },

    initDetailData() {
      const row = this.deviceData

      this.detailData = [
        // 基本信息
        {
          variable: 'device_name',
          label: '设备名称',
          value: row.device_name,
          onlineStatus: row.online_status
        },
        {
          variable: 'device_sn',
          label: '设备序列号',
          value: row.device_sn
        },
        {
          variable: 'nickname',
          label: '设备用户名',
          value: row.username
        },
        {
          variable: 'device_type',
          label: '设备类型',
          value: row.device_type === 'camera' ? '摄相机' : row.device_type
        },
        {
          variable: 'ip_addr',
          label: 'IP地址:端口',
          value: `${row.ip_addr}:${row.port}`
        },
        {
          variable: 'manufacturer',
          label: '品牌方',
          value: row.manufacturer
        },

        // 流地址信息
        {
          variable: 'stream_url',
          label: 'RTSP码流',
          value:
            row.rtsp_main_url ||
            row.rtsp_preview_url ||
            row.stream_url ||
            row.rtsp_url ||
            '获取失败'
        },
        {
          variable: 'playback_profile_code',
          label: '码流档位（3档）',
          value: row.playback_profile_code,
          editable: true,
          isSelect: true,
          options: [
            { value: 'SOURCE', label: 'SOURCE' },
            { value: 'SUB', label: 'SUB' },
            { value: 'THIRD', label: 'THIRD' }
          ]
        },

        // 可编辑字段
        {
          variable: 'remark',
          label: '备注',
          value: row.remark,
          editable: true
        },

        {
          variable: 'codec_type',
          label: '编码类型',
          value: row.codec_type,
          editable: true,
          isSelect: true,
          options: [
            { value: 'H265', label: 'H265' },
            { value: 'H264', label: 'H264' }
          ]
        },

        // 时间信息
        {
          variable: 'last_online_at',
          label: '最后在线时间',
          value: row.last_online_at
        },
        {
          variable: 'last_offline_at',
          label: '最后离线时间',
          value: row.last_offline_at
        },
        {
          variable: 'created_at',
          label: '创建时间',
          value: row.created_at
        },

        // JSON 数据
        {
          variable: 'json_data',
          label: '复制json',
          value: JSON.stringify(row, null, 2),
          isJson: true
        }
      ]
    },

    toggleEdit() {
      this.isEditing = !this.isEditing
    },

    copyJson(json) {
      navigator.clipboard
        .writeText(json)
        .then(() => {
          this.$message.success('JSON已复制到剪贴板')
        })
        .catch((err) => {
          this.$message.error('复制失败：' + err)
        })
    },

    async saveEdit() {
      const editedData = {
        id: this.deviceData.id
      }

      // 收集可编辑字段
      this.detailData.forEach((item) => {
        if (item.editable) {
          editedData[item.variable] = item.value
        }
      })

      // 处理 rtsp_main_url 的 channel 和 subtype
      if (this.deviceData.rtsp_main_url) {
        const urlParts = this.deviceData.rtsp_main_url.split('=')
        if (urlParts[1]) {
          editedData.channel = urlParts[1].split('&')[0]
        }
        if (urlParts[2]) {
          editedData.subtype = urlParts[2]
        }
      }

      // 准备 API 请求
      const promises = [ApiUpdateDevice(editedData)]

      // 父级设备需要调用码流档位接口
      if (this.deviceData.children?.length > 0) {
        const profileData = {
          deviceSn: this.deviceData.device_sn,
          channel: Number(editedData.channel) || 0,
          subtype: Number(editedData.subtype) || 0,
          profileCode: editedData.playback_profile_code
        }
        promises.push(ApiGetProfile(profileData))
      }

      try {
        const results = await Promise.all(promises)

        // 检查结果
        const hasError = results.some((res, index) => {
          if (res.code !== 0) {
            const errorMsg =
              index === 0 ? '设备信息更新失败' : '码流档位更新失败'
            this.$message.error(errorMsg)
            return true
          }
          return false
        })

        if (!hasError) {
          this.$message.success('设备更新成功！')
          this.$emit('updated')
          this.drawerVisible = false
        }
      } catch (err) {
        console.error('更新失败:', err)
        this.$message.error('更新失败！')
      }
    },

    handleClose() {
      this.isEditing = false
    }
  }
}
</script>

<style lang="scss" scoped>
.drawer-content {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 20px;

  .titlename {
    font-size: 16px;
    font-weight: bold;
    padding: 10px 0;
  }

  .el-buttonBox {
    .el-button {
      margin-top: 5px;
    }
  }

  .el-buttonBox--disabled {
    position: absolute;
    top: 10px;
    right: 40px;
    z-index: 9;
  }
}

::v-deep .el-drawer__body {
  height: 100%;
  overflow-y: scroll;

  .el-table_1_column_2 .cell {
    .el-table__placeholder,
    .el-table__indent {
      display: none;
    }
  }
}

// 下拉选项文字颜色为黑色
.select-black-text {
  .el-select-dropdown__item {
    color: #000 !important;
  }
}
.el-input {
  &.is-disabled {
    .el-input__inner {
      color: #c0c4cc !important;
    }
  }
}
</style>
