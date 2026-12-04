<script setup>
/**
 * 下拉多选组件。
 *
 * 相比原生 select 的优势：支持多选、组内「或」语义、可清空、已选项可视化。
 * 交互增强：Esc 关闭、键盘可达、选中项高亮、清空按钮禁用态。
 *
 * 对外契约保持不变：v-model 双向绑定数组值，options 为 [{ value, label }]。
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  // 选项列表：[{ value, label }]
  options: { type: Array, default: () => [] },
  // 已选中的值数组
  modelValue: { type: Array, default: () => [] },
  // 未选中任何项时的占位文案
  placeholder: { type: String, default: '全部' },
  // 触发器的无障碍名称，未传时回落到 placeholder
  ariaLabel: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue'])

const open = ref(false)
const root = ref(null)

const selectedLabels = computed(() =>
  props.options
    .filter((option) => props.modelValue.includes(option.value))
    .map((option) => option.label)
)

function isSelected(value) {
  return props.modelValue.includes(value)
}

function toggle(value) {
  const next = isSelected(value)
    ? props.modelValue.filter((item) => item !== value)
    : [...props.modelValue, value]

  emit('update:modelValue', next)
}

function clear() {
  emit('update:modelValue', [])
}

function close() {
  open.value = false
}

function onDocumentClick(event) {
  if (root.value && !root.value.contains(event.target)) {
    close()
  }
}

function onKeydown(event) {
  if (event.key === 'Escape' && open.value) {
    event.stopPropagation()
    close()
  }
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="root" class="multi-select">
    <button
      class="multi-select-trigger"
      type="button"
      :aria-expanded="open"
      aria-haspopup="listbox"
      :aria-label="ariaLabel || placeholder"
      @click="open = !open"
    >
      <span v-if="selectedLabels.length === 0" class="multi-select-placeholder">
        {{ placeholder }}
      </span>

      <span v-else class="multi-select-tags">
        <span v-for="label in selectedLabels" :key="label" class="badge badge-info">
          {{ label }}
        </span>
      </span>

      <span class="multi-select-caret" :class="{ 'is-open': open }" aria-hidden="true">▾</span>
    </button>

    <div v-if="open" class="multi-select-panel" role="listbox" :aria-label="ariaLabel || placeholder">
      <div class="multi-select-actions">
        <span class="multi-select-count">已选 {{ modelValue.length }} 项</span>
        <button
          class="multi-select-clear"
          type="button"
          :disabled="modelValue.length === 0"
          @click="clear"
        >
          清空
        </button>
      </div>

      <div v-if="options.length === 0" class="multi-select-empty">暂无可选项</div>

      <label
        v-for="option in options"
        :key="option.value"
        class="multi-select-option"
        :class="{ 'is-checked': isSelected(option.value) }"
      >
        <input
          type="checkbox"
          :checked="isSelected(option.value)"
          @change="toggle(option.value)"
        />
        <span>{{ option.label }}</span>
      </label>
    </div>
  </div>
</template>
