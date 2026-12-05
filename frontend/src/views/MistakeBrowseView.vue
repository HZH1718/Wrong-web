<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { mistakeApi, questionTypeApi, subjectApi } from '../api'
import MathText from '../components/MathText.vue'
import MultiSelect from '../components/MultiSelect.vue'
import PaginationBar from '../components/PaginationBar.vue'

const route = useRoute()
const router = useRouter()

const subjects = ref([])
const questionTypes = ref([])
const mistakes = ref([])
const total = ref(0)
const page = ref(1)
const size = ref(10)
const loading = ref(false)
const errorMessage = ref('')

// 筛选条件：多选，空数组表示不筛选。
const selectedSubjectIds = ref([])
const selectedQuestionTypeIds = ref([])

// 完整展示界面：当前错题与加载状态。
const detail = ref(null)
const detailLoading = ref(false)
const detailError = ref('')
// 记录本次详情是否由点击卡片推入历史，决定关闭时用 back 还是 replace。
const pushedByCard = ref(false)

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

const subjectName = (id) => subjectMap.value[id] || '未知科目'
const questionTypeName = (id) => questionTypeMap.value[id] || '未知题型'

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

function formatTime(value) {
  return value ? value.replace('T', ' ').slice(0, 16) : ''
}

// 卡片的无障碍名称：去掉 LaTeX 定界符并截断，避免读屏朗读整段公式源码。
function stemLabel(text) {
  const plain = String(text ?? '')
    .replace(/\$\$?/g, '')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.length > 40 ? `${plain.slice(0, 40)}…` : plain
}

// 当前详情在当前页中的位置，用于上一题 / 下一题。
const detailIndex = computed(() =>
  detail.value ? mistakes.value.findIndex((item) => item.mistakeId === detail.value.mistakeId) : -1
)

const hasPrev = computed(() => detailIndex.value > 0)
const hasNext = computed(
  () => detailIndex.value >= 0 && detailIndex.value < mistakes.value.length - 1
)

async function loadBaseData() {
  const [subjectResponse, typeResponse] = await Promise.all([
    subjectApi.list(),
    questionTypeApi.list()
  ])

  subjects.value = subjectResponse.data.code === 200 ? subjectResponse.data.data || [] : []
  questionTypes.value = typeResponse.data.code === 200 ? typeResponse.data.data || [] : []
}

// 展开态的题目是否放不下：只有真的溢出时才启用底部渐隐。
// 事件委托在卡片墙上，鼠标移入、键盘聚焦、展开动画结束各测一次。
const deckRef = ref(null)

function syncClipped() {
  if (!deckRef.value) return

  deckRef.value.querySelectorAll('.deck-tile').forEach((tile) => {
    const stem = tile.querySelector('.deck-tile__stem')
    if (!stem) return
    tile.classList.toggle('is-clipped', stem.scrollHeight - stem.clientHeight > 1)
  })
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
    // 触屏没有悬停事件，渲染完成后统一测一次溢出。
    nextTick(syncClipped)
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

/* ---------- 完整展示界面 ---------- */

/**
 * 拉取错题详情。
 * 列表项已包含全部字段，先用它即时渲染避免白屏，再用详情接口静默刷新；
 * 直接通过链接进入（列表里没有该错题）时，详情接口是唯一数据来源。
 */
async function fetchDetail(mistakeId) {
  const fromList = mistakes.value.find((item) => String(item.mistakeId) === String(mistakeId))

  detail.value = fromList || null
  detailError.value = ''
  detailLoading.value = true

  try {
    const { data } = await mistakeApi.detail(mistakeId)

    if (data.code === 200 && data.data) {
      detail.value = data.data
    } else if (!fromList) {
      detailError.value = data.message || '错题详情加载失败'
    }
  } catch (error) {
    if (!fromList) {
      detailError.value = error.response?.data?.message || '错题详情加载失败'
    }
  } finally {
    detailLoading.value = false
  }
}

function openDetail(mistakeId) {
  pushedByCard.value = true
  router.push({ query: { ...route.query, mistakeId: String(mistakeId) } })
}

// 上一题 / 下一题用 replace：历史里只保留一条详情记录，
// 否则「返回列表」需要连按多次后退才能回到卡片墙。
function stepDetail(offset) {
  const next = mistakes.value[detailIndex.value + offset]
  if (!next) return

  router.replace({ query: { ...route.query, mistakeId: String(next.mistakeId) } })
}

function closeDetail() {
  if (pushedByCard.value) {
    pushedByCard.value = false
    router.back()
    return
  }

  const query = { ...route.query }
  delete query.mistakeId
  router.replace({ query })
}

function onKeydown(event) {
  if (!detail.value) return

  if (event.key === 'Escape') {
    closeDetail()
  } else if (event.key === 'ArrowLeft' && hasPrev.value) {
    stepDetail(-1)
  } else if (event.key === 'ArrowRight' && hasNext.value) {
    stepDetail(1)
  }
}

/* ---------- 联动 ---------- */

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

// 详情状态完全由地址栏驱动：前进 / 后退、刷新、分享链接都能正确开合。
watch(
  () => route.query.mistakeId,
  (mistakeId) => {
    if (mistakeId) {
      fetchDetail(mistakeId)
    } else {
      detail.value = null
      detailError.value = ''
      detailLoading.value = false
      pushedByCard.value = false
    }
  },
  { immediate: true }
)

// 打开详情时锁定页面滚动，避免背景跟随滚动。
watch(
  () => Boolean(detail.value),
  (open) => {
    document.body.style.overflow = open ? 'hidden' : ''
  }
)

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)

  try {
    await loadBaseData()
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '基础数据加载失败'
  }
  await loadMistakes()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  document.body.style.overflow = ''
})
</script>

