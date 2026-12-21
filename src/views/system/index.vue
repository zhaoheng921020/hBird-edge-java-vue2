<template>
  <div class="system-settings-page">
    <div class="settings-container">
      <div class="settings-sidebar">
        <div
          v-for="item in menuList"
          :key="item.key"
          class="menu-item"
          :class="{ active: activeTab === item.key }"
          @click="activeTab = item.key"
        >
          {{ item.label }}
          <el-badge v-if="item.badge" :value="item.badge" class="menu-badge" />
        </div>
      </div>
      <div class="settings-content">
        <div v-if="activeTab === 'profile'" class="content-section">
          <UserProfile />
        </div>

        <div v-if="activeTab === 'basic'" class="content-section">
          <el-form :model="basicForm" label-width="100px" class="settings-form">
            <el-form-item label="系统Logo" class="updataLogo">
              <div>
                <img
                  :src="basicFormCopy.logo"
                  class="logo-preview"
                  width="80px"
                />
              </div>
              <div v-if="isSaving">
                <el-upload
                  class="logo-uploader"
                  action="#"
                  :show-file-list="false"
                  :before-upload="beforeAvatarUpload"
                  accept="image/*"
                  :on-change="handleFileChange"
                >
                  <div
                    v-if="basicForm.filePreview"
                    class="logo-preview-wrapper"
                  >
                    <img :src="basicForm.filePreview" class="logo-preview" />
                    <i
                      class="el-icon-close logo-delete-btn"
                      @click.stop="handleRemoveLogo"
                    ></i>
                  </div>
                  <i v-else class="el-icon-plus logo-uploader-icon"></i>
                </el-upload>
                <div class="upload-tip">
                  支持 jpg、png 格式，建议尺寸 200x200
                </div>
              </div>
            </el-form-item>
            <el-form-item label="系统名称" class="company-name">
              <el-input
                v-model="basicForm.company_name"
                placeholder="请输入系统名称"
                clearable
                :disabled="!isSaving"
              />
            </el-form-item>
            <el-form-item label="公司位置" class="company-name">
              <el-input
                v-model="basicForm.company_location"
                placeholder="该功能暂未开放"
                clearable
                :disabled="!isSaving"
                disabled
              />
            </el-form-item>
            <el-form-item label="公司坐标" class="company-name">
              <el-input
                v-model="basicForm.company_position_x"
                placeholder="该功能暂未开放"
                clearable
                :disabled="!isSaving"
                title="请输入公司坐标"
                disabled
              >
                <template slot="prepend">x</template>
              </el-input>
              <el-input
                v-model="basicForm.company_position_y"
                placeholder="该功能暂未开放"
                clearable
                :disabled="!isSaving"
                title="请输入公司坐标"
                disabled
              >
                <template slot="prepend">y</template>
              </el-input>
            </el-form-item>
            <el-form-item label="系统描述">
              <el-input
                v-model="basicForm.remark"
                placeholder="该功能暂未开放"
                clearable
                :disabled="!isSaving"
              />
            </el-form-item>
            <!-- <el-form-item label="水印设置">
              <el-switch
                v-model="basicForm.watermark_enable"
                active-color="#409eff"
                inactive-color="#c0c4cc"
                :disabled="!isSaving"
              />
            </el-form-item> -->
            <el-form-item v-if="!isSaving">
              <el-button type="primary" @click="isSaving = true"
                >修改</el-button
              >
            </el-form-item>
            <el-form-item v-else>
              <el-button type="info" @click="isSaving = false">取消</el-button>
              <el-button type="success" @click="handleSave">保存</el-button>
            </el-form-item>
          </el-form>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import {
  ApiCompanyUpdate,
  ApiCompanyData,
  ApiCompanyLogoUpload
} from '@/api/user'
import UserProfile from './UserProfile.vue'
export default {
  name: 'System',
  components: {
    UserProfile
  },
  data() {
    return {
      isSaving: false,

      activeTab: 'profile',
      menuList: [
        { key: 'profile', label: '个人中心' },
        { key: 'basic', label: '系统设置' }
      ],
      basicForm: {
        filePreview: '',
        watermark_enable: false
      },
      // 深拷贝
      basicFormCopy: {}
    }
  },
  mounted() {
    // 初始化时获取单位公司参数
    this.getCompanyList()
  },
  methods: {
    // 获取单位公司参数
    getCompanyList() {
      const data = { id: this.$store.state.user.user.company_id }
      ApiCompanyData(data).then((res) => {
        if (res.code === 0) {
          // 确保水印字段转换为布尔值
          const serverData = res.data
          serverData.watermark_enable = !!serverData.watermark_enable

          this.basicForm = { ...this.basicForm, ...serverData }
          this.basicFormCopy = { ...this.basicForm }

          // 同步水印开关状态到全局 store
          this.$store.commit(
            'watermark_enable',
            !!this.basicForm.watermark_enable
          )
        }
      })
    },
    beforeAvatarUpload(file) {
      const isJPG = file.type === 'image/jpeg'
      const isPNG = file.type === 'image/png'
      const isLt2M = file.size / 1024 / 1024 < 2

      if (!isJPG && !isPNG) {
        this.$message.error('上传头像图片只能是 JPG 或 PNG 格式!')
        return false
      }
      if (!isLt2M) {
        this.$message.error('上传头像图片大小不能超过 2MB!')
        return false
      }
      return true
    },
    handleFileChange(file) {
      this.basicForm.file = file.raw // 直接存储二进制文件
      this.basicForm.filePreview = URL.createObjectURL(file.raw) // 预览URL
    },
    handleRemoveLogo() {
      this.basicForm.file = ''
      this.basicForm.filePreview = '' // 清除预览
    },
    // 保存修改
    handleSave() {
      // 上传Logo
      if (this.basicForm.filePreview) {
        const data = {
          company_id: this.$store.state.user.user.company_id,
          file: this.basicForm.file
        }
        ApiCompanyLogoUpload(data).then((res) => {
          if (res.code === 0) {
            console.log(res.data)
            this.$message.success('公司logo修改成功')
            this.basicFormCopy.logo = res.data.logo
            // 同步更新vuex中的logo（原样保存，由展示处统一拼接）
            this.$store.commit('gsLogo', res.data.logo || '')
          }
        })
      }

      // 保存基本信息
      const hasChanged =
        this.basicForm.company_name !== this.basicFormCopy.company_name ||
        this.basicForm.remark !== this.basicFormCopy.remark ||
        this.basicForm.watermark_enable !== this.basicFormCopy.watermark_enable

      if (hasChanged) {
        // 确保传递 id 字段
        const updateData = {
          id: this.$store.state.user.user.company_id,
          company_name: this.basicForm.company_name,
          remark: this.basicForm.remark,
          watermark_enable: this.basicForm.watermark_enable ? 1 : 0 // 转换为数字
        }

        ApiCompanyUpdate(updateData).then((res) => {
          if (res.code === 0) {
            this.$message.success('修改成功')

            // 先同步到 Vuex，再更新副本
            // 1. 同步水印开关
            this.$store.commit(
              'watermark_enable',
              !!this.basicForm.watermark_enable
            )

            // 2. 同步公司名称
            if (
              this.basicForm.company_name !== this.basicFormCopy.company_name
            ) {
              this.$store.commit('gsName', this.basicForm.company_name)
            }

            // 3. 最后更新副本
            this.basicFormCopy = { ...this.basicForm }
          }
        })
      }

      this.isSaving = false
      this.basicForm.filePreview = null
    }
  }
}
</script>

