<script setup>
/**
 * 全局确认弹窗容器，在 App 根节点挂载一次即可。
 * 支持 Esc 取消、点击遮罩取消、打开时锁定背景滚动。
 */
import { nextTick, ref, watch } from 'vue'
import { useConfirm } from '../composables/useConfirm'

const { state, accept, cancel } = useConfirm()
const confirmButton = ref(null)

function onKeydown(event) {
  if (event.key === 'Escape') {
    event.preventDefault()
    cancel()
  }
}

watch(state, async (value) => {
  if (value) {
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKeydown)
    // 焦点移入弹窗，键盘用户可直接操作；同时避免 Esc 误触发其他控件。
    await nextTick()
    confirmButton.value?.focus()
  } else {
    document.body.style.overflow = ''
    document.removeEventListener('keydown', onKeydown)
  }
})
</script>

<template>
  <div
    v-if="state"
    class="modal-backdrop"
    role="dialog"
    aria-modal="true"
    :aria-label="state.title"
    @click.self="cancel"
  >
    <div class="modal">
      <h2 class="modal-title">{{ state.title }}</h2>
      <p class="modal-body">{{ state.message }}</p>

      <div class="modal-actions">
        <button class="button" type="button" @click="cancel">
          {{ state.cancelText }}
        </button>
        <button
          ref="confirmButton"
          class="button"
          :class="state.danger ? 'button-danger-solid' : 'button-primary'"
          type="button"
          @click="accept"
        >
          {{ state.confirmText }}
        </button>
      </div>
    </div>
  </div>
</template>
