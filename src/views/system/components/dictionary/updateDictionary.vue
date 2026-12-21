<template>
  <div class="update-dictionary">
    <el-form
      ref="formRef"
      :model="dictionary"
      :rules="rules"
      label-width="100px"
    >
      <el-form-item label="字典ID" prop="id">
        <el-input
          v-model="dictionary.id"
          placeholder="字典ID"
          disabled
        />
      </el-form-item>
      <el-form-item label="字典名称" prop="dictName">
        <el-input
          v-model="dictionary.dict_name"
          placeholder="请输入字典名称"
        />
      </el-form-item>
      <el-form-item label="字典标签" prop="dictLabel">
        <el-input
          v-model="dictionary.dict_label"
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
import { ApiDictionaryUpdate } from '@/api/system'

export default {
  name: 'UpdateDictionary',
  props: {
    row: {
      type: Object,
      default: () => ({})
    }
  },
  data() {
    return {
      loading: false,
      dictionary: {
        id: null,
        dict_name: '',
        dict_label: ''
      },
      rules: {
        dict_name: [
          { required: true, message: '请输入字典名称', trigger: 'blur' }
        ],
        dict_label: [
          { required: true, message: '请输入字典标签', trigger: 'blur' }
        ]
      }
    }
  },
  watch: {
    row: {
      handler(newVal) {
        if (newVal) {
          this.dictionary = {
            id: newVal.id,
            dict_name: newVal.dict_name,
            dict_label: newVal.dict_label
          }
        }
      },
      immediate: true,
      deep: true
    }
  },
  methods: {
    handleSubmit() {
      this.$refs.formRef.validate((valid) => {
        if (valid) {
          this.loading = true
          if (
            this.dictionary.dict_name === this.row.dict_name &&
            this.dictionary.dict_label === this.row.dict_label
          ) {
            this.$message.error('没有修改任何字段')
            this.loading = false
            return
          }
          ApiDictionaryUpdate(this.dictionary)
            .then((res) => {
              if (res.code === 0) {
                this.$message.success('修改成功')
                this.$emit('success')
              } else {
                this.$message.error(res.message || '修改失败')
              }
            })
            .catch(() => {
              this.$message.error('修改失败')
            })
            .finally(() => {
              this.loading = false
            })
        }
      })
    },
    handleCancel() {
      this.$emit('cancel') // 向父组件发送 cancel 事件
    }
  }
}
</script>

<style lang="scss" scoped>
.update-dictionary {
  padding: 20px 0;
}
</style>
