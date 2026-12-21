<template>
  <div class="dashboard-container">
    <div class="dashboard-content">
      <div class="dashboard-left">
        <div class="panel">
          <div class="panel-title">
            今日报警统计 <span class="subtitle">总计 {{ algorithmTotal }}</span>
          </div>
          <div class="alarm-stats">
            <div
              v-for="(item, index) in algorithmBox"
              :key="item.id"
              class="alarm-stat-item"
              :class="'alarm-stat-item--' + (index % 6)"
              @click="goToDataManage(item.algorithm_name)"
            >
              <div class="stat-value" :class="'stat-value--' + (index % 6)">
                {{ item.abnormal_count }}
              </div>
              <div class="stat-label">
                {{ item.algorithm_name }}
              </div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-title">报警趋势</div>
          <div ref="trendChart" class="chart-container-sm"></div>
        </div>

        <div class="panel">
          <div class="panel-title">设备概览</div>
          <div class="overview-cards">
            <div class="overview-card">
              <div class="card-value blue">{{ overviewData.total }}</div>
              <div class="card-label">设备总数</div>
            </div>

            <div class="overview-card">
              <div class="card-value green">{{ overviewData.online }}</div>
              <div class="card-label">在线总数</div>
            </div>
            <div class="overview-card">
              <div class="card-value orange">{{ overviewData.stream }}</div>
              <div class="card-label">码流总数</div>
            </div>
            <div class="overview-card">
              <div class="card-value cyan">{{ overviewData.rate }}%</div>
              <div class="card-label">在线率</div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-title">通道在线率</div>
          <div ref="channelChart" class="chart-container-sm"></div>
        </div>
      </div>

      <div class="dashboard-center">
        <div class="panel map-panel">
          <div class="panel-title">设备分布地图</div>
          <div ref="mapChart" class="map-container"></div>
        </div>

        <div class="center-bottom">
          <div class="panel">
            <div class="panel-title">算法执行状态</div>
            <div class="algorithm-list">
              <div
                v-for="item in algorithmBox"
                :key="item.id"
                class="algorithm-item"
              >
                <span class="algo-name">{{
                  item.algorithm_name
                }}</span>
                <span class="algo-count"
                  >发生 {{ item.abnormal_count }} 次</span
                >
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-title">处理状态</div>
            <div ref="processChart" class="chart-container-sm"></div>
          </div>

          <div class="panel">
            <div class="panel-title">网络分布</div>
            <div ref="networkChart" class="chart-container-sm"></div>
          </div>
        </div>
      </div>

      <div class="dashboard-right">
        <div class="panel right-panel">
          <div class="panel-title">实时预警</div>
          <div class="alarm-list">
            <div
              v-for="(item, index) in alarmList"
              :key="index"
              class="alarm-item"
            >
              <div class="alarm-img">
                <img
                  v-if="item.event_snap_url && !item.imageError"
                  :src="item.event_snap_url"
                  :alt="item.event_name"
                  @error="handleImageError(item, index)"
                />
                <el-empty
                  v-else
                  :image-size="50"
                  description="图片解析失败"
                ></el-empty>
              </div>
              <div class="alarm-tag">{{ item.event_name }}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import * as echarts from 'echarts'
