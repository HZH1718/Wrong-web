import { createRouter, createWebHistory } from 'vue-router'

const APP_NAME = 'WrongWeb 错题系统'

/**
 * 视图按路由懒加载：首屏只加载登录页所需的代码，
 * 图表（echarts）与公式（katex）等重依赖随对应路由按需加载。
 * 登录页与注册页是高频入口，保持静态引入以避免首屏二次请求。
 */
const DashboardView = () => import('../views/DashboardView.vue')
const LoginView = () => import('../views/LoginView.vue')
const RegisterView = () => import('../views/RegisterView.vue')
const ForgotPasswordView = () => import('../views/ForgotPasswordView.vue')
const SubjectView = () => import('../views/SubjectView.vue')
const QuestionTypeView = () => import('../views/QuestionTypeView.vue')
const MistakeView = () => import('../views/MistakeView.vue')
const MistakeBrowseView = () => import('../views/MistakeBrowseView.vue')
const PaperView = () => import('../views/PaperView.vue')
const PaperDetailView = () => import('../views/PaperDetailView.vue')

const router = createRouter({
  history: createWebHistory(),
  // 路由切换后回到页面顶部，避免从长列表进入详情页时停在半截位置。
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
  routes: [
    {
      path: '/',
      name: 'dashboard',
      component: DashboardView,
      meta: { requiresAuth: true, title: '错题首页' }
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { public: true, title: '登录' }
    },
    {
      path: '/register',
      name: 'register',
      component: RegisterView,
      meta: { public: true, title: '注册' }
    },
    {
      path: '/forgot-password',
      name: 'forgot-password',
      component: ForgotPasswordView,
      meta: { public: true, title: '忘记密码' }
    },
    {
      path: '/subjects',
      name: 'subjects',
      component: SubjectView,
      meta: { requiresAuth: true, title: '科目管理' }
    },
    {
      path: '/question-types',
      name: 'question-types',
      component: QuestionTypeView,
      meta: { requiresAuth: true, title: '题型管理' }
    },
    {
      path: '/mistakes',
      name: 'mistakes',
      component: MistakeView,
      meta: { requiresAuth: true, title: '错题管理' }
    },
    {
      path: '/mistake-browse',
      name: 'mistake-browse',
      component: MistakeBrowseView,
      meta: { requiresAuth: true, title: '错题展示' }
    },
    {
      path: '/papers',
      name: 'papers',
      component: PaperView,
      meta: { requiresAuth: true, title: '试卷中心' }
    },
    {
      path: '/papers/:paperId',
      name: 'paper-detail',
      component: PaperDetailView,
      meta: { requiresAuth: true, title: '试卷详情' }
    }
  ]
})

router.beforeEach((to) => {
  const user = localStorage.getItem('wrongweb_user')

  if (to.meta.requiresAuth && !user) {
    return { name: 'login' }
  }

  if (to.meta.public && user) {
    return { name: 'dashboard' }
  }

  return true
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · ${APP_NAME}` : APP_NAME
})

export default router
