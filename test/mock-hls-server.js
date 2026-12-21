/**
 * 本地 HLS 并发压力模拟服务
 *
 * 用法：
 *   node test/mock-hls-server.js
 *
 * 默认监听 3001，提供 /live/:id/index.m3u8 和 /live/:id/segment_:seq.ts。
 * 通过限制 segment 并发处理数 + 可控延迟，模拟浏览器单域 6 连接瓶颈。
 *
 * 可带参数：
 *   PORT=3002 node test/mock-hls-server.js
 *   MAX_CONCURRENT=6 SEG_DELAY=3000 SEG_DELAY_PROB=0.5 node test/mock-hls-server.js
 */
const http = require('http')
const url = require('url')

const PORT = parseInt(process.env.PORT, 10) || 3001
const MAX_CONCURRENT = parseInt(process.env.MAX_CONCURRENT, 10) || 4
const SEG_DELAY = parseInt(process.env.SEG_DELAY, 10) || 3000
const SEG_DELAY_PROB = parseFloat(process.env.SEG_DELAY_PROB) || 0.5

// 一个最小的合法 TS packet：sync byte + 空包填充
const TS_PACKET = Buffer.alloc(188, 0xff)
TS_PACKET[0] = 0x47
const TS_SEGMENT = Buffer.concat(Array.from({ length: 70 }, () => TS_PACKET))

let activeSegmentRequests = 0

function parsePath(pathname) {
  const m3u8Match = pathname.match(/^\/live\/([^/]+)\/index\.m3u8$/)
  if (m3u8Match) {
    return { type: 'm3u8', id: m3u8Match[1] }
  }
  const segMatch = pathname.match(/^\/live\/([^/]+)\/segment_(\d+)\.ts$/)
  if (segMatch) {
    return { type: 'segment', id: segMatch[1], seq: parseInt(segMatch[2], 10) }
  }
  return null
}

function buildM3u8(id, nowMs) {
  // 每 2 秒一个 segment，按当前时间计算 media sequence
  const segDuration = 2
  const seq = Math.floor(nowMs / 1000 / segDuration)
  const head = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    `#EXT-X-TARGETDURATION:${segDuration}`,
    `#EXT-X-MEDIA-SEQUENCE:${seq}`,
    '#EXT-X-PLAYLIST-TYPE:EVENT'
  ]
  const lines = []
  for (let i = 0; i < 3; i++) {
    lines.push(`#EXTINF:${segDuration}.000,`)
    lines.push(`segment_${seq + i}.ts`)
  }
  return head.concat(lines).join('\n') + '\n'
}

function sendM3u8(res, id) {
  const body = buildM3u8(id, Date.now())
  res.writeHead(200, {
    'Content-Type': 'application/vnd.apple.mpegurl',
    'Cache-Control': 'no-cache',
    'Access-Control-Allow-Origin': '*'
  })
  res.end(body)
}

function sendSegment(res, id, seq) {
  activeSegmentRequests++
  const queued = Math.max(0, activeSegmentRequests - MAX_CONCURRENT)
  const shouldDelay = Math.random() < SEG_DELAY_PROB
  const delayMs = (shouldDelay ? SEG_DELAY : 0) + queued * 1000

  console.log(
    `[segment] id=${id} seq=${seq} active=${activeSegmentRequests} queued=${queued} delay=${delayMs}ms`
  )

  setTimeout(() => {
    activeSegmentRequests--
    res.writeHead(200, {
      'Content-Type': 'video/mp2t',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-cache'
    })
    res.end(TS_SEGMENT)
  }, delayMs)
}

const server = http.createServer((req, res) => {
  const parsed = url.parse(req.url, true)
  const info = parsePath(parsed.pathname)

  if (!info) {
    res.writeHead(404)
    res.end('Not Found')
    return
  }

  if (info.type === 'm3u8') {
    sendM3u8(res, info.id)
  } else {
    sendSegment(res, info.id, info.seq)
  }
})

server.listen(PORT, () => {
  console.log(`Mock HLS server listening on http://localhost:${PORT}`)
  console.log(`Settings: MAX_CONCURRENT=${MAX_CONCURRENT}, SEG_DELAY=${SEG_DELAY}, SEG_DELAY_PROB=${SEG_DELAY_PROB}`)
})
