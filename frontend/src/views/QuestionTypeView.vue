<script setup>
import { onMounted, reactive, ref } from 'vue'
import { questionTypeApi } from '../api'
import { useConfirm } from '../composables/useConfirm'
import { useToast } from '../composables/useToast'

const { confirm } = useConfirm()
const toast = useToast()

const questionTypes = ref([])
const loading = ref(false)
const saving = ref(false)
const deletingId = ref(null)
const errorMessage = ref('')
const editingId = ref(null)
const form = reactive({
  typeName: ''
})

async function loadQuestionTypes() {
  loading.value = true
  errorMessage.value = ''

  try {
    const { data } = await questionTypeApi.list()
    questionTypes.value = data.code === 200 ? data.data || [] : []
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '题型列表加载失败'
    questionTypes.value = []
  } finally {
    loading.value = false
  }
}

function resetForm() {
  editingId.value = null
  form.typeName = ''
}

function startEdit(questionType) {
  editingId.value = questionType.questionTypeId
  form.typeName = questionType.typeName
}

async function submit() {
  if (saving.value) return

  errorMessage.value = ''
  saving.value = true

  try {
    const payload = { typeName: form.typeName }
    const response = editingId.value
      ? await questionTypeApi.update(editingId.value, payload)
      : await questionTypeApi.create(payload)

    if (response.data.code !== 200) {
      errorMessage.value = response.data.message || '保存失败'
      return
    }

    toast.success(editingId.value ? '题型已更新' : '题型已创建')
    resetForm()
    await loadQuestionTypes()
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '保存失败'
  } finally {
    saving.value = false
  }
}

async function removeQuestionType(questionType) {
  const ok = await confirm({
    title: '删除题型',
    message: `确认删除题型「${questionType.typeName}」吗？删除后该题型下的错题将无法按此题型归类。`,
    confirmText: '确认删除'
  })

  if (!ok) return

  deletingId.value = questionType.questionTypeId
  errorMessage.value = ''

  try {
    const { data } = await questionTypeApi.delete(questionType.questionTypeId)

    if (data.code === 200) {
      toast.success('题型已删除')
      if (editingId.value === questionType.questionTypeId) resetForm()
      await loadQuestionTypes()
    } else {
      errorMessage.value = data.message || '删除失败'
    }
  } catch (error) {
    errorMessage.value = error.response?.data?.message || '删除失败，请检查网络或后端服务'
  } finally {
    deletingId.value = null
  }
}

onMounted(loadQuestionTypes)
</script>

<template>
  <div>
    <header class="page-header">
      <div>
        <h1>题型管理</h1>
        <p>维护选择、填空、解答等题型</p>
      </div>
    </header>

    <div v-if="errorMessage" class="error" role="alert">
      <span class="alert-icon" aria-hidden="true">!</span>
      <span>{{ errorMessage }}</span>
    </div>

    <section class="panel">
      <div class="panel-header">
        <h2 class="panel-title">{{ editingId ? '编辑题型' : '新增题型' }}</h2>
        <span v-if="editingId" class="badge badge-info">编辑中 · #{{ editingId }}</span>
      </div>

      <form class="form-grid" @submit.prevent="submit">
        <div class="field is-required">
          <label for="typeName">题型名称</label>
          <input
            id="typeName"
            v-model="form.typeName"
            required
            maxlength="50"
            placeholder="例如：选择题"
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
        <h2 class="panel-title">题型列表</h2>
        <span class="panel-subtitle">共 {{ questionTypes.length }} 个题型</span>
      </div>

      <div v-if="loading" class="empty">
        <span class="spinner" aria-hidden="true"></span>
        <span class="empty-desc">正在加载题型列表...</span>
      </div>

      <div v-else-if="questionTypes.length === 0" class="empty">
        <span class="empty-title">暂无题型</span>
        <span class="empty-desc">在上方表单填写题型名称即可创建</span>
      </div>

      <div v-else class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th class="is-num" style="width: 88px">ID</th>
              <th>题型名称</th>
              <th class="is-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="questionType in questionTypes" :key="questionType.questionTypeId">
              <td class="is-num muted">{{ questionType.questionTypeId }}</td>
              <td>
                <span class="cell-title">{{ questionType.typeName }}</span>
              </td>
              <td class="is-actions">
                <div class="row-actions">
                  <button class="button button-text" type="button" @click="startEdit(questionType)">
                    编辑
                  </button>
                  <button
                    class="button button-text is-danger"
                    type="button"
                    :disabled="deletingId === questionType.questionTypeId"
                    @click="removeQuestionType(questionType)"
                  >
                    {{ deletingId === questionType.questionTypeId ? '删除中' : '删除' }}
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
