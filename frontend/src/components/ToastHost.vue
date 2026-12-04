<script setup>
/**
 * 全局 Toast 容器，在 App 根节点挂载一次即可。
 */
import { useToast } from '../composables/useToast'

const toast = useToast()

const ICONS = {
  success: '✓',
  error: '!',
  warning: '!',
  info: 'i'
}
</script>

<template>
  <div class="toast-stack" role="status" aria-live="polite">
    <TransitionGroup name="toast">
      <div
        v-for="item in toast.items.value"
        :key="item.id"
        class="toast"
        :class="`toast-${item.type}`"
      >
        <span class="toast-icon" aria-hidden="true">{{ ICONS[item.type] || 'i' }}</span>
        <span>{{ item.message }}</span>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-icon {
  flex: none;
  display: inline-grid;
  place-items: center;
  width: 16px;
  height: 16px;
  margin-top: 2px;
  border-radius: 50%;
  background: currentColor;
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
}

.toast-success .toast-icon {
  color: var(--success);
}

.toast-error .toast-icon {
  color: var(--danger);
}

.toast-warning .toast-icon {
  color: var(--warning);
}

.toast-info .toast-icon {
  color: var(--info);
}
</style>
