/**
 * Promise 化的确认弹窗。
 *
 * 用途：替代 window.confirm —— 原生弹窗会阻塞主线程、样式与系统耦合、
 * 在移动端体验差，且无法展示业务上下文（如「该科目下有 12 道错题」）。
 *
 * 用法与 window.confirm 保持一致的返回语义，便于平滑替换：
 *   const ok = await confirm({ title: '删除科目', message: '...' })
 *   if (!ok) return
 */
import { readonly, ref } from 'vue'

const state = ref(null)
let resolver = null

function close(result) {
  state.value = null
  if (resolver) {
    resolver(result)
    resolver = null
  }
}

export function useConfirm() {
  /**
   * @param {{ title?: string, message: string, confirmText?: string,
   *           cancelText?: string, danger?: boolean }} options
   * @returns {Promise<boolean>} 用户确认返回 true，取消返回 false
   */
  function confirm(options) {
    // 若上一个弹窗尚未关闭，先按取消处理，避免悬挂的 Promise。
    if (resolver) {
      close(false)
    }

    state.value = {
      title: options.title || '操作确认',
      message: options.message || '',
      confirmText: options.confirmText || '确认',
      cancelText: options.cancelText || '取消',
      danger: options.danger !== false
    }

    return new Promise((resolve) => {
      resolver = resolve
    })
  }

  return {
    state: readonly(state),
    confirm,
    accept: () => close(true),
    cancel: () => close(false)
  }
}
