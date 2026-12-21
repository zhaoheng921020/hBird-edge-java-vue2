<template>
  <div id="login-wrapper">
    <div id="stars" />
    <div id="stars2" />
    <div id="stars3" />
    <div class="loginDiv">
      <div class="tableDiv">
        <!-- <img src="../../assets/login/log2.png" alt="" />
        <img src="../../assets/login/log1.png" alt="" /> -->
        <!-- <span>智慧舆情系统</span> -->
      </div>
      <div v-if="userAddShow" class="login-box">
        <h2>登 录</h2>
        <div class="loginBox">
          <div class="loginInputForm">
            <div>
              <table>
                账号密码登录
              </table>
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
                      v-model="loginForm.username"
                      autocomplete="new-password"
                      type="text"
                      name=""
                      required=""
                      tabindex="1"
                      placeholder="请输入账号"
                    >
                  </div>
                </el-form-item>
                <el-form-item prop="password">
                  <div class="user-box">
                    <input
                      key="password-v3"
                      v-model="loginForm.password"
                      autocomplete="new-password"
                      :type="passwordType === 'password' ? 'password' : 'text'"
                      name=""
                      required=""
                      tabindex="2"
                      placeholder="请输入密码"
                      @keyup.enter="handleLogin()"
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
                  <div class="codeDiv">
                    <div class="codeInput">
                      <input
                        v-model="loginForm.vercode"
                        placeholder="验证码"
                        @keyup.enter="handleLogin()"
                      >
                    </div>
                    <div class="codeImg">
                      <img
                        :src="codeUrl"
                        alt=""
                        style="cursor: pointer"
                        @click="codeImgFun()"
                      >
                    </div>
                  </div>
                </el-form-item>
                <!-- <a href="#" style="left: 240px; top: 10px" @click="handleLogin">
              <span></span>
              <span></span>
              <span></span>
              <span></span>
              登录
            </a> -->
                <div class="anniu">
                  <el-button type="primary" @click="handleLogin">
                    登录</el-button>
                </div>
              </el-form>
            </div>
          </div>
          <!-- <div v-show="loginForm.key_no == ''" class="jianyan"></div>
          <el-button
            v-show="loginForm.key_no == ''"
            class="yanzhengBut"
            type="danger"
            @click="login_onclick()"
          >
            数字密钥检测
          </el-button> -->
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import axios from 'axios'
import { login, uStr } from '@/api/exploit'
import store from '../../store'
import { setWaterMark } from '@/components/watermark' // 水印
import CryptoJS from 'crypto-js'
import MD5 from 'js-md5'
export default {
  data() {
    var Name = (rule, value, callback) => {
      if (/[\u4E00-\u9FA5]/g.test(value)) {
        callback(new Error('请输入英文数字和符号'))
      } else {
        callback()
      }
    }
    var validatePass = (rule, value, callback) => {
      console.log(value)
      if (value === '') {
        callback(new Error('请输入密码'))
      } else {
        callback()
      }
    }
    return {
      tim: null,
      timeData: 0,
      imgUrl: null,
      scene_str: null,
      openid: null,
      codeUrl: '',
      key_str: '',
      loginForm: {
        username: '', // admin_test admin Akcx6666! ;  leibo2 111111 ;
        password: '', //
        vercode: '',
        key_no: '', // 锁ID
        key: '' // 加密字符
      },
      loginRules: {
        username: [
          { required: true, trigger: 'change', message: '请输入账号' }
        ],
        password: [
          { required: true, trigger: 'change', message: '请输入密码' }
        ],
        vercode: [
          { required: true, trigger: 'change', message: '请输入验证码' }
        ]
      },
      loading: false,
      passwordType: 'password',
      userAddShow: false,
      digitArray: [
        '0',
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9',
        'a',
        'b',
        'c',
        'd',
        'e',
        'f'
      ],
      mSoftKey3A: new SoftKey3A(), // 注意，由于USB的操作是异步的，所以所有函数的调用前必须加await
      DevicePath: null
    }
  },
  mounted() {
    this.codeImgFun()
    this.userAddShow = true
    this.login_onclick()
    this.codeImgFun()
    store.commit('user/SET_NAME', '')
    setWaterMark('', '') // 水印
    this.$store.commit('nickname', '')
    this.$store.commit('roles', [])
    this.$store.commit('gsId', '') // 公司id
    this.$store.commit('gsState', '') //
    this.$store.commit('gsName', '') //
    this.$store.commit('token', '') //
    this.$store.commit('town_id', '') // 街道id
  },
  beforeDestroy() {
    clearInterval(this.tim)
  },
  methods: {
    codeImgFun() {
      axios({
        method: 'post',
        url: process.env.VUE_APP_BASE_API + '/yuqing/login/showCaptcha',
        responseType: 'arraybuffer' // 最为关键,Blob图片显示
      }).then((res) => {
        this.codeUrl =
          'data:image/jpeg;base64,' + this.arrayBufferToBase64(res.data)
      })
    },
    arrayBufferToBase64(buffer) {
      let binary = '' // Blob图片编译
      const bytes = new Uint8Array(buffer)
      const len = bytes.byteLength
      for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i])
      }
      return window.btoa(binary)
    },
    togglePasswordVisibility() {
      if (this.passwordType === 'password') {
        this.passwordType = ''
      } else {
        this.passwordType = 'password'
      }
    },
    async handleLogin() {
      // return
      this.$refs.loginForm.validate((valid) => {
        if (valid) {
          this.loading = true
          // store/modules/user中的函数loginFun
          let dateStr = new Date().Format('yyyy-MM-dd')
          dateStr = MD5(dateStr)
          const key = CryptoJS.enc.Utf8.parse(dateStr.padEnd(32, '\0')) // 补全到32字节
          const json = {
            username: CryptoJS.AES.encrypt(this.loginForm.username, key, {
              mode: CryptoJS.mode.ECB,
              padding: CryptoJS.pad.Pkcs7,
              keySize: 256 / 32 // 256位密钥（除以32表示32位字长度）
            }).toString(),
            password: CryptoJS.SHA256(this.loginForm.password).toString(),
            vercode: this.loginForm.vercode,
            key_no: this.loginForm.key_no,
            key: this.loginForm.key
          }
          this.$store
            .dispatch('user/loginFun', json)
            .then((res) => {
              this.$store.commit('groups_id', res.data.groups.id)
              store.commit('routesShow', false) // 标记路由导航为未渲染
              this.loading = false
              this.$store.commit('depart_id', res.data.depart_id)
              this.$store.commit('username', this.loginForm.username)
              this.$store.commit('nickname', res.data.truename)
              this.$store.commit('headimg', res.data.headimg)
              setWaterMark(this.$store.state.code.nickname || '', '') // 水印
              this.$store.commit('gongGaoShow', false) // 公告关闭
              this.$store.commit('is_ruomima', res.data.is_ruomima)
              this.$store.commit('user_id', res.data.user_id)
              this.$store.commit('depart_name', res.data.depart_name)
              this.$store.commit('rocket_user_id', res.data.rocket_user_id)
              this.$store.commit(
                'rocket_user_token',
                res.data.rocket_user_token
              )
              this.$store.commit('area', res.data.area)
              document.cookie = `rc_uid=${res.data.rocket_user_id}` + '; path=/' // 设置cookie到全局path=/，项目中文件访问如mp3，wav等格式在线上访问时headers中的Cookie就会自动带入这些参数，（开放环境不会带！）
              // 开发环境可以用服务器frp配置访问本地开发环境，通过域名实际访问的是开发环境。
              document.cookie =
                `rc_token=${res.data.rocket_user_token}` + '; path=/'
              console.log(document.cookie)
              // console.log(this.$store.state.code.is_ruomima)
              // console.log(this.$store.state.code.rocket_user_id)
              // console.log(this.$store.state.code.rocket_user_token)

              if (this.$store.state.code.roles.includes(28)) {
                console.log('进入大屏')
                if (document.documentElement.requestFullscreen) {
                  document.documentElement.requestFullscreen()
                } else if (document.documentElement.mozRequestFullScreen) {
                  document.documentElement.mozRequestFullScreen()
                } else if (document.documentElement.webkitRequestFullscreen) {
                  document.documentElement.webkitRequestFullscreen()
                } else if (document.documentElement.body.msRequestFullscreen) {
                  document.documentElement.body.msRequestFullscreen()
                }
                this.$router.push({ path: '/home3_wenJiang' })
              } else {
                console.log('进入实现查询')
                this.$router.push({ path: '/implementQuery' })
              }
            })
            .catch((res) => {
              this.loading = false
              this.codeImgFun()
              this.login_onclick()
            })
        }
      })
    },
    toHex(n) {
      var result = ''
      var start = true
      for (var i = 32; i > 0;) {
        i -= 4
        var digit = (n >> i) & 0xf

        if (!start || digit != 0) {
          start = false
          result += this.digitArray[digit]
        }
      }
      return result == '' ? '0' : result
    },
    async login_onclick() {
      this.loginForm.key_no = ''
      await uStr().then((res) => {
        this.key_str = res.data
      })
      this.DevicePath = await this.mSoftKey3A.FindPort(1) // '查找是否存在多把加密锁
      if (this.mSoftKey3A.GetLastError() == 0) {
        // console.log('系统上发现有2把及以上的加密锁，请只插入要进行的加密锁。')
        return false
      }
      this.DevicePath = await this.mSoftKey3A.FindPort(0) // '查找是否存在加密锁
      if (this.mSoftKey3A.GetLastError() != 0) {
        // console.log('未发现加密锁，请插入加密锁')
        return false
      }

      // '读取锁的ID
      this.loginForm.key_no =
        this.toHex(await this.mSoftKey3A.GetID_1(this.DevicePath)) +
        this.toHex(await this.mSoftKey3A.GetID_2(this.DevicePath))
      if (this.mSoftKey3A.GetLastError() != 0) {
        // console.log(
        //   '获取ID错误,错误码是' + this.mSoftKey3A.GetLastError().toString()
        // )
        return false
      }
      // console.log('锁ID是：' + this.loginForm.key_no)

      // 使用增强算法一对字符串进行加密
      this.loginForm.key = await this.mSoftKey3A.EncString(
        this.key_str,
        this.DevicePath
      )
      if (this.mSoftKey3A.GetLastError() != 0) {
        // console.log('加密字符串出现错误')
        return false
      }
      // console.log(
      //   '已成功成功使用增强算法一对字符串进行加密，加密后的字符串为：' +
      //     this.loginForm.key
      // )
    }
  }
}
</script>
<style lang="scss" scoped>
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

