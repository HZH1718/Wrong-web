<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import * as echarts from 'echarts/core'
import { PieChart } from 'echarts/charts'
import { LegendComponent, TitleComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([PieChart, TitleComponent, TooltipComponent, LegendComponent, CanvasRenderer])

const props = defineProps({
  /** 后端 /mistake/statistics 返回的 subjectGroups：[{ subjectName, mistakeCount }] */
  groups: {
    type: Array,
    default: () => []
  }
})

const chartRef = ref(null)
let chart = null

/* 与设计系统一致的分类配色：主色打头，其余为区分度足够的商务色，不使用高饱和装饰色 */
const palette = ['#1668dc', '#0fc6c2', '#722ed1', '#ff7d00', '#f53f3f', '#00b42a', '#86909c']

const chartData = computed(() => {
  const groups = Array.isArray(props.groups) ? props.groups : []

  return groups
    .map((group) => ({
      name: group.subjectName || '未命名科目',
      value: Number(group.mistakeCount) || 0
    }))
    .filter((item) => item.value > 0)
})

const total = computed(() => chartData.value.reduce((sum, item) => sum + item.value, 0))

/** 窄屏下图例改为底部横向排列，避免与饼图重叠。 */
function isNarrow() {
  return window.innerWidth <= 640
}

function buildOption() {
  const narrow = isNarrow()

  return {
    color: palette,
    title: {
      text: '错题科目占比',
      subtext: `共 ${total.value} 道错题`,
      left: 0,
      top: 0,
      textStyle: { fontSize: 16, fontWeight: 600, color: '#1d2129' },
      subtextStyle: { fontSize: 13, color: '#86909c' }
    },
    tooltip: {
      trigger: 'item',
      backgroundColor: 'rgba(29, 33, 41, 0.92)',
      borderWidth: 0,
      padding: [10, 14],
      textStyle: { color: '#ffffff', fontSize: 13 },
      formatter: '{b}<br/>数量：{c} 道<br/>占比：{d}%'
    },
    legend: narrow
      ? {
          type: 'scroll',
          orient: 'horizontal',
          left: 'center',
          bottom: 0,
          itemWidth: 10,
          itemHeight: 10,
          itemGap: 12,
          icon: 'circle',
          textStyle: { color: '#4e5969', fontSize: 12 }
        }
      : {
          type: 'scroll',
          orient: 'vertical',
          right: 0,
          top: 'middle',
          itemWidth: 10,
          itemHeight: 10,
          itemGap: 12,
          icon: 'circle',
          textStyle: { color: '#4e5969', fontSize: 13 }
        },
    series: [
      {
        name: '错题科目占比',
        type: 'pie',
        radius: narrow ? ['38%', '60%'] : ['46%', '70%'],
        center: narrow ? ['50%', '52%'] : ['34%', '56%'],
        avoidLabelOverlap: true,
        itemStyle: {
          borderColor: '#fff',
          borderWidth: 2,
          borderRadius: 4
        },
        label: { show: false },
        labelLine: { show: false },
        emphasis: {
          scaleSize: 6,
          itemStyle: {
            shadowBlur: 14,
            shadowColor: 'rgba(22, 104, 220, 0.28)'
          }
        },
        data: chartData.value
      }
    ]
  }
}

function renderChart() {
  if (!chartRef.value) return

  if (!chart) {
    chart = echarts.init(chartRef.value)
  }

  chart.setOption(buildOption(), true)
}

function handleResize() {
  if (!chart) return
  // 断点切换时需要重建配置（legend 位置变化），仅 resize 不足以生效。
  chart.setOption(buildOption(), true)
  chart.resize()
}

onMounted(() => {
  renderChart()
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  chart?.dispose()
  chart = null
})

watch(chartData, () => {
  renderChart()
})
</script>

<template>
  <section class="panel chart-panel">
    <div ref="chartRef" class="pie-chart" :class="{ 'is-empty': chartData.length === 0 }"></div>

    <div v-if="chartData.length === 0" class="chart-empty">
      暂无错题数据，无法生成占比图
    </div>
  </section>
</template>
