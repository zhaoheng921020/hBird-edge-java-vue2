<template>
  <div
    id="login-wrapper"
    style="width: 100%; height: 100vh; position: relative"
  >
    <Prism
      animation-type="rotate"
      :time-scale="0.5"
      :height="3.5"
      :base-width="5.5"
      :scale="3.6"
      :hue-shift="0"
      :color-frequency="1"
      :noise="0"
      :glow="1"
    />
  </div>
</template>

<script>
import Prism from './background/PrismVue2.vue'
import axios from 'axios'
import store from '../../store'
import { setWaterMark } from '@/components/watermark'
import CryptoJS from 'crypto-js'
import MD5 from 'js-md5'

export default {
  components: {
    Prism
  },
  data() {
    return {
      codeUrl: '',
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
          { required: true, trigger: 'change', message: '请输入验证码' }
        ]
      },
      loading: false,
      passwordType: 'password'
    }
  },
  mounted() {
    this.codeImgFun()
    // 重置 store 状态
    store.commit('user/SET_NAME', '')
    setWaterMark('', '')

    // 简化的状态重置
    const resetStates = [
      'nickname',
      'roles',
      'gsId',
      'gsState',
      'gsName',
      'token',
      'town_id'
    ]
    resetStates.forEach((state) => this.$store.commit(state, ''))
  },
  methods: {
    // 简化的粒子背景初始化
    initParticleBackground() {
      const container = document.querySelector('.particle-bg')
      const particleCount = 400 // 减少粒子数量提高性能
      const particles = []
      let canvas, ctx

      // 初始化画布
      const initCanvas = () => {
        canvas = document.createElement('canvas')
        canvas.width = window.innerWidth
        canvas.height = window.innerHeight
        canvas.style.position = 'absolute'
        canvas.style.top = '0'
        canvas.style.left = '0'
        canvas.style.pointerEvents = 'none'
        canvas.style.zIndex = '1'
        container.appendChild(canvas)
        ctx = canvas.getContext('2d')
      }

      // 创建粒子
      for (let i = 0; i < particleCount; i++) {
        const particle = this.createParticle(container)
        particles.push(particle)
        // 随机延迟添加
        setTimeout(() => {
          particle.style.opacity = particle.dataset.opacity
        }, Math.random() * 1000)
      }

      // 初始化画布
      initCanvas()

      // 连接粒子
      const connectParticles = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height)

        // 移除步长限制，增加连接计算次数
        for (let i = 0; i < particles.length; i++) {
          for (let j = i + 1; j < particles.length; j++) {
            const p1 = particles[i]
            const p2 = particles[j]
            const dx = p1.dataset.x - p2.dataset.x
            const dy = p1.dataset.y - p2.dataset.y
            const distance = Math.sqrt(dx * dx + dy * dy)

            if (distance < 100) {
              const opacity = (1 - distance / 100) * 0.3
              ctx.beginPath()
              ctx.strokeStyle = `rgba(3, 233, 244, ${opacity})`
              ctx.lineWidth = 0.5
              ctx.moveTo(p1.dataset.x, p1.dataset.y)
              ctx.lineTo(p2.dataset.x, p2.dataset.y)
              ctx.stroke()
            }
          }
        }
      }

      // 动画循环
      const animate = () => {
        particles.forEach((particle) => this.updateParticle(particle))
        connectParticles()
        requestAnimationFrame(animate)
      }

      animate()

      // 窗口调整处理
      window.addEventListener('resize', () => {
        canvas.width = window.innerWidth
        canvas.height = window.innerHeight
        particles.forEach((particle) => {
          particle.dataset.x = Math.random() * window.innerWidth
          particle.dataset.y = Math.random() * window.innerHeight
        })
      })
    },

    // 创建粒子
    createParticle(container) {
      const particle = document.createElement('div')
      // 简化粒子类型
      const isSmall = Math.random() < 0.8
      const size = isSmall ? Math.random() * 2 + 1 : Math.random() * 3 + 3
      const opacity = isSmall
        ? Math.random() * 0.7 + 0.3
        : Math.random() * 0.5 + 0.5
      const speedX = (Math.random() - 0.5) * (isSmall ? 0.6 : 1.2) // 从0.3/0.6改为0.6/1.2，速度翻倍
      const speedY = (Math.random() - 0.5) * (isSmall ? 0.6 : 1.2) // 从0.3/0.6改为0.6/1.2，速度翻倍
      const hue = Math.random() * 60 + 200 // 简化为蓝色范围
      const x = Math.random() * window.innerWidth
      const y = Math.random() * window.innerHeight

      // 设置样式
      particle.style.cssText = `
        position: absolute;
        width: ${size}px;
        height: ${size}px;
        background: hsl(${hue}, 100%, 85%);
        border-radius: 50%;
        box-shadow: 0 0 ${size * 3}px ${size}px hsla(${hue}, 100%, 80%, 0.6);
        top: ${y}px;
        left: ${x}px;
        opacity: 0;
        pointer-events: none;
        z-index: 0;
        transition: opacity 0.8s ease;
      `

      // 存储状态
      Object.assign(particle.dataset, {
        x,
        y,
        speedX,
        speedY,
        hue,
        opacity,
        size
      })
      container.appendChild(particle)
      return particle
    },

    // 更新粒子
    updateParticle(particle) {
      let { x, y, speedX, speedY, hue, size } = particle.dataset

      // 转换为数字
      x = +x
      y = +y
      speedX = +speedX
      speedY = +speedY
      hue = +hue
      size = +size

      // 简化速度变化
      speedX += (Math.random() - 0.5) * 0.02 // 从0.01改为0.02，速度变化翻倍
      speedY += (Math.random() - 0.5) * 0.02 // 从0.01改为0.02，速度变化翻倍

      // 更新位置
      x += speedX
      y += speedY

      // 边界循环
      if (x < -5) x = window.innerWidth + 5
      if (x > window.innerWidth + 5) x = -5
      if (y < -5) y = window.innerHeight + 5
      if (y > window.innerHeight + 5) y = -5

      // 颜色变化
      hue = (hue + 0.01) % 360

      // 更新样式
      particle.style.transform = `translate(${x}px, ${y}px)`
      particle.style.backgroundColor = `hsl(${hue}, 100%, 85%)`

      // 存储状态
      Object.assign(particle.dataset, { x, y, speedX, speedY, hue })

      // 增加闪烁频率并加快闪烁速度
      if (Math.random() > 0.96) {
        // 从0.99改为0.96，增加闪烁概率
        const originalOpacity = particle.dataset.opacity
        particle.style.opacity = originalOpacity * 2
        setTimeout(() => {
          particle.style.opacity = originalOpacity
        }, 150) // 从300ms改为150ms，加快闪烁速度
      }
    },

    // 获取验证码
    codeImgFun() {
      axios({
        method: 'post',
        url: `${process.env.VUE_APP_BASE_API}/yuqing/login/showCaptcha`,
        responseType: 'arraybuffer'
      }).then((res) => {
        this.codeUrl =
          'data:image/jpeg;base64,' + this.arrayBufferToBase64(res.data)
      })
    },

    // 转换数组缓冲区为Base64
    arrayBufferToBase64(buffer) {
      let binary = ''
      const bytes = new Uint8Array(buffer)
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i])
      }
      return window.btoa(binary)
    },

    // 切换密码可见性
    togglePasswordVisibility() {
      this.passwordType = this.passwordType === 'password' ? 'text' : 'password'
    },

    // 处理登录
    handleLogin() {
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
            vercode: this.loginForm.vercode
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
              this.codeImgFun()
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

// 登录容器
.loginDiv {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
  position: relative;
  z-index: 2;
  animation: fadeIn 0.8s ease-out;
}

// 登录框
.login-box {
  width: 400px;
  max-width: 90%;
  padding: 40px;
  background: rgba(0, 0, 0, 0.2);
  backdrop-filter: blur(5px);
  border-radius: 15px;
  border: 1px solid rgba(3, 233, 244, 0.2);
  box-shadow:
    0 8px 32px rgba(3, 233, 244, 0.15),
    0 0 60px rgba(3, 233, 244, 0.08),
    inset 0 0 10px rgba(3, 233, 244, 0.1);
  transition: all 0.3s ease;
  animation: fadeIn 1s ease-out;
  position: relative;

  // 确保内容层级
  > * {
    position: relative;
    z-index: 3;
  }

  // 悬浮效果
  &:hover {
    box-shadow:
      0 12px 40px rgba(3, 233, 244, 0.2),
      0 0 80px rgba(3, 233, 244, 0.1),
      inset 0 0 15px rgba(3, 233, 244, 0.15);
    transform: translateY(-3px);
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
      border: 2px solid #03e9f4 !important;
      // 禁用背景色过渡，防止随时间变化
      transition:
        background-color 0s 9999999s,
        color 0.3s ease !important;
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

// 验证码区域
.codeDiv {
  user-select: none;
  display: flex;
  height: 40px;
  gap: 15px;

  .codeInput {
    flex: 1;
    width: 1px;

    ::v-deep input {
      width: 100%;
      height: 100%;
      background: transparent;
      border: 1px solid rgba(3, 233, 244, 0.3);
      border-radius: 8px;
      padding: 0 15px;
      color: #fff;
      font-size: 14px;
      transition: all 0.3s ease;

      &::placeholder {
        color: rgba(255, 255, 255, 0.5);
      }

      &:focus {
        outline: none;
        border-color: #03e9f4;
        background: rgba(3, 233, 244, 0);
        box-shadow: 0 0 15px rgba(3, 233, 244, 0.5);
        transform: translateY(-2px);
      }
    }
  }

  .codeImg {
    flex: none;
    width: 100px;
    height: 100%;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid rgba(3, 233, 244, 0.3);
    transition: all 0.3s ease;
    cursor: pointer;

    ::v-deep {
      .el-image {
        width: 100%;
        height: 100%;
        text-align: center;
        .image-slot {
          line-height: 38px;
          color: #bbb;
        }
      }
    }

    img {
      width: 100%;
      height: 100%;
      cursor: pointer;
      transition: transform 0.3s ease;
    }

    &:hover {
      border-color: #03e9f4;
      box-shadow: 0 0 15px rgba(3, 233, 244, 0.5);
      transform: scale(1.02);

      img {
        transform: scale(1.05);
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
  width: 20px;
  height: 1px;
  border-radius: 50%;
  box-shadow: 0 0 8px 2px rgba(3, 233, 244, 0.8);
  z-index: 2;

  // 位置和动画
  &.top {
    top: -2px;
    animation: meteor-slide 3s infinite ease-in-out;
  }

  &.bottom {
    bottom: -2px;
    animation: meteor-slide 3s infinite ease-in-out reverse;
  }
}

// 通用动画
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes meteor-slide {
  0% {
    left: -20px;
    opacity: 0;
  }
  1%,
  19% {
    opacity: 1;
  }
  20%,
  100% {
    left: 100%;
    opacity: 0;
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
