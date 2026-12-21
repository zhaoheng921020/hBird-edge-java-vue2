<template>
  <div class="log">
    <!-- 搜索表单 -->
    <div class="flex-n flex justify-between align-center">
      <el-form
        ref="formRef"
        :inline="true"
        :model="searchForm"
        class="demo-form-inline"
      >
        <el-form-item label="单位">
          <el-select
            v-if="companyOptions.length > 1"
            v-model="searchForm.company_name"
          >
            <el-option
              v-for="item in companyOptions"
              :key="item.id"
              :label="item.company_name"
              :value="item.id"
            />
          </el-select>
          <el-input
            v-else-if="companyOptions.length === 1"
            :placeholder="companyOptions[0].company_name"
            disabled
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select
            v-model="searchForm.online_status"
            placeholder="请选择状态"
          >
            <el-option
              v-for="item in statusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="设备名称">
          <el-select
            v-model="searchForm.device_name"
            placeholder="设备名称"
            filterable
            remote
            clearable
          >
            <el-option
              v-for="item in deviceOptions"
              :key="item.device_name"
              :label="item.device_name"
              :value="item.device_name"
            />
          </el-select>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="handleSearch">查询</el-button>
        </el-form-item>
      </el-form>
      <!-- 只有表格数据少于8条时才显示添加按钮  v-if="tableData.length < 8" -->
      <el-button
        icon="el-icon-plus"
        type="primary"
        size="small"
        @click="addDialogVisible = true"
      >
        添加设备
      </el-button>
    </div>

    <!-- 设备表格 -->
    <div class="flex-1">
      <div class="device-panel">
        <el-table
          ref="tableRef"
          :data="tableData"
          row-key="device_sn"
          border
          :indent="20"
          default-expand-all
          align="center"
          :row-class-name="getRowClassName"
          @expand-change="handleExpandChange"
          @select-all="handleTableSelectAll"
          @select="handleRowSelect"
          @selection-change="handleSelectionChange"
        >
          <el-table-column type="selection" width="55" />
          <el-table-column width="80" label="序号">
            <template slot-scope="scope">
              {{ tableData.indexOf(scope.row) + 1 || ' ' }}
            </template>
          </el-table-column>
          <el-table-column prop="device_name" label="设备名称" width="180" />
          <el-table-column prop="online_status" label="状态" width="80">
            <template slot-scope="scope">
              <el-tag
                :type="scope.row.online_status ? 'success' : 'info'"
                size="small"
              >
                {{ scope.row.online_status ? '监控中' : '离线' }}
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column prop="port" label="端口" width="60" />
          <el-table-column prop="codec_type" label="编码" width="100" />
          <el-table-column
            prop="device_sn"
            label="设备序列号"
            min-width="120"
          />
          <el-table-column
            prop="last_online_at"
            label="最后在线时间"
            width="180"
          />
          <el-table-column prop="device_type" label="设备类型" width="120" />
          <el-table-column
            prop="device_desc"
            label="设备描述/位置"
            min-width="150"
            show-overflow-tooltip
          >
            <template slot-scope="scope">
              {{ scope.row.device_desc || scope.row.location }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="280" fixed="right">
            <template slot-scope="scope">
              <el-button
                v-if="scope.row.children"
                type="success"
                size="mini"
                icon="el-icon-plus"
                @click="handleAddVideoStream(scope.row)"
              >
                添加视频流
              </el-button>
              <el-button
                type="primary"
                size="mini"
                icon="el-icon-document"
                @click="handleViewDevice(scope.row)"
              >
                查看/修改
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div class="flex-n">
      <div class="left flex">
        <el-checkbox
          v-model="isSelectAll"
          :label="isSelectAll ? '取消全选' : '全选'"
          @change="handleBottomSelectAll"
        />
        <el-button
          class="delete-btn"
          size="small"
          type="danger"
          @click="handleDelete"
        >
          删除
        </el-button>
      </div>
      <Pagination
        :total="pagination.total"
        :page="searchForm.pageNum"
        :page-sizes="pageSizes"
        :limit="searchForm.pageSize"
        @pagination="handlePagination"
      />
    </div>

    <!-- 查看修改设备 -->
    <EditDevice
      ref="drawerRef"
      :device-data="currentDevice"
      @updated="fetchDeviceList"
    />

    <!-- 添加设备弹窗 -->
    <el-dialog
      :visible.sync="addDialogVisible"
      width="800px"
      :close-on-click-modal="false"
    >
      <AddDevice
        ref="addDeviceRef"
        :device-sn-list="deviceOptions"
        @cancel="addDialogVisible = false"
        @getDevicesClick="fetchDeviceList"
      />
    </el-dialog>

    <!-- 添加视频流弹窗 -->
    <el-dialog
      :visible.sync="videoStreamDialogVisible"
      width="600px"
      :close-on-click-modal="false"
    >
      <AddVideoStream
        :device-sn-list="selectedDeviceList"
        @closeVideoStream="videoStreamDialogVisible = false"
        @getDevicesClick="fetchDeviceList"
      />
    </el-dialog>
  </div>
</template>

<script>
import { ApiCameraDevicesList, ApiDeleteDevice } from '@/api/equipment'
import { ApiCompanyData } from '@/api/user'
import Pagination from '@/components/Pagination/index'
import AddDevice from './addDevice.vue'
import AddVideoStream from './addVideoStream.vue'
import EditDevice from './editDevice.vue'

export default {
  name: 'DeviceList',
  components: { Pagination, AddDevice, AddVideoStream, EditDevice },

  data() {
    return {
      // 公司相关
      companyOptions: [],

      // 弹窗状态
      addDialogVisible: false,
      videoStreamDialogVisible: false,

      // 表格相关
      tableData: [],
      expandedRows: [],
      selectedRows: [],
      isSelectAll: false,
      currentDevice: {},
      selectedDeviceList: [],
      deviceOptions: [],

      // 选项配置
      statusOptions: [
        { label: '全部', value: null },
        { label: '离线', value: '0' },
        { label: '在线', value: '1' }
      ],
      pageSizes: [20, 50, 100, 300],

      // 搜索表单
      searchForm: {
        pageNum: 1,
        pageSize: 20,
        isTree: true,
        online_status: null,
        device_name: null
      },

      // 分页
      pagination: {
        total: 0
      }
    }
  },

  mounted() {
    this.fetchCompanyList()
    this.fetchDeviceList()
  },

  methods: {
    // ========== 数据获取 ==========
    async fetchCompanyList() {
      const res = await ApiCompanyData({
        id: this.$store.state.user.user.company_id
      })
      if (res.code === 0) {
        this.companyOptions = [res.data]
      }
    },
    // ========== 设备列表 ==========
    async fetchDeviceList(isSearch = false) {
      if (isSearch) {
        this.searchForm.pageNum = 1
      }

      // 从接口获取设备列表
      const res = await ApiCameraDevicesList(
        isSearch ? this.searchForm : this.getDefaultSearchParams(),
        isSearch ? { hideLoading: false } : {}
      )

      if (res.code === 0) {
        this.tableData = res.data.records
        this.pagination.total = res.data.total

        if (!isSearch) {
          this.deviceOptions = res.data.records
        }

        this.clearSelection()
      }
    },

    // ========== 搜索与分页 ==========
    handleSearch() {
      this.fetchDeviceList(true)
    },

    handlePagination(params) {
      this.searchForm.pageNum = params.page
      this.searchForm.pageSize = params.limit
      this.fetchDeviceList()
    },

    // ========== 表格操作 ==========
    handleExpandChange(row, expanded) {
      if (expanded) {
        !this.expandedRows.find((r) => r.device_sn === row.device_sn) &&
          this.expandedRows.push(row)
      } else {
        this.expandedRows = this.expandedRows.filter(
          (r) => r.device_sn !== row.device_sn
        )
      }
    },

    getRowClassName({ row }) {
      return this.expandedRows.some((r) => r.device_sn === row.device_sn)
        ? 'row-expanded'
        : ''
    },

    // ========== 选择逻辑 ==========
    handleSelectionChange(val) {
      this.selectedRows = val
      this.isSelectAll = this.checkAllSelected()
    },

    handleRowSelect(selection, row) {
      const isSelected = selection.some((s) => s.device_sn === row.device_sn)
      // 联动子行选择
      if (row.children?.length) {
        row.children.forEach((child) => {
          this.$refs.tableRef.toggleRowSelection(child, isSelected)
        })
      }
    },

    handleTableSelectAll(selection) {
      const isAllSelected = this.tableData.every((row) =>
        selection.some((s) => s.device_sn === row.device_sn)
      )
      // 联动所有子行
      this.tableData.forEach((row) => {
        row.children?.forEach((child) => {
          this.$refs.tableRef.toggleRowSelection(child, isAllSelected)
        })
      })
    },

    handleBottomSelectAll(val) {
      if (val) {
        this.selectAllRows()
      } else {
        this.clearSelection()
      }
    },

    selectAllRows() {
      this.tableData.forEach((row) => {
        this.$refs.tableRef.toggleRowSelection(row, true)
        row.children?.forEach((child) => {
          this.$refs.tableRef.toggleRowSelection(child, true)
        })
      })
    },

    clearSelection() {
      this.$nextTick(() => {
        this.$refs.tableRef?.clearSelection()
        this.isSelectAll = false
      })
    },

    checkAllSelected() {
      if (!this.tableData.length) return false
      const allRows = this.getAllRows()
      return allRows.length > 0 && allRows.length === this.selectedRows.length
    },

    getAllRows() {
      const rows = []
      this.tableData.forEach((row) => {
        rows.push(row)
        row.children?.forEach((child) => rows.push(child))
      })
      return rows
    },

    // ========== 业务操作 ==========
    handleAddVideoStream(row) {
      this.videoStreamDialogVisible = true
      this.selectedDeviceList = [row]
    },

    handleViewDevice(row) {
      this.currentDevice = row
      this.$nextTick(() => this.$refs.drawerRef.open())
    },

    async handleDelete() {
      if (!this.selectedRows.length) {
        this.$message.warning('你还没有选择要删除的设备')
        return
      }

      const ids = this.selectedRows.map((item) => item.id)
      const names = this.selectedRows.map((item) => item.device_name)

      try {
        await this.$confirm(
          `数据不可逆，确定删除 ${names.join('、')} 共 ${ids.length} 个设备吗？`,
          '删除提示',
          {
            confirmButtonText: '确定',
            cancelButtonText: '取消',
            type: 'danger'
          }
        )

        const res = await ApiDeleteDevice({ ids })
        if (res.code === 0) {
          this.$message.success('删除成功！')
          this.fetchDeviceList()
        }
      } catch {
        // 取消删除
      }
    },

    // ========== 工具方法 ==========
    getDefaultSearchParams() {
      return {
        pageNum: 1,
        pageSize: this.searchForm.pageSize,
        isTree: true,
        online_status: null,
        device_name: null
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.log {
  height: calc(100vh - 50px);
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px;
  background: #fff;
  width: 100%;

  .flex-n {
    .el-form {
      padding: 10px;

      .el-form-item {
        margin-bottom: 0;
        margin-right: 50px;
      }
    }

    .left {
      float: left;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px;
    }
  }

  .flex-1 {
    overflow: auto;
  }

  .device-panel {
    height: 100%;
    padding: 0 10px;
    background: #fff;
    border-radius: 5px;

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

        &:hover > td {
          background-color: #d9ecff !important;
        }
      }

      .el-table__row--level-1 {
        background: #f1f1f1;
      }
    }
  }

  ::v-deep .pagination-container {
    padding: 10px !important;
    margin: 0;
    background: inherit;
    float: right;
  }
}
</style>
