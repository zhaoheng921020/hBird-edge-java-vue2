/**
 * 算法图片枚举
 * 算法名称等信息均由后端返回（algorithm_name），此处仅维护
 * algorithm_code -> 图片 的映射关系
 */
export const DEFAULT_ALGORITHM_IMAGE = require('@/assets/algorithm/algorithm.png')

// 算法图片枚举：严格按照后端算法列表（算法列表 -> 枚举类型）维护
// 人员入侵检测 / 人员巡检检测 共用 PersonDetect
const AlgorithmImage = {
  PersonDetect: require('@/assets/algorithm/人员入侵.png'), 
  FireDetect: require('@/assets/algorithm/火焰检测.png'),
  SmokeDetect: require('@/assets/algorithm/烟雾检测.png'),
  VehicleDetect: require('@/assets/algorithm/车辆检测.png'),
  MotorcycleDetect: require('@/assets/algorithm/电瓶车检测.png'), 
  HumanFallDetect: require('@/assets/algorithm/人员摔倒检测.png'),
  HumanFightDetect: require('@/assets/algorithm/人员打架检测.png'),
  HumanSmokingDetect: require('@/assets/algorithm/抽烟检测.png'),
  HumanPhoneDetect: require('@/assets/algorithm/接打电话检测.png'),
  HumanLeavePostionDetect: require('@/assets/algorithm/离岗检测.png'),
  HumanSleepInPostionDetect: require('@/assets/algorithm/睡岗检测.png'),
  OccupationOfFireLanes: require('@/assets/algorithm/通道占用检测.png'),
  HumanWanderDetect: require('@/assets/algorithm/徘徊检测.png'),
  NumberOfPeopleDetect: require('@/assets/algorithm/人群聚集检测.png'),
  SafeHatDetect: require('@/assets/algorithm/安全帽检测.png'),
  HumanNightFrequentGetUp: require('@/assets/algorithm/夜间频繁起夜检测.png'),
  HumanIllegalBreakIn: require('@/assets/algorithm/非法闯入.png') 
}

/**
 * 根据 algorithm_code 获取算法图片
 * 枚举中不存在时返回默认图片（key 大小写不敏感匹配，规避后端编码大小写差异）
 * @param {string} code - 算法编码（algorithm_code）
 * @returns {string} 图片资源
 */
export function getAlgorithmImage(code) {
  if (!code) return DEFAULT_ALGORITHM_IMAGE
  const key = Object.keys(AlgorithmImage).find(
    (k) => k.toLowerCase() === String(code).toLowerCase()
  )
  return (key && AlgorithmImage[key]) || DEFAULT_ALGORITHM_IMAGE
}

/**
 * 算法专属配置枚举
 * key 为 algorithm_code，value 为该算法的差异化配置
 * 未在此配置的算法走默认控件（nParam = 目标尺寸滑块）
 * 其他算法的特殊配置待定，后续按同样结构在此扩展
 */
export const AlgorithmSpecificConfig = {
  // 人员流量统计：nParam 为检测方向下拉框（0=双向，1=单向1-2，2=单向2-1），后端载荷字段为 numberParam
  HumanFlowDetect: {
    nParam: {
      type: 'select', // 控件类型：select 下拉框（默认算法为目标尺寸滑块）
      label: '检测方向',
      defaultValue: 0, // 默认选中：双向检测
      payloadKey: 'numberParam', // 后端载荷字段名（未配置时默认 nParam）
      options: [
        { label: '双向检测  ( 1 ⬌ 2 )', value: 0 },
        { label: '单向 （ 1 ➔ 2 ）', value: 1 },
        { label: '单向 （ 2 ➔ 1 ）', value: 2 }
      ]
    }
  },
  // 通道占用检测：nParam 为占用比例滑块（0-100%，步长5），后端载荷字段为 numberParam
  OccupationOfFireLanes: {
    nParam: {
      type: 'slider', // 专用滑块（区别于默认目标尺寸滑块 50-500）
      label: '占用比例',
      min: 0,
      max: 100,
      step: 5,
      defaultValue: 30,
      payloadKey: 'numberParam' // 后端载荷字段名（未配置时默认 nParam）
    }
  },
  // 夜间频繁起夜检测：nParam 为报警人数限制（区域内达到该人数开始报警），后端载荷字段为 numberParam
  HumanNightFrequentGetUp: {
    nParam: {
      type: 'inputNumber', // 数字输入框（el-input-number）
      label: '次数限制',
      min: 1,
      max: 500,
      step: 1,
      defaultValue: 1,
      payloadKey: 'numberParam' // 后端载荷字段名（未配置时默认 nParam）
    }
  },
  // 离岗检测：nParam 为离岗时长（区域内持续离岗超过该秒数才报警），与默认目标尺寸冲突，此算法不显示目标尺寸，后端载荷字段为 numberParam
  HumanLeavePostionDetect: {
    nParam: {
      type: 'inputNumber', // 数字输入框（el-input-number），替代默认目标尺寸滑块
      label: '离岗时长(秒)',
      min: 1,
      max: 3600,
      step: 1,
      defaultValue: 60, // 默认离岗超过 60s 报警
      payloadKey: 'numberParam' // 后端载荷字段名（未配置时默认 nParam）
    }
  },
  // 区域非正常闯入：strParam 为颜色识别多选下拉框（保存时多选值用 / 拼接为字符串放入 textParam，如 "红/黄"，与默认目标尺寸 nParam 同时存在）
  HumanIllegalBreakIn: {
    strParam: {
      type: 'select', // 控件类型：select 下拉框
      multiple: true, // 多选
      label: '允许衣服颜色',
      defaultValue: [], // 默认选中：红（多选为数组）
      options: [
        { label: '红', value: '红' },
        { label: '黄', value: '黄' },
        { label: '蓝', value: '蓝' },
        { label: '绿', value: '绿' },
        { label: '灰', value: '灰' },
        { label: '黑', value: '黑' }
      ]
    }
  }
}

/**
 * 根据 algorithm_code 获取算法专属配置
 * 枚举中不存在时返回 null（走默认控件）（key 大小写不敏感匹配，规避后端编码大小写差异）
 * @param {string} code - 算法编码（algorithm_code）
 * @returns {object|null} 算法专属配置
 */
export function getAlgorithmSpecificConfig(code) {
  if (!code) return null
  const key = Object.keys(AlgorithmSpecificConfig).find(
    (k) => k.toLowerCase() === String(code).toLowerCase()
  )
  return key ? AlgorithmSpecificConfig[key] : null
}

// 模版使用示列
// <template>
//   <!-- 显示后端返回的算法名称 -->
//   <span>{{ item.algorithm_name }}</span>
// </template>

// <script>
// import { getAlgorithmImage } from '@/enums/algorithmType'

// export default {
//   methods: {
//     // 通过 algorithm_code 匹配图片，匹配不到使用默认图
//     getAlgorithmImage
//   }
// }
// </script>
