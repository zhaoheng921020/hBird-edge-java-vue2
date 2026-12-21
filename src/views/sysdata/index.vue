<template>
  <div class="sysdata-page">
    <!-- 左侧算法选择 -->
    <div class="algorithm-sidebar">
      <div class="section-title">算法选择</div>
      <el-radio-group
        v-model="selectedAlgorithm"
        class="algorithm-list"
        @change="handleAlgorithmChange"
      >
        <el-radio label="" class="algorithm-item">
          <span class="algorithm-name">全部</span>
          <span class="algorithm-num">{{ allAlgorithDataTotal || 0 }}</span>
        </el-radio>
        <el-radio
          v-for="item in algorithmList"
          :key="item.id"
          :label="item.id"
          class="algorithm-item"
        >
          <img
            :src="item.algorithm_image"
            class="algorithm-image"
            @error="handleAlgorithmImageError"
          />
          <span class="algorithm-name">{{
            item.algorithm_name
          }}</span>
          <span class="algorithm-num">{{ item.abnormal_count || 0 }}</span>
        </el-radio>
      </el-radio-group>
    </div>

    <!-- 右侧内容 -->
    <div class="main-content">
      <div class="search-container">
        <div class="item">
          <span>时间范围：</span>
          <el-date-picker
            v-model="requestParams.timeRange"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
            value-format="yyyy-MM-dd HH:mm:ss"
            :default-time="['00:00:00', '23:59:59']"
            class="search-date"
          />
        </div>
        <div class="item">
          <span>处理状态：</span>
          <el-select
            v-model="requestParams.handleStatus"
            placeholder="处理状态"
            clearable
            class="search-select"
          >
            <el-option label="全部" :value="null" />
            <el-option label="已核实" :value="1" />
            <el-option label="未处理" :value="0" />
          </el-select>
        </div>
        <div class="item">
          <span>选择设备：</span>
          <el-select
            v-model="requestParams.device_ids"
            multiple
            filterable
            collapse-tags
            placeholder="选择设备"
            clearable
            class="search-select2"
          >
            <el-option
              v-for="item in deviceList"
              :key="item.id"
              :label="item.device_name"
              :value="item.device_sn"
            />
          </el-select>
        </div>
        <div class="item">
          <el-button type="primary" icon="el-icon-search" @click="handleSearch">
            查询
          </el-button>
          <el-button icon="el-icon-refresh" @click="handleReset">
            重置
          </el-button>
        </div>
      </div>
      <div class="image-grid-wrapper">
        <div class="image-grid">
          <div
            v-for="item in imageList"
            :key="item.id || item.event_id"
            class="image-card"
            @click="openPreview(item)"
          >
            <img
              v-if="item.event_snap_url"
              :src="item.event_snap_url"
              alt="识别结果"
              loading="lazy"
              @error="handleImageError(item)"
            />
            <el-empty
              v-else
              description="图片解析失败..."
              :image-size="120"
              class="video-empty"
            />
            <div class="image-info">
              <span class="image-algorithm">{{
                item.algorithm_name || '未接收算法'
              }}</span>
              <span class="image-time">{{ item.created_at }}</span>
            </div>
            <span v-if="item.is_handled === 0" class="image-status"
              >未处理</span
            >
          </div>
        </div>
      </div>
      <!-- 分页 -->
      <div class="pagination-wrapper">
        <el-pagination
          background
          :current-page.sync="requestParams.pageNum"
          :page-size.sync="requestParams.pageSize"
          :page-sizes="[12, 36, 60, 72]"
          layout="total, sizes, prev, pager, next, jumper"
          :total="total"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </div>

    <!-- 图片详情抽屉 -->
    <el-drawer
      :visible.sync="previewDrawerVisible"
      direction="rtl"
      size="90%"
      :with-header="false"
      :z-index="2001"
      custom-class="preview-detail-drawer"
      :close-on-click-modal="false"
      :modal-append-to-body="true"
      :append-to-body="true"
      :wrapper-closable="false"
      @close="closePreview"
    >
      <div class="preview-close" @click.stop="closePreview">
        <i class="el-icon-close" />
      </div>
      <div class="drawer-content" @wheel.prevent="onPreviewWheel">
        <div ref="previewLeft" class="preview-left">
          <img
            v-if="previewItem.event_snap_url"
            ref="previewImage"
            :src="previewItem.event_snap_url"
            alt="识别结果"
            class="preview-image"
            :style="previewStyle"
            draggable="false"
            @click.stop
            @mousedown="onPreviewMouseDown"
            @load="onPreviewImageLoad"
          />
        </div>
        <div class="preview-right">
          <div class="preview-detail-header">识别详情</div>
          <div class="preview-detail-body">
            <div class="detail-item">
              <span class="detail-label">设备ID：</span>
              <span class="detail-value">{{ previewItem.device_id }}</span>
            </div>
            <div v-if="previewItem.device_ip" class="detail-item">
              <span class="detail-label">设备IP：</span>
              <span class="detail-value">{{ previewItem.device_ip }}</span>
            </div>
            <!-- <div class="detail-item">
              <span class="detail-label">事件创建时间：</span>
              <span class="detail-value">{{
                previewItem.event_create_time
              }}</span>
            </div> -->
            <div class="detail-item">
              <span class="detail-label">事件描述：</span>
              <span class="detail-value">{{
                previewItem.event_description ||
                (previewItem.algorithm_name || previewItem.algorithm_type) +
                  '事件'
              }}</span>
            </div>

            <div class="detail-item">
              <span class="detail-label">事件类型：</span>
              <span class="detail-value">{{
                previewItem.algorithm_name || previewItem.algorithm_type
              }}</span>
            </div>
            <div
              v-if="
                previewItem.handle_status !== undefined &&
                previewItem.handle_status !== null
              "
              class="detail-item"
            >
              <span class="detail-label">处理状态：</span>
              <span class="detail-value">{{
                previewItem.handle_status === 1 ? '已核实' : '未处理'
              }}</span>
            </div>
            <div
              v-if="previewItem.id !== undefined && previewItem.id !== null"
              class="detail-item"
            >
              <span class="detail-label">记录ID：</span>
              <span class="detail-value">{{ previewItem.id }}</span>
            </div>
            <!-- <div v-if="previewItem.device_ip" class="detail-item">
              <span class="detail-label">位置：</span>
              <span class="detail-value">{{ previewItem.position }}</span>
            </div> -->
            <div
              v-if="
                previewItem.received_at !== undefined &&
                previewItem.received_at !== null
              "
              class="detail-item"
            >
              <span class="detail-label">接收时间：</span>
              <span class="detail-value">{{ previewItem.received_at }}</span>
            </div>
            <div
              v-if="
                previewItem.updated_at !== undefined &&
                previewItem.updated_at !== null
              "
              class="detail-item"
            >
              <span class="detail-label">更新时间：</span>
              <span class="detail-value">{{ previewItem.updated_at }}</span>
            </div>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>

