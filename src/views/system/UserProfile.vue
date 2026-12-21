<template>
  <div class="user-page">
    <div class="user-container">
      <div class="user-sidebar">
        <div class="user-avatar">
          <div class="avatarImg">
            <div class="editAvatar" @click="editAvatar">修改</div>
            <el-image
              v-if="securityForm.avatar"
              :src="avatarSrc"
              class="avatar-img"
              :preview-src-list="[avatarSrc]"
            />
            <el-avatar v-else :size="60">
              <img
                src="https://cube.elemecdn.com/e/fd/0fc7d20532fdaf769a25683617711png.png"
              />
            </el-avatar>
          </div>
          <div class="user-name">{{ securityForm.nickname }}</div>
          <div class="user-role">
            {{ securityForm.phone || '' }}
          </div>
        </div>
        <div class="menu-list">
          <div
            v-for="item in menuList"
            v-show="item.show"
            :key="item.key"
            class="menu-item"
            :class="{ active: activeMenu === item.key }"
            @click="activeMenu = item.key"
          >
            {{ item.label }}
          </div>
        </div>
      </div>
      <div class="user-content">
        <div class="content-card">
          <div class="card-title">
            {{
              menuList.find((item) => item.key === activeMenu)
                ? menuList.find((item) => item.key === activeMenu).label
                : ''
            }}
          </div>
          <div v-if="activeMenu === 'basic'" class="form-section">
            <el-form :model="formData" label-width="100px">
              <!-- <el-form-item label="角色">
                <div class="tag-container">
                  <el-tag
                    v-for="(tag, index) in formData.roles"
                    :key="index"
                    type="info"
                    style="margin-right: 10px; margin-bottom: 10px"
                    @close="handleCloseRole(index)"
                  >
                    {{ tag }}
                  </el-tag>
                </div>
              </el-form-item> -->
              <el-form-item label="角色">
                <el-tag>{{ ($store.state.user.roles[0] || {}).role_name }}</el-tag>
              </el-form-item>
              <el-form-item label="用户名">
                <el-input
                  v-model="formData.nickname"
                  :disabled="!isedit"
                  placeholder="请输入用户名"
                />
              </el-form-item>

              <el-form-item label="手机号">
                <el-input
                  v-model="formData.phone"
                  :disabled="!isedit"
                  placeholder="请输入手机号"
                />
              </el-form-item>
              <el-form-item label="邮箱">
                <el-input
                  v-model="formData.email"
                  placeholder="请输入邮箱"
                  :disabled="!isedit"
                />
              </el-form-item>

              <el-form-item>
                <el-button type="primary" @click="toggleEdit">{{
                  isedit ? '取消' : '修改'
                }}</el-button>
                <el-button
                  v-if="isedit"
                  :type="isedit ? 'success' : 'info'"
                  @click="updateBasicInfo"
                  >更新基本信息</el-button
                >
              </el-form-item>
            </el-form>
          </div>
          <div v-else-if="activeMenu === 'security'" class="form-section">
            <el-form :model="securityForm" label-width="100px">
              <el-form-item label="当前密码">
                <el-input
                  v-model="securityForm.old_password"
                  type="password"
                  placeholder="首次修改请输入：123456"
                />
              </el-form-item>
              <el-form-item label="新密码">
                <el-input
                  v-model="securityForm.new_password"
                  type="password"
                  placeholder="请输入新密码"
                />
              </el-form-item>
              <el-form-item label="确认密码">
                <el-input
                  v-model="securityForm.confirmPassword"
                  type="password"
                  placeholder="请确认新密码"
                />
              </el-form-item>
              <el-form-item>
                <el-button type="primary" @click="updatePwd"
                  >更新密码</el-button
                >
              </el-form-item>
            </el-form>
          </div>
          <div v-else-if="activeMenu === 'notification'" class="form-section">
            <el-form label-width="120px">
              <el-form-item label="系统消息">
                <el-switch v-model="notification.system" /> (功能开发中...)
              </el-form-item>
              <el-form-item label="邮件通知">
                <el-switch v-model="notification.email" /> (功能开发中...)
              </el-form-item>
              <el-form-item label="短信通知">
                <el-switch v-model="notification.sms" /> (功能开发中...)
              </el-form-item>
              <el-form-item>
                <el-button type="primary">保存设置</el-button>
              </el-form-item>
            </el-form>
          </div>
          <div v-else class="form-section">
            <div class="empty-content">该功能开发中...</div>
          </div>
        </div>
      </div>
    </div>
    <el-drawer direction="ltr" title="请选择图片文件..." :visible.sync="drawer">
      <div class="upload-area">
        <el-upload
          ref="uploadRef"
          class="avatar-uploader"
          action="https://jsonplaceholder.typicode.com/posts/"
          :show-file-list="false"
          :before-upload="beforeAvatarUpload"
          :auto-upload="false"
          :on-change="handleFileChange"
        >
          <div class="upload-content">
            <img v-if="avatarUrl" :src="avatarUrl" class="avatar-preview" />
            <div v-else class="upload-placeholder">
              <i class="el-icon-plus avatar-uploader-icon" />
              <p>点击选择图片</p>
              <span>支持 JPG / PNG 格式，不超过 2MB</span>
            </div>
          </div>
        </el-upload>

        <div class="upload-actions">
          <el-button @click="cancelUpload">取消返回</el-button>
          <el-button
            type="primary"
            :disabled="!avatarUrl"
            @click="confirmUpload"
          >
            确认上传
          </el-button>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script>
