<template>
  <div
    ref="container"
    :class="className"
    class="relative"
    style="width: 100%; height: 100vh"
  />
</template>

<script>
// 圆点环绕效果
//  <Particles
//       :particle-count="600"
//       :particle-spread="13"
//       :speed="0.1"
//       :particle-colors="['#ffffff']"
//       :move-particles-on-hover="true"
//       :particle-hover-factor="1"
//       :alpha-particles="false"
//       :particle-base-size="60"
//       :size-randomness="1"
//       :camera-distance="20"
//       :disable-rotation="false"
//       class="w-full h-full"
//     />
export default {
  props: {
    particleCount: {
      type: Number,
      default: 500
    },
    particleSpread: {
      type: Number,
      default: 10
    },
    speed: {
      type: Number,
      default: 0.1
    },
    particleColors: {
      type: Array,
      default: () => ['#ffffff']
    },
    moveParticlesOnHover: {
      type: Boolean,
      default: true
    },
    particleHoverFactor: {
      type: Number,
      default: 1
    },
    alphaParticles: {
      type: Boolean,
      default: false
    },
    particleBaseSize: {
      type: Number,
      default: 100
    },
    sizeRandomness: {
      type: Number,
      default: 1
    },
    cameraDistance: {
      type: Number,
      default: 20
    },
    disableRotation: {
      type: Boolean,
      default: false
    },
    className: {
      type: String,
      default: ''
    }
  },
  data() {
    return {
      mouse: { x: 0, y: 0 },
      gl: null,
      program: null,
      animationFrameId: null,
      lastTime: 0,
      elapsed: 0,
      particles: {
        position: null,
        random: null,
        color: null
      },
      uniforms: {
        uTime: 0,
        uSpread: this.particleSpread,
        uBaseSize: this.particleBaseSize,
        uSizeRandomness: this.sizeRandomness,
        uAlphaParticles: this.alphaParticles ? 1 : 0,
        uMouse: [0, 0]
      },
      camera: {
        position: [0, 0, this.cameraDistance],
        matrix: null,
        projectionMatrix: null,
        viewMatrix: null
      },
      particlesRotation: {
        x: 0,
        y: 0,
        z: 0
      },
      particlesPosition: {
        x: 0,
        y: 0,
        z: 0
      }
    }
  },
  computed: {
    defaultColors() {
      return ['#ffffff', '#ffffff', '#ffffff']
    },
    palette() {
      return this.particleColors && this.particleColors.length > 0
        ? this.particleColors
        : this.defaultColors
    }
  },
  mounted() {
    this.initParticles()
  },
  beforeDestroy() {
    this.cleanup()
  },
  methods: {
    hexToRgb(hex) {
      hex = hex.replace(/^#/, '')
      if (hex.length === 3) {
        hex = hex
          .split('')
          .map((c) => c + c)
          .join('')
      }
      const int = parseInt(hex, 16)
      const r = ((int >> 16) & 255) / 255
      const g = ((int >> 8) & 255) / 255
      const b = (int & 255) / 255
      return [r, g, b]
    },

    createShader(gl, type, source) {
      const shader = gl.createShader(type)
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

    multiplyMatrices(a, b) {
      const result = new Array(16)
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          result[i * 4 + j] = 0
          for (let k = 0; k < 4; k++) {
            result[i * 4 + j] += a[i * 4 + k] * b[k * 4 + j]
          }
        }
      }
      return result
    },

    createPerspectiveMatrix(fov, aspect, near, far) {
      const f = 1.0 / Math.tan(fov / 2)
      const nf = 1 / (near - far)

      return new Float32Array([
        f / aspect,
        0,
        0,
        0,
        0,
        f,
        0,
        0,
        0,
        0,
        (far + near) * nf,
        -1,
        0,
        0,
        2 * far * near * nf,
        0
      ])
    },

    createLookAtMatrix(eye, target, up) {
      const zAxis = this.normalize([
        eye[0] - target[0],
        eye[1] - target[1],
        eye[2] - target[2]
      ])

      const xAxis = this.normalize(this.cross(up, zAxis))
      const yAxis = this.cross(zAxis, xAxis)

      return new Float32Array([
        xAxis[0],
        yAxis[0],
        zAxis[0],
        0,
        xAxis[1],
        yAxis[1],
        zAxis[1],
        0,
        xAxis[2],
        yAxis[2],
        zAxis[2],
        0,
        -this.dot(xAxis, eye),
        -this.dot(yAxis, eye),
        -this.dot(zAxis, eye),
        1
      ])
    },

    createTranslationMatrix(x, y, z) {
      return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1])
    },

    createRotationMatrix(x, y, z) {
      const cx = Math.cos(x)
      const sx = Math.sin(x)
      const cy = Math.cos(y)
      const sy = Math.sin(y)
      const cz = Math.cos(z)
      const sz = Math.sin(z)

      return new Float32Array([
        cy * cz,
        sx * sy * cz - cx * sz,
        cx * sy * cz + sx * sz,
        0,
        cy * sz,
        sx * sy * sz + cx * cz,
        cx * sy * sz - sx * cz,
        0,
        -sy,
        sx * cy,
        cx * cy,
        0,
        0,
        0,
        0,
        1
      ])
    },

    normalize(v) {
      const length = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
      if (length === 0) return [0, 0, 0]
      return [v[0] / length, v[1] / length, v[2] / length]
    },

    cross(a, b) {
      return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0]
      ]
    },

    dot(a, b) {
      return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
    },

    updateCameraMatrices() {
      const aspect = this.gl.canvas.width / this.gl.canvas.height
      this.camera.projectionMatrix = this.createPerspectiveMatrix(
        Math.PI / 10, // 角度设置
        aspect,
        0.1,
        1000
      )

      this.camera.viewMatrix = this.createLookAtMatrix(
        this.camera.position,
        [0, 0, 0],
        [0, 1, 0]
      )
    },

    handleMouseMove(e) {
      const container = this.$refs.container
      if (!container) return

      const rect = container.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1)
      this.mouse = { x, y }
    },

    initParticles() {
      const container = this.$refs.container
      if (!container) return

      // Create canvas and get WebGL context
      const canvas = document.createElement('canvas')
      container.appendChild(canvas)

      this.gl =
        canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
      if (!this.gl) {
        console.error('WebGL not supported')
        return
      }

      // Set canvas styles
      canvas.style.width = '100%'
      canvas.style.height = '100%'
      canvas.style.display = 'block'
      canvas.style.position = 'absolute'
      canvas.style.top = '0'
      canvas.style.left = '0'

      // Set clear color
      this.gl.clearColor(0, 0, 0, 0)
      this.gl.enable(this.gl.BLEND)
      this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA)

      // Create shaders
      const vertexShaderSource = `
        attribute vec3 position;
        attribute vec4 random;
        attribute vec3 color;
        
        uniform mat4 modelMatrix;
        uniform mat4 viewMatrix;
        uniform mat4 projectionMatrix;
        uniform float uTime;
        uniform float uSpread;
        uniform float uBaseSize;
        uniform float uSizeRandomness;
        uniform vec2 uMouse;
        
        varying vec4 vRandom;
        varying vec3 vColor;
        
        void main() {
          vRandom = random;
          vColor = color;
          
          vec3 pos = position * uSpread;
          pos.z *= 10.0;
          
          vec4 mPos = modelMatrix * vec4(pos, 1.0);
          float t = uTime;
          mPos.x += sin(t * random.z + 6.28 * random.w) * mix(0.1, 1.5, random.x);
          mPos.y += sin(t * random.y + 6.28 * random.x) * mix(0.1, 1.5, random.w);
          mPos.z += sin(t * random.w + 6.28 * random.y) * mix(0.1, 1.5, random.z);
          
          // Mouse interaction - particles move in the opposite direction of mouse position
          mPos.x -= uMouse.x * 4.0;
          mPos.y -= uMouse.y * 4.0;
          
          vec4 mvPos = viewMatrix * mPos;
          gl_PointSize = (uBaseSize * (1.0 + uSizeRandomness * (random.x - 0.5))) / length(mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `

      const fragmentShaderSource = `
        precision highp float;
        
        uniform float uTime;
        uniform float uAlphaParticles;
        varying vec4 vRandom;
        varying vec3 vColor;
        
        void main() {
          vec2 uv = gl_PointCoord.xy;
          float d = length(uv - vec2(0.5));
          
          if(uAlphaParticles < 0.5) {
            if(d > 0.5) {
              discard;
            }
            gl_FragColor = vec4(vColor + 0.2 * sin(uv.yxx + uTime + vRandom.y * 6.28), 1.0);
          } else {
            float circle = smoothstep(0.5, 0.4, d) * 0.8;
            gl_FragColor = vec4(vColor + 0.2 * sin(uv.yxx + uTime + vRandom.y * 6.28), circle);
          }
        }
      `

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

      this.program = this.createProgram(this.gl, vertexShader, fragmentShader)
      if (!this.program) {
        console.error('Failed to create program')
        return
      }

      // Set up resize handler
      const resize = () => {
        if (!container || !this.gl) return

        const parentWidth =
          container.parentElement?.offsetWidth ||
          container.offsetWidth ||
          window.innerWidth
        const parentHeight =
          container.parentElement?.offsetHeight ||
          container.offsetHeight ||
          window.innerHeight

        const width = Math.max(parentWidth, 300)
        const height = Math.max(parentHeight, 300)

        canvas.width = width
        canvas.height = height
        this.gl.viewport(0, 0, width, height)

        this.updateCameraMatrices()
      }

      // 移除窗口大小变化监听器
      // window.addEventListener('resize', resize, false)
      resize()

      // Set up mouse move handler
      if (this.moveParticlesOnHover) {
        container.addEventListener('mousemove', this.handleMouseMove)
      }

      // Create particle data
      const count = this.particleCount
      const positions = new Float32Array(count * 3)
      const randoms = new Float32Array(count * 4)
      const colors = new Float32Array(count * 3)

      for (let i = 0; i < count; i++) {
        let x, y, z, len
        do {
          x = Math.random() * 2 - 1
          y = Math.random() * 2 - 1
          z = Math.random() * 2 - 1
          len = x * x + y * y + z * z
        } while (len > 1 || len === 0)

        const r = Math.cbrt(Math.random())
        positions.set([x * r, y * r, z * r], i * 3)
        randoms.set(
          [Math.random(), Math.random(), Math.random(), Math.random()],
          i * 4
        )

        const col = this.hexToRgb(
          this.palette[Math.floor(Math.random() * this.palette.length)]
        )
        colors.set(col, i * 3)
      }

      this.particles.position = positions
      this.particles.random = randoms
      this.particles.color = colors

      // Initialize camera
      this.updateCameraMatrices()

      // Start animation
      this.lastTime = performance.now()
      this.elapsed = 0
      this.animate()
    },

    animate() {
      this.animationFrameId = requestAnimationFrame(this.animate)

      const now = performance.now()
      const delta = now - this.lastTime
      this.lastTime = now
      this.elapsed += delta * this.speed

      // Update uniforms
      this.uniforms.uTime = this.elapsed * 0.001

      // Update mouse uniform
      if (this.moveParticlesOnHover) {
        this.uniforms.uMouse[0] = this.mouse.x
        this.uniforms.uMouse[1] = this.mouse.y
      } else {
        this.uniforms.uMouse[0] = 0
        this.uniforms.uMouse[1] = 0
      }

      // Update particle position based on mouse
      if (this.moveParticlesOnHover) {
        this.particlesPosition.x = -this.mouse.x * this.particleHoverFactor
        this.particlesPosition.y = -this.mouse.y * this.particleHoverFactor
      } else {
        this.particlesPosition.x = 0
        this.particlesPosition.y = 0
      }

      // Update particle rotation
      if (!this.disableRotation) {
        this.particlesRotation.x = Math.sin(this.elapsed * 0.0002) * 0.1
        this.particlesRotation.y = Math.cos(this.elapsed * 0.0005) * 0.15
        this.particlesRotation.z += 0.01 * this.speed
      }

      // Render
      this.render()
    },

    render() {
      if (!this.gl || !this.program) return

      // Clear
      this.gl.clear(this.gl.COLOR_BUFFER_BIT)

      // Use program
      this.gl.useProgram(this.program)

      // Create model matrix
      const translationMatrix = this.createTranslationMatrix(
        this.particlesPosition.x,
        this.particlesPosition.y,
        this.particlesPosition.z
      )

      const rotationMatrix = this.createRotationMatrix(
        this.particlesRotation.x,
        this.particlesRotation.y,
        this.particlesRotation.z
      )

      const modelMatrix = this.multiplyMatrices(
        translationMatrix,
        rotationMatrix
      )

      // Set uniforms
      const modelMatrixLocation = this.gl.getUniformLocation(
        this.program,
        'modelMatrix'
      )
      const viewMatrixLocation = this.gl.getUniformLocation(
        this.program,
        'viewMatrix'
      )
      const projectionMatrixLocation = this.gl.getUniformLocation(
        this.program,
        'projectionMatrix'
      )
      const timeLocation = this.gl.getUniformLocation(this.program, 'uTime')
      const spreadLocation = this.gl.getUniformLocation(this.program, 'uSpread')
      const baseSizeLocation = this.gl.getUniformLocation(
        this.program,
        'uBaseSize'
      )
      const sizeRandomnessLocation = this.gl.getUniformLocation(
        this.program,
        'uSizeRandomness'
      )
      const alphaParticlesLocation = this.gl.getUniformLocation(
        this.program,
        'uAlphaParticles'
      )
      const mouseLocation = this.gl.getUniformLocation(this.program, 'uMouse')

      this.gl.uniformMatrix4fv(modelMatrixLocation, false, modelMatrix)
      this.gl.uniformMatrix4fv(
        viewMatrixLocation,
        false,
        this.camera.viewMatrix
      )
      this.gl.uniformMatrix4fv(
        projectionMatrixLocation,
        false,
        this.camera.projectionMatrix
      )
      this.gl.uniform1f(timeLocation, this.uniforms.uTime)
      this.gl.uniform1f(spreadLocation, this.uniforms.uSpread)
      this.gl.uniform1f(baseSizeLocation, this.uniforms.uBaseSize)
      this.gl.uniform1f(sizeRandomnessLocation, this.uniforms.uSizeRandomness)
      this.gl.uniform1f(alphaParticlesLocation, this.uniforms.uAlphaParticles)
      this.gl.uniform2fv(mouseLocation, this.uniforms.uMouse)

      // Set attributes
      const positionLocation = this.gl.getAttribLocation(
        this.program,
        'position'
      )
      const randomLocation = this.gl.getAttribLocation(this.program, 'random')
      const colorLocation = this.gl.getAttribLocation(this.program, 'color')

      // Create and bind position buffer
      const positionBuffer = this.gl.createBuffer()
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, positionBuffer)
      this.gl.bufferData(
        this.gl.ARRAY_BUFFER,
        this.particles.position,
        this.gl.STATIC_DRAW
      )
      this.gl.enableVertexAttribArray(positionLocation)
      this.gl.vertexAttribPointer(
        positionLocation,
        3,
        this.gl.FLOAT,
        false,
        0,
        0
      )

      // Create and bind random buffer
      const randomBuffer = this.gl.createBuffer()
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, randomBuffer)
      this.gl.bufferData(
        this.gl.ARRAY_BUFFER,
        this.particles.random,
        this.gl.STATIC_DRAW
      )
      this.gl.enableVertexAttribArray(randomLocation)
      this.gl.vertexAttribPointer(randomLocation, 4, this.gl.FLOAT, false, 0, 0)

      // Create and bind color buffer
      const colorBuffer = this.gl.createBuffer()
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, colorBuffer)
      this.gl.bufferData(
        this.gl.ARRAY_BUFFER,
        this.particles.color,
        this.gl.STATIC_DRAW
      )
      this.gl.enableVertexAttribArray(colorLocation)
      this.gl.vertexAttribPointer(colorLocation, 3, this.gl.FLOAT, false, 0, 0)

      // Draw particles
      this.gl.drawArrays(this.gl.POINTS, 0, this.particleCount)
    },

    cleanup() {
      if (this.animationFrameId) {
        cancelAnimationFrame(this.animationFrameId)
        this.animationFrameId = null
      }

      const container = this.$refs.container
      if (container && this.gl) {
        const canvas = this.gl.canvas
        if (canvas && canvas.parentNode === container) {
          container.removeChild(canvas)
        }
      }

      this.gl = null
      this.program = null
    }
  }
}
</script>

<style scoped>
.relative {
  background: #000;
}
div {
  position: absolute !important;
  top: 0 !important;
  left: 0 !important;
  width: 100% !important;
  height: 100% !important;
  pointer-events: auto !important;
}

canvas {
  position: absolute !important;
  top: 0 !important;
  left: 0 !important;
  width: 100% !important;
  height: 100% !important;
  pointer-events: auto !important;
}
</style>