<script>
import { ApiAlgorithmTree, ApiAlgorithmEventPage } from '@/api/algorithm'
import { ApiCameraDevicesList } from '@/api/equipment'
import {
  getAlgorithmImage,
  DEFAULT_ALGORITHM_IMAGE
} from '@/enums/algorithmType'

export default {
  name: 'SysData',

  data() {
    return {
      total: 0, //总记录数
      // 设备列表
      deviceList: [],
      // 算法相关
      selectedAlgorithm: '',
      algorithmList: [],
      allAlgorithDataTotal: 0,

      // 请求参数
      requestParams: this.createDefaultRequestParams(),

      // 图片列表
      imageList: [],

      // algorithm_type -> 中文名称映射缓存
      algorithmNameMap: {},

      // 预览抽屉
      previewDrawerVisible: false,
      previewItem: {},

      // 图片缩放与拖拽
      previewX: 0,
      previewY: 0,
      previewScale: 1,
      initialScale: 1,
      imageNaturalWidth: 0,
      imageNaturalHeight: 0,
      dragging: false,
      dragStartX: 0,
      dragStartY: 0,
      dragLastX: 0,
      dragLastY: 0
    }
  },

  computed: {
    previewStyle() {
      return {
        transform: `translate(-50%, -50%) translate(${this.previewX}px, ${this.previewY}px) scale(${this.previewScale})`,
        cursor: this.dragging ? 'grabbing' : 'grab'
      }
    }
  },

  mounted() {


    this.getAlgorithmList().then(() => {
      // 检查路由参数，如果有算法参数则自动选中
      const algorithmFromQuery = this.$route.query.algorithm
      if (algorithmFromQuery) {
        // 根据算法编码找到对应的算法ID
        const targetAlgo = this.algorithmList.find(
          (item) => item.algorithm_code === algorithmFromQuery
        )
        if (targetAlgo) {
          this.selectedAlgorithm = targetAlgo.id
          this.requestParams.algorithm_type = targetAlgo.algorithm_code
          // 更新预览图片
          this.previewItem.algorithm_image = this.getAlgorithmImage(targetAlgo)
        }
      }
    })
    this.getImageList()
    this.bindGlobalEvents()
    this.devicesList()
  },

  beforeDestroy() {
    this.unbindGlobalEvents()
  },

  methods: {
    // 根据 algorithm_code 匹配枚举图片，匹配不到返回默认图
    getAlgorithmImage(item) {
      // 优先使用接口返回的图片（如果存在且有效）
      if (item.algorithm_logo && item.algorithm_logo.trim() !== '') {
        return item.algorithm_logo
      }
      return getAlgorithmImage(item.algorithm_code)
    },

    // 侧边栏图片加载失败时显示默认图
    handleAlgorithmImageError(event) {
      event.target.src = DEFAULT_ALGORITHM_IMAGE
    },
    // ==================== 初始化方法 ====================
    createDefaultRequestParams() {
      return {
        // device_id: null, //设备ID
        pageNum: 1,
        pageSize: 12,
        handle_status: null, //处理状态
        timeRange: null, //时间范围
        device_ids: [], //设备ID列表
        algorithm_type: null //算法类型
      }
    },

    // ==================== 工具方法 ====================
    // 获取选中算法的code
    getSelectedAlgorithmCode() {
      if (!this.selectedAlgorithm) return null
      const selectedAlgo = this.algorithmList.find(
        (item) => item.id === this.selectedAlgorithm
      )
      return selectedAlgo?.algorithm_code || null
    },

    // ==================== 设备列表 ====================
    devicesList() {
      return ApiCameraDevicesList({
        pageNum: 1,
        pageSize: 200,
        isTree: true
      }).then((res) => {
        this.deviceList = res.data.records
      })
    },

    // ==================== 事件监听 ====================
    bindGlobalEvents() {
      document.addEventListener('keydown', this.onPreviewKeydown)
      document.addEventListener('mousemove', this.onPreviewMouseMove)
      document.addEventListener('mouseup', this.onPreviewMouseUp)
    },

    unbindGlobalEvents() {
      document.removeEventListener('keydown', this.onPreviewKeydown)
      document.removeEventListener('mousemove', this.onPreviewMouseMove)
      document.removeEventListener('mouseup', this.onPreviewMouseUp)
    },

    // ==================== 算法选择 ====================
    handleAlgorithmChange() {
      document.activeElement?.blur()
      this.requestParams.pageNum = 1
      this.requestParams.algorithm_type = this.getSelectedAlgorithmCode() || ''
      this.getImageList()
    },

    // ==================== 数据获取 ====================
    getAlgorithmList() {
      return ApiAlgorithmTree({
        pageNum: 1,
        pageSize: 200
      }).then((res) => {
        // 预先根据 algorithm_code 匹配好图片，避免渲染时 src 为空
        this.algorithmList = res.data.records.map((item) => ({
          ...item,
          algorithm_image: this.getAlgorithmImage(item)
        }))
        this.allAlgorithDataTotal = res.data.records.reduce(
          (sum, item) => sum + (item.abnormal_count || 0),
          0
        )
      })
    },

    // 获取数据列表
    getImageList() {
      const params = {
        ...this.requestParams,
        device_ids:
          this.requestParams.device_ids.length > 0
            ? this.requestParams.device_ids.join(',')
            : null
      }

      // 时间范围
      if (this.requestParams.timeRange?.length === 2) {
        params.receivedStartTime = this.requestParams.timeRange[0]
        params.receivedEndTime = this.requestParams.timeRange[1]
      }

      ApiAlgorithmEventPage(params)
        .then((res) => {
          const { page } = res.data
          this.total = page.total
          this.resolveAlgorithmNames(page.records).then((list) => {
            this.imageList = list
          })
        })
        .catch((error) => {
          console.error('获取数据失败:', error)
          this.$message.error('获取数据失败,请重试')
        })
    },

    // 根据事件记录中的 algorithm_type 反查算法中文名称
    // 相同编码只请求一次，结果缓存到 algorithmNameMap
    resolveAlgorithmNames(records) {
      const codes = [
        ...new Set(
          records.map((item) => item.algorithm_type).filter(Boolean)
        )
      ]
      const pendingCodes = codes.filter(
        (code) => !(code in this.algorithmNameMap)
      )
      return Promise.all(
        pendingCodes.map((code) =>
          ApiAlgorithmTree({
            pageNum: 1,
            pageSize: 1,
            algorithm_code: code
          })
            .then((res) => {
              const record = res.data?.records?.[0]
              this.algorithmNameMap[code] =
                record?.algorithm_name || code
            })
            .catch(() => {
              this.algorithmNameMap[code] = code
            })
        )
      ).then(() => {
        records.forEach((item) => {
          item.algorithm_name =
            this.algorithmNameMap[item.algorithm_type] ||
            item.algorithm_type
        })
        return records
      })
    },

    // ==================== 搜索相关 ====================
    handleSearch() {
      this.requestParams.algorithm_type = this.getSelectedAlgorithmCode()
      this.requestParams.pageNum = 1
      this.getImageList()
    },

    handleReset() {
      this.requestParams = this.createDefaultRequestParams()
      this.selectedAlgorithm = ''
      this.getImageList()
    },

    // ==================== 分页 ====================
    handleSizeChange() {
      this.requestParams.pageNum = 1
      this.getImageList()
    },

    handleCurrentChange() {
      this.getImageList()
    },

    // ==================== 预览功能 ====================
    openPreview(item) {
      if (!item) return
      this.previewItem = item
      this.previewDrawerVisible = true
      this.resetPreviewState()
    },

    closePreview() {
      this.previewDrawerVisible = false
      this.previewItem = {}
      this.resetPreviewState()
    },

    resetPreviewState() {
      this.previewX = 0
      this.previewY = 0
      this.previewScale = 1
      this.initialScale = 1
      this.imageNaturalWidth = 0
      this.imageNaturalHeight = 0
      this.dragging = false
    },

    handleImageError(item) {
      this.$set(item, 'loadError', true)
    },

    // ==================== 图片缩放与拖拽 ====================
    onPreviewImageLoad(e) {
      const img = e.target
      this.imageNaturalWidth = img.naturalWidth || 0
      this.imageNaturalHeight = img.naturalHeight || 0

      const container = this.$refs.previewLeft
      if (!container || !this.imageNaturalWidth || !this.imageNaturalHeight) {
        return
      }

      // 计算初始缩放比例,使图片完全适应容器
      const scaleX = container.clientWidth / this.imageNaturalWidth
      const scaleY = container.clientHeight / this.imageNaturalHeight
      this.initialScale = Math.min(scaleX, scaleY, 1)
      this.previewScale = this.initialScale
      this.previewX = 0
      this.previewY = 0
    },

    clampPreviewPosition() {
      const container = this.$refs.previewLeft
      if (!container || !this.imageNaturalWidth || !this.imageNaturalHeight) {
        return
      }

      const containerW = container.clientWidth
      const containerH = container.clientHeight
      const scaledW = this.imageNaturalWidth * this.previewScale
      const scaledH = this.imageNaturalHeight * this.previewScale

      // 计算可拖动范围
      const clamp = (scaled, container) => {
        if (scaled <= container) return { min: 0, max: 0 }
        const diff = (scaled - container) / 2
        return { min: -diff, max: diff }
      }

      const { min: minX, max: maxX } = clamp(scaledW, containerW)
      const { min: minY, max: maxY } = clamp(scaledH, containerH)

      this.previewX = Math.min(Math.max(this.previewX, minX), maxX)
      this.previewY = Math.min(Math.max(this.previewY, minY), maxY)
    },

    onPreviewKeydown(e) {
      if (e.key === 'Escape' && this.previewDrawerVisible) {
        this.closePreview()
      }
    },

    onPreviewMouseDown(e) {
      e.preventDefault()
      this.dragging = true
      this.dragStartX = e.clientX
      this.dragStartY = e.clientY
      this.dragLastX = this.previewX
      this.dragLastY = this.previewY
    },

    onPreviewMouseMove(e) {
      if (!this.dragging) return

      const dx = e.clientX - this.dragStartX
      const dy = e.clientY - this.dragStartY
      this.previewX = this.dragLastX + dx
      this.previewY = this.dragLastY + dy
      this.clampPreviewPosition()
    },

    onPreviewMouseUp() {
      this.dragging = false
    },

    onPreviewWheel(e) {
      const delta = e.deltaY > 0 ? -0.1 : 0.1
      const newScale = this.previewScale + delta
      this.previewScale = Math.min(5, Math.max(this.initialScale, newScale))
      this.clampPreviewPosition()
    }
  }
}
</script>

