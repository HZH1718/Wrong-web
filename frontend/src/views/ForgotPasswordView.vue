<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { userApi } from '../api'
import { useToast } from '../composables/useToast'
import logoUrl from '../assets/logo.png'

const EMAIL_PATTERN = /^[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}$/
const PHONE_PATTERN = /^1[3-9]\d{9}$/

const router = useRouter()
const toast = useToast()
const step = ref(1)
const done = ref(false)
const verifyForm = reactive({ email: '', phone: '' })
const resetForm = reactive({ newPassword: '', confirmPassword: '' })
const resetToken = ref('')
const errorMessage = ref('')
const loading = ref(false)
const showPassword = ref(false)

async function verify() {
  if (loading.value) return

  errorMessage.value = ''

  if (!verifyForm.email.trim()) {
    errorMessage.value = '请输入邮箱'
    return
  }
  if (!EMAIL_PATTERN.test(verifyForm.email.trim())) {
    errorMessage.value = '邮箱格式不正确'
    return
  }
  if (!verifyForm.phone.trim()) {
    errorMessage.value = '请输入手机号'
    return
  }
  if (!PHONE_PATTERN.test(verifyForm.phone.trim())) {
    errorMessage.value = '手机号格式不正确，必须为 11 位手机号'
    return
  }

  loading.value = true

  try {
    const { data } = await userApi.verifyIdentity({
      email: verifyForm.email.trim(),
      phone: verifyForm.phone.trim()
    })

    if (data.code !== 200) {
      errorMessage.value = data.message || '账号不存在或信息不符'
      return
    }

    resetToken.value = data.data.token
    step.value = 2
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '验证失败，请检查网络或后端服务'
  } finally {
    loading.value = false
  }
}

async function reset() {
  if (loading.value) return

  errorMessage.value = ''

  if (resetForm.newPassword.length < 6) {
    errorMessage.value = '密码长度不能少于6位'
    return
  }
  if (resetForm.newPassword !== resetForm.confirmPassword) {
    errorMessage.value = '两次输入的密码不一致'
    return
  }

  loading.value = true

  try {
    const { data } = await userApi.resetPassword({
      token: resetToken.value,
      newPassword: resetForm.newPassword
    })

    if (data.code !== 200) {
      errorMessage.value = data.message || '密码修改失败'
      return
    }

    done.value = true
    toast.success('密码修改成功')
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '密码修改失败，请检查网络或后端服务'
  } finally {
    loading.value = false
  }
}

function backToVerify() {
  step.value = 1
  done.value = false
  errorMessage.value = ''
  resetToken.value = ''
  resetForm.newPassword = ''
  resetForm.confirmPassword = ''
}
</script>

<template>
  <section class="auth-card">
    <img class="auth-logo" :src="logoUrl" alt="WrongWeb 错题管理系统" />

    <h1>忘记密码</h1>
    <p class="auth-subtitle">
      <template v-if="done">密码已修改成功，请使用新密码登录</template>
      <template v-else>通过注册邮箱与手机号验证身份后重设密码</template>
    </p>

    <!-- 步骤指示：让用户明确当前处于流程的哪一步 -->
    <div v-if="!done" class="steps" aria-label="找回密码步骤">
      <span class="step" :class="{ 'is-active': step === 1, 'is-done': step > 1 }">
        <span class="step-num">{{ step > 1 ? '✓' : 1 }}</span>
        验证身份
      </span>
      <span class="step-sep" aria-hidden="true"></span>
      <span class="step" :class="{ 'is-active': step === 2 }">
        <span class="step-num">2</span>
        设置新密码
      </span>
    </div>

    <div v-if="errorMessage" class="error" role="alert">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span>{{ errorMessage }}</span>
    </div>

    <template v-if="done">
      <RouterLink class="button button-primary button-block" to="/login">返回登录</RouterLink>
    </template>

    <template v-else-if="step === 1">
      <form @submit.prevent="verify">
        <div class="field is-required">
          <label for="email">邮箱</label>
          <input
            id="email"
            v-model="verifyForm.email"
            type="email"
            required
            autocomplete="username"
            placeholder="请输入注册邮箱"
          />
        </div>

        <div class="field is-required">
          <label for="phone">手机号码</label>
          <input
            id="phone"
            v-model="verifyForm.phone"
            type="tel"
            required
            inputmode="numeric"
            maxlength="11"
            autocomplete="tel"
            placeholder="请输入注册时填写的手机号"
          />
        </div>

        <button class="button button-primary" type="submit" :disabled="loading">
          <span v-if="loading" class="spinner" aria-hidden="true"></span>
          {{ loading ? '验证中...' : '验证' }}
        </button>
      </form>

      <div class="auth-divider">或</div>

      <div class="auth-footer">
        <span>想起密码了？</span>
        <RouterLink class="auth-link" to="/login">返回登录</RouterLink>
      </div>
    </template>

    <template v-else>
      <form @submit.prevent="reset">
        <div class="field is-required">
          <label for="newPassword">新密码</label>
          <input
            id="newPassword"
            v-model="resetForm.newPassword"
            :type="showPassword ? 'text' : 'password'"
            required
            minlength="6"
            autocomplete="new-password"
            placeholder="请输入不少于 6 位的新密码"
          />
        </div>

        <div class="field is-required">
          <label for="confirmPassword">确认新密码</label>
          <input
            id="confirmPassword"
            v-model="resetForm.confirmPassword"
            :type="showPassword ? 'text' : 'password'"
            required
            minlength="6"
            autocomplete="new-password"
            placeholder="请再次输入新密码"
          />
          <label class="field-check">
            <input v-model="showPassword" type="checkbox" />
            <span>显示密码</span>
          </label>
        </div>

        <button class="button button-primary" type="submit" :disabled="loading">
          <span v-if="loading" class="spinner" aria-hidden="true"></span>
          {{ loading ? '提交中...' : '确认修改' }}
        </button>
      </form>

      <div class="auth-divider">或</div>

      <div class="auth-footer">
        <button class="auth-link" type="button" @click="backToVerify">返回上一步</button>
        <span aria-hidden="true">·</span>
        <RouterLink class="auth-link" to="/login">返回登录</RouterLink>
      </div>
    </template>
  </section>
</template>
