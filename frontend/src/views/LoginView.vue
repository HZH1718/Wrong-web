<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { storeUser, userApi } from '../api'
import { useToast } from '../composables/useToast'
import logoUrl from '../assets/logo.png'

const router = useRouter()
const toast = useToast()
const form = reactive({
  account: '',
  password: ''
})
const errorMessage = ref('')
const loading = ref(false)
const showPassword = ref(false)

async function submit() {
  if (loading.value) return

  errorMessage.value = ''
  loading.value = true

  try {
    const { data } = await userApi.login(form)

    if (data.code !== 200) {
      errorMessage.value = data.message || '登录失败'
      return
    }

    storeUser(data.data)
    toast.success('登录成功')
    router.push('/')
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '登录失败，请检查网络或后端服务'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <section class="auth-card">
    <img class="auth-logo" :src="logoUrl" alt="WrongWeb 错题管理系统" />

    <h1>登录</h1>
    <p>使用注册邮箱登录错题管理系统</p>

    <div v-if="errorMessage" class="error" role="alert">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span>{{ errorMessage }}</span>
    </div>

    <form @submit.prevent="submit">
      <div class="field is-required">
        <label for="account">邮箱</label>
        <input
          id="account"
          v-model="form.account"
          type="email"
          required
          autocomplete="username"
          placeholder="请输入注册邮箱"
        />
      </div>

      <div class="field is-required">
        <label for="password">密码</label>
        <input
          id="password"
          v-model="form.password"
          :type="showPassword ? 'text' : 'password'"
          required
          autocomplete="current-password"
          placeholder="请输入密码"
        />
        <label class="field-check">
          <input v-model="showPassword" type="checkbox" />
          <span>显示密码</span>
        </label>
      </div>

      <button class="button button-primary" type="submit" :disabled="loading">
        <span v-if="loading" class="spinner" aria-hidden="true"></span>
        {{ loading ? '登录中...' : '登录' }}
      </button>
    </form>

    <div class="auth-links">
      <RouterLink class="auth-link" to="/forgot-password">忘记密码？</RouterLink>
    </div>

    <div class="auth-divider">或</div>

    <div class="auth-footer">
      <span>还没有账号？</span>
      <RouterLink class="auth-link" to="/register">立即注册</RouterLink>
    </div>
  </section>
</template>
