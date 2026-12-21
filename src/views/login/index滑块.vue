<template>
  <div
    id="login-wrapper"
    style="width: 100%; height: 100vh; position: relative"
  >
    <Particles
      :particle-count="600"
      :particle-spread="13"
      :speed="0.1"
      :particle-colors="['#ffffff']"
      :move-particles-on-hover="true"
      :particle-hover-factor="1"
      :alpha-particles="false"
      :particle-base-size="60"
      :size-randomness="1"
      :camera-distance="20"
      :disable-rotation="false"
      class="w-full h-full"
    />
    <div class="login-box">
      <!-- 边框流星效果容器 -->
      <div class="border-meteor top" />
      <div class="border-meteor bottom" />
      <h2>登录</h2>
      <div class="loginBox">
        <div class="loginInputForm">
          <div>
            <div class="login-title">账号密码登录</div>
            <el-form
              ref="loginForm"
              :model="loginForm"
              :rules="loginRules"
              class="login-form"
              auto-complete="on"
              label-position="left"
              :validate-on-rule-change="false"
            >
              <el-form-item prop="username">
                <div class="user-box">
                  <input
                    v-model="loginForm.username"
                    type="text"
                    required
                    tabindex="1"
                    placeholder="请输入账号"
                  >
                </div>
              </el-form-item>
              <el-form-item prop="password">
                <div class="user-box">
                  <input
                    v-model="loginForm.password"
                    :type="passwordType"
                    required
                    tabindex="2"
                    placeholder="请输入密码"
                    @keyup.enter="handleLogin"
                  >
                  <i
                    :class="[
                      'el-icon-view',
                      { 'password-visible': passwordType !== 'password' }
                    ]"
                    style="cursor: pointer"
                    @click="togglePasswordVisibility"
                  />
                </div>
              </el-form-item>
              <el-form-item prop="vercode">
                <div class="slide-verify-container">
                  <div class="slide-verify-trigger" @click="showSlideVerify">
                    <span
                      v-if="!isVerified"
                      class="verify-text"
                    >点击进行滑块验证</span>
                    <span v-else class="verify-success">
                      <i class="el-icon-circle-check" /> 验证通过
                    </span>
                  </div>
                  <SlideVerify
                    :show.sync="isSlideVerifyVisible"
                    @success="handleSlideVerifySuccess"
                    @fail="handleSlideVerifyFail"
                  />
                </div>
              </el-form-item>
              <div class="anniu">
                <el-button @click="handleLogin">登 录</el-button>
              </div>
            </el-form>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import Particles from './background/Particles.vue'
import SlideVerify from '@/components/SlideVerify.vue'
import store from '../../store'
import { setWaterMark } from '@/components/watermark'
import CryptoJS from 'crypto-js'
import MD5 from 'js-md5'

export default {
  components: {
    Particles,
    SlideVerify
  },
  data() {
    return {
      loginForm: {
        username: '',
        password: '',
        vercode: ''
      },
      loginRules: {
        username: [
          { required: true, trigger: 'change', message: '请输入账号' }
        ],
        password: [
          { required: true, trigger: 'change', message: '请输入密码' }
        ],
        vercode: [
          { required: true, trigger: 'change', message: '请完成滑块验证' }
        ]
      },
      loading: false,
      passwordType: 'password',
      // 滑块验证相关
      isSlideVerifyVisible: false,
      isVerified: false
    }
  },
  mounted() {
    // 重置 store 状态
    store.commit('user/SET_NAME', '')
    setWaterMark('', '')
  },
  methods: {
    // 切换密码可见性
    togglePasswordVisibility() {
      this.passwordType = this.passwordType === 'password' ? 'text' : 'password'
    },

    // 显示滑块验证
    showSlideVerify() {
      this.isSlideVerifyVisible = true
    },

    // 滑块验证成功
    handleSlideVerifySuccess() {
      this.isVerified = true
      this.loginForm.vercode = 'verified'
      this.$message.success('验证成功')
    },

    // 滑块验证失败
    handleSlideVerifyFail() {
      this.isVerified = false
      this.loginForm.vercode = ''
      this.$message.error('验证失败，请重试')
    },

    // 处理登录
    handleLogin() {
      // 检查是否完成滑块验证
      if (!this.isVerified) {
        this.$message.warning('请先完成滑块验证')
        return
      }

      this.$refs.loginForm.validate((valid) => {
        if (valid) {
          this.loading = true

          // 加密处理
          const dateStr = MD5(new Date().Format('yyyy-MM-dd'))
          const key = CryptoJS.enc.Utf8.parse(dateStr.padEnd(32, '\0'))

          const loginData = {
            username: CryptoJS.AES.encrypt(this.loginForm.username, key, {
              mode: CryptoJS.mode.ECB,
              padding: CryptoJS.pad.Pkcs7,
              keySize: 256 / 32
            }).toString(),
            password: CryptoJS.SHA256(this.loginForm.password).toString(),
            vercode: 'verified' // 使用固定值表示已通过滑块验证
          }

          this.$store
            .dispatch('user/loginFun', loginData)
            .then((res) => {
              const { data } = res

              // 批量提交 store
              this.$store.commit('groups_id', data.groups.id)
              store.commit('routesShow', false)
              this.loading = false

              // 登录信息
              const userInfo = {
                depart_id: data.depart_id,
                username: this.loginForm.username,
                nickname: data.truename,
                headimg: data.headimg,
                gongGaoShow: false,
                is_ruomima: data.is_ruomima,
                user_id: data.user_id,
                depart_name: data.depart_name,
                rocket_user_id: data.rocket_user_id,
                rocket_user_token: data.rocket_user_token,
                area: data.area
              }

              // 提交用户信息到 store
              Object.entries(userInfo).forEach(([key, value]) => {
                this.$store.commit(key, value)
              })

              // 设置水印
              setWaterMark(this.$store.state.code.nickname || '', '')

              // 设置 cookie
              document.cookie = `rc_uid=${data.rocket_user_id}; path=/`
              document.cookie = `rc_token=${data.rocket_user_token}; path=/`
              this.$router.push('/home')
            })
            .catch(() => {
              this.loading = false
              // 登录失败时重置滑块验证状态
              this.isVerified = false
              this.loginForm.vercode = ''
            })
        }
      })
    }
  }
}
</script>

