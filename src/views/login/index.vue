<template>
  <div id="login-wrapper">
    <div id="stars" />
    <div id="stars2" />
    <div id="stars3" />
    <div class="loginDiv">
      <div class="tableDiv" />
      <div class="login-box">
        <h2>鸿鸟智能云系统</h2>
        <el-carousel
          ref="carousel"
          :autoplay="false"
          :loop="false"
          indicator-position="none"
          arrow="never"
        >
          <!-- 登录 -->
          <el-carousel-item>
            <div class="loginBox">
              <div class="loginInputForm">
                <div>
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
                          key="username-v3"
                          v-model="loginForm.account"
                          autocomplete="new-password"
                          type="text"
                          name=""
                          required=""
                          tabindex="1"
                          placeholder="请输入账号"
                        />
                      </div>
                    </el-form-item>
                    <el-form-item prop="password">
                      <div class="user-box">
                        <input
                          key="password-v3"
                          v-model="loginForm.password"
                          autocomplete="new-password"
                          :type="
                            passwordType === 'password' ? 'password' : 'text'
                          "
                          name=""
                          required=""
                          tabindex="2"
                          placeholder="请输入密码"
                        />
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
                    <el-form-item prop="captchaCode">
                      <div class="codeDiv">
                        <div class="codeInput">
                          <input
                            v-model="loginForm.captcha_code"
                            placeholder="验证码"
                            @keyup.enter="handleLogin()"
                          />
                        </div>
                        <div class="codeImg">
                          <img
                            :src="captchaImg"
                            alt=""
                            style="cursor: pointer"
                            @click="codeImgFun()"
                          />
                        </div>
                      </div>
                    </el-form-item>
                    <div class="anniu flex">
                      <el-button
                        class="flex-1"
                        type="primary"
                        @click="handleLogin"
                        >登录</el-button
                      >
                    </div>
                  </el-form>
                </div>
              </div>
            </div>
          </el-carousel-item>
        </el-carousel>
      </div>
    </div>
  </div>
</template>

<script>
import { Apicaptcha } from '@/api/user'
export default {
  data() {
    return {
      captchaImg: '',
      loginForm: {
        account: '',
        password: '',
        captcha_code: '',
        captcha_key: ''
      },
      loginRules: {
        account: [{ required: true, trigger: 'change', message: '请输入账号' }],
        password: [
          { required: true, trigger: 'change', message: '请输入密码' }
        ],
        captcha_code: [
          { required: true, trigger: 'change', message: '请输入验证码' }
        ]
      },
      loading: false,
      passwordType: 'password'
    }
  },
  mounted() {
    // 清理 token 和用户信息
    this.clearAuthData()
    this.captcha()
  },
  methods: {
    // 清理认证数据
    clearAuthData() {
      // 清理 Vuex store 中的用户数据
      this.$store.commit('user/RESET_STATE')
      // 清理 localStorage 中的持久化数据
      localStorage.removeItem('userinfo')
      localStorage.removeItem('vuex')
      // 清理其他可能的认证相关数据
      localStorage.removeItem('token')
      sessionStorage.clear()
    },
    goLogin() {
      this.$refs.carousel.setActiveItem(0)
    },

    // 获取验证码
    captcha() {
      Apicaptcha()
        .then((res) => {
          if (res.code === 0) {
            // 如果 data 是对象，需要根据实际结构获取 base64 字符串
            this.captchaImg = res.data.image_base64
            this.loginForm.captcha_key = res.data.captcha_key
            // 上线要去掉验证码自动输入key
            this.loginForm.captcha_code = res.data.captcha_code
          }
        })
        .catch((err) => {
          console.error('获取验证码失败:', err)
          this.$message.error('获取验证码失败: ' + (err.message || '系统错误'))
        })
    },
    codeImgFun() {
      this.captcha()
    },
    // 切换密码可见性
    togglePasswordVisibility() {
      this.passwordType = this.passwordType === 'password' ? 'text' : 'password'
    },
    // 处理登录
    handleLogin() {
      // 调用表单校验方法，校验通过后执行登录逻辑
      this.$refs.loginForm.validate((valid) => {
        if (valid) {
          // console.log('=== 提交登录表单 ===')
          // console.log('loginForm:', JSON.stringify(this.loginForm, null, 2))
          this.loading = true
          this.$store
            .dispatch('user/loginFun', this.loginForm)
            .then((res) => {
              this.loading = false
              this.$message.success('登录成功')
              this.$store.dispatch('user/eventStatus', {})
              setTimeout(() => {
                this.$router.push('/home')
              }, 1000)
            })
            .catch((err) => {
              console.log(err)
              if (err.code == 401) {
                this.$message.error('账号或密码错误')
              } else {
                this.$message.error('验证码错误' + err.message)
              }
              this.captcha() // 登录失败后刷新验证码
              // this.$message.error('您登录的账号或密码错误')
              this.loading = false
            })
        }
      })
    }
  }
}
</script>
<style lang="scss">
.video {
  width: 100%;
  height: 100%;
  object-fit: fill;
  position: relative;
  z-index: 0;
}

