<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import { clearUser, getStoredUser } from './api'
import { useConfirm } from './composables/useConfirm'
import { useToast } from './composables/useToast'
import ConfirmHost from './components/ConfirmHost.vue'
import ToastHost from './components/ToastHost.vue'
import logoUrl from './assets/logo.png'

const route = useRoute()
const router = useRouter()
const currentUser = ref(getStoredUser())
const navOpen = ref(false)
const { confirm } = useConfirm()
const toast = useToast()

const isAuthPage = computed(() => Boolean(route.meta.public))

const displayName = computed(
  () => currentUser.value?.account || currentUser.value?.email || currentUser.value?.userId || '当前用户'
)

// 取首字符作为头像文字；中文取末字更符合习惯，英文取首字母大写。
const avatarText = computed(() => {
  const name = String(displayName.value).trim()
  if (!name) return 'U'
  return /[\u4e00-\u9fa5]/.test(name) ? name.slice(-1) : name.slice(0, 1).toUpperCase()
})

const currentTitle = computed(() => route.meta.title || '')

// 路由切换后自动收起移动端抽屉，避免遮挡内容。
watch(
  () => route.fullPath,
  () => {
    navOpen.value = false
  }
)

async function logout() {
  const ok = await confirm({
    title: '退出登录',
    message: '退出后需要重新登录才能查看错题数据，确认退出吗？',
    confirmText: '退出登录',
    danger: false
  })

  if (!ok) return

  clearUser()
  currentUser.value = null
  navOpen.value = false
  toast.success('已退出登录')
  router.push('/login')
}
</script>

<template>
  <div v-if="isAuthPage" class="auth-shell">
    <RouterView />
  </div>

  <div v-else class="app-shell">
    <!-- 移动端顶栏：仅窄屏显示 -->
    <header class="mobile-topbar">
      <button
        class="mobile-menu-btn"
        type="button"
        aria-label="打开导航菜单"
        :aria-expanded="navOpen"
        @click="navOpen = true"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M2.5 4.5h13M2.5 9h13M2.5 13.5h13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        </svg>
      </button>
      <img :src="logoUrl" alt="WrongWeb" />
      <span class="mobile-topbar-title">{{ currentTitle }}</span>
    </header>

    <div v-if="navOpen" class="nav-backdrop" @click="navOpen = false"></div>

    <aside class="sidebar" :class="{ 'is-open': navOpen }">
      <div class="sidebar-brand">
        <img :src="logoUrl" alt="WrongWeb 错题管理系统" />
      </div>

      <div class="sidebar-section-label">错题管理</div>

      <nav aria-label="主导航">
        <RouterLink to="/">
          <svg class="nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2 7.2 8 2.2l6 5v6.3a.5.5 0 0 1-.5.5H10v-4H6v4H2.5a.5.5 0 0 1-.5-.5V7.2Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
          </svg>
          <span>首页</span>
        </RouterLink>

        <RouterLink to="/subjects">
          <svg class="nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2.5 3.5h4a1.5 1.5 0 0 1 1.5 1.5v8.5a1.2 1.2 0 0 0-1.2-1.2H2.5V3.5Zm11 0h-4A1.5 1.5 0 0 0 8 5v8.5a1.2 1.2 0 0 1 1.2-1.2h4.3V3.5Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" />
          </svg>
          <span>科目管理</span>
        </RouterLink>

        <RouterLink to="/question-types">
          <svg class="nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <rect x="2.2" y="2.2" width="4.6" height="4.6" rx="1" stroke="currentColor" stroke-width="1.3" />
            <rect x="9.2" y="2.2" width="4.6" height="4.6" rx="1" stroke="currentColor" stroke-width="1.3" />
            <rect x="2.2" y="9.2" width="4.6" height="4.6" rx="1" stroke="currentColor" stroke-width="1.3" />
            <rect x="9.2" y="9.2" width="4.6" height="4.6" rx="1" stroke="currentColor" stroke-width="1.3" />
          </svg>
          <span>题型管理</span>
        </RouterLink>

        <RouterLink to="/mistakes">
          <svg class="nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M3 2.5h10v11H3v-11Zm2.2 3h5.6m-5.6 2.6h5.6m-5.6 2.6h3.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
          <span>错题管理</span>
        </RouterLink>

        <RouterLink to="/mistake-browse">
          <svg class="nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="7.2" cy="7.2" r="4.5" stroke="currentColor" stroke-width="1.3" />
            <path d="m10.6 10.6 3 3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
          </svg>
          <span>错题展示</span>
        </RouterLink>

        <RouterLink to="/papers">
          <svg class="nav-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M4 2.2h6l3 3v8.6H4V2.2Zm6 0v3h3M6.2 8h5m-5 2.4h5" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round" />
          </svg>
          <span>试卷中心</span>
        </RouterLink>
      </nav>

      <!-- 用户区：移动端同样可见，修复原先窄屏无法退出登录的缺陷 -->
      <div class="sidebar-footer">
        <div class="sidebar-user">
          <span class="user-avatar" aria-hidden="true">{{ avatarText }}</span>
          <div class="user-meta">
            <div class="user-name" :title="displayName">{{ displayName }}</div>
            <div class="user-role">已登录</div>
          </div>
        </div>

        <button class="button button-sm sidebar-logout" type="button" @click="logout">
          退出登录
        </button>
      </div>
    </aside>

    <main class="main-content">
      <div class="main-inner">
        <RouterView />
      </div>
    </main>
  </div>

  <ConfirmHost />
  <ToastHost />
</template>