import { ApiCameraDevicesList } from '@/api/equipment'
import { ApiAlgorithmTree, ApiAlgorithmEventPage } from '@/api/algorithm'
export default {
  name: 'Dashboard',
  data() {
    return {
      currentTime: '',
      timer: null,
      baiduMap: null, // 百度地图实例
      overviewData: {
        total: 0,
        online: 0,
        stream: 0,
        rate: 0
      },
      alarmList: [],
      charts: {},
      algorithmBox: [],
      algorithmTotal: 0,
      processStatusData: [] // 处理状态数据
    }
  },
  mounted() {
    this.getAlgorithmBox()
    this.getDeviceOverview()
    this.initCharts()
    this.startTime()
    window.addEventListener('resize', this.handleResize)
  },
  beforeDestroy() {
    if (this.timer) clearInterval(this.timer)
    if (this.baiduMap) {
      this.baiduMap = null
    }
    window.removeEventListener('resize', this.handleResize)
    Object.values(this.charts).forEach((chart) => {
      chart && chart.dispose()
    })
  },
  methods: {
    // 跳转到数据管理页面
    goToDataManage(algorithmName) {
      this.$router.push({
        path: '/sysdata',
        query: {
          algorithm: algorithmName
        }
      })
    },
    // 算法库
    getAlgorithmBox() {
      ApiAlgorithmTree({
        pageNum: 1,
        pageSize: 10
      }).then((res) => {
        const records = res.data.records || []
        this.algorithmBox = records
        this.algorithmTotal = records.reduce(
          (sum, item) => sum + (item.abnormal_count || 0),
          0
        )
        this.$nextTick(() => {
          this.initTrendChart()
        })
        // 获取处理状态数据
        this.getProcessStatusData()
      })

      // 获取算法事件分页列表
      ApiAlgorithmEventPage({
        pageNum: 1,
        pageSize: 20
      }).then((res) => {
        this.alarmList = (res.data.page.records || []).map((item) => ({
          ...item,
          imageError: false
        }))
      })
    },

    // 获取处理状态统计数据
    async getProcessStatusData() {
      try {
        // 获取所有算法事件数据
        const res = await ApiAlgorithmEventPage({
          pageNum: 1,
          pageSize: 10
        })

        const allEvents = res.data.records || []

        // 按算法类型统计已处理和未处理数量
        const statusMap = {}
        const validAlgoNames = new Set()

        // 先以今日报警统计的算法为基准初始化，保证顺序和名称一致
        this.algorithmBox.forEach((algo) => {
          const algoName = algo.algorithm_name || '未知算法'
          validAlgoNames.add(algoName)
          statusMap[algoName] = {
            name: algoName,
            processed: 0,
            unprocessed: 0
          }
        })

        allEvents.forEach((event) => {
          // 算法名称在 algorithm_type 字段中
          const algoName = event.algorithm_type
          console.log(
            '算法名称:',
            algoName,
            'handle_status:',
            event.handle_status
          )

          // 如果找不到匹配的算法名称，跳过
          if (!algoName) return

          // 查找匹配的算法（支持模糊匹配）
          const matchedAlgoName = Array.from(validAlgoNames).find(
            (name) =>
              name === algoName ||
              algoName.includes(name) ||
              name.includes(algoName)
          )

          if (!matchedAlgoName) {
            console.warn('未匹配到算法:', algoName)
            return
          }

          // handle_status: 1-已处理，0-未处理
          if (event.handle_status === 1) {
            statusMap[matchedAlgoName].processed++
          } else {
            statusMap[matchedAlgoName].unprocessed++
          }
        })

        // 转换为数组
        this.processStatusData = Object.values(statusMap)

        // 初始化处理状态图表
        this.$nextTick(() => {
          this.initProcessChart()
        })
      } catch (error) {
        console.error('获取处理状态数据失败:', error)
        // 即使失败也初始化图表（显示空数据）
        this.$nextTick(() => {
          this.initProcessChart()
        })
      }
    },

    // 获取设备概览数据
    async getDeviceOverview() {
      try {
        const res = await ApiCameraDevicesList({
          pageNum: 1,
          pageSize: 1000,
          isTree: true
        })
        if (res.code === 0) {
          const records = res.data.records || []
          // 计算设备总数（父设备数量）
          const total = records.length
          // 计算在线设备数
          const online = records.filter((item) => item.online_status).length
          // 计算码流总数（设备下全部设备的码流）
          // 有二级子码流的设备取子码流数量；无子码流的设备本身算一路
          let streamCount = 0
          records.forEach((device) => {
            if (device.children && device.children.length > 0) {
              streamCount += device.children.length
            } else {
              streamCount += 1
            }
          })
          // 计算在线率
          const rate = total > 0 ? ((online / total) * 100).toFixed(1) : 0

          this.overviewData = {
            total,
            online,
            stream: streamCount,
            rate: Number(rate)
          }

          // 数据获取后初始化通道在线率仪表盘
          this.$nextTick(() => {
            this.initChannelChart()
          })
        }
      } catch (error) {
        console.error('获取设备概览数据失败:', error)
      }
    },
    startTime() {
      this.updateTime()
      this.timer = setInterval(() => {
        this.updateTime()
      }, 1000)
    },
    updateTime() {
      const now = new Date()
      this.currentTime = now.Format('yyyy-MM-dd hh:mm:ss')
    },
    handleImageError(item) {
      this.$set(item, 'imageError', true)
    },
    handleResize() {
      Object.values(this.charts).forEach((chart) => {
        chart && chart.resize()
      })
    },
    initCharts() {
      this.$nextTick(() => {
        this.initTrendChart()
        this.initNetworkChart()
        this.initMapChart()
        this.initChannelChart()
        // initProcessChart() 在 getProcessStatusData() 中调用
      })
    },
    initTrendChart() {
      if (!this.$refs.trendChart) return
      const records = this.algorithmBox || []
      if (records.length === 0) return

      const chart = this.charts.trend || echarts.init(this.$refs.trendChart)
      this.charts.trend = chart
      const xData = records.map((item) => item.algorithm_name)
      const yData = records.map((item) => item.abnormal_count || 0)
      const option = {
        grid: {
          left: '8%',
          right: '5%',
          bottom: '25%',
          top: '15%',
          containLabel: false
        },
        tooltip: {
          trigger: 'axis'
        },
        xAxis: {
          type: 'category',
          data: xData,
          axisLine: {
            lineStyle: { color: '#1e3a5f' }
          },
          axisLabel: {
            color: '#7eb8da',
            fontSize: 10,
            interval: 0,
            lineHeight: 12,

            formatter: function (value) {
              return value.length > 2
                ? value.slice(0, 2) + '\n' + value.slice(2)
                : value
            }
          },
          axisTick: { show: false }
        },
        yAxis: {
          type: 'value',
          axisLine: { show: false },
          min: 0, // 最小值
          max: 60, // 最大值
          interval: 20, // 间隔为 20，显示 0, 20, 40, 60, 80, 100
          splitNumber: 4, // 分成 6 段，显示 0, 10, 20, 30, 40, 50
          axisLabel: {
            color: '#7eb8da',
            fontSize: 11
          },
          splitLine: {
            lineStyle: { color: '#1e3a5f', type: 'dashed' }
          }
        },
        series: [
          {
            data: yData,
            type: 'bar',
            barWidth: '40%',
            itemStyle: {
              color: (params) => {
                const colors = ['#E16A6C', '#14B68D', '#24CD68', '#C79732']
                return colors[params.dataIndex % colors.length]
              },
              borderRadius: [4, 4, 0, 0]
            }
          }
        ]
      }
      chart.setOption(option)
    },
    initNetworkChart() {
      const chart = echarts.init(this.$refs.networkChart)
      this.charts.network = chart
      const data = [
        { value: 30, name: '人员入侵', itemStyle: { color: '#f87272' } },
        { value: 25, name: '人脸识别', itemStyle: { color: '#3b82f6' } },
        { value: 20, name: '区域入侵', itemStyle: { color: '#fbbf24' } },
        { value: 15, name: '未戴安全帽', itemStyle: { color: '#36d399' } },
        { value: 10, name: '火焰检测', itemStyle: { color: '#f97316' } }
      ]
      const option = {
        tooltip: {
          trigger: 'item',
          formatter: '{b}: {c} ({d}%)'
        },
        legend: {
          orient: 'vertical',
          right: '2%',
          top: 'center',
          textStyle: {
            color: '#7eb8da',
            fontSize: 10
          },
          itemWidth: 8,
          itemHeight: 8,
          itemGap: 8
        },
        series: [
          {
            type: 'pie',
            radius: ['45%', '70%'],
            center: ['30%', '50%'],
            label: { show: false },
            labelLine: { show: false },
            data: data
          }
        ]
      }
      chart.setOption(option)
    },
    // 地图信息窗口内容（设备数量使用接口真实总数）
    getDeviceInfoWindowHtml(name) {
      const count = this.overviewData.total || 0
      return `<div style="color:#333;font-size:14px;"><b>${name}</b><br/>设备数量: ${count}</div>`
    },
    // 初始化百度地图
    initMapChart() {
      if (!this.$refs.mapChart) return

      // 创建百度地图实例
      this.baiduMap = new BMap.Map(this.$refs.mapChart, {
        enableMapClick: false
      })

      // 设置中心点和缩放级别
      const point = new BMap.Point(112.58,37.81)
      //112.58,37.81 山西
      //116.13,28.333 温圳监狱
      this.baiduMap.centerAndZoom(point, 10)

      // 添加卫星图层
      this.baiduMap.setMapType(BMAP_SATELLITE_MAP)

      // 启用滚轮缩放
      this.baiduMap.enableScrollWheelZoom(true)

      // 设备点位数据 
      // { name: '山西', lng: 112.58, lat: 37.81 },
      const points = [
        { name: '山西', lng: 112.58, lat: 37.81 },
        // {
        //   name: '内江盛镭商贸有限公司',
        //   lng: 105.049,
        //   lat: 29.594,
        //   count: 2
        // },
        // {
        //   name: '内江市市中区圣江路南园小区(圣江路)西北侧多丽丝花园',
        //   lng: 105.0499,
        //   lat: 29.5931,
        //   count: 33
        // },
        // {
        //   name: '内江市市中区圣江路49号',
        //   lng: 105.0492,
        //   lat: 29.5949,
        //   count: 57
        // },
        // {
        //   name: '内江市市中区圣江路南园小区',
        //   lng: 105.049,
        //   lat: 29.593,
        //   count: 34
        // }
      ]

      // 添加标记点
      points.forEach((item) => {
        const pt = new BMap.Point(item.lng, item.lat)
        const marker = new BMap.Marker(pt)

        // 创建自定义图标
        const myIcon = new BMap.Icon(
          'https://api.map.baidu.com/images/markers.png',
          new BMap.Size(23, 25),
          {
            offset: new BMap.Size(10, 25),
            imageOffset: new BMap.Size(0, 0 - 10 * 25)
          }
        )
        marker.setIcon(myIcon)

        this.baiduMap.addOverlay(marker)

        // 添加标签，默认显示名称
        const label = new BMap.Label(item.name, {
          offset: new BMap.Size(25, -10)
        })
        label.setStyle({
          color: '#fff',
          fontSize: '12px',
          backgroundColor: '#0d2137',
          border: '1px solid #3b82f6',
          borderRadius: '4px',
          padding: '4px 8px',
          fontWeight: 'bold'
        })
        marker.setLabel(label)

        // 添加信息窗口（设备数量取接口返回的真实总数）
        const infoWindow = new BMap.InfoWindow(
          this.getDeviceInfoWindowHtml(item.name),
          {
            width: 200,
            height: 60
          }
        )

        marker.addEventListener('click', () => {
          // 每次点击时使用最新的设备总数
          infoWindow.setContent(this.getDeviceInfoWindowHtml(item.name))
          this.baiduMap.openInfoWindow(infoWindow, pt)
        })
      })

      // 添加地图控件
      this.baiduMap.addControl(new BMap.NavigationControl())
      this.baiduMap.addControl(new BMap.ScaleControl())
    },
    initChannelChart() {
      if (!this.$refs.channelChart) return
      const chart = this.charts.channel || echarts.init(this.$refs.channelChart)
      this.charts.channel = chart

      const total = this.overviewData.total || 0
      const online = this.overviewData.online || 0
      const offline = total - online
      const rate = total > 0 ? Number(((online / total) * 100).toFixed(1)) : 0

      const _valOnRadianMax = 100
      const _outerRadius = 65
      const _innerRadius = 52
      const _pointerInnerRadius = 10
      const _insidePanelRadius = 42

      function convertToPolarPoint(renderItemParams, radius, radian) {
        return [
          Math.cos(radian) * radius + renderItemParams.coordSys.cx,
          -Math.sin(radian) * radius + renderItemParams.coordSys.cy
        ]
      }
      function makePointerPoints(renderItemParams, polarEndRadian) {
        return [
          convertToPolarPoint(renderItemParams, _outerRadius, polarEndRadian),
          convertToPolarPoint(
            renderItemParams,
            _outerRadius,
            polarEndRadian + Math.PI * 0.03
          ),
          convertToPolarPoint(
            renderItemParams,
            _pointerInnerRadius,
            polarEndRadian
          )
        ]
      }
      function makeText(valOnRadian) {
        return ((valOnRadian / _valOnRadianMax) * 100).toFixed(0) + '%'
      }

      function renderItem(params, api) {
        const valOnRadian = api.value(1)
        const coords = api.coord([api.value(0), valOnRadian])
        const polarEndRadian = coords[3]
        const imageStyle = {
          x: params.coordSys.cx - _outerRadius,
          y: params.coordSys.cy - _outerRadius,
          width: _outerRadius * 2,
          height: _outerRadius * 2
        }
        return {
          type: 'group',
          children: [
            {
              type: 'sector',
              shape: {
                cx: params.coordSys.cx,
                cy: params.coordSys.cy,
                r: _outerRadius,
                r0: _innerRadius,
                startAngle: 0,
                endAngle: -Math.PI * 2
              },
              style: { fill: 'rgba(30, 58, 95, 0.35)' }
            },
            {
              type: 'sector',
              shape: {
                cx: params.coordSys.cx,
                cy: params.coordSys.cy,
                r: _outerRadius,
                r0: _innerRadius,
                startAngle: 0,
                endAngle: -polarEndRadian,
                transition: 'endAngle',
                enterFrom: { endAngle: 0 }
              },
              style: {
                fill: new echarts.graphic.LinearGradient(0, 0, 1, 1, [
                  { offset: 0, color: '#36D399' },
                  { offset: 1, color: 'rgba(54, 211, 153, 0.4)' }
                ])
              }
            },
            {
              type: 'polygon',
              shape: {
                points: makePointerPoints(params, polarEndRadian)
              },
              extra: {
                polarEndRadian: polarEndRadian,
                transition: 'polarEndRadian',
                enterFrom: { polarEndRadian: 0 }
              },
              during: function (apiDuring) {
                apiDuring.setShape(
                  'points',
                  makePointerPoints(
                    params,
                    apiDuring.getExtra('polarEndRadian')
                  )
                )
              },
              style: {
                fill: '#fff',
                shadowBlur: 6,
                shadowColor: 'rgba(0,0,0,0.4)'
              }
            },
            {
              type: 'circle',
              shape: {
                cx: params.coordSys.cx,
                cy: params.coordSys.cy,
                r: _insidePanelRadius
              },
              style: {
                fill: '#0d2137',
                stroke: '#1e3a5f',
                lineWidth: 1,
                shadowBlur: 20,
                shadowOffsetX: 0,
                shadowOffsetY: 0,
                shadowColor: 'rgba(76,107,167,0.4)'
              }
            },
            {
              type: 'text',
              extra: {
                valOnRadian: valOnRadian,
                transition: 'valOnRadian',
                enterFrom: { valOnRadian: 0 }
              },
              style: {
                text: makeText(valOnRadian),
                fontSize: 22,
                fontWeight: 700,
                x: params.coordSys.cx,
                y: params.coordSys.cy - 6,
                fill: '#fff',
                align: 'center',
                verticalAlign: 'middle',
                enterFrom: { opacity: 0 }
              },
              during: function (apiDuring) {
                apiDuring.setStyle(
                  'text',
                  makeText(apiDuring.getExtra('valOnRadian'))
                )
              }
            },
            {
              type: 'text',
              style: {
                text: `监控中 ${online}  /  离线 ${offline}`,
                fontSize: 10,
                fontWeight: 400,
                x: params.coordSys.cx,
                y: params.coordSys.cy + 16,
                fill: '#7eb8da',
                align: 'center',
                verticalAlign: 'middle'
              }
            }
          ]
        }
      }

      const option = {
        animationDuration: 1000,
        animationDurationUpdate: 1000,
        animationEasingUpdate: 'quarticInOut',
        dataset: {
          source: [[1, rate]]
        },
        tooltip: {},
        angleAxis: {
          type: 'value',
          startAngle: 0,
          show: false,
          min: 0,
          max: _valOnRadianMax
        },
        radiusAxis: {
          type: 'value',
          show: false
        },
        polar: {
          center: ['50%', '50%'],
          radius: '95%'
        },
        series: [
          {
            type: 'custom',
            coordinateSystem: 'polar',
            renderItem: renderItem
          }
        ]
      }
      chart.setOption(option)
    },
    // 初始化处理状态图表
    initProcessChart() {
      if (!this.$refs.processChart) return
      const chart = this.charts.process || echarts.init(this.$refs.processChart)
      this.charts.process = chart

      // 如果没有数据，使用默认数据
      const chartData =
        this.processStatusData.length > 0 ? this.processStatusData : []

      // 每个算法按总次数折算为 100% 进度
      const processedData = chartData.map((item) => {
        const total = item.processed + item.unprocessed
        return total > 0
          ? Number(((item.processed / total) * 100).toFixed(1))
          : 0
      })
      const unprocessedData = chartData.map((item) => {
        const total = item.processed + item.unprocessed
        return total > 0
          ? Number(((item.unprocessed / total) * 100).toFixed(1))
          : 0
      })

      const option = {
        tooltip: {
          trigger: 'axis',
          axisPointer: {
            type: 'shadow'
          },
          formatter: (params) => {
            const idx = params[0].dataIndex
            const item = chartData[idx]
            const total = item.processed + item.unprocessed
            let result = `${item.name}<br/>`
            params.forEach((p) => {
              result += `${p.marker}${p.seriesName}: ${p.value}%<br/>`
            })
            result += `总计: ${total} 次（已处理 ${item.processed} / 未处理 ${item.unprocessed}）`
            return result
          }
        },
        legend: {
          textStyle: {
            color: '#7eb8da',
            fontSize: 10
          },
          itemWidth: 12,
          itemHeight: 10,
          top: 0
        },
        grid: {
          left: '3%',
          right: '4%',
          bottom: '3%',
          top: '15%',
          containLabel: true
        },
        xAxis: {
          type: 'value',
          max: 100,
          axisLine: { show: false },
          axisLabel: {
            color: '#7eb8da',
            fontSize: 10,
            formatter: '{value}%'
          },
          splitLine: {
            lineStyle: { color: '#1e3a5f', type: 'dashed' }
          }
        },
        yAxis: {
          type: 'category',
          data: chartData.map((item) => item.name),
          axisLine: { lineStyle: { color: '#1e3a5f' } },
          axisLabel: { color: '#7eb8da', fontSize: 10 },
          axisTick: { show: false }
        },
        series: [
          {
            name: '已处理',
            type: 'bar',
            stack: 'total',
            label: {
              show: true,
              color: '#fff',
              fontSize: 9,
              formatter: (params) => {
                const idx = params.dataIndex
                const item = chartData[idx]
                return item.processed > 0 ? item.processed : ''
              }
            },
            itemStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
                { offset: 0, color: '#3b82f6' },
                { offset: 1, color: '#60a5fa' }
              ])
            },
            data: processedData
          },
          {
            name: '未处理',
            type: 'bar',
            stack: 'total',
            label: {
              show: true,
              color: '#fff',
              fontSize: 9,
              formatter: (params) => {
                const idx = params.dataIndex
                const item = chartData[idx]
                return item.unprocessed > 0 ? item.unprocessed : ''
              }
            },
            itemStyle: {
              color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
                { offset: 0, color: '#ef4444' },
                { offset: 1, color: '#f87171' }
              ])
            },
            data: unprocessedData
          }
        ]
      }

      chart.setOption(option)
    }
  }
}
</script>

