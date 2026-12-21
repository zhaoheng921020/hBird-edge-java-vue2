/**
 * 算法应用状态管理
 * 1. 一键应用算法按钮的冷却状态
 * 2. 单个算法开关的锁定状态
 */

const state = {
  // 一键应用按钮冷却结束时间戳（毫秒）
  applyCooldownEndTime: 0,
  // 单个算法开关锁定结束时间戳（毫秒）
  switchLockUntil: 0
}

// 冷却自动解锁定时器（store 级持有）：
// isApplyInCooldown 是基于 Date.now() 的 getter，时间流逝不会触发重算，
// 必须在到期时刻 commit CLEAR 让 getter 依赖变化后重新求值，
// 不能依赖组件本地倒计时（路由跳走组件销毁后没人清除，getter 会永久缓存 true）
let applyCooldownTimer = null

// 安排到期自动清除，重复调度时先清掉旧定时器
function scheduleApplyCooldownClear(clearFn, delaySeconds) {
  if (applyCooldownTimer) clearTimeout(applyCooldownTimer)
  applyCooldownTimer = setTimeout(() => {
    applyCooldownTimer = null
    clearFn()
  }, delaySeconds * 1000)
}

const mutations = {
  // ========== 一键应用按钮冷却 ==========

  // 设置冷却结束时间
  SET_APPLY_COOLDOWN_END_TIME: (state, timestamp) => {
    state.applyCooldownEndTime = timestamp
  },

  // 清除冷却时间
  CLEAR_APPLY_COOLDOWN: (state) => {
    state.applyCooldownEndTime = 0
  },

  // ========== 算法开关锁定 ==========

  // 设置开关锁定结束时间
  SET_SWITCH_LOCK_UNTIL: (state, timestamp) => {
    state.switchLockUntil = timestamp
  },

  // 清除开关锁定
  CLEAR_SWITCH_LOCK: (state) => {
    state.switchLockUntil = 0
  }
}

const actions = {
  // ========== 一键应用按钮冷却 ==========

  /**
   * 开始冷却
   * @param {number} duration 冷却时长（秒），默认20秒
   */
  startApplyCooldown({ commit }, duration = 20) {
    const endTime = Date.now() + duration * 1000
    commit('SET_APPLY_COOLDOWN_END_TIME', endTime)
    // store 自持定时器到点自动解锁，不依赖任何组件存活
    scheduleApplyCooldownClear(() => commit('CLEAR_APPLY_COOLDOWN'), duration)
  },

  /**
   * 清除冷却
   */
  clearApplyCooldown({ commit }) {
    // 清掉未触发的自动解锁定时器，避免之后误触发一次多余的 CLEAR
    if (applyCooldownTimer) {
      clearTimeout(applyCooldownTimer)
      applyCooldownTimer = null
    }
    commit('CLEAR_APPLY_COOLDOWN')
  },

  /**
   * 页面刷新后恢复冷却调度：
   * 持久化恢复的冷却结束时间若仍在未来，按剩余时长补排自动解锁；
   * 已过期则立即清掉，避免残留旧时间戳
   */
  restoreApplyCooldown({ state, commit }) {
    if (!state.applyCooldownEndTime) return
    const remaining = Math.ceil(
      (state.applyCooldownEndTime - Date.now()) / 1000
    )
    if (remaining > 0) {
      scheduleApplyCooldownClear(
        () => commit('CLEAR_APPLY_COOLDOWN'),
        remaining
      )
    } else {
      commit('CLEAR_APPLY_COOLDOWN')
    }
  },

  // ========== 算法开关锁定 ==========

  /**
   * 设置开关锁定
   * @param {number} duration 锁定时长（秒），默认20秒
   */
  setAlgorithmSwitchLock({ commit }, duration = 20) {
    const lockUntil = Date.now() + duration * 1000
    commit('SET_SWITCH_LOCK_UNTIL', lockUntil)
  },

  /**
   * 清除开关锁定
   */
  clearAlgorithmSwitchLock({ commit }) {
    commit('CLEAR_SWITCH_LOCK')
  }
}

const getters = {
  // ========== 一键应用按钮冷却 ==========

  /**
   * 是否在冷却中
   */
  isApplyInCooldown: (state) => {
    if (!state.applyCooldownEndTime) return false
    return Date.now() < state.applyCooldownEndTime
  },

  /**
   * 剩余冷却时间（秒）
   */
  applyCooldownRemaining: (state) => {
    if (!state.applyCooldownEndTime) return 0
    const remaining = Math.ceil((state.applyCooldownEndTime - Date.now()) / 1000)
    return Math.max(0, remaining)
  }
}

export default {
  namespaced: true,
  state,
  mutations,
  actions,
  getters
}