<style lang="scss" scoped>
.sysdata-page {
  width: 100%;
  display: flex;
  height: 100%;
  background: #000;
  overflow: hidden;
}

// 左侧算法选择
.algorithm-sidebar {
  width: 280px;
  flex: none;
  background: #1e1e1e;
  padding: 16px 12px;
  overflow-y: auto;
  border-right: 1px solid #0f3460;

  &::-webkit-scrollbar {
    width: 4px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }

  &::-webkit-scrollbar-thumb {
    background: #0f3460;
    border-radius: 2px;
  }

  .section-title {
    color: #fff;
    font-size: 16px;
    font-weight: 600;
    margin-bottom: 16px;
    padding: 0 4px;
  }

  .algorithm-list {
    display: flex;
    flex-direction: column;
    gap: 8px;

    ::v-deep .el-radio {
      margin-right: 0;

      &.is-checked {
        .algorithm-item {
          background: #1e3a5f !important;
          border-color: #0ea5e9 !important;
        }
      }
    }

    .algorithm-item {
      display: flex;
      align-items: center;
      padding: 12px 10px;
      background: #2a2a2c !important;
      border-radius: 10px;
      border: 1px solid #3e3e3e !important;
      transition: all 0.25s ease;
      margin-right: 0;
      white-space: nowrap;
      position: relative;

      &:hover {
        background: #2d2d45 !important;
        border-color: #4a4a70 !important;
      }

      &.is-checked {
        background: #1e3a5f !important;
        border-color: #0ea5e9 !important;
      }

      .algorithm-image {
      color: #fff;
        width: 24px;
        height: 24px;
        border-radius: 6px;
        object-fit: cover;
        flex-shrink: 0;
        margin-right: 8px;
      }

      // radio 本体
      ::v-deep .el-radio__input {
        .el-radio__inner {
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: transparent;
          border-color: #555580;

          &::after {
            width: 8px;
            height: 8px;
            background-color: #0ea5e9;
          }
        }

        &.is-checked .el-radio__inner {
          border-color: #0ea5e9;
          background: transparent;

          &::after {
            transform: translate(-50%, -50%) scale(1);
          }
        }
      }
      .algorithm-num {
        position: absolute;
        right: 10px;
        top: 50%;
        transform: translateY(-50%);
        color: #fff;
        font-size: 12px;
        font-weight: 500;
        padding: 5px 10px;
        min-width: 40px;
        text-align: center;
        border-radius: 25px;
        background: #409eff;
      }

      // 文字
      ::v-deep .el-radio__label {
        padding-left: 10px;
        color: #e2e8f0;
        font-size: 14px;
        font-weight: 500;
        display: flex;
        align-items: center;
      
      }

      &.is-checked {
        ::v-deep .el-radio__label {
          color: #fff;
        }
      }
    }
  }
}

