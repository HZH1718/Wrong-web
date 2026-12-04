<script setup>
/**
 * 分页组件。
 *
 * 增强点：页码直达、每页条数可选、省略号折叠、首尾页跳转。
 * 契约不变：仅通过 update:page / update:size 事件向外通知，
 * 数据请求仍由父组件负责。
 */
import { computed } from 'vue'

const props = defineProps({
  page: { type: Number, required: true },
  size: { type: Number, required: true },
  total: { type: Number, default: 0 },
  sizeOptions: { type: Array, default: () => [10, 20, 50] },
  disabled: { type: Boolean, default: false }
})

const emit = defineEmits(['update:page', 'update:size'])

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.size)))

const rangeText = computed(() => {
  if (props.total === 0) return '共 0 条'
  const start = (props.page - 1) * props.size + 1
  const end = Math.min(props.page * props.size, props.total)
  return `第 ${start}-${end} 条 / 共 ${props.total} 条`
})

/**
 * 生成页码序列：首尾页始终显示，中间超过 7 页时用省略号折叠。
 * 返回值中的 -1 代表省略号占位。
 */
const pages = computed(() => {
  const last = totalPages.value
  const current = props.page

  if (last <= 7) {
    return Array.from({ length: last }, (_, i) => i + 1)
  }

  const result = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(last - 1, current + 1)

  if (start > 2) result.push(-1)
  for (let i = start; i <= end; i += 1) result.push(i)
  if (end < last - 1) result.push(-1)

  result.push(last)
  return result
})

function goTo(target) {
  if (props.disabled) return
  if (target < 1 || target > totalPages.value || target === props.page) return
  emit('update:page', target)
}

function changeSize(event) {
  const next = Number(event.target.value)
  if (next !== props.size) emit('update:size', next)
}
</script>

<template>
  <div class="pagination">
    <div class="pagination-info">{{ rangeText }}</div>

    <div class="pagination-controls">
      <button
        class="page-number"
        type="button"
        :disabled="disabled || page <= 1"
        aria-label="首页"
        @click="goTo(1)"
      >
        «
      </button>
      <button
        class="page-number"
        type="button"
        :disabled="disabled || page <= 1"
        aria-label="上一页"
        @click="goTo(page - 1)"
      >
        ‹
      </button>

      <template v-for="(item, index) in pages" :key="`${item}-${index}`">
        <span v-if="item === -1" class="page-ellipsis" aria-hidden="true">…</span>
        <button
          v-else
          class="page-number"
          :class="{ 'is-active': item === page }"
          type="button"
          :disabled="disabled"
          :aria-current="item === page ? 'page' : undefined"
          :aria-label="`第 ${item} 页`"
          @click="goTo(item)"
        >
          {{ item }}
        </button>
      </template>

      <button
        class="page-number"
        type="button"
        :disabled="disabled || page >= totalPages"
        aria-label="下一页"
        @click="goTo(page + 1)"
      >
        ›
      </button>
      <button
        class="page-number"
        type="button"
        :disabled="disabled || page >= totalPages"
        aria-label="末页"
        @click="goTo(totalPages)"
      >
        »
      </button>
    </div>

    <label class="page-size">
      <span>每页</span>
      <select :value="size" :disabled="disabled" @change="changeSize">
        <option v-for="option in sizeOptions" :key="option" :value="option">
          {{ option }} 条
        </option>
      </select>
    </label>
  </div>
</template>
