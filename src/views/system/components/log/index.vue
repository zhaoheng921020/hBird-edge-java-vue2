<template>
  <div class="log">
    <div class="flex-n">
      <el-form
        ref="formRef"
        :inline="true"
        :model="getLogListData"
        class="demo-form-inline"
      >
        <el-form-item label="状态">
          <el-select v-model="getLogListData.status" placeholder="请选择状态">
            <el-option
              v-for="item in statusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="调用人">
          <el-input
            v-model="getLogListData.operatorName"
            placeholder="调用人"
          />
        </el-form-item>
        <el-form-item label="活动时间" required>
          <el-date-picker
            v-model="getLogListData.TimeFrom"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            clearable
            @change="datehandleChange"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="onSubmit">查询</el-button>
        </el-form-item>
      </el-form>
    </div>
    <div class="flex-1">
      <div class="device-panel">
        <div class="device-table-wrap">
          <div class="device-table-inner">
            <el-row class="device-table-header">
              <el-col :span="1" class="header-cell" />
              <el-col :span="2" class="header-cell">业务标签</el-col>
              <el-col :span="2" class="header-cell">调用人</el-col>
              <el-col :span="2" class="header-cell">服务器IP</el-col>
              <el-col :span="2" class="header-cell">方法名</el-col>
              <el-col :span="2" class="header-cell">执行状态</el-col>
              <el-col :span="3" class="header-cell">错误码</el-col>
              <el-col :span="3" class="header-cell">开始时间</el-col>
              <el-col :span="3" class="header-cell">结束时间</el-col>
              <el-col :span="3" class="header-cell">异常信息</el-col>
              <el-col :span="1" class="header-cell header-cell--center"
                >操作</el-col
              >
            </el-row>
            <div v-if="tableData.length" class="device-table-body">
              <el-row
                v-for="item in tableData"
                :key="item.id"
                class="device-table-row"
              >
                <el-col :span="1" class="body-cell body-cell--checkbox">
                  <el-checkbox
                    v-model="item._selected"
                    @change="handleCardSelectionChange(item)"
                  />
                </el-col>
                <el-col :span="2" class="body-cell">{{ item.biz_tag }}</el-col>
                <el-col :span="2" class="body-cell">{{
                  item.operator_name
                }}</el-col>
                <el-col :span="2" class="body-cell">{{
                  item.server_ip
                }}</el-col>
                <el-col :span="2" class="body-cell">{{
                  item.method_name
                }}</el-col>
                <el-col :span="2" class="body-cell">{{ item.status }}</el-col>
                <el-col :span="3" class="body-cell">{{
                  item.error_code
                }}</el-col>
                <el-col :span="3" class="body-cell">{{
                  item.start_time
                }}</el-col>
                <el-col :span="3" class="body-cell">{{ item.end_time }}</el-col>
                <el-col :span="3" class="body-cell"
                  ><div style="padding: 3px; overflow: hidden; height: 100%">
                    {{ item.error_message }}
                  </div></el-col
                >
                <el-col :span="1" class="body-cell body-cell--center">
                  <div class="device-actions">
                    <el-button
                      type="text"
                      size="small"
                      @click="handleClick(item)"
                      >查看</el-button
                    >
                  </div>
                </el-col>
              </el-row>
            </div>
          </div>
        </div>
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
      <Pagination
        :total="pagination.total"
        :page="getLogListData.page"
        :page-sizes="pagination.pageSizes"
        :limit="getLogListData.size"
        @pagination="handlePagination"
      />
    </div>
    <el-drawer title="我是标题" :visible.sync="drawer" :with-header="false">
      <div class="drawer-content">
        <el-table :data="detailData" border style="width: 100%">
          <el-table-column
            prop="label"
            label="字段名称"
            width="120"
            align="center"
          />
          <el-table-column label="值" align="left">
            <template slot-scope="scope">
              <span v-if="!scope.row.isJson">{{ scope.row.value }}</span>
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
    </el-drawer>
  </div>
