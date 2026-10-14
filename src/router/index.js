import { createRouter, createWebHistory } from 'vue-router'
import { beforeEach, afterEach } from './guard'

const routes = [
  {
    path: '/',
    name: 'Canvas',
    component: () => import('@/views/canvas/index.vue')
  },
  {
    path: '/config',
    name: 'ParameterConfig',
    component: () => import('@/views/parameter-config/index.vue')
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach(beforeEach)
router.afterEach(afterEach)

export default router