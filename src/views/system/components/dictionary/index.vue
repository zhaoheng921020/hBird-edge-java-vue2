<template>
  <div class="log">
    <div class="flex-n">
      <el-form
        ref="formRef"
        :inline="true"
        :model="getLogListData"
        class="demo-form-inline"
      >
        <el-form-item label="字典名称">
          <el-input v-model="searchText" clearable placeholder="字典名称" />
        </el-form-item>

        <el-form-item>
          <el-button type="primary" size="small" @click="handleSearch('search')"
            >查询</el-button
          >

          <el-button
            icon="el-icon-plus"
            type="success"
            size="small"
            @click="handleAddChild()"
            >顶级字典</el-button
          >
          <el-button
            class="delete-btn"
            type="danger"
            icon="el-icon-delete"
            size="small"
            @click="handleBatchDelete"
            >删除字典</el-button
          >
        </el-form-item>
      </el-form>
    </div>
    <div class="flex-1">
      <div class="device-panel">
        <el-table
          ref="tableRef"
          :data="tableData"
          style="width: 100%"
          row-key="id"
          border
          align="center"
          :tree-props="{ children: 'children', hasChildren: 'hasChildren' }"
          default-expand-all
          :row-class-name="getRowClassName"
          @expand-change="handleExpandChange"
        >
          <el-table-column prop="id" label="ID" align="left" width="80" />
          <el-table-column
            prop="parent_id"
            label="父级ID"
            width="80"
            align="center"
          />
          <el-table-column
            prop="dict_name"
            label="字典名称"
            width="150"
            align="center"
          />
          <el-table-column
            prop="dict_label"
            label="字典标签"
            min-width="200"
            align="center"
          />
          <el-table-column
            prop="create_time"
            label="创建时间"
            width="200"
            align="center"
          />

          <el-table-column label="操作" width="300" align="center">
            <template slot-scope="scope">
              <div class="device-actions">
                <el-button
                  v-if="
                    scope.row &&
                    (scope.row.parent_id === 0 || !scope.row.parent_id)
                  "
                  icon="el-icon-plus"
                  type="success"
                  size="small"
                  @click="handleAddChild(scope.row)"
                  >添加下级</el-button
                >
                <el-button
                  v-if="scope.row && scope.row.parent_id"
                  icon="el-icon-remove"
                  type="danger"
                  size="small"
                  @click="UnbindRelation(scope.row)"
                  >移除</el-button
                >
                <el-button
                  icon="el-icon-edit"
                  type="warning"
                  size="small"
                  @click="handleUpdate(scope.row)"
                  >修改</el-button
                >
                <el-button
                  icon="el-icon-view"
                  type="primary"
                  size="small"
                  @click="handleClick(scope.row)"
                  >查看</el-button
                >
              </div>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </div>
    <div class="flex-n">
      <div class="left flex" />
      <Pagination
        :total="pagination.total"
        :page="getLogListData.pageNum"
        :page-sizes="pagination.pageSizes"
        :limit="getLogListData.pageSize"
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
    <el-dialog
      class="add-dictionary"
      :title="topdictionary.isTop ? '添加顶级字典' : '添加二级字典'"
      :visible.sync="addDialogVisible"
      width="500px"
    >
      <AddDictionary
        ref="addDictionaryRef"
        :topdictionary-data="topdictionary"
        @success="handleAddSuccess"
        @cancel="handleAddCancel"
      />
    </el-dialog>
    <el-dialog
      class="add-dictionary"
      title="修改字典"
      :visible.sync="updateDialogVisible"
      width="500px"
    >
      <UpdateDictionary
        ref="updateDictionaryRef"
        :row="currentRow"
        @success="handleUpdateSuccess"
        @cancel="handleUpdateCancel"
      />
    </el-dialog>
    <el-dialog
      :visible.sync="deleteDialogVisible"
      width="1000px"
      class="delete-dialog"
    >
      <template slot="title"
        >删除字典
        <span style="font-size: 14px; color: #ff6d6d"
          >（温馨提示：您正在处于删除状态，删除后数据不可逆，请谨慎操作。）</span
        >
      </template>
      <div class="delete-dialog-content flex direction-column">
        <div class="search-box flex flex-n">
          <el-input
            v-model="searchText2"
            placeholder="请输入字典名称"
            clearable
            prefix-icon="el-icon-search"
            @keyup.enter="handleSearch('dialog')"
          />
          <el-button type="primary" size="mini" @click="handleSearch('dialog')"
            >搜索</el-button
          >
        </div>
        <div v-if="deleteList.length === 0" class="empty-tip flex-1">
          暂无数据
        </div>
        <div v-else class="delete-list flex-1">
          <el-table :data="deleteTableData" style="width: 100%">
            <el-table-column prop="id" label="id" width="100" align="center" />
            <el-table-column
              prop="parent_id"
              label="父级id"
              width="100"
              align="center"
            />
            <el-table-column
              prop="dict_name"
              label="字典名称"
              width="180"
              align="center"
            />
            <el-table-column
              prop="dict_label"
              label="字典标签"
              width="220"
              align="center"
            />
            <el-table-column
              prop="create_time"
              label="创建时间"
              width="200"
              align="center"
            />
            <el-table-column label="操作" align="center">
              <template slot-scope="scope">
                <el-button
                  size="mini"
                  type="danger"
                  @click="handleDelete(scope.row)"
                  >删除</el-button
                >
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </el-dialog>
  </div>