import { mapState } from 'vuex'
import { getFullFileUrl } from '@/utils/index'
// import { ApiUserInfo } from '@/api/user'
import {
  ApiUserUpdate,
  ApiUserAvatarUpload,
  ApiUserPasswordUpdate
} from '@/api/user'

export default {
  // name: 'UserProfile',

  data() {
    return {
      avatarUrl: '',
      uploadFile: null,
      drawer: false,
      isedit: false, // 是否编辑
      activeMenu: 'basic',
      menuList: [
        { key: 'basic', label: '基本设置', show: true },
        { key: 'security', label: '安全设置', show: true },
        { key: 'notification', label: '通知设置', show: false }
      ],
      formData: {
        nickname: '',
        phone: '',
        email: ''
      },
      // 安全设置表单数据
      securityForm: {
        old_password: '',
        new_password: '',
        confirmPassword: '',
        username: '',
        avatar: ''
      },
      notification: {
        system: true,
        email: false,
        sms: false
      }
    }
  },
  computed: {
    ...mapState('user', ['user', 'token']), // 从 Vuex 中获取用户信息和 token
    // 头像完整地址：相对路径时拼接 MinIO 主机（与顶部导航栏同步）
    avatarSrc() {
      return getFullFileUrl(this.securityForm.avatar)
    }
  },
  mounted() {
    this.getUserInfo()
  },
  methods: {
    // 获取用户信息
    getUserInfo() {
      this.formData = { ...this.user }
      // 深拷贝
      this.securityForm = { ...this.formData }
      // console.log(this.securityForm, '1521')
    },
    // 更新密码
    updatePwd() {
      if (
        !this.securityForm.old_password ||
        !this.securityForm.new_password ||
        !this.securityForm.confirmPassword
      ) {
        this.$message.error('请完整填写密码信息！')
        return
      }
      if (this.securityForm.old_password === this.securityForm.new_password) {
        this.$message.error('新密码不能与旧密码相同！')
        return
      }
      if (
        this.securityForm.new_password !== this.securityForm.confirmPassword
      ) {
        this.$message.error('新密码和确认密码不一致！')
        return
      }
      if (this.securityForm.new_password.length < 6) {
        this.$message.error('新密码长度不能小于6位！')
        return
      }
      const data = {
        old_password: this.securityForm.old_password,
        new_password: this.securityForm.new_password
      }
      ApiUserPasswordUpdate(data)
        .then((res) => {
          if (res.code === 0) {
            this.$message.success('密码更新成功')
            // 修改密码成功后跳转到登录页
            this.$router.push('/')
            this.securityForm = {
              old_password: '',
              new_password: '',
              confirmPassword: ''
            }
          }
        })
        .catch((err) => {
          this.$message.error(err.message)
        })
    },
    // 切换编辑状态
    toggleEdit() {
      this.isedit = !this.isedit
      // 取消编辑时，从 Vuex 重新读取原始数据恢复表单
      if (!this.isedit) {
        this.getUserInfo()
      }
    },
    // 更新基本信息
    updateBasicInfo() {
      if (!this.formData.nickname || this.formData.nickname.length < 2) {
        this.$message.error('用户名不规范，请重新输入！')
        return
      }
      if (!this.formData.phone || this.formData.phone.length !== 11) {
        this.$message.error('手机号不规范，请重新输入！')
        return
      }
      if (!this.formData.email || !this.formData.email.includes('@')) {
        this.$message.error('邮箱不规范，请重新输入！')
        return
      }
      if (
        this.formData.nickname === this.user?.nickname &&
        this.formData.phone === this.user?.phone &&
        this.formData.email === this.user?.email
      ) {
        this.$message.error('你没有做任何修改')
        return
      }
      ApiUserUpdate(this.formData).then((res) => {
        if (res.code === 0) {
          this.$message.success('基本信息更新成功')
          this.isedit = false
          // 更新 Vuex 中的用户信息
          this.$store.commit('user/SET_USER', {
            ...this.user,
            ...this.formData
          })
          this.getUserInfo()
        }
      })
    },
    editAvatar() {
      this.uploadFile = null
      this.drawer = true
    },
    // 上传头像前的校验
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
      if (file.raw) {
        const isJPG = file.raw.type === 'image/jpeg'
        const isPNG = file.raw.type === 'image/png'
        const isLt2M = file.raw.size / 1024 / 1024 < 2

        if (!isJPG && !isPNG) {
          this.$message.error('上传头像图片只能是 JPG 或 PNG 格式!')
          return false
        }
        if (!isLt2M) {
          this.$message.error('上传头像图片大小不能超过 2MB!')
          return false
        }

        this.avatarUrl = URL.createObjectURL(file.raw)
        this.uploadFile = file.raw
      }
    },
    confirmUpload() {
      if (!this.uploadFile) {
        this.$message.warning('请先选择要上传的头像')
        return
      }

      const loading = this.$loading({
        lock: true,
        text: '正在上传...',
        spinner: 'el-icon-loading',
        background: 'rgba(0, 0, 0, 0.7)'
      })
      ApiUserAvatarUpload(this.uploadFile).then((res) => {
        loading.close()
        if (res.code == 0) {
          this.$message.success('头像上传成功')
          // 更新 Vuex 中的用户信息
          this.$store.commit('user/SET_USER', {
            ...this.user,
            avatar: res.data.avatar
          })
          this.getUserInfo()
          this.uploadFile = null
          this.drawer = false
          this.resetUploadState()
        } else {
          this.$message.error(res.message || '上传失败，请重试')
        }
      })
    },
    // 重置上传状态
    resetUploadState() {
      this.avatarUrl = ''
      this.uploadFile = null
      if (this.$refs.uploadRef) {
        this.$refs.uploadRef.clearFiles()
      }
    },
    cancelUpload() {
      this.drawer = false
      this.resetUploadState()
    }
  }
}
</script>