// 右侧内容
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 16px;
  overflow: hidden;

  // 搜索容器
  .search-container {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 16px;
    flex-wrap: wrap;

    .search-input {
      width: 200px;
    }

    .search-select {
      width: 180px;
    }
    .search-select2 {
      width: 280px;
    }

    .search-date {
      width: 360px;
    }

    ::v-deep .el-input__inner {
      background: #2a2a2c;
      border-color: #444;
      color: #fff;

      &::placeholder {
        color: #888;
      }
    }

    ::v-deep .el-range-input {
      background: transparent;
      color: #fff;

      &::placeholder {
        color: #888;
      }
    }

    ::v-deep .el-range-separator {
      color: #fff;
      padding: 0 2px;
    }

    ::v-deep .el-button {
      padding: 10px 20px;
    }

    .item {
      margin-right: 20px;
      span {
        color: #fff;
        font-size: 14px;
      }
    }
  }

  .image-grid-wrapper {
    flex: 1;
    overflow-y: scroll;
    // 隐藏滚动条
    &::-webkit-scrollbar {
      display: none;
    }

    .image-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      overflow-y: auto;
      padding-right: 4px;

      &::-webkit-scrollbar {
        width: 5px;
      }

      &::-webkit-scrollbar-track {
        background: transparent;
      }

      &::-webkit-scrollbar-thumb {
        background: #444;
        border-radius: 3px;
      }

      .image-card {
        background: #1a1a1a;
        border-radius: 10px;
        overflow: hidden;
        border: 1px solid #333;
        transition: all 0.3s ease;
        position: relative;
        cursor: pointer;

        &:hover {
          border-color: #0ea5e9;
          box-shadow: 0 0 12px rgba(14, 165, 233, 0.15);
        }
        .image-status {
          position: absolute;
          top: -7%;
          right: -97%;
          color: #fff;
          font-size: 12px;
          font-weight: 500;
          padding: 2px 6px;
          border-radius: 5px;
          background: #ab3636;
          width: 200%;
          height: 55px;
          line-height: 77px;
          text-align: center;
          transform: rotate(45deg);
        }
        img {
          width: 100%;
          height: 200px;
          object-fit: cover;
          display: block;
        }

        .image-info {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 15px 12px;

          .image-algorithm {
            color: #e2e8f0;
            font-size: 13px;
            font-weight: 500;
          }

          .image-time {
            color: #888;
            font-size: 12px;
          }
        }
      }
    }
    @media screen and (max-width: 1599px) {
      .image-grid {
        grid-template-columns: repeat(3, 1fr);
      }
    }
    @media screen and (max-width: 1440px) {
      .image-grid {
        grid-template-columns: repeat(2, 1fr);
      }
    }
  }

  // 分页
  .pagination-wrapper {
    flex: none;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 14px 0 6px;

    ::v-deep .el-pagination {
      color: #fff;
      font-weight: 500;

      .el-pagination__total {
        color: #fff;
      }

      .el-pagination__sizes {
        .el-input__inner {
          background: #000;
          border-color: #fff;
          color: #fff;
          border-radius: 4px;

          &::placeholder {
            color: #aaa;
          }
        }

        .el-input__suffix {
          .el-select__caret {
            color: #fff;
          }
        }
      }

      .el-pagination__jump {
        color: #fff;

        .el-input__inner {
          background: #000;
          border-color: #fff;
          color: #fff;
          border-radius: 4px;
        }
      }

      .btn-prev,
      .btn-next {
        background: #000 !important;
        border: 1px solid #fff !important;
        color: #fff !important;

        &:disabled {
          color: #666 !important;
          border-color: #666 !important;
        }

        .el-icon {
          color: #fff !important;
        }
      }

      .el-pager {
        li {
          background: #000 !important;
          border: 1px solid #fff !important;
          color: #fff !important;
          font-weight: 500;

          &:hover {
            color: #0ea5e9 !important;
            border-color: #0ea5e9 !important;
          }

          &.active {
            background: #0ea5e9 !important;
            border-color: #0ea5e9 !important;
            color: #fff !important;
          }
        }
      }
    }
  }
}

