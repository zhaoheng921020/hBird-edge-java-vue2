<template>
  <!-- 多边形区域 ROI：绘制交互与图层渲染封装在本组件，渲染到父组件的共享 canvas 上 -->
  <div class="control-item">
    <span>绘制区域: </span>

    <button
      :disabled="disabled"
      class="icon-btn"
      :class="{ active: isDrawMode }"
      @click="handleStartClick"
    >
      <svg viewBox="0 0 24 24" width="20" height="20">
        <rect
          x="4"
          y="4"
          width="16"
          height="16"
          fill="none"
          stroke="#fff"
          stroke-width="2"
        />
      </svg>
    </button>

    <el-button
      v-if="draftList.length > 0"
      type="danger"
      icon="el-icon-delete"
      circle
      size="mini"
      @click="handleClearDraft"
    ></el-button>
    <!-- 删除已保存的区域（status=1 预存草稿，紫色虚线渲染），确认与接口调用由父组件处理 -->
    <el-button
      v-if="presetRoiList.length > 0 && draftList.length === 0"
      type="danger"
      icon="el-icon-delete"
      circle
      plain
      size="mini"
      title="删除已保存的区域（预存草稿）"
      @click="$emit('delete-preset')"
    ></el-button>
  </div>
</template>

<script>
import {
  collinearOverlap,
  drawPolygon,
  normalizePoints,
  segmentsIntersect
} from '../utils/roiDrawing'

// 点击起始点闭合区域的判定容差（canvas 像素距离）
const CLOSE_TOLERANCE = 10

// 两点是否重合（自相交校验用）
const samePt = (p, q) =>
  Math.abs(p.x - q.x) < 1e-6 && Math.abs(p.y - q.y) < 1e-6

/**
 * 多边形区域 ROI 组件
 *
 * 与父组件（VideoAlgorithm）的协作约定：
 * 1. 共享单 canvas：父组件 redrawAll 依次调用各 ROI 组件的 draw(ctx, env) 渲染各自图层，
 *    env = { canvasW, canvasH, anyDrawing, ctx }（画布尺寸与绘制互斥状态由父组件统一提供）
 * 2. 事件路由：canvas 原始事件由父组件转发给当前激活的 ROI 组件
 *    （handleCanvasClick / handleCanvasMouseMove / handleCanvasContextMenu）
 * 3. 绘制互斥：开始绘制时 emit('state-change', true)，父组件负责退出其它 ROI 的绘制模式；
 *    结束/取消时 emit('state-change', false)
 * 4. 草稿数据：draftList 由本组件持有，每次变更 emit('draft-change', list)
 *    同步给父组件（用于保存配置/预存草稿重建）
 *
 * 绘制方式：左键依次落点（点数不限），贪吃蛇规则禁止线段与已有边相交；
 * 已有 3 个及以上点位后点击起始点闭合为不规则区域；右键清空取消
 *
 * 新增 ROI 类型时参照本组件实现同样的接口，并在父组件模板中注册即可
 */