<style lang="scss" scoped>
@import '@/styles/variables.scss';
.user-page {
  width: 100%;
  height: 100%;
  // background: #f5f7fa;
}

.user-container {
  display: flex;
  gap: 12px;
  width: 100%;
  height: 100%;
}

.user-sidebar {
  width: 240px;
  background: #fff;
  display: flex;
  flex-direction: column;
  padding-right: 30px;
  border-right: 1px solid #e9e9e9;
}

.user-avatar {
  text-align: center;
  padding-bottom: 20px;
  border-bottom: 1px solid #e9e9e9;
  margin-bottom: 20px;
  .avatarImg {
    position: relative;
    margin: 0 auto;
    width: 50%;
    overflow: hidden;
    display: block;
    .editAvatar {
      position: absolute;
      left: -28px;
      top: 0px;
      width: 82%;
      font-size: 12px;
      font-weight: 100;
      transform: rotate(-45deg);
      height: 25px;
      line-height: 30px;
      color: #fff;
      background: rgba(0, 0, 0, 0.5);
      cursor: pointer;
      z-index: 10;

      // left: -31px;
      // top: -3px;
    }
    > img {
      width: 100%;
      display: block;
    }
  }

  .user-name {
    font-size: 18px;
    font-weight: 600;
    margin-top: 10px;
    color: #333;
  }

  .user-role {
    font-size: 14px;
    color: #999;
    margin-top: 5px;
  }
}

