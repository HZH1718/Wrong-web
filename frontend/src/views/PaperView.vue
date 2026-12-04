<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { paperApi, subjectApi } from '../api'
import { useToast } from '../composables/useToast'

const router = useRouter()
const toast = useToast()

const papers = ref([])
const subjects = ref([])
const loading = ref(false)
const generating = ref(false)
const errorMessage = ref('')

const subjectMap = computed(() => {
  const map = {}
  subjects.value.forEach((subject) => {
    map[subject.subjectId] = subject.subjectName
  })
  return map
})

const form = reactive({
  subjectId: '',
  totalCount: '',
  choiceCount: '',
  blankCount: '',
  solveCount: ''
})

// 各题型数量之和，用于在填写总题数时给出提示（仅前端校验，不改变提交契约）。
const partsSum = computed(() => {
  const parts = [form.choiceCount, form.blankCount, form.solveCount]
  const filled = parts.filter((value) => value !== '' && value !== null && value !== undefined)
  if (filled.length === 0) return null
  return filled.reduce((sum, value) => sum + Number(value), 0)
})

const sumHint = computed(() => {
  if (partsSum.value === null) return ''
  if (form.totalCount === '') return `各题型合计 ${partsSum.value} 题`
  const total = Number(form.totalCount)
  if (Number.isNaN(total)) return ''
  return partsSum.value === total
    ? `各题型合计 ${partsSum.value} 题，与总题数一致`
    : `各题型合计 ${partsSum.value} 题，与总题数 ${total} 不一致，将以服务端规则为准`
})

async function loadData() {
  loading.value = true
  errorMessage.value = ''

  try {
    const [paperResponse, subjectResponse] = await Promise.all([
      paperApi.list(),
      subjectApi.list()
    ])

    papers.value = paperResponse.data.code === 200 ? paperResponse.data.data || [] : []
    subjects.value = subjectResponse.data.code === 200 ? subjectResponse.data.data || [] : []
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '试卷数据加载失败'
  } finally {
    loading.value = false
  }
}

function toNumber(value) {
  return value === '' || value === null || value === undefined ? null : Number(value)
}

async function generatePaper() {
  if (generating.value) return

  errorMessage.value = ''

  const payload = {
    subjectId: Number(form.subjectId),
    totalCount: toNumber(form.totalCount),
    choiceCount: toNumber(form.choiceCount),
    blankCount: toNumber(form.blankCount),
    solveCount: toNumber(form.solveCount)
  }

  generating.value = true

  try {
    const { data } = await paperApi.generate(payload)

    if (data.code !== 200) {
      errorMessage.value = data.message || '组卷失败'
      return
    }

    toast.success('试卷已生成')
    router.push(`/papers/${data.data.paperId}`)
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '组卷失败'
  } finally {
    generating.value = false
  }
}

function openPaper(paper) {
  router.push(`/papers/${paper.paperId}`)
}

onMounted(loadData)
</script>

<template>
  <div>
    <header class="page-header">
      <div>
        <h1>试卷中心</h1>
        <p>按科目随机组卷，永久保存历史试卷</p>
      </div>
    </header>

    <div v-if="errorMessage" class="error" role="alert">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span>{{ errorMessage }}</span>
    </div>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">随机组卷</h2>
        <span class="panel-subtitle">留空的题数将使用默认值</span>
      </div>

      <form @submit.prevent="generatePaper">
        <div class="form-grid">
          <div class="field is-required">
            <label for="paperSubjectId">抽题科目</label>
            <select id="paperSubjectId" v-model="form.subjectId" class="select" required>
              <option value="" disabled>请选择科目</option>
              <option v-for="subject in subjects" :key="subject.subjectId" :value="subject.subjectId">
                {{ subject.subjectName }}
              </option>
            </select>
          </div>

          <div class="field">
            <label for="totalCount">总题数</label>
            <input id="totalCount" v-model="form.totalCount" type="number" min="0" placeholder="默认 22" />
          </div>
        </div>

        <div class="form-section">
          <div class="form-section-title">各题型数量</div>
          <div class="form-grid">
            <div class="field">
              <label for="choiceCount">选择题数量</label>
              <input id="choiceCount" v-model="form.choiceCount" type="number" min="0" placeholder="默认 12" />
            </div>

            <div class="field">
              <label for="blankCount">填空题数量</label>
              <input id="blankCount" v-model="form.blankCount" type="number" min="0" placeholder="默认 5" />
            </div>

            <div class="field">
              <label for="solveCount">解答题数量</label>
              <input id="solveCount" v-model="form.solveCount" type="number" min="0" placeholder="默认 5" />
            </div>
          </div>

          <p v-if="sumHint" class="field-hint" style="margin-top: 12px">{{ sumHint }}</p>
        </div>

        <div class="form-actions">
          <button class="button button-primary" type="submit" :disabled="generating">
            <span v-if="generating" class="spinner" aria-hidden="true"></span>
            {{ generating ? '组卷中' : '生成试卷' }}
          </button>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">历史试卷</h2>
        <span class="panel-subtitle">共 {{ papers.length }} 份试卷</span>
      </div>

      <div v-if="loading" class="empty">
        <span class="spinner" aria-hidden="true"></span>
        <span class="empty-desc">正在加载试卷列表...</span>
      </div>

      <div v-else-if="papers.length === 0" class="empty">
        <span class="empty-title">暂无历史试卷</span>
        <span class="empty-desc">选择科目并生成第一份试卷</span>
      </div>

      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th class="is-num" style="width: 88px">试卷ID</th>
              <th>科目</th>
              <th class="is-num">总题数</th>
              <th class="is-num">选择题</th>
              <th class="is-num">填空题</th>
              <th class="is-num">解答题</th>
              <th>状态</th>
              <th class="is-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="paper in papers" :key="paper.paperId">
              <td class="is-num muted">{{ paper.paperId }}</td>
              <td>
                <span class="cell-title">{{ subjectMap[paper.subjectId] || `科目 #${paper.subjectId}` }}</span>
              </td>
              <td class="is-num"><strong>{{ paper.totalCount }}</strong></td>
              <td class="is-num">{{ paper.choiceCount }}</td>
              <td class="is-num">{{ paper.blankCount }}</td>
              <td class="is-num">{{ paper.solveCount }}</td>
              <td>
                <span :class="['badge', paper.status === 1 ? 'badge-success' : 'badge-warning']">
                  <span class="status-dot" aria-hidden="true"></span>
                  {{ paper.status === 1 ? '已提交' : '未提交' }}
                </span>
              </td>
              <td class="is-actions">
                <button class="button button-text" type="button" @click="openPaper(paper)">
                  查看
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