<template>
  <div>
    <header class="page-header">
      <div>
        <h1>错题展示</h1>
        <p>卡片默认只显示题目，悬停展开科目与题型，点击查看完整信息</p>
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
        <h2 class="panel-title">错题卡片</h2>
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
        <!-- 堆叠卡片：默认折叠只露题目，悬停 / 聚焦展开为完整正方形 -->
        <div
          ref="deckRef"
          class="deck"
          :class="{ 'is-loading': loading }"
          @mouseover="syncClipped"
          @focusin="syncClipped"
          @transitionend="syncClipped"
        >
          <button
            v-for="mistake in mistakes"
            :key="mistake.mistakeId"
            class="deck-tile"
            type="button"
            :aria-label="`查看错题详情：${stemLabel(mistake.questionContent)}`"
            @click="openDetail(mistake.mistakeId)"
          >
            <span class="deck-tile__ghost is-back" aria-hidden="true"></span>
            <span class="deck-tile__ghost is-mid" aria-hidden="true"></span>

            <span class="deck-tile__face">
              <span class="deck-tile__stem">
                <MathText :text="mistake.questionContent" />
              </span>

              <span class="deck-tile__meta">
                <span class="badge badge-info">{{ subjectName(mistake.subjectId) }}</span>
                <span class="badge badge-warning">{{ questionTypeName(mistake.questionTypeId) }}</span>
              </span>
            </span>
          </button>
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

    <!-- 完整展示界面：集中呈现该错题的全部信息 -->
    <Transition name="detail">
      <div
        v-if="detail || detailError"
        class="detail"
        role="dialog"
        aria-modal="true"
        aria-label="错题完整信息"
      >
        <div class="detail__backdrop" @click="closeDetail"></div>

        <div class="detail__sheet">
          <header class="detail__head">
            <button class="button button-sm" type="button" @click="closeDetail">
              <span aria-hidden="true">←</span>
              返回列表
            </button>

            <div v-if="detailIndex >= 0" class="detail__pager">
              <button
                class="button button-sm"
                type="button"
                :disabled="!hasPrev"
                aria-label="上一题"
                @click="stepDetail(-1)"
              >
                ‹
              </button>
              <span class="detail__counter num">{{ detailIndex + 1 }} / {{ mistakes.length }}</span>
              <button
                class="button button-sm"
                type="button"
                :disabled="!hasNext"
                aria-label="下一题"
                @click="stepDetail(1)"
              >
                ›
              </button>
            </div>

            <span v-if="detailLoading" class="detail__loading">
              <span class="spinner" aria-hidden="true"></span>
              同步中
            </span>
          </header>

          <div v-if="detailError" class="error" role="alert">
            <span class="alert-icon" aria-hidden="true">!</span>
            <span>{{ detailError }}</span>
          </div>

          <div v-else-if="detail" class="detail__body">
            <div class="detail__tags">
              <span class="badge badge-info">{{ subjectName(detail.subjectId) }}</span>
              <span class="badge badge-warning">{{ questionTypeName(detail.questionTypeId) }}</span>
              <span v-if="detail.knowledgePoint" class="badge badge-neutral">
                {{ detail.knowledgePoint }}
              </span>
              <span v-if="detail.entryTime" class="detail__time num">
                录入于 {{ formatTime(detail.entryTime) }}
              </span>
            </div>

            <section class="detail__block">
              <h2 class="detail__label">题目</h2>
              <div class="detail__stem">
                <MathText :text="detail.questionContent" />
              </div>
            </section>

            <div class="detail__answers">
              <section class="answer-card is-wrong">
                <h2 class="detail__label">错误答案</h2>
                <div class="answer-card__body">
                  <MathText :text="detail.wrongAnswer" />
                </div>
              </section>

              <section class="answer-card is-correct">
                <h2 class="detail__label">正确答案</h2>
                <div class="answer-card__body">
                  <MathText :text="detail.correctAnswer" />
                </div>
              </section>
            </div>

            <section v-if="detail.knowledgePoint" class="detail__block">
              <h2 class="detail__label">知识点</h2>
              <p class="detail__text">{{ detail.knowledgePoint }}</p>
            </section>

            <section v-if="detail.analysis" class="detail__block">
              <h2 class="detail__label">解题过程</h2>
              <div class="detail__analysis">
                <MathText :text="detail.analysis" />
              </div>
            </section>

            <footer class="detail__foot">
              <span v-if="detail.createdAt" class="num">创建：{{ formatTime(detail.createdAt) }}</span>
              <span v-if="detail.updatedAt" class="num">更新：{{ formatTime(detail.updatedAt) }}</span>
              <span class="num">错题 ID：{{ detail.mistakeId }}</span>
            </footer>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>