<style lang="scss" scoped>
.system-settings-page {
  padding: 15px;
  background-color: #f5f7fa;
  height: 100%;
  width: 100%;

  .settings-container {
    display: flex;
    gap: 12px;
    height: 100%;
  }

  .settings-sidebar {
    width: 220px;
    background-color: #fff;
    border-radius: 4px;
    box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.05);
    flex-shrink: 0;
    overflow: hidden;
    padding: 10px;

    .menu-item {
      padding: 16px 24px;
      cursor: pointer;
      font-size: 14px;
      color: #606266;
      position: relative;
      transition: all 0.3s;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-left: 3px solid transparent;
      margin-bottom: 1px;

      &:hover {
        background-color: #f0f7ff;
        border-radius: 4px;
      }

      &.active {
        color: #fff;
        border-left-color: #1890ff;
        background-color: #1890ff;
        border-radius: 4px;

        font-weight: 500;
      }

      .menu-badge {
        margin-left: 8px;
      }
    }
  }

  .settings-content {
    flex: 1;
    background-color: #fff;
    border-radius: 4px;
    padding: 30px;
    box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.05);

    .content-section {
      .settings-form {
        max-width: 600px;
        .el-form-item {
          margin-bottom: 24px;
        }

        .logo-uploader {
          ::v-deep .el-upload {
            margin-left: 10px;
            border: 1px dashed #d9d9d9;
            border-radius: 6px;
            cursor: pointer;
            position: relative;
            overflow: hidden;
            width: 120px;
            height: 120px;
            display: flex;
            align-items: center;
            justify-content: center;

            &:hover {
              border-color: #409eff;
            }
          }
        }

        .logo-uploader-icon {
          font-size: 28px;
          color: #8c939d;
          width: 120px;
          height: 120px;
          line-height: 120px;
          text-align: center;
        }

        .logo-preview {
          width: 120px;
          height: 120px;
          display: block;
          object-fit: cover;
        }

        .logo-preview-wrapper {
          position: relative;
          width: 120px;
          height: 120px;

          &:hover .logo-delete-btn {
            display: block;
          }
        }

        .logo-delete-btn {
          position: absolute;
          top: 0;
          right: 0;
          width: 24px;
          height: 24px;
          background-color: rgba(0, 0, 0, 0.5);
          color: #fff;
          font-size: 14px;
          display: none;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          border-radius: 0 0 0 6px;

          &:hover {
            background-color: rgba(0, 0, 0, 0.7);
          }
        }

        .upload-tip {
          font-size: 12px;
          color: #909399;
          margin-top: 8px;
          line-height: 1.4;
        }
      }
    }
    ::v-deep .el-textarea__inner,
    ::v-deep .el-input__inner {
      color: #888;
    }
    // 覆盖主题中禁用态的浅色文字(#b4bccc)，避免默认禁用状态下输入框内容看不清
    ::v-deep .settings-form .el-input.is-disabled .el-input__inner {
      color: #909399 !important;
    }
  }
}
::v-deep .el-input--suffix .el-input__inner {
  color: #909399 !important;
}
</style>

<style lang="scss">
/* 全局样式 - 用于穿透 Element UI 组件（限定在本页面内，防止污染登录页等其他页面的表单布局） */
.system-settings-page .el-form-item__content {
  display: flex !important;
  gap: 10px;
}
</style>