.menu-list {
  flex: 1;
}

.menu-item {
  padding: 12px 16px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 14px;
  color: #666;
  margin-bottom: 8px;
  transition: all 0.3s;

  &:hover {
    background: #f0f7ff;
    color: #409eff;
  }

  &.active {
    background: #1890ff;
    color: #fff;
  }
}

.user-content {
  flex: 1;
}

.content-card {
  background: #fff;
  border-radius: 8px;
  padding: 24px;
  height: 100%;
}

.card-title {
  font-size: 18px;
  font-weight: 600;
  color: #333;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #e9e9e9;
}

.form-section {
  max-width: 600px;
}

.empty-content {
  text-align: center;
  padding: 60px 0;
  color: #999;
  font-size: 16px;
}

::v-deep .el-input__inner {
  color: #888 !important;
  &:active {
    color: #333 !important;
  }
}

::v-deep .el-image-viewer__wrapper .el-image-viewer__close {
  background-color: inherit;
}
::v-deep .el-icon-circle-close {
  color: #fff;
}
::v-deep .el-image img {
  cursor: pointer;
  border-radius: 3px;
  border: 1px solid #f8f8f8;
}
//头像上传
.upload-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 30px 20px;

  .avatar-uploader {
    .el-upload {
      border: 2px dashed #d9d9d9;
      border-radius: 12px;
      cursor: pointer;
      position: relative;
      overflow: hidden;
      transition: all 0.3s;
      background: #fafafa;

      &:hover {
        border-color: #409eff;
        background: #f0f7ff;
      }
    }

    .upload-content {
      width: 250px;
      min-height: 200px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      border-radius: 5px;
      border: 1px solid #eee;
    }

    .avatar-preview {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .upload-placeholder {
      display: flex;
      flex-direction: column;
      align-items: center;
      color: #8c939d;

      .avatar-uploader-icon {
        font-size: 48px;
        color: #c0c4cc;
        margin-bottom: 10px;
      }

      p {
        font-size: 14px;
        margin: 0 0 5px 0;
        color: #606266;
      }

      span {
        font-size: 12px;
        color: #909399;
      }
    }
  }

  .upload-actions {
    margin-top: 24px;
    display: flex;
    gap: 16px;

    .el-button {
      min-width: 120px;
      border-radius: 6px;
      padding: 12px 24px;
      font-size: 14px;

      &--primary {
        background: linear-gradient(135deg, #409eff, #337ecc);
        border: none;

        &:hover {
          opacity: 0.9;
          transform: translateY(-1px);
        }

        &:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }
      }

      &:not(.el-button--primary) {
        border-color: #dcdfe6;
        color: #606266;

        &:hover {
          border-color: #409eff;
          color: #409eff;
        }
      }
    }
  }
}
</style>