</template>
<script>
import { ApiLogList, ApiLogDelete } from '@/api/system'
import Pagination from '@/components/Pagination/index'
import { parseTime } from '@/utils/index'
export default {
  name: 'Log',
  components: {
    Pagination
  },
  data() {
    return {
      // 状态选项 0 成功 1 业务异常 2 系统异常
      statusOptions: [
        { label: '全部', value: '' },
        { label: '成功', value: 0 },
        { label: '业务异常', value: 1 },
        { label: '系统异常', value: 2 }
      ],
      isSelectAll: false,
      isBatchSelecting: false,
      drawer: false,
      tableData: [],
      detailData: [],
      selectedRows: [],
      pagination: {
        total: '',
        currentPage4: 1,
        pageSizes: [20, 50, 100, 300]
      },
      getLogListData: {
        TimeFrom: null,
        status: '',
        startTimeTo: '',
        startTimeFrom: '',
        page: 1,
        size: 20,
        operatorName: '',
        endTimeFrom: '',
        traceId: '',
        operatorId: '',
        requestUri: '',
        bizTag: ''
      }
    }
  },
  //   activated() {
  //     //activated,deactivated这两个生命周期函数一定是要在使用了keep-alive路由缓存组件后才会有的，否则则不存在
  //     console.log("99999999999");
  //   },
  mounted() {
    console.log(666666666666)
    this.getLogList()
  },
  methods: {
    // 日期选择器改变时触发
    datehandleChange(val) {
      console.log('val', val)
      if (val && val.length > 0) {
        this.getLogListData.startTimeFrom = parseTime(
          val[0],
          '{y}-{m}-{d} {h}:{i}:{s}'
        )
        this.getLogListData.startTimeTo = parseTime(
          val[1],
          '{y}-{m}-{d} {h}:{i}:{s}'
        )
      } else {
        this.getLogListData.startTimeFrom = null
        this.getLogListData.startTimeTo = null
      }
    },
    // 日志列表渲染
    getLogList() {
      ApiLogList(this.getLogListData).then((res) => {
        if (res.code == 0) {
          const { data } = res
          this.tableData = data.records.map((item) => ({
            ...item,
            _selected: false
          }))
          this.pagination.total = data.total
          this.tableData.forEach((item) => {
            item.status =
              item.status == 0
                ? '成功'
                : item.status == 1
                  ? '业务异常'
                  : '系统异常'
          })
          this.$nextTick(() => {
            this.isSelectAll =
              this.tableData.length > 0 &&
              this.selectedRows.length === this.tableData.length
          })
        }
      })
    },
    // 分页处理
    handlePagination(params) {
      console.log('params', params)
      // 当页面大小改变时，重置页码为1
      if (params.limit !== this.getLogListData.size) {
        this.getLogListData.page = 0
      } else {
        // 当只是页码改变时，保持当前页码（后端使用0-based索引）
        this.getLogListData.page = params.page - 1
      }
      this.getLogListData.size = params.limit
      this.getLogList()
    },
    handleClick(row) {
      this.drawer = true
      this.detailData = [
        { label: 'ID', value: row.id },
        { label: '调用人', value: row.operator_name },
        { label: '业务标签', value: row.biz_tag },
        { label: '服务器IP', value: row.server_ip },
        { label: '方法名', value: row.method_name },
        { label: '执行状态', value: row.status },
        { label: '错误码', value: row.error_code },
        { label: '开始时间', value: row.start_time },
        { label: '结束时间', value: row.end_time },
        { label: '异常信息', value: row.error_message },
        { label: 'Trace ID', value: row.trace_id },
        { label: '调用者ID', value: row.operator_id },
        { label: '客户端IP', value: row.client_ip },
        { label: '请求URI', value: row.request_uri },
        { label: 'HTTP方法', value: row.http_method },
        { label: '耗时', value: row.cost_time + 'ms' },
        { label: '环境', value: row.env },
        { label: '工作区ID', value: row.workspace_id },
        {
          label: '全部json数据',
          value: JSON.stringify(row, null, 2),
          isJson: true
        }
      ]
    },

    // 查询
    onSubmit() {
      console.log(this.getLogListData)
      this.getLogList()
    },
    // 复制JSON字符串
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
    handleCardSelectionChange(item) {
      if (this.isBatchSelecting) return
      if (item._selected) {
        if (!this.selectedRows.find((r) => r.id === item.id)) {
          this.selectedRows.push(item)
        }
      } else {
        this.selectedRows = this.selectedRows.filter((r) => r.id !== item.id)
      }
      this.isSelectAll =
        this.tableData.length > 0 &&
        this.selectedRows.length === this.tableData.length
    },
    handleSelectAllChange(val) {
      this.isBatchSelecting = true
      if (val) {
        this.selectedRows = [...this.tableData]
        this.tableData.forEach((row) => {
          row._selected = true
        })
      } else {
        this.tableData.forEach((row) => {
          row._selected = false
        })
        this.selectedRows = []
        this.isSelectAll = false
      }
      this.$nextTick(() => {
        this.isBatchSelecting = false
      })
    },
    // 删除选中项
    handleDelete() {
      const deleteIds = this.selectedRows.map((item) => item.id)
      console.log('删除选中项ID', deleteIds)
      if (this.selectedRows.length === 0) {
        this.$message.warning('请先选择要删除的日志')
        return
      }
      this.$confirm(
        '确定要删除选中的' + this.selectedRows.length + '条日志吗?',
        '提示',
        {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        }
      ).then(() => {
        ApiLogDelete(deleteIds)
          .then((res) => {
            console.log(res)

            if (res.code == 0) {
              console.log(res)
              this.$message.success('删除成功')
              // 删除后刷新列表  移除选中项
              this.tableData = this.tableData.filter(
                (item) => !deleteIds.includes(item.id)
              )
            }
          })
          .catch(() => {
            this.$message.info('删除请求错误')
          })
      })
    }
  }
}
</script>
<style lang="scss" scoped>
.log {
  height: calc(100vh - 84px);
  display: flex;
  gap: 10px;
  flex-direction: column;
  padding: 10px;
  width: 100%;

  .flex-n {
    background: #fff;
    height: 52px;

    ::v-deep.el-form {
      padding: 10px;

      .el-form-item {
        margin-bottom: 0;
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
    overflow: hidden;
  }

  .device-panel {
    padding: 10px;
  }

  .device-table-wrap {
    overflow-x: auto;
    overflow-y: auto;
    max-height: calc(100vh - 180px);
  }

  .device-table-inner {
    min-width: 1600px;
  }

  .device-table-wrap {
    overflow-x: auto;
    overflow-y: auto;
    max-height: calc(100vh - 180px);
  }

  .device-table-header {
    position: sticky;
    top: 0;
    z-index: 10;
    background: #f5f7fa;
    border-bottom: 1px solid #ebeef5;
  }

  .device-table-inner {
    min-width: 1600px;
  }

  .device-table-header {
    background: #f5f7fa;
    border-bottom: 1px solid #ebeef5;

    .header-cell {
      padding: 12px 8px;
      font-size: 14px;
      font-weight: 600;
      color: #606266;
      text-align: center;
      vertical-align: middle;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 57px;

      &.header-cell--center {
        text-align: center;
      }
    }
  }

  .device-table-body {
    .device-table-row {
      border-bottom: 1px solid #ebeef5;
      transition: background-color 0.3s;
      max-height: 57px;

      &:hover {
        background-color: #fafafa;
      }

      .body-cell {
        padding: 12px 8px;
        font-size: 13px;
        color: #606266;
        text-align: center;
        vertical-align: middle;
        display: flex;
        align-items: center;
        justify-content: center;
        height: 57px;
        overflow: hidden;

        &.body-cell--checkbox {
          text-align: center;
        }

        &.body-cell--center {
          text-align: center;
        }
      }
    }
  }

  .device-actions {
    display: flex;
    gap: 8px;
    justify-content: center;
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
  display: inline-block;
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
</style>
