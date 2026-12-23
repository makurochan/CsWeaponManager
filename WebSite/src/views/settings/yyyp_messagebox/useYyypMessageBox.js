import { ref, onMounted, computed } from 'vue'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import { apiUrls } from '@/config/api'


export function useYyypMessageBox() {
  const loading = ref(false)
  const searchText = ref('')
  const messageTypeFilter = ref([])
  const dateRange = ref(null)
  const currentPage = ref(1)
  const pageSize = ref(20)
  const totalItems = ref(0)
  const messageData = ref([])
  const messageTypes = ref([])

  const fetchMessageTypes = async () => {
    try {
      const response = await axios.get(apiUrls.messageTypes())
      if (response.data.success) {
        messageTypes.value = response.data.data
      }
    } catch (error) {
      console.error('获取消息类型失败:', error)
    }
  }

  const fetchMessages = async () => {
    loading.value = true
    try {
      const response = await axios.get(apiUrls.messageData(currentPage.value, pageSize.value))
      if (response.data.success) {
        messageData.value = response.data.data
        totalItems.value = response.data.total || 0
      } else {
        ElMessage.error(response.data.message || '获取消息列表失败')
      }
    } catch (error) {
      console.error('获取消息列表失败:', error)
      ElMessage.error('获取消息列表失败')
    } finally {
      loading.value = false
    }
  }

  // 当前列表的加载方式：翻页、改每页条数时沿用同一个搜索 / 筛选条件
  let loadCurrentView = fetchMessages

  const searchMessages = async (url, conditions, errorText) => {
    loading.value = true
    try {
      const response = await axios.post(url, {
        ...conditions,
        page: currentPage.value,
        page_size: pageSize.value
      })
      if (response.data.success) {
        messageData.value = response.data.data
        totalItems.value = response.data.total || 0
      } else {
        ElMessage.error(response.data.message || '搜索失败')
      }
    } catch (error) {
      console.error(`${errorText}:`, error)
      ElMessage.error(errorText)
    } finally {
      loading.value = false
    }
  }

  // 切换加载方式并从第 1 页开始
  const switchView = (loader) => {
    loadCurrentView = loader
    currentPage.value = 1
    return loader()
  }

  const handleSearch = () => {
    const keyword = searchText.value
    if (!keyword.trim()) {
      ElMessage.warning('请输入搜索关键词')
      return
    }
    return switchView(() => searchMessages(apiUrls.searchMessageByKeyword(), { keyword }, '搜索失败'))
  }

  const handleClearSearch = () => {
    searchText.value = ''
    messageTypeFilter.value = []
    dateRange.value = null
    switchView(fetchMessages)
  }

  const handleTypeChange = () => {
    if (messageTypeFilter.value.length === 0) {
      return switchView(fetchMessages)
    }
    const message_types = [...messageTypeFilter.value]
    return switchView(() => searchMessages(apiUrls.searchMessageByType(), { message_types }, '按类型搜索失败'))
  }

  const handleTimeSearch = () => {
    if (!dateRange.value || dateRange.value.length !== 2) {
      ElMessage.warning('请选择时间范围')
      return
    }
    const [start_date, end_date] = dateRange.value
    return switchView(() => searchMessages(apiUrls.searchMessageByTime(), { start_date, end_date }, '按时间搜索失败'))
  }

  const handleDateRangeChange = (value) => {
    dateRange.value = value
  }

  const handleCurrentChange = (page) => {
    currentPage.value = page
    loadCurrentView()
  }

  const handleSizeChange = (size) => {
    pageSize.value = size
    currentPage.value = 1
    loadCurrentView()
  }

  const getMessageTypeColor = (type) => {
    const colorMap = {
      '购买': 'success',
      '出售': 'warning',
      '租赁': 'primary',
      '提取': 'info',
      '诚信卖家': 'danger'
    }
    return colorMap[type] || 'info'
  }

  const filteredMessageData = computed(() => {
    return messageData.value
  })

  onMounted(() => {
    fetchMessages()
    fetchMessageTypes()
  })

  return {
    loading,
    searchText,
    messageTypeFilter,
    dateRange,
    currentPage,
    pageSize,
    totalItems,
    messageData,
    messageTypes,
    filteredMessageData,
    handleSearch,
    handleClearSearch,
    handleTypeChange,
    handleTimeSearch,
    handleDateRangeChange,
    handleCurrentChange,
    handleSizeChange,
    getMessageTypeColor
  }
}