.loginDiv {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 99;
  width: 100vw;
  height: 100vh;
}

#login-wrapper {
  /* background: linear-gradient(#141e30, #243b55); */
  background: radial-gradient(ellipse at bottom, #1b2735 0%, #090a0f 100%);
  height: 100%;
  overflow: hidden;
}

.tableDiv {
  position: absolute;
  // top: 20%;
  // left: 50%;
  top: 40px;
  left: 230px;
  transform: translateX(-50%);

  > img {
    margin-right: 20px;
  }

  > span {
    font-style: oblique;
    font-weight: 400;
    color: #fff;
    font-size: 34px;
    position: relative;
    top: -20px;
    letter-spacing: 2px;
  }
}

.login-box {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 500px;
  padding: 25px 40px 25px 40px;
  transform: translate(-50%, -50%);
  background: rgba(0, 0, 0, 0.9);
  box-sizing: border-box;
  box-shadow: 0 15px 25px rgba(0, 0, 0, 0.6);
  border-radius: 10px;
  opacity: 1;
  animation: dh2 0.7s;

  @keyframes dh2 {
    //必须写最终定格时效果!
    0% {
      opacity: 0;
    }

    100% {
      opacity: 1;
    }
  }

  h2 {
    margin: 0 0 30px;
    padding: 0;
    color: #fff;
    font-size: 36px;
    letter-spacing: 5px;
    text-align: center;

    span {
      color: red;
      font-size: 20px;
    }

    button {
      float: right;
    }
  }

  .loginBox {
    position: relative;

    .jianyan {
      position: absolute;
      top: -5%;
      left: -5%;
      width: 110%;
      height: 110%;
      background-size: cover;
      filter: blur(5px);
    }

    .yanzhengBut {
      position: absolute;
      top: 43%;
      left: 50%;
      transform: translate(-50%, -50%);
      border: 0;
      width: 200px;
      height: 45px;
      background: #bb0e0e;
      color: #fff;
      font-size: 14px;
    }

    .loginInputForm {
      display: flex;

      > div:nth-of-type(1) {
        padding-bottom: 10px;

        > table {
          color: #fff;
          font-size: 18px;
          margin-bottom: 20px;
        }

        flex: 1;
        width: 1px;

        .login-form {
          .anniu {
            .flex-1 {
              border: 0;
              width: 100%;
              height: 45px;
              background: linear-gradient(90deg, #1bb1f2 0%, #1026f1 100%);
            }

            .flex-n {
              width: 120px;
              border: 1px solid #fff;
              color: #fff;
              background: inherit;
            }
          }
        }
      }

      > div:nth-of-type(2) {
        > table {
          color: #fff;
          font-size: 14px;
          margin-bottom: 20px;
        }

        padding-left: 23px;
        margin-left: 23px;
        flex: none;
        width: 215px;
        border-left: 1px solid #eee;

        .imgUrlBox {
          margin: 20px 0 0 0;
          width: 191px;
          height: 191px;
          position: relative;

          .el-image {
            img {
              width: 100%;
              height: 100%;
            }
          }

          .gou {
            position: absolute;
            width: 100%;
            height: 100%;
            left: 0;
            top: 0;
            background: rgba(0, 0, 0, 0.5);

            > img {
              position: absolute;
              width: 80px;
              left: 50%;
              top: 50%;
              transform: translate(-50%, -50%);
            }
          }
        }
      }
    }
  }
}

.login-box .user-box {
  position: relative;
}

.el-form-item {
  margin-bottom: 20px;

  ::-webkit-input-placeholder {
    font-size: 14px;
  }

  input:focus-visible {
    outline: none;
  }
}

.login-box .user-box input {
  width: 100%;
  height: 45px;
  font-size: 14px;
  color: #fff !important;
  border: 1px solid #fff !important;
  background: transparent !important;
  padding: 0 15px 0 15px;
  line-height: 45px;
  /* 基础样式重置 */
  -webkit-appearance: none;
  -moz-appearance: none;
  appearance: none;
}

.login-box .user-box i {
  position: absolute;
  right: 15px;
  top: 50%;
  transform: translateY(-50%);
  color: #666;
  transition: color 0.3s;
}

.login-box .user-box i.password-visible {
  color: #fff;
}

/* 强力覆盖webkit自动填充样式 */
.login-box .user-box input:-webkit-autofill,
.login-box .user-box input:-webkit-autofill:hover,
.login-box .user-box input:-webkit-autofill:focus,
.login-box .user-box input:-webkit-autofill:active {
  /* 使用box-shadow覆盖背景色 */
  -webkit-box-shadow: 0 0 0 30px rgba(0, 0, 0, 0.9) inset !important;
  box-shadow: 0 0 0 30px rgba(0, 0, 0, 0.9) inset !important;
  /* 保持文字颜色为白色 */
  -webkit-text-fill-color: #fff !important;
  /* 保持边框颜色 */
  border: 1px solid #fff !important;
  /* 延迟背景色变化 */
  transition: background-color 5000s ease-in-out 0s !important;
}

/* 针对internal-autofill-selected的覆盖 */
.login-box .user-box input:-internal-autofill-selected {
  background-image: none !important;
  background-color: transparent !important;
  color: #fff !important;
  -webkit-appearance: none !important;
  -moz-appearance: none !important;
  appearance: none !important;
}

/* 额外添加通用选择器以增强覆盖能力（限定在登录页内，避免全局污染其他页面输入框文字颜色） */
#login-wrapper input[type='text'],
#login-wrapper input[type='password'] {
  background-color: transparent !important;
  color: #fff !important;
}