<style lang="scss" scoped>
@font-face {
  font-family: 'zidinyiTTF';
  src: url(../../assets/ttf/zidinyi.ttf);
}

// 主容器
#login-wrapper {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: radial-gradient(ellipse at bottom, #1b2735 0%, #090a0f 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
}

// 粒子背景
.particle-bg {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  overflow: hidden;
  z-index: 0;
  background: radial-gradient(
    ellipse at center,
    #051937 0%,
    #001233 50%,
    #000814 100%
  );
}

// 表单元素需要响应鼠标事件
.login-box {
  // pointer-events: none; // 关闭鼠标事件
  > div {
    // pointer-events: none; // 关闭鼠标事件
  }
  input,
  button,
  .codeImg,
  .el-icon-view {
    pointer-events: auto; // 恢复鼠标事件
  }
}
// 登录框
.login-box {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 500px;
  padding: 40px;
  background: rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(5px);
  border-radius: 15px;
  border: 1px solid rgba(3, 233, 244, 0.2);
  box-shadow: 0 8px 32px rgba(3, 233, 244, 0.15),
    0 0 60px rgba(3, 233, 244, 0.08), inset 0 0 10px rgba(3, 233, 244, 0.1);
  transition: all 0.3s ease;
  animation: fadeIn 1s ease-out;

  // 确保内容层级
  > * {
    position: relative;
    z-index: 3;
  }

  // 悬浮效果
  &:hover {
    box-shadow: 0 12px 40px rgba(3, 233, 244, 0.2),
      0 0 80px rgba(3, 233, 244, 0.1), inset 0 0 15px rgba(3, 233, 244, 0.15);
  }

  // 标题
  h2 {
    margin: 0 0 30px;
    color: #03e9f4;
    font-size: 28px;
    font-weight: 600;
    text-align: center;
    text-shadow: 0 0 10px rgba(3, 233, 244, 0.5);
    letter-spacing: 2px;
  }

  // 登录表单
  .loginBox {
    .loginInputForm {
      margin-top: 20px;

      > div {
        .login-title {
          color: #03e9f4;
          font-size: 16px;
          margin-bottom: 20px;
          font-weight: 500;
          letter-spacing: 1px;
        }
      }
    }
  }
}

// 表单项
.el-form-item {
  margin-bottom: 25px;
}

// 输入框容器
.user-box {
  position: relative;

  input {
    width: 100%;
    padding: 0 15px;
    height: 45px;
    background: transparent;
    border: 1px solid rgba(3, 233, 244, 0.3);
    border-radius: 8px;
    color: #fff;
    font-size: 16px;
    transition: all 0.3s ease;
    &:focus {
      outline: none;
      border-color: #03e9f4;
      background: rgba(3, 233, 244, 0);
      box-shadow: 0 0 15px rgba(3, 233, 244, 0.5);
      transform: translateY(-2px);
    }
    // 处理自动填充样式
    &:-webkit-autofill,
    &:-webkit-autofill:hover,
    &:-webkit-autofill:focus,
    &:-webkit-autofill:active {
      // 强制使用透明背景，设置一个极大的值确保覆盖所有浏览器的默认行为
      -webkit-box-shadow: 0 0 0 1000px rgba(0, 0, 0, 0) inset !important;
      box-shadow: 0 0 0 1000px rgba(0, 0, 0, 0) inset !important;
      -webkit-text-fill-color: #fff !important;
      border: 1px solid #03e9f4 !important;
      // 禁用背景色过渡，防止随时间变化
      transition: background-color 0s 9999999s, color 0.3s ease !important;
      background-color: rgba(0, 0, 0, 0) !important;
    }
  }

  // 密码可见性图标
  i {
    position: absolute;
    right: 15px;
    top: 50%;
    transform: translateY(-50%);
    color: #666;
    transition: all 0.3s ease;
    cursor: pointer;
    font-size: 18px;

    &.password-visible,
    &:hover {
      color: #03e9f4;
      text-shadow: 0 0 8px rgba(3, 233, 244, 0.8);
    }

    &:hover {
      transform: translateY(-50%) scale(1.1);
    }
  }
}

