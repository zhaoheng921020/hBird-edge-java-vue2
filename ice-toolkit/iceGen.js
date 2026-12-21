// =====================================================================
// slice2js 生成脚本
// 用法：
//   node iceGen.js                          → 输出到 ./generated/
//   node iceGen.js --out ../src/ice/generated → 输出到指定目录
//   或：npm run ice:gen                     → 通过 package.json 调（输出到 src/ice/generated）
// =====================================================================
const fs = require('fs')
const path = require('path')
const { compile } = require('slice2js')

// 解析 --out 参数
// 默认输出相对于 ice-toolkit/ 自己的 generated/
// --out 参数如果是相对路径，相对于调用者的 cwd（项目根）解析
let outDir = path.resolve(__dirname, 'generated')
const argIdx = process.argv.indexOf('--out')
if (argIdx !== -1 && process.argv[argIdx + 1]) {
  const raw = process.argv[argIdx + 1]
  outDir = path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw)
}

const sliceFile = path.resolve(__dirname, 'AlgorithmService.ice')

fs.mkdirSync(outDir, { recursive: true })

// -I 指定契约目录（slice2js 内置 Ice 公共 .ice 搜索路径会自动附加）
const proc = compile([`-I${__dirname}`, sliceFile, `--output-dir`, outDir])

proc.stdout.on('data', d => process.stdout.write(d))
proc.stderr.on('data', d => process.stderr.write(d))
proc.on('close', code => {
  if (code !== 0) {
    console.error(`[ice:gen] 生成失败，exit ${code}`)
    process.exit(code)
  }
  console.log(`[ice:gen] ✅ 已生成 ${path.join(outDir, 'AlgorithmService.js')}`)
})
