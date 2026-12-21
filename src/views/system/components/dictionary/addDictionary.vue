<template>
  <div class="add-dictionary">
    <el-form
      ref="formRef"
      :model="dictionary"
      :rules="rules"
      label-width="120px"
    >
      <el-form-item label="顶级字典名称" prop="dict_name">
        <el-input
          v-model="dictionary.dict_name"
          :class="formDisabled.dict_name ? 'disabled' : ''"
          placeholder="请输入字典名称"
          :disabled="formDisabled.dict_name"
        />
      </el-form-item>
      <el-form-item label="顶级字典标签" prop="dict_label">
        <el-input
          v-model="dictionary.dict_label"
          :class="formDisabled.dict_name ? 'disabled' : ''"
          placeholder="请输入字典标签"
          :disabled="formDisabled.dict_label"
        />
      </el-form-item>
      <el-form-item
        v-if="!topdictionaryData.isTop"
        label="字典名称"
        prop="child_dictname"
      >
        <el-input
          v-model="dictionary.child_dictname"
          placeholder="请输入字典名称"
        />
      </el-form-item>
      <el-form-item
        v-if="!topdictionaryData.isTop"
        label="字典标签"
        prop="child_dictlabel"
      >
        <el-input
          v-model="dictionary.child_dictlabel"
          placeholder="请输入字典标签"
        />
      </el-form-item>

      <el-form-item>
        <el-button type="primary" :loading="loading" @click="handleSubmit">
          确定
        </el-button>
        <el-button @click="handleCancel">取消</el-button>
      </el-form-item>
    </el-form>
  </div>
</template>

<script>
import { ApiDictionaryAdd } from '@/api/system'

export default {
  name: 'AddDictionary',
  props: {
    row: {
      type: Object,
      default: () => ({})
    },
    topdictionaryData: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      // 顶级字典
      loading: false,
      dictionary: {
        dict_label: '',
        dict_name: '',
        child_dictlabel: '',
        child_dictname: '',
        sort: 1
      },
      // 表单字段禁用状态
      formDisabled: {
        dict_name: false,
        dict_label: false
      },

      rules: {
        dict_name: [
          { required: true, message: '请输入字典名称', trigger: 'blur' }
        ],
        dict_label: [
          { required: true, message: '请输入字典标签', trigger: 'blur' }
        ],
        child_dictlabel: [
          { required: true, message: '请输入字典标签', trigger: 'blur' }
        ],
        child_dictname: [
          { required: true, message: '请输入字典名称', trigger: 'blur' }
        ]
      }
    }
  },
  watch: {
    topdictionaryData: {
      immediate: true,
      handler(val) {
        if (!val.isTop) {
          this.dictionary.dict_label = val.dict_label
          this.dictionary.dict_name = val.dict_name
          // 不让修改顶级字典名称
          this.formDisabled.dict_name = true
          this.formDisabled.dict_label = true
        } else {
          // 如果是添加顶级字典，清空父字典信息
          this.dictionary.dict_label = ''
          this.dictionary.dict_name = ''
          this.formDisabled.dict_name = false
          this.formDisabled.dict_label = false
        }
      }
    }
  },

  methods: {
    resetForm() {
      this.$refs.formRef.resetFields()
    },
    handleSubmit() {
      console.log(this.topdictionaryData, 'topdictionaryData')
      this.$refs.formRef.validate((valid) => {
        if (valid) {
          this.loading = true
          var dictionaryData = {}
          if (this.topdictionaryData.isTop) {
            dictionaryData = {
              parent_dict: {
                dict_label: this.dictionary.dict_label,
                dict_name: this.dictionary.dict_name
              },
              sort: this.dictionary.sort
            }
          } else {
            dictionaryData = {
              parent_dict: {
                dict_label: this.dictionary.dict_label,
                dict_name: this.dictionary.dict_name
              },
              child_dicts: [
                {
                  dict_label: this.dictionary.child_dictlabel,
                  dict_name: this.dictionary.child_dictname
                }
              ],
              sort: this.dictionary.sort
            }
          }
          ApiDictionaryAdd(dictionaryData)
            .then((res) => {
              if (res.code === 0) {
                this.$message.success('新增成功')
                this.$emit('success')
              } else {
                this.$message.error(res.message || '新增失败')
              }
            })
            .catch(() => {
              this.$message.error('新增失败')
            })
            .finally(() => {
              this.loading = false
            })
        }
      })
    },
    handleCancel() {
      this.resetForm()
      this.dictionary.dict_label = ''
      this.dictionary.dict_name = ''
      this.formDisabled.dict_name = false
      this.formDisabled.dict_label = false
      this.$emit('cancel')
    }
  }
}
</script>

<style lang="scss" scoped>
::v-deep .el-dialog__body {
  padding: 0px 30px 0px 15px;
}
.add-dictionary {
  padding: 20px;
}
.el-form-item:last-child {
  margin-bottom: 10px;
}
::v-deep .el-form-item__content .disabled {
  background-color: #f1f1f1;

  * {
    border: 0;
    color: #9b9b9b !important;
  }
}
</style>
