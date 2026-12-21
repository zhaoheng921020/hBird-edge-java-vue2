<template>
  <div class="log">
    <div class="add-btn">
      <el-button
        icon="el-icon-plus"
        type="primary"
        size="small"
        @click="handleAdd"
        >添加设备</el-button
      >
    </div>
    <div class="flex-n">
      <el-form
        ref="formRef"
        :inline="true"
        :model="devicesListData"
        class="demo-form-inline"
      >
        <!-- <el-form-item label="状态">
          <el-select v-model="devicesListData.status" placeholder="请选择状态">
            <el-option
              v-for="item in statusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item> -->
        <el-form-item label="昵称">
          <el-select
            v-model="devicesListData.nick_name"
            placeholder="昵称"
            filterable
            remote
            :remote-method="remoteSearchDeviceSn"
            :loading="deviceSnLoading"
            clearable
          >
            <el-option
              v-for="item in deviceSnOptions"
              :key="item"
              :label="item"
              :value="item"
            />
          </el-select>
        </el-form-item>
        <!-- <el-form-item label="设备类型">
          <el-select
            v-model="devicesListData.device_type"
            placeholder="请选择设备类型"
            clearable
          >
            <el-option
              v-for="item in typeOptions"
              :key="item.device_type"
              :label="item.type_name"
              :value="item.device_type"
            />
          </el-select>
        </el-form-item> -->
        <!-- <el-form-item label="设备名称">
          <el-input
            v-model="devicesListData.device_name"
            placeholder="设备名称"
            clearable
          />
        </el-form-item> -->

        <el-form-item>
          <el-button type="primary" @click="getDevicesList()">查询</el-button>
        </el-form-item>
      </el-form>
    </div>
    <div class="flex-1">
      <div class="device-panel">
        <el-table
          ref="tableRef"
          :data="tableData"
          style="width: 100%"
          row-key="device_sn"
          border
          :indent="20"
          default-expand-all
          :row-class-name="getRowClassName"
          @expand-change="handleExpandChange"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="55" align="center" />
          <el-table-column prop="nickname" label="昵称" width="200" />
          <el-table-column prop="device_name" label="名称" width="200">
            <template slot-scope="scope">
              {{ scope.row.device_name }}
            </template>
          </el-table-column>
          <!--   <el-table-column
            prop="statusText"
            label="状态"
            width="80"
            align="center"
          >
            <template slot-scope="scope">
              <el-tag
                :type="scope.row.status ? 'success' : 'info'"
                size="small"
                >{{ scope.row.status ? "在线" : "离线" }}</el-tag
              >
            </template>
          </el-table-column>-->
          <el-table-column
            prop="device_type_name"
            label="设备类型"
            width="120"
          />
          <el-table-column prop="device_sn" label="设备SN" min-width="160" />
          <!-- <el-table-column
            prop="control_source"
            label="控制源"
            width="80"
            align="center"
          /> -->
          <el-table-column prop="bound_time" label="绑定时间" width="200" />
          <el-table-column prop="login_time" label="登录时间" width="200" />
          <el-table-column
            prop="device_desc"
            label="设备描述"
            min-width="110"
            show-overflow-tooltip
          />
          <el-table-column
            label="操作"
            width="200"
            align="center"
            fixed="right"
          >
            <template slot-scope="scope">
              <div class="device-actions">
                <!-- <el-button
                  :type="scope.row.status ? 'danger' : 'info'"
                  size="mini"
                  @click="toggleDeviceStatus(scope.row)"
                  >{{ scope.row.status ? "离线" : "在线" }}</el-button
                > -->
                <el-button
                  type="primary"
                  size="mini"
                  icon="el-icon-document"
                  @click="handleClick(scope.row)"
                  >查看/修改</el-button
                >
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
    <div class="flex-n">
      <div class="left flex">
        <div class="select-btn">
          <el-checkbox
            v-model="isSelectAll"
            :label="isSelectAll ? '取消全选' : '全选'"
            @change="handleSelectAllChange"
          />
        </div>
        <el-button
          class="delete-btn"
          size="small"
          type="danger"
          @click="handleDelete"
          >删除</el-button
        >
      </div>
      <!-- <Pagination
        :total="pagination.total"
        :page="devicesListData.page"
        :page-sizes="pagination.pageSizes"
        :limit="devicesListData.page_size"
        @pagination="handlePagination"
      /> -->
    </div>

    <el-drawer
      title="设备详情"
      :visible.sync="drawer"
      :with-header="false"
      @close="disabledEdit = true"
    >
      <div class="drawer-content">
        <div class="flex-n flex justify-between">
          <div class="titlename">设备详情</div>
          <div
            :class="[
              'el-buttonBox',
              { 'el-buttonBox--disabled': !disabledEdit }
            ]"
          >
            <el-button
              v-if="!disabledEdit"
              size="mini"
              :type="disabledEdit ? 'primary' : 'success'"
              @click="saveEdit"
              >保存</el-button
            >
            <el-button size="mini" type="primary" @click="Editdata">{{
              disabledEdit ? '修改' : '取消'
            }}</el-button>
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
                <span v-if="!scope.row.isJson && !scope.row.editable">{{
                  scope.row.value
                }}</span>
                <el-input
                  v-else-if="scope.row.editable"
                  v-model="scope.row.value"
                  :disabled="disabledEdit"
                  style="width: 300px"
                />
                <div v-else>
                  <el-button
                    type="text"
                    size="small"
                    @click="copyJson(scope.row.value)"
                    >复制JSON</el-button
                  >
                  <pre class="json-pre">{{ scope.row.value }}</pre>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </el-drawer>

    <el-dialog
      title="添加摄像头"
      :visible.sync="addDialogVisible"
      width="500px"
      :close-on-click-modal="false"
    >
      <!-- <AddcameraDevice
        ref="addDeviceRef"
        :add-devices-list="getDevicesList"
        @cancel="handleAddCancel"
      /> -->
    </el-dialog>
  </div>
