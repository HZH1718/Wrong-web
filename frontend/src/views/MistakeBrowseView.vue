<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { mistakeApi, questionTypeApi, subjectApi } from '../api'
import MathText from '../components/MathText.vue'
import MultiSelect from '../components/MultiSelect.vue'
import PaginationBar from '../components/PaginationBar.vue'

const subjects = ref([])
const questionTypes = ref([])
const mistakes = ref([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const loading = ref(false)
const errorMessage = ref('')
const expandedIds = ref(new Set())

// 筛选条件：多选，空数组表示不筛选。
const selectedSubjectIds = ref([])
const selectedQuestionTypeIds = ref([])

const subjectOptions = computed(() =>
  subjects.value.map((subject) => ({
    value: subject.subjectId,
    label: subject.subjectName
  }))
)

const questionTypeOptions = computed(() =>
  questionTypes.value.map((questionType) => ({
    value: questionType.questionTypeId,
    label: questionType.typeName
  }))
)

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

// 已选条件 chips：让当前生效的筛选一目了然，且可单独移除。
const activeFilters = computed(() => {
  const chips = []

  selectedSubjectIds.value.forEach((id) => {
    chips.push({
      key: `subject-${id}`,
      group: '科目',
      label: subjectMap.value[id] || `ID ${id}`,
      remove: () => {
        selectedSubjectIds.value = selectedSubjectIds.value.filter((item) => item !== id)
      }
    })
  })

  selectedQuestionTypeIds.value.forEach((id) => {
    chips.push({
      key: `type-${id}`,
      group: '题型',
      label: questionTypeMap.value[id] || `ID ${id}`,
      remove: () => {
        selectedQuestionTypeIds.value = selectedQuestionTypeIds.value.filter((item) => item !== id)
      }
    })
  })

  return chips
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

function formatTime(value) {
  return value ? value.replace('T', ' ').slice(0, 16) : ''
}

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

  const params = { page: page.value, size: size.value }
  // 多选值以英文逗号拼接，后端按 List<Long> 接收。
  if (selectedSubjectIds.value.length > 0) {
    params.subjectId = selectedSubjectIds.value.join(',')
  }
  if (selectedQuestionTypeIds.value.length > 0) {
    params.questionTypeId = selectedQuestionTypeIds.value.join(',')
  }

  try {
    const { data } = await mistakeApi.page(params)

    if (data.code === 200) {
      mistakes.value = data.data?.list || []
      total.value = data.data?.total || 0
    } else {
      mistakes.value = []
      total.value = 0
      errorMessage.value = data.message || '错题列表加载失败'
    }
  } catch (error) {
    mistakes.value = []
    total.value = 0
    errorMessage.value = error.response?.data?.message || '错题列表加载失败'
  } finally {
    loading.value = false
  }
}

function resetFilters() {
  selectedSubjectIds.value = []
  selectedQuestionTypeIds.value = []
}

// 每页条数变化：回到第一页重新查询。
function changeSize(nextSize) {
  size.value = nextSize
  page.value = 1
  loadMistakes()
}

// 科目或题型变化时自动重新请求，并回到第一页。
watch([selectedSubjectIds, selectedQuestionTypeIds], () => {
  if (page.value === 1) {
    loadMistakes()
  } else {
    page.value = 1
  }
})

watch(page, () => {
  loadMistakes()
})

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
        <h1>错题展示</h1>
        <p>科目和题型均可多选（组内任意、组间同时满足），按录入时间倒序展示</p>
      </div>
    </header>

    <div v-if="errorMessage" class="error" role="alert">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span>{{ errorMessage }}</span>
    </div>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">筛选条件</h2>
        <button
          class="button button-sm"
          type="button"
          :disabled="activeFilters.length === 0"
          @click="resetFilters"
        >
          重置筛选
        </button>
      </div>

      <div class="filter-bar">
        <div class="field">
          <span class="field-label">科目</span>
          <MultiSelect
            v-model="selectedSubjectIds"
            :options="subjectOptions"
            placeholder="全部科目"
            aria-label="按科目筛选，可多选"
          />
        </div>

        <div class="field">
          <span class="field-label">题型</span>
          <MultiSelect
            v-model="selectedQuestionTypeIds"
            :options="questionTypeOptions"
            placeholder="全部题型"
            aria-label="按题型筛选，可多选"
          />
        </div>
      </div>

      <div v-if="activeFilters.length > 0" class="filter-summary">
        <span>已选条件：</span>
        <button
          v-for="chip in activeFilters"
          :key="chip.key"
          class="filter-chip"
          type="button"
          :aria-label="`移除${chip.group}筛选 ${chip.label}`"
          @click="chip.remove"
        >
          {{ chip.group }}：{{ chip.label }}
          <span aria-hidden="true">✕</span>
        </button>
      </div>
    </section>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">错题列表</h2>
        <span class="panel-subtitle">共 {{ total }} 道错题</span>
      </div>

      <div v-if="loading && mistakes.length === 0" class="empty">
        <span class="spinner" aria-hidden="true"></span>
        <span class="empty-desc">正在加载错题...</span>
      </div>

      <div v-else-if="mistakes.length === 0" class="empty">
        <span class="empty-title">暂无符合条件的错题</span>
        <span class="empty-desc">
          {{ activeFilters.length > 0 ? '可尝试放宽或重置筛选条件' : '还没有录入任何错题' }}
        </span>
        <button
          v-if="activeFilters.length > 0"
          class="button button-sm empty-action"
          type="button"
          @click="resetFilters"
        >
          重置筛选
        </button>
      </div>

      <template v-else>
        <div class="question-list" :class="{ 'is-loading': loading }">
          <article v-for="mistake in mistakes" :key="mistake.mistakeId" class="question-card">
            <div class="question-head">
              <span class="badge badge-info">
                {{ subjectMap[mistake.subjectId] || '未知科目' }}
              </span>
              <span class="badge badge-warning">
                {{ questionTypeMap[mistake.questionTypeId] || '未知题型' }}
              </span>
              <span v-if="mistake.entryTime" class="question-time">
                {{ formatTime(mistake.entryTime) }}
              </span>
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
          </article>
        </div>

        <PaginationBar
          :page="page"
          :size="size"
          :total="total"
          :disabled="loading"
          @update:page="page = $event"
          @update:size="changeSize"
        />
      </template>
    </section>
  </div>
</template>