#login-wrapper input[type='text']:-webkit-autofill,
#login-wrapper input[type='password']:-webkit-autofill {
  -webkit-box-shadow: 0 0 0 30px rgba(0, 0, 0, 0.9) inset !important;
  box-shadow: 0 0 0 30px rgba(0, 0, 0, 0.9) inset !important;
  -webkit-text-fill-color: #fff !important;
}

.login-box .user-box label {
  position: absolute;
  top: 15px;
  left: 0;
  padding: 10px 0;
  font-size: 18px;
  color: #fff;
  pointer-events: none;
  transition: 0.5s;
  letter-spacing: 2px;
}

.login-box .user-box input:focus ~ label,
.login-box .user-box input:valid ~ label {
  top: -10px;
  left: 0;
  color: #03e9f4;
  font-size: 16px;
}

.login-box a {
  position: relative;
  display: inline-block;
  padding: 10px 20px;
  color: #03e9f4;
  font-size: 20px;
  text-decoration: none;
  text-transform: uppercase;
  overflow: hidden;
  transition: 0.5s;
  letter-spacing: 4px;
}

.login-box a:hover {
  background: #03e9f4;
  color: #fff;
  border-radius: 5px;
  box-shadow:
    0 0 5px #03e9f4,
    0 0 25px #03e9f4,
    0 0 50px #03e9f4,
    0 0 100px #03e9f4;
}