</template>

<script>
import {
  ApiCameraDevicesList,
  ApiDeviceOnline,
  ApiDeviceOffline,
  ApiUpdateDevice,
  ApiDeviceTypesList,
  ApiDeleteDevice
} from '@/api/equipment'
// import Pagination from '@/components/Pagination/index'
import AddcameraDevice from './addcameraDevice.vue'

export default {
  name: 'Camera',
  components: {
    // Pagination,
    AddcameraDevice
  },
  data() {
    return {
      addDialogVisible: false,
      disabledEdit: true,
      statusOptions: [
        { label: '全部', value: null },
        { label: '离线', value: false },
        { label: '在线', value: true }
      ],
      isSelectAll: false,
      expandedRows: [], // 展开的行
      drawer: false,
      tableData: [],
      detailData: [],
      selectedRows: [],
      // pagination: {
      //   total: '',
      //   currentPage4: 1,
      //   pageSizes: [20, 50, 100, 300]
      // },
      deviceSnOptions: [],
      deviceSnLoading: false,
      typeOptions: [],
      devicesListData: {
        page: 1,
        page_size: 20,
        isTree: false
      }
    }
  },

  mounted() {
    this.getDevicesList()
    // this.getDeviceTypes();
  },
  methods: {
    // // 设备类型列表
    // getDeviceTypes() {
    //   ApiDeviceTypesList().then((res) => {
    //     if (res.code == 0) {
    //       this.typeOptions = res.data;
    //     }
    //   });
    // },
    handleExpandChange(row, expanded) {
      if (expanded) {
        if (!this.expandedRows.find((r) => r.device_sn === row.device_sn)) {
          this.expandedRows.push(row)
        }
      } else {
        this.expandedRows = this.expandedRows.filter(
          (r) => r.device_sn !== row.device_sn
        )
      }
    },
    getRowClassName({ row }) {
      const isExpanded = this.expandedRows.some(
        (r) => r.device_sn === row.device_sn
      )
      return isExpanded ? 'row-expanded' : ''
    },
    handleAdd() {
      this.addDialogVisible = true
      this.$nextTick(() => {
        if (this.$refs.addDeviceRef) {
          this.$refs.addDeviceRef.resetForm()
        }
      })
    },
    handleAddCancel() {
      this.addDialogVisible = false
    },
    Editdata() {
      const statusItem = this.detailData.find(
        (item) => item.variable === 'status'
      )
      // 如果存在状态字段且设备在线，则不允许修改
      if (statusItem && statusItem.value === '在线') {
        this.$message.warning('在线设备不能修改设备信息')
        return
      }
      this.disabledEdit = !this.disabledEdit
    },
    remoteSearchDeviceSn(query) {
      if (query) {
        this.deviceSnLoading = true
        ApiDevicesList({
          nick_name: query,
          page: 1,
          page_size: 100
        })
          .then((res) => {
            if (res.code == 0) {
              this.deviceSnOptions = res.data.list.map((item) => item.nickname)
            }
          })
          .finally(() => {
            this.deviceSnLoading = false
          })
      } else {
        this.deviceSnOptions = []
      }
    },
    // 设备列表
    getDevicesList() {
      console.log(4564164564161632, '!!!')
      // ApiCameraDevicesList(this.devicesListData).then((res) => {
      //   if (res.code == 0) {
      //     const { data } = res
      //     this.tableData = data.list.map((item) => ({
      //       ...item
      //     }))
      //     this.pagination.total = data.pagination.total
      //   }
      // })
    },

    // handlePagination(params) {
    //   this.devicesListData.page = params.page
    //   this.devicesListData.page_size = params.limit
    //   this.getDevicesList()
    // },
    // 点击设备详情
    handleClick(row) {
      this.drawer = true
      this.detailData = [
        { variable: 'device_sn', label: '设备SN', value: row.device_sn },
        { variable: 'device_name', label: '设备名称', value: row.device_name },
        // {
        //   variable: "status",
        //   label: "设备状态",
        //   value: row.status ? "在线" : "离线",
        // },
        {
          variable: 'workspace_id',
          label: '工作区ID',
          value: row.workspace_id
        },
        {
          variable: 'workspace_name',
          label: '工作区名称',
          value: row.workspace_name,
          editable: true
        },
        { variable: 'model', label: '机型', value: row.model, editable: true },
        {
          variable: 'nickname',
          label: '昵称',
          value: row.nickname,
          editable: true
        },
        {
          variable: 'control_source',
          label: '控制源',
          value: row.control_source,
          editable: true
        },
        {
          variable: 'device_desc',
          label: '设备描述',
          value: row.device_desc,
          editable: true
        },
        {
          variable: 'parent_sn',
          label: '父设备SN',
          value: row.parent_sn,
          editable: true
        },
        {
          variable: 'sub_type',
          label: '子类型',
          value: row.sub_type
        },
        {
          variable: 'domain',
          label: '设备域',
          value: row.domain
        },
        {
          variable: 'type',
          label: '设备类型',
          value: row.device_type_name,
          editable: true
        },

        {
          variable: 'firmware_status',
          label: '固件状态',
          value: row.firmware_status
        },

        {
          variable: 'firmware_version',
          label: '固件版本',
          value: row.firmware_version
        },
        {
          variable: 'thing_version',
          label: '物模型版本',
          value: row.thing_version
        },
        { variable: 'skip_mqtt', label: '是否跳过MQTT', value: row.skip_mqtt },
        {
          variable: 'bound_status',
          label: '绑定状态',
          value: row.bound_status ? '已绑定' : '未绑定'
        },
        { variable: 'bound_time', label: '绑定时间', value: row.bound_time },
        { variable: 'login_time', label: '登录时间', value: row.login_time },
        {
          variable: 'last_offline_time',
          label: '最后离线时间',
          value: row.last_offline_time
        },
        {
          variable: 'icon_url',
          label: '图标URL',
          value: JSON.stringify(row.icon_url, null, 2),
          isJson: true
        },
        {
          label: '全部json数据',
          value: JSON.stringify(row, null, 2),
          isJson: true
        }
      ]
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
    // 保存编辑
    saveEdit() {
      const workspaceId = this.detailData.find(
        (item) => item.variable === 'workspace_id'
      ).value
      const device_sn = this.detailData.find(
        (item) => item.variable === 'device_sn'
      ).value
      const editedData = {}
      this.detailData.forEach((item) => {
        if (item.editable) {
          editedData[item.variable] = item.value
          editedData.workspace_id = workspaceId
          editedData.device_sn = device_sn
          editedData.type = '100'
        }
      })

      ApiUpdateDevice(editedData).then((res) => {
        if (res.code == 0) {
          this.$message.success('设备更新成功！')
          this.getDevicesList()
          this.drawer = false
        }
      })
    },
    handleSelectionChange(selection) {
      this.selectedRows = selection
      this.isSelectAll =
        this.tableData.length > 0 && selection.length === this.tableData.length
    },
    handleSelectAllChange(val) {
      if (val) {
        this.$refs.tableRef.clearSelection()
        this.tableData.forEach((row) => {
          this.$refs.tableRef.toggleRowSelection(row, true)
        })
      } else {
        this.$refs.tableRef.clearSelection()
      }
    },
    handleDelete() {
      if (this.selectedRows.length === 0) {
        this.$message.warning('请先选择要删除的设备')
        return
      }

      const deviceNames = this.selectedRows
        .map((row) => row.device_name || row.nickname)
        .join('、')

      this.$confirm(
        `确定要删除选中的 ${this.selectedRows.length} 个设备吗？【${deviceNames}】`,
        '删除确认',
        {
          confirmButtonText: '确定删除',
          cancelButtonText: '取消',
          type: 'warning'
        }
      ).then(() => {
        const deletePromises = this.selectedRows.map((row) => {
          const deleteData = {
            workspace_id: row.workspace_id,
            device_sn: row.device_sn
          }
          return ApiDeleteDevice(deleteData)
        })

        Promise.all(deletePromises)
          .then(() => {
            this.$message.success('设备删除成功！')
            this.getDevicesList()
            this.isSelectAll = false
          })
          .catch((error) => {
            console.error('删除失败:', error)
            this.$message.error('部分设备删除失败，请重试')
          })
      })
    },
    toggleDeviceStatus(row) {
      const targetStatus = !row.status
      const statusText = targetStatus ? '在线' : '离线'

      this.$confirm(
        `确定要将设备【${row.device_name}】设置为${statusText}状态吗？`,
        '状态切换',
        {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        }
      ).then(() => {
        if (targetStatus === true) {
          const updateData = {
            device_sn: row.device_sn,
            simulate: true
          }
          ApiDeviceOnline(updateData).then((res) => {
            if (res.code == 0) {
              // 更新本地数据
              row.status = targetStatus
              row.statusText = statusText
              this.$message.success(`设备已成功设置为${statusText}状态`)
              this.getDevicesList()
            }
          })
        } else {
          // 设备离线
          const updateData = {
            device_sn: row.device_sn,
            simulate: true
          }
          ApiDeviceOffline(updateData).then((res) => {
            if (res.code == 0) {
              // 更新本地数据
              row.status = targetStatus
              row.statusText = statusText
              this.$message.success(`设备已成功设置为${statusText}状态`)
              this.getDevicesList()
            }
          })
        }
      })
    }
  }
}
</script>

<style lang="scss" scoped>
::v-deep .el-dialog__body {
  padding-top: 10px !important;
}
.log {
  height: calc(100vh - 84px);
  display: flex;
  gap: 10px;
  flex-direction: column;
  padding: 10px;
  position: relative;

  .add-btn {
    position: absolute;
    right: 20px;
    bottom: 100px;
    z-index: 9;
    transition: 0.3s;
    .el-button--primary {
      background-color: #42b983;
      border-color: #42b983;
    }
  }

  .add-btn:hover {
    transition: 0.3s;
    -webkit-transform: translateY(-2px);
    transform: translateY(-2px);
    -webkit-box-shadow: 0 6px 20px #999;
    box-shadow: 0 6px 20px #999;
  }

  .flex-n {
    background: #fff;

    ::v-deep.el-form {
      padding: 10px;

      .el-form-item {
        margin-bottom: 0;
        margin-right: 50px;
      }
    }

    .left {
      float: left;
      padding: 10px;
      gap: 10px;
      align-items: center;
    }
  }

  .flex-1 {
    background: #fff;
    overflow: auto;
  }

  .device-panel {
    height: 100%;
    padding: 16px;

    ::v-deep .el-table {
      .row-expanded {
        background-color: #ecf5ff;
        td {
          background-color: transparent;
          border-bottom-color: #d9ecff;

          &:first-child {
            border-left: 3px solid #409eff;
          }
        }
      }

      .el-table__row--level-1 {
        background: #f1f1f1;
      }

      .row-expanded:hover > td {
        background-color: #d9ecff !important;
      }
    }
  }

  .device-actions {
    .device-main-info {
      min-width: 0;
    }

    .device-main-info__name {
      color: #fff;
      font-size: 14px;
      font-weight: 500;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .device-main-info__meta {
      margin-top: 4px;
      color: #909399;
      font-size: 12px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .device-actions {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 100%;
    }

    ::v-deep .el-drawer__body {
      overflow-y: scroll;

      .drawer-content {
        .el-table__row:last-child {
          display: table-row;

          .is-center {
            flex: none;
            width: 120px;
            text-align: center;
          }

          .is-left {
            width: 10px;
            flex: 1;
          }
        }
      }
    }

    .json-pre {
      padding: 10px;
      border-radius: 4px;
      font-family: monospace;
      font-size: 12px;
      line-height: 1.5;
      max-height: 1000px;
      overflow-y: auto;
      white-space: pre-wrap;
      word-wrap: break-word;
    }
  }

  ::v-deep input[type='text'] {
    color: #333 !important;
  }

  ::v-deep .pagination-container {
    padding: 10px !important;
    margin: 0;
    background: #fff;
    float: right;
  }

  .el-checkbox {
    text-align: center;
    width: 100%;
  }

  .cell {
    text-align: center;

    .el-checkbox {
      display: inline-block;
    }
  }

  ::v-deep .drawer-content {
    display: flex;
    gap: 10px;
    flex-direction: column;
    padding: 10px 20px;

    .titlename {
      text-align: center;
      font-size: 16px;
      font-weight: bold;
      padding: 10px 0;
    }

    .el-buttonBox {
      .el-button {
        gap: 10px;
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
    .el-table_1_column_2 {
      .cell {
        .el-table__placeholder,
        .el-table__indent {
          display: none;
        }
      }
    }
  }
}
</style>
