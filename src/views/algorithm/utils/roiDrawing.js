/**
 * ROI 绘制公共工具（纯函数）
 * 供各 ROI 组件（event/box.vue、event/parallelLines.vue 等）复用，
 * 依赖画布尺寸的参数（canvasW/canvasH）由调用方显式传入，模块内不持有任何组件状态
 */

// 将鼠标事件坐标转换为 canvas 内部像素坐标
export function getCanvasCoords(canvas, e) {
  if (!canvas) return null
  const rect = canvas.getBoundingClientRect()
  const scaleX = canvas.width / rect.width
  const scaleY = canvas.height / rect.height
  return {
    x: (e.clientX - rect.left) * scaleX,
    y: (e.clientY - rect.top) * scaleY
  }
}

// 像素点转千分位整数（0~1000）：0.163 → 163，后端按千分位原值存储并返回
export function pointToRel(px, canvasW, canvasH) {
  return {
    x: Math.round((px.x / canvasW) * 1000),
    y: Math.round((px.y / canvasH) * 1000)
  }
}

// 将后端返回的相对坐标转为像素坐标，兼容两种格式：
// 0~1 小数（0.163）或千分位整数（163），两者均归一为 0~1 后再乘画布尺寸
// （此前千分位整数被误判为绝对像素原样渲染，导致保存后图形整体向右下偏移放大）
export function normalizePoints(points, canvasW, canvasH) {
  if (!points.length) return points
  const isRelative01 = points.every(
    (p) => p.x <= 1 && p.y <= 1 && p.x >= 0 && p.y >= 0
  )
  const toRel = isRelative01 ? (v) => v : (v) => v / 1000
  return points.map((p) => ({
    x: toRel(p.x) * canvasW,
    y: toRel(p.y) * canvasH
  }))
}

// ===== 线段相交判定（防止绘制区域自相交，如贪吃蛇不能撞自己） =====

// 三点方向关系：0=共线，1=顺时针，2=逆时针
function orientation(p, q, r) {
  const val = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  if (Math.abs(val) < 1e-7) return 0
  return val > 0 ? 1 : 2
}

// r 是否在线段 p-q 上（含端点）
function onSegment(p, q, r) {
  return (
    r.x >= Math.min(p.x, q.x) - 1e-7 &&
    r.x <= Math.max(p.x, q.x) + 1e-7 &&
    r.y >= Math.min(p.y, q.y) - 1e-7 &&
    r.y <= Math.max(p.y, q.y) + 1e-7
  )
}

// 两线段是否相交（含端点接触与共线重叠）
export function segmentsIntersect(p1, p2, p3, p4) {
  const o1 = orientation(p1, p2, p3)
  const o2 = orientation(p1, p2, p4)
  const o3 = orientation(p3, p4, p1)
  const o4 = orientation(p3, p4, p2)
  if (o1 !== o2 && o3 !== o4) return true
  if (o1 === 0 && onSegment(p1, p3, p2)) return true
  if (o2 === 0 && onSegment(p1, p4, p2)) return true
  if (o3 === 0 && onSegment(p3, p1, p4)) return true
  if (o4 === 0 && onSegment(p3, p2, p4)) return true
  return false
}

// 两线段共线且除共享端点外仍有重叠（用于禁止沿已有边往回画）
export function collinearOverlap(a, b, c, d) {
  if (orientation(a, b, c) !== 0 || orientation(a, b, d) !== 0) return false
  return onSegment(a, b, d) || onSegment(a, d, b)
}

// 绘制点位
export function drawPoint(ctx, x, y) {
  ctx.beginPath()
  ctx.fillStyle = '#fff'
  ctx.arc(x, y, 4, 0, Math.PI * 2)
  ctx.fill()
}

// 绘制起始点圆圈标记（临时绘制中标识起始点位，closable 时填充高亮提示可闭合）
export function drawStartPoint(ctx, x, y, color, closable = false) {
  ctx.beginPath()
  ctx.arc(x, y, 3, 0, Math.PI * 2)
  if (closable) {
    ctx.fillStyle = color
    ctx.fill()
  }
  ctx.strokeStyle = color
  ctx.lineWidth = 2
  ctx.stroke()
}

// 绘制多边形区域（dashed=true 虚线绘制，用于 status=1 预存区域）
// isTemp=true 为绘制中的临时形状，保持开环（闭合预览由组件追加起始点控制），
// 且起始点画成圆圈标识便于点击闭合；其余均为已完成区域，首尾自动闭合
export function drawPolygon(
  ctx,
  points,
  isTemp = false,
  color = null,
  dashed = false
) {
  if (!points.length) return
  const strokeColor = color || (isTemp ? '#45D2E5' : '#44ff44')
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y)
  }
  if (!isTemp) {
    ctx.lineTo(points[0].x, points[0].y)
  }
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = 2
  ctx.setLineDash(dashed ? [8, 6] : [])
  ctx.stroke()
  ctx.setLineDash([])
  points.forEach((p, i) => {
    // 临时绘制时起始点单独画圆圈标识，其余点位照常画白点
    if (isTemp && i === 0) return
    drawPoint(ctx, p.x, p.y)
  })
  if (isTemp) {
    // 组件闭合预览时会追加起始点作为末位点：此时圆圈填充高亮，提示点击即闭合
    const last = points[points.length - 1]
    const closable =
      points.length >= 2 && last.x === points[0].x && last.y === points[0].y
    drawStartPoint(ctx, points[0].x, points[0].y, strokeColor, closable)
  }
}

