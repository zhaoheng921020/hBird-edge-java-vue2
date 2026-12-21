<template>
  <div
    ref="containerRef"
    :class="['w-full h-full relative overflow-hidden', className]"
    style="width: 100%; height: 100vh"
  />
</template>

<script>
// 两个变色光弧
//  <ColorBends
//       :colors="['#ff5c7a', '#8a5cff', '#00ffd1']"
//       :rotation="0"
//       :speed="0.2"
//       :scale="1"
//       :frequency="1"
//       :warpStrength="1"
//       :mouseInfluence="1"
//       :parallax="0.5"
//       :noise="0"
//       transparent
//     />
// pnpm add three
import * as THREE from 'three'

const MAX_COLORS = 8

const frag = `
#define MAX_COLORS ${MAX_COLORS}
uniform vec2 uCanvas;
uniform float uTime;
uniform float uSpeed;
uniform vec2 uRot;
uniform int uColorCount;
uniform vec3 uColors[MAX_COLORS];
uniform int uTransparent;
uniform float uScale;
uniform float uFrequency;
uniform float uWarpStrength;
uniform vec2 uPointer; // in NDC [-1,1]
uniform float uMouseInfluence;
uniform float uParallax;
uniform float uNoise;
varying vec2 vUv;

void main() {
  float t = uTime * uSpeed;
  vec2 p = vUv * 2.0 - 1.0;
  p += uPointer * uParallax * 0.1;
  vec2 rp = vec2(p.x * uRot.x - p.y * uRot.y, p.x * uRot.y + p.y * uRot.x);
  vec2 q = vec2(rp.x * (uCanvas.x / uCanvas.y), rp.y);
  q /= max(uScale, 0.0001);
  q /= 0.5 + 0.2 * dot(q, q);
  q += 0.2 * cos(t) - 7.56;
  vec2 toward = (uPointer - rp);
  q += toward * uMouseInfluence * 0.2;

  vec3 col = vec3(0.0);
  float a = 1.0;

  if (uColorCount > 0) {
    vec2 s = q;
    vec3 sumCol = vec3(0.0);
    float cover = 0.0;
    for (int i = 0; i < MAX_COLORS; ++i) {
      if (i >= uColorCount) break;
      s -= 0.01;
      vec2 r = sin(1.5 * (s.yx * uFrequency) + 2.0 * cos(s * uFrequency));
      float m0 = length(r + sin(5.0 * r.y * uFrequency - 3.0 * t + float(i)) / 4.0);
      float kBelow = clamp(uWarpStrength, 0.0, 1.0);
      float kMix = pow(kBelow, 0.3);
      float gain = 1.0 + max(uWarpStrength - 1.0, 0.0);
      vec2 disp = (r - s) * kBelow;
      vec2 warped = s + disp * gain;
      float m1 = length(warped + sin(5.0 * warped.y * uFrequency - 3.0 * t + float(i)) / 4.0);
      float m = mix(m0, m1, kMix);
      float w = 1.0 - exp(-6.0 / exp(6.0 * m));
      sumCol += uColors[i] * w;
      cover = max(cover, w);
    }
    col = clamp(sumCol, 0.0, 1.0);
    a = uTransparent > 0 ? cover : 1.0;
  } else {
    vec2 s = q;
    for (int k = 0; k < 3; ++k) {
      s -= 0.01;
      vec2 r = sin(1.5 * (s.yx * uFrequency) + 2.0 * cos(s * uFrequency));
      float m0 = length(r + sin(5.0 * r.y * uFrequency - 3.0 * t + float(k)) / 4.0);
      float kBelow = clamp(uWarpStrength, 0.0, 1.0);
      float kMix = pow(kBelow, 0.3);
      float gain = 1.0 + max(uWarpStrength - 1.0, 0.0);
      vec2 disp = (r - s) * kBelow;
      vec2 warped = s + disp * gain;
      float m1 = length(warped + sin(5.0 * warped.y * uFrequency - 3.0 * t + float(k)) / 4.0);
      float m = mix(m0, m1, kMix);
      col[k] = 1.0 - exp(-6.0 / exp(6.0 * m));
    }
    a = uTransparent > 0 ? max(max(col.r, col.g), col.b) : 1.0;
  }

  if (uNoise > 0.0001) {
    float n = fract(sin(dot(gl_FragCoord.xy + vec2(uTime), vec2(12.9898, 78.233))) * 43758.5453123);
    col += (n - 0.5) * uNoise;
    col = clamp(col, 0.0, 1.0);
  }

  vec3 rgb = (uTransparent > 0) ? col * a : col;
  gl_FragColor = vec4(rgb, a);
}
`

