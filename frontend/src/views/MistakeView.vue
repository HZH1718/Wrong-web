<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { mistakeApi, questionTypeApi, subjectApi } from '../api'
import { useConfirm } from '../composables/useConfirm'
import { useToast } from '../composables/useToast'
import MathText from '../components/MathText.vue'

const { confirm } = useConfirm()
const toast = useToast()

const mistakes = ref([])
const subjects = ref([])
const questionTypes = ref([])
const loading = ref(false)
const saving = ref(false)
const deletingId = ref(null)
const errorMessage = ref('')
const editingId = ref(null)
const expandedIds = ref(new Set())
const formSection = ref(null)

const form = reactive({
  subjectId: '',
  questionTypeId: '',
  questionContent: '',
  wrongAnswer: '',
  correctAnswer: '',
  entryTime: '',
  knowledgePoint: '',
  analysis: ''
})

function toggleAnalysis(mistakeId) {
  const next = new Set(expandedIds.value)

  if (next.has(mistakeId)) {
    next.delete(mistakeId)
  } else {
    next.add(mistakeId)
  }

  expandedIds.value = next
}

const subjectMap = computed(() => {
  const map = {}
  subjects.value.forEach((subject) => {
    map[subject.subjectId] = subject.subjectName
  })
  return map
})

const questionTypeMap = computed(() => {
  const map = {}
  questionTypes.value.forEach((questionType) => {
    map[questionType.questionTypeId] = questionType.typeName
  })
  return map
})

async function loadBaseData() {
  const [subjectResponse, typeResponse] = await Promise.all([
    subjectApi.list(),
    questionTypeApi.list()
  ])

  subjects.value = subjectResponse.data.code === 200 ? subjectResponse.data.data || [] : []
  questionTypes.value = typeResponse.data.code === 200 ? typeResponse.data.data || [] : []
}

async function loadMistakes() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data } = await mistakeApi.list()
    mistakes.value = data.code === 200 ? data.data || [] : []
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '错题列表加载失败'
    mistakes.value = []
  } finally {
    loading.value = false
  }
}

function resetForm() {
  editingId.value = null
  form.subjectId = ''
  form.questionTypeId = ''
  form.questionContent = ''
  form.wrongAnswer = ''
  form.correctAnswer = ''
  form.entryTime = ''
  form.knowledgePoint = ''
  form.analysis = ''
}