// 绘制实心箭头（尖端位于 x,y，指向 angle 弧度方向）
export function drawArrow(ctx, x, y, angle, size = 14, color = '#ff4444') {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(-size, size * 0.45)
  ctx.lineTo(-size * 0.55, 0)
  ctx.lineTo(-size, -size * 0.45)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  ctx.restore()
}

// 绘制区域文字标签（带黑色描边，坐标自动钳制在画布内防止点在边缘时文字出界）
export function drawRegionLabel(ctx, text, x, y, color, canvasW, canvasH) {
  const labelX = Math.min(Math.max(x, 24), canvasW - 24)
  const labelY = Math.min(Math.max(y, 18), canvasH - 18)
  ctx.save()
  ctx.font = 'bold 20px Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 4
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)'
  ctx.strokeText(text, labelX, labelY)
  ctx.fillStyle = color
  ctx.fillText(text, labelX, labelY)
  ctx.restore()
}

// 填充以过 anchor、方向为 n 的直线为边界的半平面区域
// （side=-1 朝 -u 侧，side=1 朝 +u 侧，u 为点位连线方向单位向量）
export function fillHalfPlane(ctx, anchor, ux, uy, nx, ny, reach, side, color) {
  const ex = ux * side * reach
  const ey = uy * side * reach
  ctx.beginPath()
  ctx.moveTo(anchor.x + nx * reach, anchor.y + ny * reach)
  ctx.lineTo(anchor.x - nx * reach, anchor.y - ny * reach)
  ctx.lineTo(anchor.x - nx * reach + ex, anchor.y - ny * reach + ey)
  ctx.lineTo(anchor.x + nx * reach + ex, anchor.y + ny * reach + ey)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

// 由两个点位渲染一组平行线：
// 点位连线取中点等分成两段，再各取中点（即线段 25%/75% 处），
// 过这两个中点画垂直于连线、贯穿整个画面的直线，构成一组平行线；
// 两个箭头所在的外侧区域分别用红/黄半透明填充标记（一眼区分两个区域），
// 平行线与箭头颜色跟各自区域一致（线1/箭头1 红、线2/箭头2 黄）
// dashed=true 两条平行线虚线渲染（status=1 预存组，已入库未应用），区域填充更淡
export function drawParallelGroup(
  ctx,
  points,
  canvasW,
  canvasH,
  isTemp = false,
  dashed = false
) {
  if (points.length < 2) return
  const [p1, p2] = points
  const dx = p2.x - p1.x
  const dy = p2.y - p1.y
  const len = Math.hypot(dx, dy) || 1
  // 连线方向单位向量 u 与其垂直方向 n（平行线方向）
  const ux = dx / len
  const uy = dy / len
  const nx = -uy
  const ny = ux
  // 从贯穿点向两侧延伸画布对角线长度即可覆盖整个画面，超出部分由 canvas 裁剪
  const reach = Math.hypot(canvasW, canvasH)

  // 25% / 75% 两个等分中点（两条平行线的贯穿点）
  const c1 = { x: p1.x + dx * 0.25, y: p1.y + dy * 0.25 }
  const c2 = { x: p1.x + dx * 0.75, y: p1.y + dy * 0.75 }

  // 先铺两个区域底色：点位1 一侧红色、点位2 一侧黄色（预览/虚线预存组更淡）
  const alpha = dashed || isTemp ? 0.1 : 0.18
  fillHalfPlane(
    ctx,
    c1,
    ux,
    uy,
    nx,
    ny,
    reach,
    -1,
    `rgba(255, 68, 68, ${alpha})`
  )
  fillHalfPlane(
    ctx,
    c2,
    ux,
    uy,
    nx,
    ny,
    reach,
    1,
    `rgba(255, 214, 0, ${alpha})`
  )

  // 两条平行线，颜色与各自相邻区域一致（线1 红、线2 黄）；status=1 预存组画虚线
  ctx.lineWidth = 2
  ctx.setLineDash(dashed ? [8, 6] : [])
  ctx.strokeStyle = '#ff4444'
  ctx.beginPath()
  ctx.moveTo(c1.x - nx * reach, c1.y - ny * reach)
  ctx.lineTo(c1.x + nx * reach, c1.y + ny * reach)
  ctx.stroke()
  ctx.strokeStyle = '#ffd600'
  ctx.beginPath()
  ctx.moveTo(c2.x - nx * reach, c2.y - ny * reach)
  ctx.lineTo(c2.x + nx * reach, c2.y + ny * reach)
  ctx.stroke()
  ctx.setLineDash([])

  // 两个点位变成箭头（各朝外侧），颜色与所在区域一致
  const angle = Math.atan2(dy, dx)
  drawArrow(ctx, p1.x, p1.y, angle + Math.PI, 32, '#ff4444')
  drawArrow(ctx, p2.x, p2.y, angle, 32, '#ffd600')

  // 区域标签：起始点位一侧为 1区、后点点位一侧为 2区（放在箭头尖端外侧）
  drawRegionLabel(
    ctx,
    '1区',
    p1.x - ux * 44,
    p1.y - uy * 44,
    '#ff4444',
    canvasW,
    canvasH
  )
  drawRegionLabel(
    ctx,
    '2区',
    p2.x + ux * 44,
    p2.y + uy * 44,
    '#ffd600',
    canvasW,
    canvasH
  )
}
