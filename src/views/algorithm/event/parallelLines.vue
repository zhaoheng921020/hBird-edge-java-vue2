<template>
  <!-- 平行线 ROI：绘制交互与图层渲染封装在本组件，渲染到父组件的共享 canvas 上 -->
  <div class="control-item">
    <span>绘制平行线ROI:</span>
    <button
      :disabled="disabled"
      class="icon-btn"
      :class="{ active: isDrawMode }"
      title="点击两个点位，自动生成一组贯穿画面的平行线和方向箭头；绘制中右键取消"
      @click="handleStartClick"
    >
      <svg viewBox="0 0 24 24" width="20" height="20">
        <line
          x1="9"
          y1="3"
          x2="9"
          y2="21"
          stroke="#fff"
          stroke-width="2"
        />
        <line
          x1="15"
          y1="3"
          x2="15"
          y2="21"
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
      title="清空本次绘制的平行线"
      @click="handleClearDraft"
    ></el-button>
    <!-- 删除已保存的平行线（status=1 预存草稿，虚线渲染），确认与接口调用由父组件处理 -->
    <el-button
      v-if="presetParallelLineList.length > 0 && draftList.length === 0"
      type="danger"
      icon="el-icon-delete"
      circle
      plain
      size="mini"
      title="删除已保存的平行线（预存草稿）"
      @click="$emit('delete-preset')"
    ></el-button>
  </div>
</template>

<script>
import {
  drawPoint,
  drawParallelGroup,
  normalizePoints
} from '../utils/roiDrawing'

/**
 * 平行线 ROI 组件（两个点位 → 一组贯穿画面的平行线 + 方向箭头）
 * 与父组件（VideoAlgorithm）的协作约定见 event/box.vue 头部注释：
 * 共享 canvas 渲染 draw(ctx, env) / 事件路由 / 绘制互斥 state-change / 草稿同步 draft-change
 */
export default {
  name: 'ParallelLinesRoi',
  props: {
    // firstLoad 时禁用绘制
    disabled: {
      type: Boolean,
      default: false
    },
    // status=0 配置的 line 坐标（实线渲染，算法正在使用）
    defaultParallelLineList: {
      type: Array,
      default: () => []
    },
    // status=1 预存草稿的平行线组（虚线渲染）
    presetParallelLineList: {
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
      // 是否处于平行线绘制模式
      isDrawMode: false,
      // 正在绘制的两个点位（start=第1点/1区，end=第2点/2区）
      currentPoints: [],
      // 本次新绘制的平行线组草稿
      draftList: []
    }
  },
  methods: {
    // ===== 父组件调用接口 =====

    // 渲染本组件全部图层：实线默认组 → 虚线预存组 → 本次草稿 → 临时点位
    draw(ctx, env) {
      // status=0 实线（算法正在使用的平行线）始终显示
      this.defaultParallelLineList.forEach((item) =>
        drawParallelGroup(
          ctx,
          normalizePoints(item.points, env.canvasW, env.canvasH),
          env.canvasW,
          env.canvasH
        )
      )

      // status=1 虚线（预存组）：绘制过程中保持显示，结束后隐藏、由新草稿替代
      if (env.anyDrawing || !this.draftList.length) {
        this.presetParallelLineList.forEach((item) =>
          drawParallelGroup(
            ctx,
            normalizePoints(item.points, env.canvasW, env.canvasH),
            env.canvasW,
            env.canvasH,
            false,
            true
          )
        )
      }

      // 本次新绘制的草稿：任一 ROI 绘制中时隐藏
      // 草稿 points 为画布像素坐标（finishParallelDraw 存入），直接渲染，不走 normalizePoints
      if (!env.anyDrawing) {
        this.draftList.forEach((item) =>
          drawParallelGroup(ctx, item.points, env.canvasW, env.canvasH)
        )
      }

      // 绘制中：标记已点下的第一个点位
      if (this.currentPoints.length > 0) {
        const first = this.currentPoints[0]
        drawPoint(ctx, first.x, first.y)
      }
    },

    // canvas 点击：点满两个点位后自动生成平行线
    handleCanvasClick({ x, y }) {
      if (!this.isDrawMode || this.currentPoints.length >= 2) return
      this.currentPoints.push({ x, y })
      if (this.currentPoints.length === 2) {
        this.finishParallelDraw()
      } else {
        this.redrawFn()
      }
    },

    // canvas 鼠标移动：已点第一个点位时，鼠标跟随预览（定位虚线 + 平行线组）
    handleCanvasMouseMove({ x, y }, env) {
      if (!this.isDrawMode || this.currentPoints.length !== 1) return
      const p1 = this.currentPoints[0]
      const cursor = { x, y }
      this.redrawFn()
      const ctx = env.ctx
      // 平行线 + 区域 + 箭头实时预览
      drawParallelGroup(ctx, [p1, cursor], env.canvasW, env.canvasH, true)
      // 点位间虚线（仅绘制过程定位用，完成后不再显示），画在区域填充之上
      ctx.beginPath()
      ctx.moveTo(p1.x, p1.y)
      ctx.lineTo(cursor.x, cursor.y)
      ctx.strokeStyle = '#45D2E5'
      ctx.lineWidth = 2
      ctx.setLineDash([8, 6])
      ctx.stroke()
      ctx.setLineDash([])
      drawPoint(ctx, p1.x, p1.y)
    },

    // canvas 右键：清空草稿并取消绘制
    handleCanvasContextMenu() {
      if (!this.isDrawMode) return
      this.setDraft([])
      this.currentPoints = []
      this.exitDrawMode()
      this.redrawFn()
      this.$message?.info('已清空绘制的平行线')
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

    // 开启绘制模式：每次进入先清掉已绘制的草稿，只保留最新一组
    handleStartClick() {
      this.setDraft([])
      this.isDrawMode = true
      this.currentPoints = []
      // 通知父组件进入绘制状态（父组件会退出其它 ROI 的绘制模式）
      this.$emit('state-change', true)
      this.redrawFn()
    },

    // 完成平行线组绘制：两个点位存入草稿，只保留平行线 + 箭头（定位虚线不再绘制）
    finishParallelDraw() {
      const pxPoints = this.currentPoints.map((p) => ({
        x: +p.x.toFixed(3),
        y: +p.y.toFixed(3)
      }))
      const dist = Math.hypot(
        pxPoints[1].x - pxPoints[0].x,
        pxPoints[1].y - pxPoints[0].y
      )
      // 两点过近无法确定平行线方向，提示后留在绘制模式重新点选
      if (dist < 10) {
        this.currentPoints = []
        this.redrawFn()
        this.$message?.warning('两个点位太近，请重新点选')
        return
      }
      this.setDraft([...this.draftList, { points: pxPoints }])
      this.exitDrawMode()
      this.redrawFn()
    },

    // 清空按钮：清空本次绘制的草稿
    handleClearDraft() {
      this.setDraft([])
      this.exitDrawMode()
      this.redrawFn()
      this.$message?.info('已清空绘制的平行线')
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
