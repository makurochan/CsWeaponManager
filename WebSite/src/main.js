import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import ElementPlus from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import dayjs from 'dayjs'
import 'dayjs/locale/zh-cn'
import { Search, User, Lock } from '@element-plus/icons-vue'
import 'element-plus/dist/index.css'
import './assets/css/global.css'
import { watchDeviceType } from './utils/deviceDetect.js'

// 忽略 ResizeObserver 错误
const debounce = (fn, delay) => {
  let timeoutId
  return (...args) => {
    clearTimeout(timeoutId)
    timeoutId = setTimeout(() => fn.apply(null, args), delay)
  }
}

const _ResizeObserver = window.ResizeObserver
window.ResizeObserver = class ResizeObserver extends _ResizeObserver {
  constructor(callback) {
    callback = debounce(callback, 16)
    super(callback)
  }
}

// 全局错误处理
window.addEventListener('error', (e) => {
  const msg = e.message || ''

  // 忽略 ResizeObserver 相关噪音错误
  if (
    msg.includes('ResizeObserver loop completed with undelivered notifications') ||
    msg.includes('ResizeObserver loop limit exceeded')
  ) {
    e.stopImmediatePropagation()
    return false
  }

  // 忽略 getBoundingClientRect 相关错误
  if (msg.includes('getBoundingClientRect')) {
    e.stopImmediatePropagation()
    e.preventDefault()
    return false
  }

  // 忽略 ElementPlus 内部触发的 getComputedStyle 类型错误
  // 典型信息: Failed to execute 'getComputedStyle' on 'Window': parameter 1 is not of type 'Element'.
  if (msg.includes('getComputedStyle')) {
    e.stopImmediatePropagation()
    e.preventDefault()
    return false
  }
})

// 页面文件加载失败（多半是系统更新后旧页面引用的文件已不存在）：刷新一次取新版本；
// 1 分钟内刷新过就不再刷新，避免服务异常时反复刷新
const PRELOAD_RELOAD_KEY = 'cswm_preload_reload_at'
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY)) || 0
  if (Date.now() - last < 60 * 1000) return
  sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()))
  event.preventDefault()
  window.location.reload()
})

const app = createApp(App)

app.config.errorHandler = (err, vm, info) => {
  const msg = err && err.message ? err.message : ''

  // 忽略部分已知的 UI 噪音错误
  if (
    msg.includes('ResizeObserver') ||
    msg.includes('getBoundingClientRect') ||
    msg.includes('getComputedStyle')
  ) {
    return
  }

  console.error('Vue error:', err, info)
}

dayjs.locale('zh-cn')

// 全局只注册一次：给 body 加设备类型 class，并在窗口尺寸跨档时更新
watchDeviceType()

app.use(router)
app.use(ElementPlus, { locale: zhCn })

// 各页面输入框用字符串写法 prefix-icon="Search" 等，需要全局注册才能显示
app.component('Search', Search)
app.component('User', User)
app.component('Lock', Lock)

app.mount('#app')