</template>
<script>
import {
  ApiDictionaryList,
  ApiDictionaryDelete,
  ApiUnbindRelation
} from '@/api/system'
import Pagination from '@/components/Pagination/index'
import AddDictionary from './addDictionary.vue'
import UpdateDictionary from './updateDictionary.vue'
import { parseTime } from '@/utils/index'
export default {
  name: 'Log',
  components: {
    Pagination,
    AddDictionary,
    UpdateDictionary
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
      drawer: false,
      addDialogVisible: false,
      updateDialogVisible: false,
      deleteDialogVisible: false,
      deleteList: [],
      currentRow: {},
      topdictionary: {
        isTop: true
      },
      tableData: [],
      deleteTableData: [],
      detailData: [],
      expandedRows: [],
      pagination: {
        total: '',
        currentPage4: 1,
        pageSizes: [20, 50, 100, 300]
      },
      getLogListData: {
        pageNum: 1,
        pageSize: 20,
        isTree: false
      },
      searchText: '',
      searchText2: ''
    }
  },
  mounted() {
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
    // 字典列表渲染
    getLogList(title) {
      if (title) {
        this.getLogListData.dict_name = title
      } else {
        ApiDictionaryList(this.getLogListData).then((res) => {
          if (res.code == 0) {
            this.pagination.total = res.data.total
            const list = res.data.records.map((item) => ({
              ...item,
              uniqueKey: `dict_${item.id}`,
              children: item.hasChildren ? [] : undefined
            }))

            // 构建树形结构（使用 Map 索引，O(n) 复杂度）
            const buildTree = (data) => {
              const map = new Map()
              const tree = []
              // 1. 建立映射
              data.forEach((item) => map.set(item.id, item))
              // 2. 组装树
              data.forEach((item) => {
                const parent = map.get(item.parent_id)
                if (parent) {
                  if (!parent.children) {
                    parent.children = []
                  }
                  parent.children.push(item)
                } else {
                  tree.push(item)
                }
              })
              return tree
            }

            this.tableData = buildTree(list)
          }
        })
      }
    },
    // 分页处理
    handlePagination(params) {
      // // 当页面大小改变时，重置页码为0
      if (params.limit !== this.getLogListData.pageSize) {
        this.getLogListData.pageNum = 1
      } else {
        this.getLogListData.pageNum = params.page
      }
      this.getLogListData.pageSize = params.limit
      this.getLogList()
    },
    handleClick(row) {
      this.drawer = true
      this.detailData = [
        { label: 'ID', value: row.id },
        { label: '父级id', value: row.parent_id },
        { label: '字典名称', value: row.dict_name },
        { label: '字典标签', value: row.dict_label },
        { label: '创建者', value: row.create_by },
        { label: '是否有子项', value: row.has_children },
        {
          label: '全部json数据',
          value: JSON.stringify(row, null, 2),
          isJson: true
        }
      ]
    },

    // 查询 搜索
    handleSearch(type) {
      type == 'dialog'
        ? (this.getLogListData.dict_name = this.searchText2)
        : (this.getLogListData.dict_name = this.searchText)
      this.getLogListData.pageNum = 1
      this.getLogList(type)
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

    // 展开行变化事件
    handleExpandChange(row, expanded) {
      if (expanded) {
        if (!this.expandedRows.find((r) => r.uniqueKey === row.uniqueKey)) {
          this.expandedRows.push(row)
        }
      } else {
        this.expandedRows = this.expandedRows.filter(
          (r) => r.uniqueKey !== row.uniqueKey
        )
      }
    },
    // 获取行类名（用于展开状态样式）
    getRowClassName({ row }) {
      const isExpanded = this.expandedRows.some(
        (r) => r.uniqueKey === row.uniqueKey
      )
      return isExpanded ? 'row-expanded' : ''
    },

    // 解除绑定关系
    UnbindRelation(row) {
      this.$confirm(
        ` 确定要解绑${row.parentName}的子项"${row.dict_name}"吗?`,
        '提示',
        {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        }
      ).then(() => {
        ApiUnbindRelation(row.relation_id).then((res) => {
          if (res.code == 0) {
            this.$message.success('解除绑定关系成功')
            this.getLogList()
          }
        })
      })
    },

    // 删除选中项
    handleBatchDelete() {
      this.deleteList = [...this.deleteTableData]
      this.deleteDialogVisible = true
    },
    handleDelete(row) {
      this.$confirm(`确定删除字典"${row.dict_name}"吗？`, '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }).then(() => {
        ApiDictionaryDelete(row.id).then((res) => {
          if (res.code == 0) {
            this.$message.success('删除成功')
            this.getLogList()
            this.deleteList = this.deleteList.filter(
              (item) => item.id !== row.id
            )
            this.deleteTableData = this.deleteTableData.filter(
              (item) => item.id !== row.id
            )
          }
        })
      })
    },

    // 修改字典
    handleUpdate(item) {
      this.currentRow = { ...item }
      this.updateDialogVisible = true
    },
    // 添加字典
    handleAddChild(item) {
      if (item) {
        this.topdictionary = {
          ...item,
          isTop: false
        }
      } else {
        this.topdictionary = {
          isTop: true
        }
      }
      console.log('topdictionary数据:', this.topdictionary) // 添加日志调试
      this.addDialogVisible = true
    },
    // 添加成功回调
    handleAddSuccess() {
      this.addDialogVisible = false
      this.getLogList()
      this.$message.success('添加成功')
    },
    // 修改成功回调
    handleUpdateSuccess() {
      this.updateDialogVisible = false
      this.getLogList()
      this.$message.success('修改成功')
    },
    // 修改取消回调
    handleUpdateCancel() {
      this.updateDialogVisible = false
    },
    // 添加取消回调
    handleAddCancel() {
      this.addDialogVisible = false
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
  position: relative;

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
    overflow: auto;
  }

  .device-panel {
    padding: 10px;
    height: 100%;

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

      .row-expanded:hover > td {
        background-color: #d9ecff !important;
      }

      .el-table__row--level-1 {
        background: #f1f1f1;
      }
    }
  }

  .device-actions {
    display: flex;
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
.add-dictionary {
  ::v-deep .el-dialog__body {
    padding: 0px 30px 0px 15px;
  }
}

.dialog-footer {
  text-align: right;
}
::v-deep .delete-dialog {
  .el-dialog {
    .el-dialog__header {
      flex: none;
    }
    .el-dialog__body {
      padding: 30px 20px;
      height: 600px !important;
      flex: 1;
      padding: 0px;
      height: 100%;
      .delete-dialog-content {
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 10px;
        .flex-1 {
          padding: 10px 20px 30px;
        }
      }
    }
    .search-box {
      padding: 10px 20px 0px;
      height: auto !important;
      width: 30%;
      .el-input--medium,
      .el-button {
        border-radius: 0 !important;
      }
    }
  }
}
</style>
