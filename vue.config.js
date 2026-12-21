const CompressionPlugin = require('compression-webpack-plugin')
const path = require('path')
const defaultSettings = require('./src/settings.js')

function resolve(dir) {
  return path.join(__dirname, dir)
}

const name = defaultSettings.title || 'vue Admin Template' // page title

// 如果您的端口设置为80
// 使用管理员权限执行命令行
// 例如:Mac: sudo npm run
// 您可以通过以下方式修改端口
// port = 9528 npm run dev OR npm run dev --port = 9528

// 所有配置项说明请参见https://cli.vuejs.org/config/
module.exports = {
  publicPath: './',
  outputDir: 'dist',
  assetsDir: 'static',
  lintOnSave: process.env.NODE_ENV === 'development',
  productionSourceMap: true,
  devServer: {
    port: 8092,
    open: true,
    allowedHosts: 'all',
    client: {
      overlay: false
    },
    // 代理配置：前端请求 /dev/* 会被代理到后端服务器
    proxy: {
      '/dev': {
        target: `http://${process.env.VUE_APP_SERVER_HOST}`,
        ws: true,
        changeOrigin: true,
        pathRewrite: {
          '/dev': ''
        }
      },
      '/live': {
        target: process.env.VUE_APP_BASE_API_LIVE,
        ws: true,
        changeOrigin: true
      },
      '/hls': {
        target: process.env.VUE_APP_BASE_API_LIVE,
        ws: true,
        changeOrigin: true
      }
    }
  },
  configureWebpack: {
    name: name,
    resolve: {
      alias: {
        '@': resolve('src')
      },
      fallback: {
        path: require.resolve('path-browserify')
      }
    },
    plugins: [
      new CompressionPlugin({
        test: /\.(js|css)?$/i,
        filename: '[path][base].gz',
        algorithm: 'gzip',
        minRatio: 1,
        deleteOriginalAssets: false
      })
    ]
  },
  chainWebpack(config) {
    // 移除 eslint 在命令窗口中的警告
    const eslintRule = config.module.rules.get('eslint')
    if (eslintRule) {
      config.module.rules.delete('eslint')
    }

    // 设置 svg-sprite-loader
    config.module.rule('svg').exclude.add(resolve('src/icons')).end()
    config.module
      .rule('icons')
      .test(/\.svg$/)
      .include.add(resolve('src/icons'))
      .end()
      .use('svg-sprite-loader')
      .loader('svg-sprite-loader')
      .options({
        symbolId: 'icon-[name]'
      })
      .end()

    // 当页面太多时，会导致太多无意义的请求，关闭 prefetch
    config.plugins.delete('prefetch')

    // 生产环境配置
    config.when(process.env.NODE_ENV !== 'development', (config) => {
      // 使用默认分包策略，不额外配置
    })
  }
}
