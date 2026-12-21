<template>
  <div class="register-box">
    <div class="loginBox">
      <div class="loginInputForm">
        <div>
          <table>
            账号注册
          </table>
          <el-form
            ref="registerForm"
            :model="registerForm"
            :rules="registerRules"
            class="login-form"
            auto-complete="on"
            label-position="left"
            :validate-on-rule-change="false"
          >
            <el-form-item prop="username">
              <div class="user-box">
                <input
                  key="username-v3"
                  v-model="registerForm.username"
                  autocomplete="new-password"
                  type="text"
                  name=""
                  required=""
                  tabindex="1"
                  placeholder="请输入账号"
                >
              </div>
            </el-form-item>
            <el-form-item>
              <div class="user-box">
                <input
                  key="password-v3"
                  autocomplete="new-password"
                  type="passwordType"
                  name=""
                  placeholder="123456"
                  disabled
                  style="border-color: #ccc!important;color: #ccc!important;"
                >
                <i style="font-style: normal;">初始密码，请登录后修改</i>
              </div>
            </el-form-item>
            <el-form-item prop="captchaCode">
              <div class="codeDiv">
                <div class="codeInput">
                  <input v-model="registerForm.captchaCode" placeholder="验证码" @keyup.enter="handleRegister()">
                </div>
                <div class="codeImg">
                  <img :src="captchaImg" alt="" style="cursor: pointer" @click="captcha2()">
                </div>
              </div>
            </el-form-item>
            <div class="anniu flex ">
              <el-button class="flex-n" plain @click="prevClick">回到登录</el-button>
              <el-button class="flex-1" type="primary" @click="handleRegister">点击注册</el-button>
            </div>
          </el-form>
        </div>
      </div>
    </div>
  </div>
</template>
<script>
import { Apicaptcha, Apiregister } from '@/api/login'

export default {
  name: 'Register',
  data() {
    return {
      registerForm: {
        'username': '',
        'captchaId': '',
        'captchaCode': ''
      },
      captchaImg: '',
      // passwordType: 'password',
      registerRules: {
        username: [
          { required: true, trigger: 'change', message: '请输入账号' }
        ],
        captchaCode: [
          { required: true, trigger: 'change', message: '请输入验证码' }
        ]
      }
    }
  },
  mounted() {
  },
  methods: {
    captcha2() {
      Apicaptcha().then((res) => {
        if (res.code === 0) {
          this.captchaImg = 'data:image/jpeg;base64,' + res.data.image_base64
          this.registerForm.captchaId = res.data.captcha_id
        }
      })
    },
    codeImgFun() { // 刷新验证码
      this.captcha2()
    },
    prevClick() {
      this.captcha2()
      this.$emit('go-login')
    },
    // togglePasswordVisibility2() {
    //   this.passwordType = this.passwordType === 'password' ? 'text' : 'password'
    // },
    // 处理注册
    handleRegister() {
      // 调用表单校验方法，校验通过后执行登录逻辑
      this.$refs.registerForm.validate((valid) => {
        if (valid) {
          this.loading = true
          // 通过store的action来登录，会自动保存token等信息
          Apiregister(this.registerForm).then((res) => {
            this.loading = true
            this.$message.success('注册成功')
            setTimeout(() => {
              this.$router.push('/home')
            }, 1000)
          }).catch((err) => {
            if (err.code == 401) {
              this.$message.error('账号已存在')
            } else {
              this.$message.error('验证码错误')
            }
            this.captcha2() // 登录失败后刷新验证码
            // this.$message.error('您登录的账号或密码错误')
            this.loading = false
          })
        }
      })
    },
    // 注册
    Apiregister() {
      Apiregister(this.registerForm).then((res) => {
        if (res.code === 0) {
          this.$message.success('注册成功')
          setTimeout(() => {
            this.$router.push('/login')
          }, 1000)
        } else {
          this.$message.error('注册失败')
        }
      })
    }
  }
}
</script>

