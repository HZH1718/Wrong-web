/**
 * 轻量 Toast 反馈。
 *
 * 用途：承载「保存成功 / 删除成功 / 操作失败」等一次性反馈，
 * 替代浏览器 alert，避免打断用户操作流。
 *
 * 用法：
 *   import { useToast } from '../composables/useToast'
 *   const toast = useToast()
 *   toast.success('科目已保存')
 */
import { readonly, ref } from 'vue'

let seed = 0
const items = ref([])

function push(type, message, duration) {
  const id = ++seed
  const ttl = duration ?? (type === 'error' ? 4500 : 2600)

  items.value = [...items.value, { id, type, message }]

  if (ttl > 0) {
    setTimeout(() => dismiss(id), ttl)
  }

  return id
}

function dismiss(id) {
  items.value = items.value.filter((item) => item.id !== id)
}

function clear() {
  items.value = []
}

export function useToast() {
  return {
    items: readonly(items),
    success: (message, duration) => push('success', message, duration),
    error: (message, duration) => push('error', message, duration),
    warning: (message, duration) => push('warning', message, duration),
    info: (message, duration) => push('info', message, duration),
    dismiss,
    clear
  }
}