<style lang="scss" scoped>
.dashboard-container {
  width: 100%;
  height: 100%;
  min-height: calc(100vh - 80px);
  background: linear-gradient(135deg, #0a1628 0%, #0d2137 50%, #0a1628 100%);
  padding: 8px 12px;
  box-sizing: border-box;
  color: #fff;
}

.dashboard-header {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 45px;
  position: relative;
  margin-bottom: 8px;
}

.header-title {
  font-size: 22px;
  font-weight: bold;
  background: linear-gradient(90deg, #3b82f6, #06b6d4, #3b82f6);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  letter-spacing: 4px;
}

.header-time {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: #7eb8da;
  font-size: 14px;
}

.dashboard-content {
  display: flex;
  gap: 10px;
  height: calc(100vh - 70px);
}

.dashboard-left {
  width: 320px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.dashboard-center {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.dashboard-right {
  width: 280px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}
@media screen and (max-width: 1599px) {
  .dashboard-right {
    display: none;
  }
}

.panel {
  background: rgba(13, 33, 55, 0.8);
  border: 1px solid rgba(59, 130, 246, 0.3);
  border-radius: 4px;
  padding: 12px 10px;
  position: relative;
  box-sizing: border-box;
  flex: 1;
  height: 190px;
  display: flex;
  flex-direction: column;
}
@media screen and (max-width: 1599px) {
  .panel {
    overflow: scroll;
    &::-webkit-scrollbar {
      display: none;
    }
  }
  .panel::before,
  .panel::after {
    display: none;
  }
}
.panel::before,
.panel::after {
  content: '';
  position: absolute;
  width: 10px;
  height: 10px;
  border: 2px solid #3b82f6;
}

.panel::before {
  top: -1px;
  left: -1px;
  border-right: none;
  border-bottom: none;
}

.panel::after {
  bottom: -1px;
  right: -1px;
  border-left: none;
  border-top: none;
}

.panel-title {
  flex: none;
  font-size: 16px;
  color: #7eb8da;
  margin-bottom: 10px;
  padding-left: 10px;
  border-left: 3px solid #3b82f6;
  line-height: 1.2;
}

.subtitle {
  font-size: 12px;
  color: #5a8db6;
  margin-left: 6px;
  font-weight: normal;
}

.chart-container-sm {
  width: 100%;
  height: 150px;
}

.overview-cards {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
  padding: 10px 0;
  .overview-card {
    width: calc((100% - 20px) / 2);
    text-align: center;
  }
}

/* .overview-card {
  flex: 1;
  text-align: center;
} */

.card-divider {
  width: 1px;
  height: 28px;
  background: linear-gradient(to bottom, transparent, #1e3a5f, transparent);
}

.card-value {
  font-size: 20px;
  font-weight: bold;
  font-family: 'DIN', 'Arial', sans-serif;
}

.card-value.blue {
  color: #3b82f6;
}

.card-value.green {
  color: #36d399;
}

.card-value.orange {
  color: #f59e0b;
}

.card-value.cyan {
  color: #06b6d4;
}

.card-label {
  font-size: 14px;
  color: #7eb8da;
  margin-top: 5px;
}

.map-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.map-container {
  flex: 1;
  width: 100%;
  min-height: 280px;
}

.center-bottom {
  display: flex;
  gap: 8px;
  height: 190px;
  flex-shrink: 0;
}

.center-bottom .panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  // &:first-child {
  //   flex: none !important;
  //   width: 300px;
  // }
}

.alarm-stats {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  flex: 1;
  padding-top: 4px;
  overflow-y: scroll;

  // 影藏滚动条
  &::-webkit-scrollbar {
    display: none !important;
  }
}

.alarm-stat-item {
  text-align: center;
  padding: 15px;
  background: rgba(59, 130, 246, 0.1);
  border-radius: 4px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &--0 {
    background: linear-gradient(
      135deg,
      rgba(225, 106, 108, 0.3),
      rgba(225, 106, 108, 0.06)
    );
  }
  &--1 {
    background: linear-gradient(
      135deg,
      rgba(59, 130, 246, 0.3),
      rgba(59, 130, 246, 0.06)
    );
  }
  &--2 {
    background: linear-gradient(
      135deg,
      rgba(199, 151, 50, 0.3),
      rgba(199, 151, 50, 0.06)
    );
  }
  &--3 {
    background: linear-gradient(
      135deg,
      rgba(20, 182, 141, 0.3),
      rgba(20, 182, 141, 0.06)
    );
  }
  &--4 {
    background: linear-gradient(
      135deg,
      rgba(245, 158, 11, 0.3),
      rgba(245, 158, 11, 0.06)
    );
  }
  &--5 {
    background: linear-gradient(
      135deg,
      rgba(139, 92, 246, 0.3),
      rgba(139, 92, 246, 0.06)
    );
  }
}

.stat-value {
  font-size: 18px;
  font-weight: bold;
  font-family: 'DIN', 'Arial', sans-serif;

  &--0 {
    color: #e16a6c;
  }
  &--1 {
    color: #3b82f6;
  }
  &--2 {
    color: #c79732;
  }
  &--3 {
    color: #14b68d;
  }
  &--4 {
    color: #f59e0b;
  }
  &--5 {
    color: #8b5cf6;
  }
}

.stat-label {
  font-size: 12px;
  color: #7eb8da;
  margin-top: 5px;
}

.algorithm-list {
  padding-top: 5px;
  flex: 1;
  overflow-y: auto;
  /* 隐藏滚动条 */
  &::-webkit-scrollbar {
    display: none;
  }
}

.algorithm-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  border-bottom: 1px solid rgba(30, 58, 95, 0.5);
  font-size: 12px;
}

.algorithm-item:last-child {
  border-bottom: none;
}

.algo-name {
  color: #7eb8da;
  flex: 1;
}

.algo-status {
  padding: 1px 6px;
  border-radius: 10px;
  font-size: 9px;
  margin: 0 6px;
}

.algo-status.running {
  background: rgba(54, 211, 153, 0.2);
  color: #36d399;
  border: 1px solid rgba(54, 211, 153, 0.4);
}

.algo-count {
  color: #5a8db6;
  font-size: 12px;
  min-width: 45px;
  text-align: right;
}

.right-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.alarm-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  overflow-y: auto;
  min-height: 0;
  scrollbar-width: none;
  -ms-overflow-style: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.alarm-item {
  position: relative;
  border-radius: 4px;
  overflow: hidden;
  flex-shrink: 0;
  cursor: pointer;
}

.alarm-img {
  width: 100%;
  // height: 120px;
  overflow: hidden;
}

.alarm-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.alarm-tag {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: #142a4d;
  color: #fff;
  font-size: 12px;
  padding: 5px 8px;
  text-align: center;
}
</style>