function startEdit(mistake) {
  editingId.value = mistake.mistakeId
  form.subjectId = mistake.subjectId
  form.questionTypeId = mistake.questionTypeId
  form.questionContent = mistake.questionContent
  form.wrongAnswer = mistake.wrongAnswer
  form.correctAnswer = mistake.correctAnswer
  form.entryTime = mistake.entryTime ? mistake.entryTime.slice(0, 16) : ''
  form.knowledgePoint = mistake.knowledgePoint || ''
  form.analysis = mistake.analysis || ''

  // 编辑入口在列表底部，表单在顶部：滚动到表单并聚焦，避免用户「点了没反应」。
  formSection.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

async function submit() {
  if (saving.value) return

  errorMessage.value = ''

  const payload = {
    subjectId: Number(form.subjectId),
    questionTypeId: Number(form.questionTypeId),
    questionContent: form.questionContent,
    wrongAnswer: form.wrongAnswer,
    correctAnswer: form.correctAnswer,
    entryTime: form.entryTime || null,
    knowledgePoint: form.knowledgePoint,
    analysis: form.analysis
  }

  saving.value = true

  try {
    const response = editingId.value
      ? await mistakeApi.update(editingId.value, payload)
      : await mistakeApi.create(payload)

    if (response.data.code !== 200) {
      errorMessage.value = response.data.message || '错题保存失败'
      return
    }

    toast.success(editingId.value ? '错题已更新' : '错题已录入')
    resetForm()
    await loadMistakes()
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '错题保存失败'
  } finally {
    saving.value = false
  }
}

async function removeMistake(mistake) {
  const ok = await confirm({
    title: '删除错题',
    message: '确认删除这条错题吗？删除后无法恢复。',
    confirmText: '确认删除'
  })

  if (!ok) return

  deletingId.value = mistake.mistakeId
  errorMessage.value = ''

  try {
    const { data } = await mistakeApi.delete(mistake.mistakeId)

    if (data.code === 200) {
      toast.success('错题已删除')
      if (editingId.value === mistake.mistakeId) resetForm()
      await loadMistakes()
    } else {
      errorMessage.value = data.message || '删除失败'
    }
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '删除失败，请检查网络或后端服务'
  } finally {
    deletingId.value = null
  }
}

onMounted(async () => {
  try {
    await loadBaseData()
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '基础数据加载失败'
  }
  await loadMistakes()
})
</script>

<template>
  <div>
    <header class="page-header">
      <div>
        <h1>错题管理</h1>
        <p>录入、修改和删除当前用户的错题</p>
      </div>
    </header>

    <div v-if="errorMessage" class="error" role="alert">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span>{{ errorMessage }}</span>
    </div>

    <section ref="formSection" class="panel">
      <div class="panel-header">
        <h2 class="panel-title">{{ editingId ? '编辑错题' : '录入错题' }}</h2>
        <span v-if="editingId" class="badge badge-info">编辑中 · #{{ editingId }}</span>
      </div>

      <form @submit.prevent="submit">
        <!-- 分组一：归类信息 -->
        <div class="form-section">
          <div class="form-section-title">归类信息</div>
          <div class="form-grid">
            <div class="field is-required">
              <label for="subjectId">科目</label>
              <select id="subjectId" v-model="form.subjectId" class="select" required>
                <option value="" disabled>请选择科目</option>
                <option v-for="subject in subjects" :key="subject.subjectId" :value="subject.subjectId">
                  {{ subject.subjectName }}
                </option>
              </select>
            </div>

            <div class="field is-required">
              <label for="questionTypeId">题型</label>
              <select id="questionTypeId" v-model="form.questionTypeId" class="select" required>
                <option value="" disabled>请选择题型</option>
                <option
                  v-for="questionType in questionTypes"
                  :key="questionType.questionTypeId"
                  :value="questionType.questionTypeId"
                >
                  {{ questionType.typeName }}
                </option>
              </select>
            </div>

            <div class="field">
              <label for="entryTime">录入时间</label>
              <input id="entryTime" v-model="form.entryTime" type="datetime-local" />
              <span class="field-hint">留空时由服务端取当前时间</span>
            </div>

            <div class="field">
              <label for="knowledgePoint">知识点</label>
              <input
                id="knowledgePoint"
                v-model="form.knowledgePoint"
                maxlength="100"
                placeholder="例如：泰勒展开"
              />
            </div>
          </div>
        </div>

        <!-- 分组二：题目与答案 -->
        <div class="form-section">
          <div class="form-section-title">题目与答案</div>
          <div class="form-grid">
            <div class="field is-required field-full">
              <label for="questionContent">题干</label>
              <textarea
                id="questionContent"
                v-model="form.questionContent"
                required
                placeholder="支持 LaTeX：行内 $x^2$，行间 $$...$$"
              ></textarea>
            </div>

            <div class="field is-required">
              <label for="wrongAnswer">错误答案</label>
              <textarea id="wrongAnswer" v-model="form.wrongAnswer" required></textarea>
            </div>

            <div class="field is-required">
              <label for="correctAnswer">正确答案</label>
              <textarea id="correctAnswer" v-model="form.correctAnswer" required></textarea>
            </div>
          </div>
        </div>

        <!-- 分组三：解析 -->
        <div class="form-section">
          <div class="form-section-title">解题过程</div>
          <div class="field">
            <label for="analysis">解题过程</label>
            <textarea
              id="analysis"
              v-model="form.analysis"
              rows="5"
              placeholder="可填写解题步骤与过程，支持 LaTeX：行内 $x^2$，行间 $$...$$"
            ></textarea>
            <span class="field-hint">选填。录入后可在错题卡片中折叠查看</span>
          </div>
        </div>

        <div class="form-actions">
          <button class="button button-primary" type="submit" :disabled="saving">
            <span v-if="saving" class="spinner" aria-hidden="true"></span>
            {{ saving ? '保存中' : editingId ? '保存修改' : '录入错题' }}
          </button>
          <button class="button" type="button" :disabled="saving" @click="resetForm">
            {{ editingId ? '取消编辑' : '重置' }}
          </button>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">错题列表</h2>
        <span class="panel-subtitle">共 {{ mistakes.length }} 道错题</span>
      </div>

      <div v-if="loading" class="empty">
        <span class="spinner" aria-hidden="true"></span>
        <span class="empty-desc">正在加载错题列表...</span>
      </div>

      <div v-else-if="mistakes.length === 0" class="empty">
        <span class="empty-title">暂无错题</span>
        <span class="empty-desc">在上方表单填写题目与答案即可录入</span>
      </div>

      <div v-else class="question-list">
        <article v-for="mistake in mistakes" :key="mistake.mistakeId" class="question-card">
          <div class="question-head">
            <span class="badge badge-info">
              {{ subjectMap[mistake.subjectId] || '未知科目' }}
            </span>
            <span class="badge badge-warning">
              {{ questionTypeMap[mistake.questionTypeId] || '未知题型' }}
            </span>
            <span v-if="mistake.entryTime" class="question-time">{{ mistake.entryTime }}</span>
          </div>

          <div class="question-stem">
            <MathText :text="mistake.questionContent" />
          </div>

          <dl class="answer-line">
            <div class="answer-item is-wrong">
              <dt>错误答案</dt>
              <dd><MathText :text="mistake.wrongAnswer" /></dd>
            </div>
            <div class="answer-item is-correct">
              <dt>正确答案</dt>
              <dd><MathText :text="mistake.correctAnswer" /></dd>
            </div>
            <div v-if="mistake.knowledgePoint" class="answer-item">
              <dt>知识点</dt>
              <dd>{{ mistake.knowledgePoint }}</dd>
            </div>
          </dl>

          <div v-if="mistake.analysis" class="analysis-block">
            <button
              class="analysis-toggle"
              type="button"
              :aria-expanded="expandedIds.has(mistake.mistakeId)"
              @click="toggleAnalysis(mistake.mistakeId)"
            >
              <span
                class="analysis-caret"
                :class="{ 'is-open': expandedIds.has(mistake.mistakeId) }"
                aria-hidden="true"
              >▸</span>
              {{ expandedIds.has(mistake.mistakeId) ? '收起解题过程' : '查看解题过程' }}
            </button>

            <div v-if="expandedIds.has(mistake.mistakeId)" class="analysis-content">
              <MathText :text="mistake.analysis" />
            </div>
          </div>

          <div class="form-actions">
            <button class="button button-sm" type="button" @click="startEdit(mistake)">编辑</button>
            <button
              class="button button-sm button-danger"
              type="button"
              :disabled="deletingId === mistake.mistakeId"
              @click="removeMistake(mistake)"
            >
              {{ deletingId === mistake.mistakeId ? '删除中' : '删除' }}
            </button>
          </div>
        </article>
      </div>
    </section>
  </div>
</template>