export default {
  name: 'BoxRoi',
  props: {
    // firstLoad 时禁用绘制
    disabled: {
      type: Boolean,
      default: false
    },
    // status=0 配置的 roiList（蓝色实线渲染，固定不变）
    defaultRoiList: {
      type: Array,
      default: () => []
    },
    // status=1 预存草稿的 roiList（紫色虚线渲染）
    presetRoiList: {
      type: Array,
      default: () => []
    },
    // 父组件统一重绘方法（共享 canvas 由父组件重绘）
    redrawFn: {
      type: Function,
      required: true
    }
  },
  data() {
    return {
      // 是否处于区域绘制模式
      isDrawMode: false,
      // 正在绘制的临时点位（点击起始点闭合完成，点数不限）
      currentPoints: [],
      // 本次新绘制的草稿（绿色虚线渲染，保存时单对象覆盖）
      draftList: []
    }
  },
  methods: {
    // ===== 父组件调用接口 =====

    // 渲染本组件全部图层：蓝色默认 ROI → 紫色预存 → 绿色草稿 → 临时绘制
    draw(ctx, env) {
      // status=0 实线（算法正在使用的区域）始终显示
      this.defaultRoiList.forEach((item) => {
        const points = normalizePoints(item.points, env.canvasW, env.canvasH)
        drawPolygon(ctx, points, false, '#00aaff')
      })

      // status=1 虚线（预存区域）：绘制过程中保持显示，结束后隐藏、由新的草稿替代
      if (env.anyDrawing || !this.draftList.length) {
        this.presetRoiList.forEach((item) => {
          const points = normalizePoints(item.points, env.canvasW, env.canvasH)
          drawPolygon(ctx, points, false, '#ff00ff', true)
        })
      }

      // 本次新绘制的草稿：任一 ROI 绘制中时隐藏
      if (!env.anyDrawing) {
        this.draftList.forEach((item) =>
          drawPolygon(ctx, item.points, false, '#44ff44', true)
        )
      }

      // 正在绘制的临时区域
      if (this.currentPoints.length > 0) {
        drawPolygon(ctx, this.currentPoints, true)
      }
    },

    // canvas 点击：依次记录点位（点数不限，贪吃蛇规则禁止线段自交），
    // 已有 3 个及以上点位后点击起始点附近，闭合为不规则区域
    handleCanvasClick({ x, y }) {
      if (!this.isDrawMode) return
      const click = { x, y }
      if (this.currentPoints.length >= 3 && this.isNearFirstPoint(x, y)) {
        // 闭合线段（末点→起始点）同样不能与已有边相交
        const last = this.currentPoints[this.currentPoints.length - 1]
        if (!this.isValidSegment(last, this.currentPoints[0], true)) {
          this.$message?.warning('闭合线段与已有边相交，无法在此闭合')
          return
        }
        this.finishPolygonDraw()
        this.redrawFn()
        return
      }
      const last = this.currentPoints[this.currentPoints.length - 1]
      if (last && !this.isValidSegment(last, click)) {
        this.$message?.warning('线段不能与已有边相交或重复落点')
        return
      }
      this.currentPoints.push(click)
      this.redrawFn()
    },

    // canvas 鼠标移动：绘制中实时预览临时区域；
    // 预览线段与已有边相交时不画预览，提示该位置不可落点；
    // 已有 3 个及以上点位且悬停在起始点附近时，预览首尾闭合状态
    handleCanvasMouseMove({ x, y }, env) {
      if (!this.isDrawMode || this.currentPoints.length === 0) return
      this.redrawFn()
      const last = this.currentPoints[this.currentPoints.length - 1]
      if (last && !this.isValidSegment(last, { x, y })) return
      const points = [...this.currentPoints, { x, y }]
      if (this.currentPoints.length >= 3 && this.isNearFirstPoint(x, y)) {
        // 追加起始点画出首尾闭合线段，提示再点击即完成
        points.push(points[0])
      }
      drawPolygon(env.ctx, points, true)
    },

    // canvas 右键：清空草稿并取消本次绘制
    handleCanvasContextMenu() {
      if (!this.isDrawMode) return
      this.setDraft([])
      this.currentPoints = []
      this.exitDrawMode()
      this.redrawFn()
      this.$message?.info('已清空绘制的区域')
    },

    // 退出绘制模式（保留草稿）
    exitDrawMode() {
      this.currentPoints = []
      if (this.isDrawMode) {
        this.isDrawMode = false
        this.$emit('state-change', false)
      }
    },

    // 清空草稿（父组件重置时调用）
    clearDraft() {
      this.setDraft([])
    },

    // ===== 内部方法 =====

    // 更新草稿并同步给父组件
    setDraft(list) {
      this.draftList = list
      this.$emit('draft-change', list)
    },

    // 判断点位是否与起始点重合（距离在容差内视为可闭合）
    isNearFirstPoint(x, y) {
      const first = this.currentPoints[0]
      if (!first) return false
      return Math.hypot(x - first.x, y - first.y) <= CLOSE_TOLERANCE
    },

    // 新增线段 a→b 是否合法（贪吃蛇规则：不能撞已有边，不能落在已有顶点上）；
    // isClosing=true 为闭合线段（b 即起始点），允许与首/尾相邻边在共享点接触
    isValidSegment(a, b, isClosing = false) {
      const pts = this.currentPoints
      // 新点与已有顶点重合会导致退化图形（闭合时 b 即起始点除外）
      if (!isClosing && pts.some((p) => samePt(p, b))) return false
      for (let i = 0; i < pts.length - 1; i++) {
        const c = pts[i]
        const d = pts[i + 1]
        // 与新线段共享端点的相邻边：仅允许在共享点接触，共线往回画仍非法
        if (
          samePt(c, a) ||
          samePt(d, a) ||
          (isClosing && (samePt(c, b) || samePt(d, b)))
        ) {
          if (collinearOverlap(a, b, c, d)) return false
          continue
        }
        if (segmentsIntersect(a, b, c, d)) return false
      }
      return true
    },

    // 开启绘制模式
    handleStartClick() {
      this.isDrawMode = true
      this.currentPoints = []
      // 通知父组件进入绘制状态（父组件会退出其它 ROI 的绘制模式）
      this.$emit('state-change', true)
      this.redrawFn()
    },

    // 完成区域绘制（草稿保持像素坐标用于渲染，保存时由父组件转 0~1000 整数传参）
    finishPolygonDraw() {
      const pxPoints = this.currentPoints.map((p) => ({
        x: +p.x.toFixed(3),
        y: +p.y.toFixed(3)
      }))
      this.setDraft([{ points: pxPoints }])
      this.exitDrawMode()
    },

    // 清空按钮：清空本次绘制的草稿
    handleClearDraft() {
      this.setDraft([])
      this.exitDrawMode()
      this.redrawFn()
      this.$message?.info('已清空绘制的区域')
    }
  }
}
</script>

<style scoped lang="scss">
.control-item {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #fff;
  font-size: 14px;
  margin-top: 20px;
}

.icon-btn {
  background: transparent;
  border: 1px solid #666;
  border-radius: 3px;
  cursor: pointer;
  padding: 2px 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    border-color 0.2s,
    opacity 0.2s;

  &:hover {
    border-color: #999;
  }

  &.active {
    border-color: #4a90d9;
    opacity: 0.8;
  }

  &.disabled,
  &:disabled {
    border-color: #444;
    cursor: not-allowed;
    opacity: 0.4;
    pointer-events: none;

    svg {
      opacity: 0.4;
    }
  }
}
</style>