// 图片详情抽屉
::v-deep .el-drawer {
  background-color: #000;
  overflow: visible !important;
}

.preview-close {
  position: absolute;
  top: 16px;
  right: 16px;
  left: -60px;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #0ea5e9;
  border-radius: 50%;
  cursor: pointer;
  transition: background 0.2s ease;
  z-index: 2002;
  .el-icon-close {
    color: #fff;
    font-size: 20px;
  }
  &:hover {
    transform: scale(1.03);
  }
}
.preview-detail-drawer {
  ::v-deep .el-drawer__body {
    padding: 0;
    position: relative;
    background-color: #000;
  }

  .drawer-content {
    display: flex;
    width: 100%;
    height: 100%;
    position: relative;

    .preview-left {
      flex: 1;
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      border-left: 1px solid #333;
      padding: 20px;

      .preview-image {
        width: auto;
        height: auto;
        object-fit: contain;
        user-select: none;
        transition: transform 0.05s linear;
        position: absolute;
        left: 50%;
        top: 50%;
        transform-origin: center center;
      }
    }

    .preview-right {
      width: 360px;
      flex: none;
      background: #0d0d0d;
      border-left: 1px solid #333;
      display: flex;
      flex-direction: column;

      .preview-detail-header {
        padding: 20px;
        color: #fff;
        font-size: 16px;
        font-weight: 600;
        border-bottom: 1px solid #333;
        flex: none;
      }

      .preview-detail-body {
        flex: 1;
        overflow-y: auto;
        padding: 16px 20px;

        &::-webkit-scrollbar {
          width: 5px;
        }

        &::-webkit-scrollbar-track {
          background: transparent;
        }

        &::-webkit-scrollbar-thumb {
          background: #333;
          border-radius: 3px;
        }

        .detail-item {
          margin-bottom: 12px;
          line-height: 1.6;
          font-size: 13px;
          word-break: break-all;

          .detail-label {
            color: #4ade80;
            font-weight: 500;
          }

          .detail-value {
            color: #4ade80;
          }
        }
      }
    }
  }
}
::v-deep .el-empty__image svg {
  width: 70%;
}
</style>
