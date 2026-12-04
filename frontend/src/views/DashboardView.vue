<script setup>
import { computed, onMounted, ref } from 'vue'
import { mistakeApi } from '../api'
import { useToast } from '../composables/useToast'
import SubjectPieChart from '../components/SubjectPieChart.vue'
import MathText from '../components/MathText.vue'

const toast = useToast()
const loading = ref(false)
const errorMessage = ref('')
const statistics = ref({
  totalCount: 0,
  subjectGroups: []
})
const homeGroups = ref([])

const totalCount = computed(() => Number(statistics.value.totalCount) || 0)

// 各科目错题占比，用于统计卡片下方的占比条。
const subjectCards = computed(() => {
  const groups = Array.isArray(statistics.value.subjectGroups)
    ? statistics.value.subjectGroups
    : []

  return groups.map((group) => {
    const count = Number(group.mistakeCount) || 0
    const percent = totalCount.value > 0 ? Math.round((count / totalCount.value) * 100) : 0

    return {
      subjectId: group.subjectId,
      subjectName: group.subjectName || '未命名科目',
      count,
      percent
    }
  })
})

async function loadData() {
  if (loading.value) return

  loading.value = true
  errorMessage.value = ''

  try {
    const [statisticsResponse, homeResponse] = await Promise.all([
      mistakeApi.statistics(),
      mistakeApi.homeList()
    ])

    if (statisticsResponse.data.code === 200) {
      statistics.value = statisticsResponse.data.data || {
        totalCount: 0,
        subjectGroups: []
      }
    }

    if (homeResponse.data.code === 200) {
      homeGroups.value = homeResponse.data.data || []
    }
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '首页数据加载失败'
    toast.error(errorMessage.value)
  } finally {
    loading.value = false
  }
}

onMounted(loadData)
</script>

<template>
  <div>
    <header class="page-header">
      <div>
        <h1>错题首页</h1>
        <p>查看当前错题总量和按科目分组情况</p>
      </div>
      <div class="page-header-actions">
        <button class="button" type="button" :disabled="loading" @click="loadData">
          <span v-if="loading" class="spinner" aria-hidden="true"></span>
          {{ loading ? '刷新中' : '刷新' }}
        </button>
      </div>
    </header>

    <div v-if="errorMessage" class="error" role="alert">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span>{{ errorMessage }}</span>
    </div>

    <!-- 统计区：总量置为视觉主位，科目卡片补充占比 -->
    <section class="grid grid-4" style="margin-bottom: 16px">
      <div class="stat-card is-primary">
        <div class="stat-label">错题总数</div>
        <div class="stat-value">{{ totalCount }}</div>
        <div class="stat-meta">覆盖 {{ subjectCards.length }} 个科目</div>
      </div>

      <div v-for="card in subjectCards" :key="card.subjectId" class="stat-card">
        <div class="stat-label">{{ card.subjectName }}</div>
        <div class="stat-value">{{ card.count }}</div>
        <div class="stat-bar" :title="`占比 ${card.percent}%`">
          <i :style="{ width: `${card.percent}%` }"></i>
        </div>
        <div class="stat-meta">占比 {{ card.percent }}%</div>
      </div>
    </section>

    <SubjectPieChart :groups="statistics.subjectGroups" />

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">按科目查看错题</h2>
        <span class="panel-subtitle">仅展示各科目最近录入的错题</span>
      </div>

      <div v-if="loading && homeGroups.length === 0" class="empty">
        <span class="spinner" aria-hidden="true"></span>
        <span class="empty-desc">正在加载错题数据...</span>
      </div>

      <div v-else-if="homeGroups.length === 0" class="empty">
        <span class="empty-icon" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="M4 3.5h12v13H4v-13Zm3 3.5h6m-6 3h6m-6 3h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
        <span class="empty-title">暂无错题</span>
        <span class="empty-desc">前往「错题管理」录入第一道错题</span>
        <RouterLink class="button button-sm empty-action" to="/mistakes">去录入</RouterLink>
      </div>

      <div v-else class="grid">
        <div v-for="group in homeGroups" :key="group.subjectId">
          <div class="panel-header">
            <h3 class="panel-title">{{ group.subjectName || '未命名科目' }}</h3>
            <span class="badge badge-neutral">{{ group.mistakes?.length || 0 }} 题</span>
          </div>

          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>题目</th>
                  <th class="is-num">录入时间</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="mistake in group.mistakes" :key="mistake.mistakeId">
                  <td><MathText :text="mistake.questionContent" /></td>
                  <td class="is-num muted">{{ mistake.entryTime || '-' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