const vert = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}
`

export default {
  props: {
    className: {
      type: String,
      default: ''
    },
    customStyle: {
      type: Object,
      default: () => ({})
    },
    rotation: {
      type: Number,
      default: 45
    },
    speed: {
      type: Number,
      default: 0.2
    },
    colors: {
      type: Array,
      default: () => []
    },
    transparent: {
      type: Boolean,
      default: true
    },
    autoRotate: {
      type: Number,
      default: 0
    },
    scale: {
      type: Number,
      default: 1
    },
    frequency: {
      type: Number,
      default: 1
    },
    warpStrength: {
      type: Number,
      default: 1
    },
    mouseInfluence: {
      type: Number,
      default: 1
    },
    parallax: {
      type: Number,
      default: 0.5
    },
    noise: {
      type: Number,
      default: 0.1
    }
  },
  data() {
    return {
      rendererRef: null,
      rafRef: null,
      materialRef: null,
      resizeObserverRef: null,
      rotationRef: this.rotation,
      autoRotateRef: this.autoRotate,
      pointerTargetRef: new THREE.Vector2(0, 0),
      pointerCurrentRef: new THREE.Vector2(0, 0),
      pointerSmoothRef: 8,
      cleanup: null
    }
  },
  watch: {
    rotation: {
      handler(newVal) {
        this.rotationRef = newVal
      }
    },
    autoRotate: {
      handler(newVal) {
        this.autoRotateRef = newVal
      }
    },
    speed: {
      handler(newVal) {
        if (this.materialRef) {
          this.materialRef.uniforms.uSpeed.value = newVal
        }
      }
    },
    scale: {
      handler(newVal) {
        if (this.materialRef) {
          this.materialRef.uniforms.uScale.value = newVal
        }
      }
    },
    frequency: {
      handler(newVal) {
        if (this.materialRef) {
          this.materialRef.uniforms.uFrequency.value = newVal
        }
      }
    },
    warpStrength: {
      handler(newVal) {
        if (this.materialRef) {
          this.materialRef.uniforms.uWarpStrength.value = newVal
        }
      }
    },
    mouseInfluence: {
      handler(newVal) {
        if (this.materialRef) {
          this.materialRef.uniforms.uMouseInfluence.value = newVal
        }
      }
    },
    parallax: {
      handler(newVal) {
        if (this.materialRef) {
          this.materialRef.uniforms.uParallax.value = newVal
        }
      }
    },
    noise: {
      handler(newVal) {
        if (this.materialRef) {
          this.materialRef.uniforms.uNoise.value = newVal
        }
      }
    },
    colors: {
      handler(newColors) {
        if (!this.materialRef) return

        const toVec3 = (hex) => {
          const h = hex.replace('#', '').trim()
          const v =
            h.length === 3
              ? [
                parseInt(h[0] + h[0], 16),
                parseInt(h[1] + h[1], 16),
                parseInt(h[2] + h[2], 16)
              ]
              : [
                parseInt(h.slice(0, 2), 16),
                parseInt(h.slice(2, 4), 16),
                parseInt(h.slice(4, 6), 16)
              ]
          return new THREE.Vector3(v[0] / 255, v[1] / 255, v[2] / 255)
        }

        const arr = (newColors || [])
          .filter(Boolean)
          .slice(0, MAX_COLORS)
          .map(toVec3)
        for (let i = 0; i < MAX_COLORS; i++) {
          const vec = this.materialRef.uniforms.uColors.value[i]
          if (i < arr.length) vec.copy(arr[i])
          else vec.set(0, 0, 0)
        }
        this.materialRef.uniforms.uColorCount.value = arr.length
      },
      deep: true
    },
    transparent: {
      handler(newVal) {
        if (this.materialRef) {
          this.materialRef.uniforms.uTransparent.value = newVal ? 1 : 0
        }
        if (this.rendererRef) {
          this.rendererRef.setClearColor(0x000000, newVal ? 0 : 1)
        }
      }
    }
  },
  mounted() {
    this.setup()
  },
  beforeDestroy() {
    if (this.cleanup) {
      this.cleanup()
    }
  },
  methods: {
    setup() {
      const container = this.$refs.containerRef
      const scene = new THREE.Scene()
      const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

      const geometry = new THREE.PlaneGeometry(2, 2)
      const uColorsArray = Array.from(
        { length: MAX_COLORS },
        () => new THREE.Vector3(0, 0, 0)
      )

      const material = new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: {
          uCanvas: { value: new THREE.Vector2(1, 1) },
          uTime: { value: 0 },
          uSpeed: { value: this.speed },
          uRot: { value: new THREE.Vector2(1, 0) },
          uColorCount: { value: 0 },
          uColors: { value: uColorsArray },
          uTransparent: { value: this.transparent ? 1 : 0 },
          uScale: { value: this.scale },
          uFrequency: { value: this.frequency },
          uWarpStrength: { value: this.warpStrength },
          uPointer: { value: new THREE.Vector2(0, 0) },
          uMouseInfluence: { value: this.mouseInfluence },
          uParallax: { value: this.parallax },
          uNoise: { value: this.noise }
        },
        premultipliedAlpha: true,
        transparent: true
      })
      this.materialRef = material

      const mesh = new THREE.Mesh(geometry, material)
      scene.add(mesh)

      const renderer = new THREE.WebGLRenderer({
        antialias: false,
        powerPreference: 'high-performance',
        alpha: true
      })
      this.rendererRef = renderer
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
      renderer.setClearColor(0x000000, this.transparent ? 0 : 1)
      renderer.domElement.style.width = '100%'
      renderer.domElement.style.height = '100%'
      renderer.domElement.style.display = 'block'
      container.appendChild(renderer.domElement)

      const clock = new THREE.Clock()

      const handleResize = () => {
        const w = container.clientWidth || 1
        const h = container.clientHeight || 1
        renderer.setSize(w, h, false)
        material.uniforms.uCanvas.value.set(w, h)
      }

      handleResize()

      if ('ResizeObserver' in window) {
        const ro = new ResizeObserver(handleResize)
        ro.observe(container)
        this.resizeObserverRef = ro
      } else {
        window.addEventListener('resize', handleResize)
      }

      const loop = () => {
        const dt = clock.getDelta()
        const elapsed = clock.elapsedTime
        material.uniforms.uTime.value = elapsed

        const deg = (this.rotationRef % 360) + this.autoRotateRef * elapsed
        const rad = (deg * Math.PI) / 180
        const c = Math.cos(rad)
        const s = Math.sin(rad)
        material.uniforms.uRot.value.set(c, s)

        const cur = this.pointerCurrentRef
        const tgt = this.pointerTargetRef
        const amt = Math.min(1, dt * this.pointerSmoothRef)
        cur.lerp(tgt, amt)
        material.uniforms.uPointer.value.copy(cur)
        renderer.render(scene, camera)
        this.rafRef = requestAnimationFrame(loop)
      }
      this.rafRef = requestAnimationFrame(loop)

      const handlePointerMove = (e) => {
        const rect = container.getBoundingClientRect()
        const x = ((e.clientX - rect.left) / rect.width) * 2 - 1
        const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1)
        this.pointerTargetRef.set(x, y)
      }

      container.addEventListener('pointermove', handlePointerMove)

      this.cleanup = () => {
        if (this.rafRef !== null) cancelAnimationFrame(this.rafRef)
        if (this.resizeObserverRef) this.resizeObserverRef.disconnect()
        else window.removeEventListener('resize', handleResize)
        container.removeEventListener('pointermove', handlePointerMove)
        geometry.dispose()
        material.dispose()
        renderer.dispose()
        if (
          renderer.domElement &&
          renderer.domElement.parentElement === container
        ) {
          container.removeChild(renderer.domElement)
        }
      }
    }
  }
}
</script>
