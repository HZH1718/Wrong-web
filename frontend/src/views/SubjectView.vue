<script setup>
import { onMounted, reactive, ref } from 'vue'
import { subjectApi } from '../api'
import { useConfirm } from '../composables/useConfirm'
import { useToast } from '../composables/useToast'

const { confirm } = useConfirm()
const toast = useToast()

const subjects = ref([])
const loading = ref(false)
const saving = ref(false)
const deletingId = ref(null)
const errorMessage = ref('')
const editingId = ref(null)
const form = reactive({
  subjectName: ''
})

async function loadSubjects() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data } = await subjectApi.list()
    subjects.value = data.code === 200 ? data.data || [] : []
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '科目列表加载失败'
    subjects.value = []
  } finally {
    loading.value = false
  }
}

function resetForm() {
  editingId.value = null
  form.subjectName = ''
}

function startEdit(subject) {
  editingId.value = subject.subjectId
  form.subjectName = subject.subjectName
}

async function submit() {
  if (saving.value) return

  errorMessage.value = ''
  saving.value = true

  try {
    const payload = { subjectName: form.subjectName }
    const response = editingId.value
      ? await subjectApi.update(editingId.value, payload)
      : await subjectApi.create(payload)

    if (response.data.code !== 200) {
      errorMessage.value = response.data.message || '保存失败'
      return
    }

    toast.success(editingId.value ? '科目已更新' : '科目已创建')
    resetForm()
    await loadSubjects()
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '保存失败'
  } finally {
    saving.value = false
  }
}

async function removeSubject(subject) {
  const ok = await confirm({
    title: '删除科目',
    message: `确认删除科目「${subject.subjectName}」吗？删除后该科目下的错题将无法按此科目归类。`,
    confirmText: '确认删除'
  })

  if (!ok) return

  deletingId.value = subject.subjectId
  errorMessage.value = ''

  try {
    const { data } = await subjectApi.delete(subject.subjectId)

    if (data.code === 200) {
      toast.success('科目已删除')
      // 若正在编辑被删除的科目，同步退出编辑态。
      if (editingId.value === subject.subjectId) resetForm()
      await loadSubjects()
    } else {
      errorMessage.value = data.message || '删除失败'
    }
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '删除失败，请检查网络或后端服务'
  } finally {
    deletingId.value = null
  }
}

onMounted(loadSubjects)
</script>

<template>
  <div>
    <header class="page-header">
      <div>
        <h1>科目管理</h1>
        <p>维护高数、线代、概率论等科目</p>
      </div>
    </header>

    <div v-if="errorMessage" class="error" role="alert">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span>{{ errorMessage }}</span>
    </div>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">{{ editingId ? '编辑科目' : '新增科目' }}</h2>
        <span v-if="editingId" class="badge badge-info">编辑中 · #{{ editingId }}</span>
      </div>

      <form class="form-grid" @submit.prevent="submit">
        <div class="field is-required">
          <label for="subjectName">科目名称</label>
          <input
            id="subjectName"
            v-model="form.subjectName"
            required
            maxlength="50"
            placeholder="例如：高等数学"
          />
        </div>

        <div class="button-row" style="align-self: end">
          <button class="button button-primary" type="submit" :disabled="saving">
            <span v-if="saving" class="spinner" aria-hidden="true"></span>
            {{ saving ? '保存中' : '保存' }}
          </button>
          <button class="button" type="button" :disabled="saving" @click="resetForm">
            {{ editingId ? '取消编辑' : '重置' }}
          </button>
        </div>
      </form>
    </section>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">科目列表</h2>
        <span class="panel-subtitle">共 {{ subjects.length }} 个科目</span>
      </div>

      <div v-if="loading" class="empty">
        <span class="spinner" aria-hidden="true"></span>
        <span class="empty-desc">正在加载科目列表...</span>
      </div>

      <div v-else-if="subjects.length === 0" class="empty">
        <span class="empty-title">暂无科目</span>
        <span class="empty-desc">在上方表单填写科目名称即可创建</span>
      </div>

      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th class="is-num" style="width: 88px">ID</th>
              <th>科目名称</th>
              <th class="is-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="subject in subjects" :key="subject.subjectId">
              <td class="is-num muted">{{ subject.subjectId }}</td>
              <td>
                <span class="cell-title">{{ subject.subjectName }}</span>
              </td>
              <td class="is-actions">
                <div class="row-actions">
                  <button class="button button-text" type="button" @click="startEdit(subject)">
                    编辑
                  </button>
                  <button
                    class="button button-text is-danger"
                    type="button"
                    :disabled="deletingId === subject.subjectId"
                    @click="removeSubject(subject)"
                  >
                    {{ deletingId === subject.subjectId ? '删除中' : '删除' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