.login-box a span {
  position: absolute;
  display: block;
}

.login-box a span:nth-child(1) {
  top: 0;
  left: -100%;
  width: 100%;
  height: 2px;
  background: linear-gradient(90deg, transparent, #03e9f4);
  animation: btn-anim1 1s linear infinite;
}

@keyframes btn-anim1 {
  0% {
    left: -100%;
  }

  50%,
  100% {
    left: 100%;
  }
}

.login-box a span:nth-child(2) {
  top: -100%;
  right: 0;
  width: 2px;
  height: 100%;
  background: linear-gradient(180deg, transparent, #03e9f4);
  animation: btn-anim2 1s linear infinite;
  animation-delay: 0.25s;
}

@keyframes btn-anim2 {
  0% {
    top: -100%;
  }

  50%,
  100% {
    top: 100%;
  }
}

.login-box a span:nth-child(3) {
  bottom: 0;
  right: -100%;
  width: 100%;
  height: 2px;
  background: linear-gradient(270deg, transparent, #03e9f4);
  animation: btn-anim3 1s linear infinite;
  animation-delay: 0.5s;
}

@keyframes btn-anim3 {
  0% {
    right: -100%;
  }

  50%,
  100% {
    right: 100%;
  }
}

.login-box a span:nth-child(4) {
  bottom: -100%;
  left: 0;
  width: 2px;
  height: 100%;
  background: linear-gradient(360deg, transparent, #03e9f4);
  animation: btn-anim4 1s linear infinite;
  animation-delay: 0.75s;
}

@keyframes btn-anim4 {
  0% {
    bottom: -100%;
  }

  50%,
  100% {
    bottom: 100%;
  }
}

.zhuChe {
  color: #fff;
  position: absolute;
  bottom: 40px;
  left: 40px;
}

.zhuChe:hover {
  color: #03e9f4;
}

.login-box2 {
  ::v-deep {
    input {
      padding-left: 80px !important;
      text-align: right;
    }
  }
}

.zhuCheBut {
  float: right;
  color: #03e9f4;
}

.codeDiv {
  user-select: none;
  display: flex;
  align-items: center;

  .codeInput {
    flex: 1;
    width: 1px;
    margin-right: 10px;

    input {
      width: 100%;
      background: rgba(0, 0, 0, 0) !important;
      border: 0;
      height: 45px;
      font-size: 14px;
      color: #fff !important;
      border: 1px solid #fff !important;
      padding: 0 15px;
      -webkit-appearance: none;
      -moz-appearance: none;
      appearance: none;
    }

    ::v-deep {
      ::-webkit-input-placeholder {
        font-size: 14px;
      }

      /* 验证码输入框同样应用自动填充样式覆盖 */
      input:-webkit-autofill,
      input:-webkit-autofill:hover,
      input:-webkit-autofill:focus,
      input:-webkit-autofill:active {
        -webkit-box-shadow: 0 0 0 30px rgba(0, 0, 0, 0.9) inset !important;
        box-shadow: 0 0 0 30px rgba(0, 0, 0, 0.9) inset !important;
        -webkit-text-fill-color: #fff !important;
        border: 1px solid #fff !important;
        transition: background-color 5000s ease-in-out 0s !important;
      }

      input:-internal-autofill-selected {
        background-image: none !important;
        background-color: transparent !important;
        color: #fff !important;
        -webkit-appearance: none !important;
        -moz-appearance: none !important;
        appearance: none !important;
      }

      input:focus-visible {
        outline: none;
      }
    }
  }

  .codeImg {
    flex: none;
    width: 120px;
    height: 45px;

    img {
      width: 100%;
      height: 100%;
    }
  }
}
</style>
