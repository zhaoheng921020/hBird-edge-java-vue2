<template>
  <div
    ref="containerRef"
    :class="['w-full h-full overflow-hidden relative', className]"
    style="width: 100%; height: 100vh"
  />
</template>

<script>
// <GradientBlinds
//       :gradient-colors="['#1EA03F', '#182FFF']"
//       :angle="20"
//       :noise="0.3"
//       :blind-count="16"
//       :blind-min-width="50"
//       :spotlight-radius="0.5"
//       :spotlight-softness="1"
//       :spotlight-opacity="1"
//       :mouse-dampening="0.15"
//       :distort-amount="0"
//       shine-direction="left"
//       mix-blend-mode="lighten"
//     />

const MAX_COLORS = 8

export default {
  name: 'GradientBlindsVue2',
  props: {
    className: {
      type: String,
      default: ''
    },
    dpr: {
      type: Number,
      default: undefined
    },
    paused: {
      type: Boolean,
      default: false
    },
    gradientColors: {
      type: Array,
      default: () => []
    },
    angle: {
      type: Number,
      default: 0
    },
    noise: {
      type: Number,
      default: 0.3
    },
    blindCount: {
      type: Number,
      default: 16
    },
    blindMinWidth: {
      type: Number,
      default: 60
    },
    mouseDampening: {
      type: Number,
      default: 0.15
    },
    mirrorGradient: {
      type: Boolean,
      default: false
    },
    spotlightRadius: {
      type: Number,
      default: 0.5
    },
    spotlightSoftness: {
      type: Number,
      default: 1
    },
    spotlightOpacity: {
      type: Number,
      default: 1
    },
    distortAmount: {
      type: Number,
      default: 0
    },
    shineDirection: {
      type: String,
      default: 'left',
      validator: (value) => ['left', 'right'].includes(value)
    },
    mixBlendMode: {
      type: String,
      default: 'lighten'
    }
  },
  data() {
    return {
      gl: null,
      canvas: null,
      program: null,
      rafId: null,
      resizeObserver: null,
      mouseTarget: [0, 0],
      lastTime: 0,
      firstResize: true,
      uniforms: {
        iResolution: { value: [0, 0, 1] },
        iMouse: { value: [0, 0] },
        iTime: { value: 0 },
        uAngle: { value: 0 },
        uNoise: { value: 0.3 },
        uBlindCount: { value: 16 },
        uSpotlightRadius: { value: 0.5 },
        uSpotlightSoftness: { value: 1 },
        uSpotlightOpacity: { value: 1 },
        uMirror: { value: 0 },
        uDistort: { value: 0 },
        uShineFlip: { value: 0 },
        uColor0: { value: [1, 1, 1] },
        uColor1: { value: [1, 1, 1] },
        uColor2: { value: [1, 1, 1] },
        uColor3: { value: [1, 1, 1] },
        uColor4: { value: [1, 1, 1] },
        uColor5: { value: [1, 1, 1] },
        uColor6: { value: [1, 1, 1] },
        uColor7: { value: [1, 1, 1] },
        uColorCount: { value: 2 }
      }
    }
  },
  watch: {
    // 深度监听所有props变化
    paused: {
      handler() {
        this.reinit()
      }
    },
    gradientColors: {
      handler() {
        this.reinit()
      },
      deep: true
    },
    angle: {
      handler() {
        this.reinit()
      }
    },
    noise: {
      handler() {
        this.reinit()
      }
    },
    blindCount: {
      handler() {
        this.reinit()
      }
    },
    blindMinWidth: {
      handler() {
        this.reinit()
      }
    },
    mouseDampening: {
      handler() {
        this.reinit()
      }
    },
    mirrorGradient: {
      handler() {
        this.reinit()
      }
    },
    spotlightRadius: {
      handler() {
        this.reinit()
      }
    },
    spotlightSoftness: {
      handler() {
        this.reinit()
      }
    },
    spotlightOpacity: {
      handler() {
        this.reinit()
      }
    },
    distortAmount: {
      handler() {
        this.reinit()
      }
    },
    shineDirection: {
      handler() {
        this.reinit()
      }
    }
  },
  mounted() {
    this.setup()
  },
  beforeDestroy() {
    this.cleanup()
  },
  methods: {
    hexToRGB(hex) {
      const c = hex.replace('#', '').padEnd(6, '0')
      const r = parseInt(c.slice(0, 2), 16) / 255
      const g = parseInt(c.slice(2, 4), 16) / 255
      const b = parseInt(c.slice(4, 6), 16) / 255
      return [r, g, b]
    },

    prepStops(stops) {
      const base = (
        stops && stops.length ? stops : ['#FF9FFC', '#27FF64']
      ).slice(0, MAX_COLORS)
      if (base.length === 1) base.push(base[0])
      while (base.length < MAX_COLORS) base.push(base[base.length - 1])
      const arr = []
      for (let i = 0; i < MAX_COLORS; i++) arr.push(this.hexToRGB(base[i]))
      const count = Math.max(2, Math.min(MAX_COLORS, stops?.length ?? 2))
      return { arr, count }
    },

    createShader(gl, type, source) {
      const shader = gl.createShader(type)
      if (!shader) return null

      gl.shaderSource(shader, source)
      gl.compileShader(shader)

      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Shader compilation error:', gl.getShaderInfoLog(shader))
        gl.deleteShader(shader)
        return null
      }

      return shader
    },

    createProgram(gl, vertexShader, fragmentShader) {
      const program = gl.createProgram()
      if (!program) return null

      gl.attachShader(program, vertexShader)
      gl.attachShader(program, fragmentShader)
      gl.linkProgram(program)

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program linking error:', gl.getProgramInfoLog(program))
        gl.deleteProgram(program)
        return null
      }

      return program
    },

    setup() {
      const container = this.$refs.containerRef
      if (!container) return

      // 创建canvas和WebGL上下文
      this.canvas = document.createElement('canvas')
      this.gl =
        this.canvas.getContext('webgl') ||
        this.canvas.getContext('experimental-webgl')

      if (!this.gl) {
        console.error('WebGL not supported')
        return
      }

      const dpr =
        this.dpr ??
        (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)

      // 设置canvas样式
      this.canvas.style.width = '100%'
      this.canvas.style.height = '100%'
      this.canvas.style.display = 'block'
      container.appendChild(this.canvas)

      // 顶点着色器
      const vertexShaderSource = `
        attribute vec2 position;
        attribute vec2 uv;
        varying vec2 vUv;
        
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 0.0, 1.0);
        }
      `

      // 片段着色器
      const fragmentShaderSource = `
        #ifdef GL_ES
        precision mediump float;
        #endif
        
        uniform vec3  iResolution;
        uniform vec2  iMouse;
        uniform float iTime;
        
        uniform float uAngle;
        uniform float uNoise;
        uniform float uBlindCount;
        uniform float uSpotlightRadius;
        uniform float uSpotlightSoftness;
        uniform float uSpotlightOpacity;
        uniform float uMirror;
        uniform float uDistort;
        uniform float uShineFlip;
        uniform vec3  uColor0;
        uniform vec3  uColor1;
        uniform vec3  uColor2;
        uniform vec3  uColor3;
        uniform vec3  uColor4;
        uniform vec3  uColor5;
        uniform vec3  uColor6;
        uniform vec3  uColor7;
        uniform int   uColorCount;
        
        varying vec2 vUv;
        
        float rand(vec2 co){
          return fract(sin(dot(co, vec2(12.9898,78.233))) * 43758.5453);
        }
        
        vec2 rotate2D(vec2 p, float a){
          float c = cos(a);
          float s = sin(a);
          return mat2(c, -s, s, c) * p;
        }
        
        vec3 getGradientColor(float t){
          float tt = clamp(t, 0.0, 1.0);
          int count = uColorCount;
          if (count < 2) count = 2;
          float scaled = tt * float(count - 1);
          float seg = floor(scaled);
          float f = fract(scaled);
          
          if (seg < 1.0) return mix(uColor0, uColor1, f);
          if (seg < 2.0 && count > 2) return mix(uColor1, uColor2, f);
          if (seg < 3.0 && count > 3) return mix(uColor2, uColor3, f);
          if (seg < 4.0 && count > 4) return mix(uColor3, uColor4, f);
          if (seg < 5.0 && count > 5) return mix(uColor4, uColor5, f);
          if (seg < 6.0 && count > 6) return mix(uColor5, uColor6, f);
          if (seg < 7.0 && count > 7) return mix(uColor6, uColor7, f);
          if (count > 7) return uColor7;
          if (count > 6) return uColor6;
          if (count > 5) return uColor5;
          if (count > 4) return uColor4;
          if (count > 3) return uColor3;
          if (count > 2) return uColor2;
          return uColor1;
        }
        
        void mainImage( out vec4 fragColor, in vec2 fragCoord )
        {
          vec2 uv0 = fragCoord.xy / iResolution.xy;
          
          float aspect = iResolution.x / iResolution.y;
          vec2 p = uv0 * 2.0 - 1.0;
          p.x *= aspect;
          vec2 pr = rotate2D(p, uAngle);
          pr.x /= aspect;
          vec2 uv = pr * 0.5 + 0.5;
          
          vec2 uvMod = uv;
          if (uDistort > 0.0) {
            float a = uvMod.y * 6.0;
            float b = uvMod.x * 6.0;
            float w = 0.01 * uDistort;
            uvMod.x += sin(a) * w;
            uvMod.y += cos(b) * w;
          }
          float t = uvMod.x;
          if (uMirror > 0.5) {
            t = 1.0 - abs(1.0 - 2.0 * fract(t));
          }
          vec3 base = getGradientColor(t);
          
          vec2 offset = vec2(iMouse.x/iResolution.x, iMouse.y/iResolution.y);
          float d = length(uv0 - offset);
          float r = max(uSpotlightRadius, 1e-4);
          float dn = d / r;
          float spot = (1.0 - 2.0 * pow(dn, uSpotlightSoftness)) * uSpotlightOpacity;
          vec3 cir = vec3(spot);
          float stripe = fract(uvMod.x * max(uBlindCount, 1.0));
          if (uShineFlip > 0.5) stripe = 1.0 - stripe;
          vec3 ran = vec3(stripe);
          
          vec3 col = cir + base - ran;
          col += (rand(gl_FragCoord.xy + iTime) - 0.5) * uNoise;
          
          fragColor = vec4(col, 1.0);
        }
        
        void main() {
          vec4 color;
          mainImage(color, vUv * iResolution.xy);
          gl_FragColor = color;
        }
      `

      // 创建着色器
      const vertexShader = this.createShader(
        this.gl,
        this.gl.VERTEX_SHADER,
        vertexShaderSource
      )
      const fragmentShader = this.createShader(
        this.gl,
        this.gl.FRAGMENT_SHADER,
        fragmentShaderSource
      )

      if (!vertexShader || !fragmentShader) {
        console.error('Failed to create shaders')
        return
      }

      // 创建程序
      this.program = this.createProgram(this.gl, vertexShader, fragmentShader)
      if (!this.program) {
        console.error('Failed to create program')
        return
      }

      // 设置颜色
      const { arr: colorArr, count: colorCount } = this.prepStops(
        this.gradientColors
      )

      // 设置uniforms
      this.uniforms = {
        iResolution: { value: [0, 0, 1] },
        iMouse: { value: [0, 0] },
        iTime: { value: 0 },
        uAngle: { value: (this.angle * Math.PI) / 180 },
        uNoise: { value: this.noise },
        uBlindCount: { value: Math.max(1, this.blindCount) },
        uSpotlightRadius: { value: this.spotlightRadius },
        uSpotlightSoftness: { value: this.spotlightSoftness },
        uSpotlightOpacity: { value: this.spotlightOpacity },
        uMirror: { value: this.mirrorGradient ? 1 : 0 },
        uDistort: { value: this.distortAmount },
        uShineFlip: { value: this.shineDirection === 'right' ? 1 : 0 },
        uColor0: { value: colorArr[0] },
        uColor1: { value: colorArr[1] },
        uColor2: { value: colorArr[2] },
        uColor3: { value: colorArr[3] },
        uColor4: { value: colorArr[4] },
        uColor5: { value: colorArr[5] },
        uColor6: { value: colorArr[6] },
        uColor7: { value: colorArr[7] },
        uColorCount: { value: colorCount }
      }

      // 创建三角形几何体
      const positions = new Float32Array([-1, -1, 3, -1, -1, 3])

      const uvs = new Float32Array([0, 0, 2, 0, 0, 2])

      // 创建缓冲区
      const positionBuffer = this.gl.createBuffer()
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer)
      this.gl.bufferData(this.gl.ARRAY_BUFFER, positions, this.gl.STATIC_DRAW)

      const uvBuffer = this.gl.createBuffer()
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, uvBuffer)
      this.gl.bufferData(this.gl.ARRAY_BUFFER, uvs, this.gl.STATIC_DRAW)

      // 设置大小和视口
      this.resize()

      // 添加事件监听器
      const onPointerMove = (e) => {
        const rect = this.canvas.getBoundingClientRect()
        const scale = dpr
        const x = (e.clientX - rect.left) * scale
        const y = (rect.height - (e.clientY - rect.top)) * scale
        this.mouseTarget = [x, y]
        if (this.mouseDampening <= 0) {
          this.uniforms.iMouse.value = [x, y]
        }
      }
      this.canvas.addEventListener('pointermove', onPointerMove)

      // 保存清理函数
      this.cleanupFn = () => {
        if (this.rafId) cancelAnimationFrame(this.rafId)
        this.canvas.removeEventListener('pointermove', onPointerMove)
        if (this.resizeObserver) this.resizeObserver.disconnect()
        if (this.canvas.parentElement === container) {
          container.removeChild(this.canvas)
        }
        if (this.program) this.gl.deleteProgram(this.program)
        if (vertexShader) this.gl.deleteShader(vertexShader)
        if (fragmentShader) this.gl.deleteShader(fragmentShader)
      }

      // 开始渲染循环
      this.startRenderLoop()
    },

    resize() {
      const container = this.$refs.containerRef
      if (!container || !this.gl || !this.canvas) return

      const rect = container.getBoundingClientRect()
      const dpr =
        this.dpr ??
        (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1)

      this.canvas.width = rect.width * dpr
      this.canvas.height = rect.height * dpr

      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height)

      this.uniforms.iResolution.value = [
        this.canvas.width,
        this.canvas.height,
        1
      ]

      if (this.blindMinWidth && this.blindMinWidth > 0) {
        const maxByMinWidth = Math.max(
          1,
          Math.floor(rect.width / this.blindMinWidth)
        )
        const effective = this.blindCount
          ? Math.min(this.blindCount, maxByMinWidth)
          : maxByMinWidth
        this.uniforms.uBlindCount.value = Math.max(1, effective)
      } else {
        this.uniforms.uBlindCount.value = Math.max(1, this.blindCount)
      }

      if (this.firstResize) {
        this.firstResize = false
        const cx = this.canvas.width / 2
        const cy = this.canvas.height / 2
        this.uniforms.iMouse.value = [cx, cy]
        this.mouseTarget = [cx, cy]
      }
    },

    startRenderLoop() {
      const loop = (t) => {
        this.rafId = requestAnimationFrame(loop)
        this.uniforms.iTime.value = t * 0.001

        if (this.mouseDampening > 0) {
          if (!this.lastTime) this.lastTime = t
          const dt = (t - this.lastTime) / 1000
          this.lastTime = t
          const tau = Math.max(1e-4, this.mouseDampening)
          let factor = 1 - Math.exp(-dt / tau)
          if (factor > 1) factor = 1
          const target = this.mouseTarget
          const cur = this.uniforms.iMouse.value
          cur[0] += (target[0] - cur[0]) * factor
          cur[1] += (target[1] - cur[1]) * factor
        } else {
          this.lastTime = t
        }

        if (!this.paused && this.gl && this.program) {
          this.render()
        }
      }
      this.rafId = requestAnimationFrame(loop)
    },

    render() {
      if (!this.gl || !this.program) return

      this.gl.useProgram(this.program)

      // 设置uniforms
      for (const name in this.uniforms) {
        const uniform = this.uniforms[name]
        const location = this.gl.getUniformLocation(this.program, name)

        if (location) {
          if (uniform.value.length === 2) {
            this.gl.uniform2fv(location, uniform.value)
          } else if (uniform.value.length === 3) {
            this.gl.uniform3fv(location, uniform.value)
          } else if (uniform.value.length === 4) {
            this.gl.uniform4fv(location, uniform.value)
          } else {
            this.gl.uniform1f(location, uniform.value)
          }
        }
      }

      // 设置属性
      const positionLocation = this.gl.getAttribLocation(
        this.program,
        'position'
      )
      const uvLocation = this.gl.getAttribLocation(this.program, 'uv')

      // 位置属性
      const positions = new Float32Array([-1, -1, 3, -1, -1, 3])
      const positionBuffer = this.gl.createBuffer()
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer)
      this.gl.bufferData(this.gl.ARRAY_BUFFER, positions, this.gl.STATIC_DRAW)
      this.gl.enableVertexAttribArray(positionLocation)
      this.gl.vertexAttribPointer(
        positionLocation,
        2,
        this.gl.FLOAT,
        false,
        0,
        0
      )

      // UV属性
      const uvs = new Float32Array([0, 0, 2, 0, 0, 2])
      const uvBuffer = this.gl.createBuffer()
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, uvBuffer)
      this.gl.bufferData(this.gl.ARRAY_BUFFER, uvs, this.gl.STATIC_DRAW)
      this.gl.enableVertexAttribArray(uvLocation)
      this.gl.vertexAttribPointer(uvLocation, 2, this.gl.FLOAT, false, 0, 0)

      // 绘制
      this.gl.clearColor(0, 0, 0, 0)
      this.gl.clear(this.gl.COLOR_BUFFER_BIT)
      this.gl.drawArrays(this.gl.TRIANGLES, 0, 3)
    },

    reinit() {
      this.cleanup()
      this.$nextTick(() => {
        this.setup()
      })
    },

    cleanup() {
      if (this.cleanupFn) {
        this.cleanupFn()
      }
    }
  }
}
</script>
