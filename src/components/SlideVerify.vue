<template>
  <div>
    <div
      v-show="show"
      :class="['vue-puzzle-vcode', { show_: show }]"
      @mousedown="onCloseMouseDown"
      @mouseup="onCloseMouseUp"
      @touchstart="onCloseMouseDown"
      @touchend="onCloseMouseUp"
    >
      <div class="vue-auth-box_" @mousedown.stop @touchstart.stop>
        <div class="auth-body_" :style="`height: ${canvasHeight}px`">
          <canvas
            ref="canvas1"
            style="border-radius: 10px"
            :width="canvasWidth"
            :height="canvasHeight"
            :style="`width:${canvasWidth}px;height:${canvasHeight}px`"
          />
          <canvas
            ref="canvas3"
            :class="['auth-canvas3_', { show: isSuccess }]"
            :width="canvasWidth"
            :height="canvasHeight"
            :style="`width:${canvasWidth}px;height:${canvasHeight}px`"
          />
          <canvas
            ref="canvas2"
            :width="canvasWidth"
            class="auth-canvas2_"
            :height="canvasHeight"
            :style="`width:${canvasWidth}px;height:${canvasHeight}px;`"
          />
          <div
            :class="['info-box_', { show: infoBoxShow }, { fail: infoBoxFail }]"
          >
            {{ infoText }}
          </div>
          <div
            :class="['flash_', { show: !isSuccess }]"
            :style="`transform: translateX(${
              isSuccess
                ? `${canvasWidth + canvasHeight * 0.578}px`
                : `-${canvasHeight * 0.578}px`
            }) skew(-30deg, 0);`"
          ></div>
          <img
            class="reset_"
            src="https://zahour-sensor.oss-cn-beijing.aliyuncs.com/applet/zayn/%E5%88%B7%E6%96%B0.png"
            @click="reset"
          />
        </div>
        <div class="auth-control_">
          <div class="range-box">
            <div class="range-text">{{ sliderText }}</div>
            <div
              ref="rangeSlider"
              class="range-slider"
              :style="`width:${styleWidth}px`"
            >
              <div
                :class="['range-btn', { isDown: mouseDown }]"
                :style="`width:${sliderBaseSize}px`"
                @mousedown="onRangeMouseDown($event)"
                @touchstart="onRangeMouseDown($event)"
              >
                <div></div>
                <div></div>
                <div></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'SlideVerify',
  props: {
    // 图片宽度
    canvasWidth: {
      type: Number,
      default: 350
    },
    // 图片高度
    canvasHeight: {
      type: Number,
      default: 200
    },
    // 是否显示
    show: {
      type: Boolean,
      default: false
    },
    // 拼图缩放比例
    puzzleScale: {
      type: Number,
      default: 1
    },
    // 滑块大小
    sliderSize: {
      type: Number,
      default: 50
    },
    // 容错范围
    range: {
      type: Number,
      default: 10
    },
    // 图片数组
    imgs: {
      type: Array,
      default: () => []
    },
    // 成功文字
    successText: {
      type: String,
      default: '验证通过！'
    },
    // 失败文字
    failText: {
      type: String,
      default: '验证失败，请重试'
    },
    // 滑块文字
    sliderText: {
      type: String,
      default: '拖动滑块完成拼图'
    }
  },
  data() {
    return {
      mouseDown: false,
      startX: 0,
      startY: 0,
      endX: 0,
      endY: 0,
      isCanSlide: false,
      isSuccess: false,
      show_: false,
      timer1: null,
      styleWidth: 0,
      puzzleBaseSize: 50,
      sliderBaseSize: 50,
      infoText: '',
      infoBoxShow: false,
      infoBoxFail: false,
      isIE: false,
      isFirefox: false,
      img: null,
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      width: 0,
      height: 0,
      timer: null,
      devWidth: 0,
      devHeight: 0,
      imgList: [
        'https://picsum.photos/seed/puzzle1/350/200.jpg',
        'https://picsum.photos/seed/puzzle2/350/200.jpg',
        'https://picsum.photos/seed/puzzle3/350/200.jpg',
        'https://picsum.photos/seed/puzzle4/350/200.jpg',
        'https://picsum.photos/seed/puzzle5/350/200.jpg'
      ]
    }
  },
  computed: {
    // 是否显示
    isShow: {
      get() {
        return this.show
      },
      set(val) {
        this.$emit('update:show', val)
      }
    }
  },
  watch: {
    show(val) {
      if (val) {
        this.reset()
        this.init()
      }
    }
  },
  mounted() {
    this.isIE = !!window.ActiveXObject || 'ActiveXObject' in window
    this.isFirefox = navigator.userAgent.indexOf('Firefox') > -1
    this.init()
  },
  methods: {
    // 初始化
    init() {
      this.$nextTick(() => {
        // 设置画布大小
        this.$refs.canvas1.width = this.canvasWidth
        this.$refs.canvas1.height = this.canvasHeight
        this.$refs.canvas2.width = this.canvasWidth
        this.$refs.canvas2.height = this.canvasHeight
        this.$refs.canvas3.width = this.canvasWidth
        this.$refs.canvas3.height = this.canvasHeight

        // 获取设备像素比
        const devRatio = window.devicePixelRatio || 1
        this.devWidth = this.canvasWidth * devRatio
        this.devHeight = this.canvasHeight * devRatio

        // 设置画布实际大小
        this.$refs.canvas1.style.width = this.canvasWidth + 'px'
        this.$refs.canvas1.style.height = this.canvasHeight + 'px'
        this.$refs.canvas2.style.width = this.canvasWidth + 'px'
        this.$refs.canvas2.style.height = this.canvasHeight + 'px'
        this.$refs.canvas3.style.width = this.canvasWidth + 'px'
        this.$refs.canvas3.style.height = this.canvasHeight + 'px'

        // 加载图片
        this.loadImage()
      })
    },

    // 加载图片
    loadImage() {
      const img = new Image()
      img.crossOrigin = 'Anonymous'
      img.onload = () => {
        this.img = img
        this.draw()
      }
      img.onerror = () => {
        // 如果图片加载失败，使用默认图片
        const defaultImg = new Image()
        defaultImg.onload = () => {
          this.img = defaultImg
          this.draw()
        }
        defaultImg.src =
          this.imgList[Math.floor(Math.random() * this.imgList.length)]
      }

      // 使用传入的图片或默认图片
      if (this.imgs && this.imgs.length > 0) {
        img.src = this.imgs[Math.floor(Math.random() * this.imgs.length)]
      } else {
        img.src = this.imgList[Math.floor(Math.random() * this.imgList.length)]
      }
    },

    // 绘制
    draw() {
      if (!this.img) return

      // 获取画布上下文
      const ctx1 = this.$refs.canvas1.getContext('2d')
      const ctx2 = this.$refs.canvas2.getContext('2d')
      const ctx3 = this.$refs.canvas3.getContext('2d')

      // 清空画布
      ctx1.clearRect(0, 0, this.canvasWidth, this.canvasHeight)
      ctx2.clearRect(0, 0, this.canvasWidth, this.canvasHeight)
      ctx3.clearRect(0, 0, this.canvasWidth, this.canvasHeight)

      // 设置画布大小
      this.$refs.canvas1.width = this.devWidth
      this.$refs.canvas1.height = this.devHeight
      this.$refs.canvas2.width = this.devWidth
      this.$refs.canvas2.height = this.devHeight
      this.$refs.canvas3.width = this.devWidth
      this.$refs.canvas3.height = this.devHeight

      // 缩放画布
      ctx1.scale(window.devicePixelRatio, window.devicePixelRatio)
      ctx2.scale(window.devicePixelRatio, window.devicePixelRatio)
      ctx3.scale(window.devicePixelRatio, window.devicePixelRatio)

      // 绘制图片
      ctx1.drawImage(this.img, 0, 0, this.canvasWidth, this.canvasHeight)

      // 生成拼图位置
      this.x = Math.floor(
        Math.random() * (this.canvasWidth - this.puzzleBaseSize - 50) + 50
      )
      this.y = Math.floor(
        Math.random() * (this.canvasHeight - this.puzzleBaseSize - 50) + 50
      )

      // 绘制拼图
      this.drawPuzzle(ctx1, this.x, this.y, 'fill')

      // 初始化拼图块位置
      this.updatePuzzlePosition()

      // 设置滑块初始位置
      this.styleWidth = 0
    },

    // 绘制拼图
    drawPuzzle(ctx, x, y, type) {
      const w = this.puzzleBaseSize
      const h = this.puzzleBaseSize
      const r = w / 5

      ctx.save()
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.arc(x + r, y - r, r, 1.5 * Math.PI, 2 * Math.PI)
      ctx.lineTo(x + w - r, y)
      ctx.arc(x + w + r, y + r, r, Math.PI, 1.5 * Math.PI)
      ctx.lineTo(x + w, y + h - r)
      ctx.arc(x + w - r, y + h + r, r, 0.5 * Math.PI, Math.PI)
      ctx.lineTo(x + r, y + h)
      ctx.arc(x - r, y + h - r, r, 0, 0.5 * Math.PI)
      ctx.closePath()

      if (type === 'clip') {
        ctx.clip()
        ctx.drawImage(this.img, 0, 0, this.canvasWidth, this.canvasHeight)
      } else if (type === 'fill') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.5)'
        ctx.fill()
      }

      ctx.restore()
    },

    // 重置
    reset() {
      this.isSuccess = false
      this.styleWidth = 0
      this.infoBoxShow = false
      this.infoBoxFail = false
      this.infoText = ''
      this.loadImage()

      // 重置拼图块位置
      this.$nextTick(() => {
        this.updatePuzzlePosition()
      })
    },

    // 鼠标按下
    onRangeMouseDown(e) {
      if (this.isSuccess) return

      this.mouseDown = true

      // 获取滑块容器的位置
      const rangeBox = this.$el.querySelector('.range-box')
      const rect = rangeBox.getBoundingClientRect()

      // 记录初始鼠标相对于容器的位置
      this.startX = (e.clientX || e.touches[0].clientX) - rect.left
      this.startY = (e.clientY || e.touches[0].clientY) - rect.top

      // 添加事件监听
      document.addEventListener('mousemove', this.onRangeMouseMove)
      document.addEventListener('mouseup', this.onRangeMouseUp)
      document.addEventListener('touchmove', this.onRangeMouseMove)
      document.addEventListener('touchend', this.onRangeMouseUp)
    },

    // 鼠标移动
    onRangeMouseMove(e) {
      if (!this.mouseDown || this.isSuccess) return

      // 获取滑块容器的位置
      const rangeBox = this.$el.querySelector('.range-box')
      const rect = rangeBox.getBoundingClientRect()

      // 计算鼠标相对于容器的当前位置
      const currentX = (e.clientX || e.touches[0].clientX) - rect.left

      // 计算移动距离
      const moveX = currentX - this.startX

      // 限制滑块移动范围
      this.styleWidth = Math.max(
        0,
        Math.min(moveX, this.canvasWidth - this.sliderBaseSize)
      )

      // 调整背景渐变色宽度，使其跟随滑块按钮偏移
      const adjustedWidth = Math.max(
        0,
        Math.min(moveX + 20, this.canvasWidth - this.sliderBaseSize + 20)
      )

      // 更新背景渐变色宽度
      this.$nextTick(() => {
        const rangeSlider = this.$el.querySelector('.range-slider')
        if (rangeSlider) {
          rangeSlider.style.width = `${adjustedWidth}px`
        }
      })

      // 更新拼图块位置
      this.updatePuzzlePosition()
    },

    // 鼠标释放
    onRangeMouseUp(e) {
      if (!this.mouseDown || this.isSuccess) return

      this.mouseDown = false

      // 移除事件监听
      document.removeEventListener('mousemove', this.onRangeMouseMove)
      document.removeEventListener('mouseup', this.onRangeMouseUp)
      document.removeEventListener('touchmove', this.onRangeMouseMove)
      document.removeEventListener('touchend', this.onRangeMouseUp)

      // 验证拼图位置
      this.verify()
    },

    // 更新拼图块位置
    updatePuzzlePosition() {
      // 计算拼图块应该移动的距离
      const puzzleX =
        (this.styleWidth * (this.canvasWidth - this.puzzleBaseSize)) /
        (this.canvasWidth - this.sliderBaseSize)

      // 更新拼图块位置
      const ctx2 = this.$refs.canvas2.getContext('2d')
      ctx2.clearRect(0, 0, this.canvasWidth, this.canvasHeight)
      this.$refs.canvas2.width = this.devWidth
      this.$refs.canvas2.height = this.devHeight
      ctx2.scale(window.devicePixelRatio, window.devicePixelRatio)

      // 保存当前状态
      ctx2.save()

      // 移动拼图块
      ctx2.translate(puzzleX, 0)
      // 在canvas2中，拼图块的初始位置应该是0，而不是x
      this.drawPuzzle(ctx2, 0, this.y, 'clip')

      // 恢复状态
      ctx2.restore()
    },

    // 验证拼图位置
    verify() {
      // 计算实际移动距离
      const moveDistance =
        (this.styleWidth * (this.canvasWidth - this.puzzleBaseSize)) /
        (this.canvasWidth - this.sliderBaseSize)

      // 判断是否在容错范围内
      if (Math.abs(moveDistance - this.x) <= this.range) {
        // 验证成功
        this.isSuccess = true
        this.infoText = this.successText
        this.infoBoxShow = true
        this.infoBoxFail = false

        // 绘制成功效果
        this.drawSuccess()

        // 触发成功事件
        setTimeout(() => {
          this.$emit('success', true)
          this.$emit('update:show', false)
        }, 500)
      } else {
        // 验证失败
        this.infoText = this.failText
        this.infoBoxShow = true
        this.infoBoxFail = true

        // 重置滑块
        setTimeout(() => {
          this.styleWidth = 0
          this.infoBoxShow = false
          this.updatePuzzlePosition()
        }, 1000)

        // 触发失败事件
        this.$emit('fail', false)
      }
    },

    // 绘制成功效果
    drawSuccess() {
      const ctx3 = this.$refs.canvas3.getContext('2d')
      ctx3.clearRect(0, 0, this.canvasWidth, this.canvasHeight)
      this.$refs.canvas3.width = this.devWidth
      this.$refs.canvas3.height = this.devHeight
      ctx3.scale(window.devicePixelRatio, window.devicePixelRatio)
      ctx3.drawImage(this.img, 0, 0, this.canvasWidth, this.canvasHeight)
      this.drawPuzzle(ctx3, this.x, this.y, 'clip')

      // 更新拼图块位置到正确位置
      const ctx2 = this.$refs.canvas2.getContext('2d')
      ctx2.clearRect(0, 0, this.canvasWidth, this.canvasHeight)
      this.$refs.canvas2.width = this.devWidth
      this.$refs.canvas2.height = this.devHeight
      ctx2.scale(window.devicePixelRatio, window.devicePixelRatio)
      ctx2.save()
      ctx2.translate(this.x, 0)
      this.drawPuzzle(ctx2, 0, this.y, 'clip')
      ctx2.restore()
    },

    // 关闭弹窗
    onCloseMouseDown(e) {
      if (
        e.target === e.currentTarget ||
        e.target.classList.contains('vue-puzzle-vcode')
      ) {
        this.$emit('update:show', false)
      }
    },

    // 关闭弹窗
    onCloseMouseUp(e) {
      if (
        e.target === e.currentTarget ||
        e.target.classList.contains('vue-puzzle-vcode')
      ) {
        this.$emit('update:show', false)
      }
    }
  }
}
</script>

<style lang="scss" scoped>
.vue-puzzle-vcode {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.3);
  z-index: 9998;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.3s, visibility 0.3s;

  &.show_ {
    opacity: 1;
    visibility: visible;
  }

  .vue-auth-box_ {
    width: 350px;
    background-color: #fff;
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    transform: scale(0.8);
    transition: transform 0.3s;

    .show_ & {
      transform: scale(1);
    }

    .auth-body_ {
      position: relative;
      overflow: hidden;

      canvas {
        display: block;
      }

      .auth-canvas3_ {
        position: absolute;
        top: 0;
        left: 0;
        opacity: 0;
        transition: opacity 0.3s;

        &.show {
          opacity: 1;
        }
      }

      .auth-canvas2_ {
        position: absolute;
        top: 0;
        left: 0;
        pointer-events: none;
      }

      .info-box_ {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        padding: 10px 20px;
        background-color: rgba(0, 0, 0, 0.7);
        color: #fff;
        border-radius: 4px;
        font-size: 14px;
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.3s, visibility 0.3s;

        &.show {
          opacity: 1;
          visibility: visible;
        }

        &.fail {
          background-color: #f56c6c;
        }
      }

      .flash_ {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(255, 255, 255, 0.7);
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.3s, visibility 0.3s;

        &.show {
          opacity: 1;
          visibility: visible;
        }
      }

      .reset_ {
        position: absolute;
        top: 10px;
        right: 10px;
        width: 20px;
        height: 20px;
        cursor: pointer;
        opacity: 0.7;
        transition: opacity 0.3s;

        &:hover {
          opacity: 1;
        }
      }
    }

    .auth-control_ {
      padding: 15px;
      background-color: #f9f9f9;

      .range-box {
        position: relative;
        width: 100%;
        height: 50px;
        background-color: #e9e9e9;
        border-radius: 25px;
        overflow: visible;

        .range-text {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          color: #999;
          font-size: 14px;
          user-select: none;
          pointer-events: none;
          transition: opacity 0.3s;
        }

        .range-slider {
          position: absolute;
          top: 0;
          left: 0;
          height: 100%;
          width: 0;
          background: linear-gradient(to right, #4facfe 0%, #00f2fe 100%);
          border-radius: 25px;
          transition: none;

          .range-btn {
            position: absolute;
            top: 50%;
            right: -25px;
            transform: translateY(-50%) translateX(20px);
            width: 50px;
            height: 50px;
            background-color: #fff;
            border-radius: 50%;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: transform 0.1s;

            &.isDown {
              transform: translateY(-50%) translateX(20px) scale(1.1);
            }

            div {
              width: 4px;
              height: 4px;
              background-color: #999;
              border-radius: 50%;
              margin: 0 2px;
            }
          }
        }
      }
    }
  }
}
</style>