@font-face {
  font-family: 'zidinyiTTF';
  src: url(../../assets/ttf/zidinyi.ttf);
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
    font-family: 'zidinyiTTF';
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
  width: 400px;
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
    font-size: 30px;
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
      background: url(../../assets/login/bj0.png) no-repeat;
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
      height: 36px;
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
          font-size: 14px;
          margin-bottom: 20px;
        }

        flex: 1;
        width: 1px;

        .login-form {
          .anniu {
            button {
              border: 0;
              width: 100%;
              height: 32px;
              background: linear-gradient(90deg, #1bb1f2 0%, #1026f1 100%);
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
  height: 32px;
  font-size: 14px;
  color: #fff !important;
  border: 1px solid #fff !important;
  background: transparent !important;
  padding: 0 15px 0 15px;
  line-height: 32px;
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

/* 额外添加通用选择器以增强覆盖能力 */
input[type='text'],
input[type='password'] {
  background-color: transparent !important;
  color: #fff !important;
}

input[type='text']:-webkit-autofill,
input[type='password']:-webkit-autofill {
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
  box-shadow: 0 0 5px #03e9f4, 0 0 25px #03e9f4, 0 0 50px #03e9f4,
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
  height: 35px;

  .codeInput {
    flex: 1;
    width: 1px;
    margin-right: 10px;

    ::v-deep {
      ::-webkit-input-placeholder {
        font-size: 14px;
      }

      input {
        width: 100%;
        background: rgba(0, 0, 0, 0) !important;
        border: 0;
        height: 32px;
        font-size: 14px;
        color: #fff !important;
        border: 1px solid #fff !important;
        padding: 0 15px;
        -webkit-appearance: none;
        -moz-appearance: none;
        appearance: none;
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
    width: 80px;
    height: 32px;

    img {
      width: 100%;
      height: 100%;
    }
  }
}
</style>