// 滑块验证区域
.slide-verify-container {
  user-select: none;
  height: 45px;

  .slide-verify-trigger {
    pointer-events: auto; // 恢复鼠标事件
    width: 100%;
    height: 100%;
    background: transparent;
    border: 1px solid rgba(3, 233, 244, 0.3);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    font-size: 14px;
    cursor: pointer;
    transition: all 0.3s ease;

    &:hover {
      border-color: #03e9f4;
      background: rgba(3, 233, 244, 0.1);
      box-shadow: 0 0 15px rgba(3, 233, 244, 0.3);
    }

    .verify-text {
      color: rgba(255, 255, 255, 0.7);
    }

    .verify-success {
      color: #67c23a;
      display: flex;
      align-items: center;

      i {
        margin-right: 5px;
      }
    }
  }
}

// 按钮区域
.anniu {
  display: flex;
  justify-content: center;
  margin-top: 30px;

  button {
    height: 50px !important;
    width: 100%;
    padding: 14px 0;
    background: linear-gradient(
      135deg,
      #03e8f4d5 0%,
      #03e8f4c0 45%,
      #0883e2 100%
    );
    border: 0;
    border-radius: 10px;
    color: #fff;
    font-size: 18px;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.3s ease;
    position: relative;
    overflow: hidden;
    letter-spacing: 1px;
    box-shadow: 0 8px 30px rgba(3, 233, 244, 0.5);
    text-transform: uppercase;
    z-index: 1;

    &::before {
      content: '';
      position: absolute;
      top: 0;
      left: -100%;
      width: 100%;
      height: 100%;
      background: linear-gradient(
        90deg,
        transparent,
        rgba(3, 233, 244, 0.6),
        transparent
      );
      transition: left 0.4s ease;
      z-index: 0;
    }

    &:hover {
      box-shadow: 0 12px 40px rgba(3, 233, 244, 0.7);
      transform: translateY(-4px);
      letter-spacing: 2px;

      &::before {
        left: 100%;
      }
    }

    &:active {
      transform: translateY(-1px);
      background: linear-gradient(
        135deg,
        #03e9f4 0%,
        #03e9f4 80%,
        #0883e2 100%
      );
      box-shadow: 0 4px 20px rgba(3, 233, 244, 0.8);
      letter-spacing: 1px;
    }
  }
}

// 流星效果
.border-meteor {
  position: absolute;
  pointer-events: none;
  background: linear-gradient(
    90deg,
    rgba(3, 233, 244, 0.2) 0%,
    rgba(3, 233, 244, 1) 50%,
    rgba(3, 233, 244, 0.2) 100%
  );
  box-shadow: 0 0 8px 2px rgba(3, 233, 244, 0.8);
  width: 10px;
  height: 1px;
  border-radius: 50%;
  // background: linear-gradient(
  //   90deg,
  //   rgba(255, 255, 255, 0.3) 0%,
  //   rgb(255, 255, 255) 50%,
  //   rgba(255, 255, 255, 0.3) 100%
  // );
  // box-shadow: 0 0 8px 2px rgba(225, 225, 225, 1);
  z-index: 2;

  // 位置和动画
  &.top {
    top: 4px;
    animation: meteor-slide 3s infinite ease-in-out;
  }

  &.bottom {
    bottom: -1px;
    animation: meteor-slide 3s infinite ease-in-out reverse;
  }
}

@keyframes meteor-slide {
  0% {
    left: 0px;
    opacity: 0;
  }
  1%,
  19% {
    opacity: 1;
  }
  20%,
  100% {
    left: 94%;
    opacity: 0;
  }
}

// 通用动画
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translate(-48%, -48%);
  }
  to {
    opacity: 1;
    transform: translate(-50%, -50%);
  }
}
// 注册相关样式
.zhuChe {
  color: rgba(255, 255, 255, 0.7);
  text-align: center;
  margin-top: 20px;
  position: relative;
  font-size: 14px;
  transition: all 0.3s ease;

  &:hover {
    color: #03e9f4;
    text-shadow: 0 0 10px rgba(3, 233, 244, 0.6);
  }
}

.zhuCheBut {
  color: #03e9f4;
  font-weight: 600;
  text-decoration: none;
  transition: all 0.3s ease;

  &:hover {
    text-shadow: 0 0 10px rgba(3, 233, 244, 0.8);
    letter-spacing: 1px;
  }
}
</style>
