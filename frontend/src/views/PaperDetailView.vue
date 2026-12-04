<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { paperApi, subjectApi } from '../api'
import { useConfirm } from '../composables/useConfirm'
import { useToast } from '../composables/useToast'
import MathText from '../components/MathText.vue'

const route = useRoute()
const router = useRouter()
const { confirm } = useConfirm()
const toast = useToast()

const paper = ref(null)
const subjectName = ref('')
const loading = ref(false)
const submitting = ref(false)
const errorMessage = ref('')
const expandedIds = ref(new Set())

const isSubmitted = computed(() => paper.value?.status === 1)

function toggleAnalysis(key) {
  const next = new Set(expandedIds.value)

  if (next.has(key)) {
    next.delete(key)
  } else {
    next.add(key)
  }

  expandedIds.value = next
}

function formatTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

async function loadPaper() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data } = await paperApi.detail(route.params.paperId)

    if (data.code !== 200) {
      errorMessage.value = data.message || '试卷加载失败'
      return
    }

    paper.value = data.data
    await loadSubjectName(data.data?.subjectId)
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '试卷加载失败'
  } finally {
    loading.value = false
  }
}

// 试卷详情接口只返回 subjectId，这里补查科目名用于展示；失败时静默降级为 ID。
async function loadSubjectName(subjectId) {
  if (!subjectId) return

  try {
    const { data } = await subjectApi.list()
    if (data.code === 200) {
      const matched = (data.data || []).find((item) => item.subjectId === subjectId)
      subjectName.value = matched?.subjectName || ''
    }
  } catch {
    subjectName.value = ''
  }
}

async function submitPaper() {
  if (submitting.value) return

  const ok = await confirm({
    title: '提交试卷',
    message: '提交后可以查看完整答案与解题过程，且无法再次修改，确认提交吗？',
    confirmText: '确认提交',
    danger: false
  })

  if (!ok) return

  submitting.value = true
  errorMessage.value = ''

  try {
    const { data } = await paperApi.submit(route.params.paperId)

    if (data.code === 200) {
      toast.success('试卷已提交，答案已解锁')
      await loadPaper()
    } else {
      errorMessage.value = data.message || '提交失败'
    }
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '提交失败，请检查网络或后端服务'
  } finally {
    submitting.value = false
  }
}

onMounted(loadPaper)
</script>

<template>
  <div>
    <header class="page-header">
      <div>
        <h1>试卷详情</h1>
        <p v-if="paper">
          试卷 #{{ paper.paperId }}
          <template v-if="subjectName"> · {{ subjectName }}</template>
        </p>
      </div>

      <div class="page-header-actions">
        <button class="button" type="button" @click="router.push('/papers')">返回列表</button>
        <button
          v-if="paper && paper.status === 0"
          class="button button-primary"
          type="button"
          :disabled="submitting"
          @click="submitPaper"
        >
          <span v-if="submitting" class="spinner" aria-hidden="true"></span>
          {{ submitting ? '提交中' : '提交试卷' }}
        </button>
      </div>
    </header>

    <div v-if="errorMessage" class="error" role="alert">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span>{{ errorMessage }}</span>
    </div>

    <div v-if="loading" class="empty">
      <span class="spinner" aria-hidden="true"></span>
      <span class="empty-desc">正在加载试卷...</span>
    </div>

    <template v-else-if="paper">
      <section class="grid grid-4" style="margin-bottom: 16px">
        <div class="stat-card" :class="{ 'is-primary': isSubmitted }">
          <div class="stat-label">状态</div>
          <div>
            <span :class="['badge', isSubmitted ? 'badge-success' : 'badge-warning']">
              <span class="status-dot" aria-hidden="true"></span>
              {{ isSubmitted ? '已提交' : '未提交' }}
            </span>
          </div>
          <div class="stat-meta">{{ isSubmitted ? '答案已解锁' : '提交后查看答案' }}</div>
        </div>

        <div class="stat-card">
          <div class="stat-label">总题数</div>
          <div class="stat-value">{{ paper.totalCount }}</div>
        </div>

        <div class="stat-card">
          <div class="stat-label">选择 / 填空 / 解答</div>
          <div class="stat-value">
            {{ paper.choiceCount }} / {{ paper.blankCount }} / {{ paper.solveCount }}
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-label">提交时间</div>
          <div class="stat-value" style="font-size: 18px">{{ formatTime(paper.submittedAt) }}</div>
        </div>
      </section>

      <div v-if="!isSubmitted" class="paper-hint">
        当前试卷尚未提交，答案与解题过程已隐藏。完成作答后点击右上角「提交试卷」即可查看。
      </div>

      <section class="question-list">
        <article
          v-for="(question, index) in paper.questions"
          :key="question.mistakeId"
          class="question-card"
        >
          <div class="paper-question-head">
            <span class="question-index">{{ index + 1 }}</span>
            <span v-if="question.knowledgePoint" class="badge badge-neutral">
              {{ question.knowledgePoint }}
            </span>
          </div>

          <div class="question-stem">
            <MathText :text="question.questionContent" />
          </div>

          <template v-if="isSubmitted">
            <dl class="answer-line">
              <div class="answer-item is-wrong">
                <dt>错误答案</dt>
                <dd><MathText :text="question.wrongAnswer" /></dd>
              </div>
              <div class="answer-item is-correct">
                <dt>正确答案</dt>
                <dd><MathText :text="question.correctAnswer" /></dd>
              </div>
            </dl>

            <div v-if="question.analysis" class="analysis-block">
              <button
                class="analysis-toggle"
                type="button"
                :aria-expanded="expandedIds.has(`${question.mistakeId}-${index}`)"
                @click="toggleAnalysis(`${question.mistakeId}-${index}`)"
              >
                <span
                  class="analysis-caret"
                  :class="{ 'is-open': expandedIds.has(`${question.mistakeId}-${index}`) }"
                  aria-hidden="true"
                >▸</span>
                {{ expandedIds.has(`${question.mistakeId}-${index}`) ? '收起解题过程' : '查看解题过程' }}
              </button>

              <div v-if="expandedIds.has(`${question.mistakeId}-${index}`)" class="analysis-content">
                <MathText :text="question.analysis" />
              </div>
            </div>
          </template>
        </article>
      </section>
    </template>

    <div v-else-if="!errorMessage" class="empty">
      <span class="empty-title">未找到该试卷</span>
      <RouterLink class="button button-sm empty-action" to="/papers">返回试卷中心</RouterLink>
    </div>
  </div>
</template>
