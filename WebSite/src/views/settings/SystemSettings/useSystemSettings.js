import { ref, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import axios from 'axios'
import { apiUrls } from '@/config/api.js'

export function useSystemSettings() {
  const basicSettings = ref({
    enableLogin: false,
    username: '',
    password: '',
    currentPassword: '',
    allowExternalAccess: false
  })
  // 服务器上当前是否已开启登录（已开启时修改安全设置需要输入当前密码）
  const loginEnabledOnServer = ref(false)

  // 服务器上已保存的开关和用户名，用来提示有没有未保存的改动
  const savedSettings = ref(null)
  const hasUnsavedChanges = computed(() => {
    const saved = savedSettings.value
    const current = basicSettings.value
    return !!saved && (
      current.enableLogin !== saved.enableLogin ||
      current.allowExternalAccess !== saved.allowExternalAccess ||
      current.username !== saved.username ||
      !!current.password
    )
  })
  const markSaved = () => {
    const { enableLogin, allowExternalAccess, username } = basicSettings.value
    savedSettings.value = { enableLogin, allowExternalAccess, username }
  }

  const loadSettings = async () => {
    try {
      const response = await axios.get(apiUrls.loginSettings())
      
      if (response.data.success) {
        basicSettings.value = {
          enableLogin: response.data.data.enableLogin || false,
          username: response.data.data.username || '',
          password: '',  // 不从服务器加载密码
          currentPassword: '',
          allowExternalAccess: response.data.data.allowExternalAccess || false
        }
        loginEnabledOnServer.value = !!response.data.data.enableLogin
        markSaved()
      } else {
        ElMessage.error(response.data.message || '加载设置失败')
      }
    } catch (error) {
      console.error('加载设置失败:', error)
      ElMessage.error('加载设置失败')
    }
  }

  const handleLoginToggle = (value) => {
    if (value) {
      ElMessage.info('请设置用户名和密码，点击「保存设置」后登录验证才会开启')
    } else {
      ElMessage.warning('点击「保存设置」后将关闭登录验证，届时无需登录即可访问')
    }
  }

  const handleExternalAccessToggle = (value) => {
    if (value) {
      ElMessageBox.confirm(
        '开启外网访问可能存在安全风险，建议同时开启登录验证。确定要开启吗？',
        '安全提示',
        {
          confirmButtonText: '确定开启',
          cancelButtonText: '取消',
          type: 'warning'
        }
      ).then(() => {
        ElMessage.info('点击「保存设置」并重启系统后，外网访问才会开启')
      }).catch(() => {
        basicSettings.value.allowExternalAccess = false
      })
    } else {
      ElMessage.info('点击「保存设置」并重启系统后，将只允许本机访问（局域网也无法访问）')
    }
  }

  const saveSettings = async () => {
    try {
      // 验证：如果启用登录，必须填写用户名和密码
      if (basicSettings.value.enableLogin) {
        if (!basicSettings.value.username) {
          ElMessage.warning('请输入用户名')
          return
        }
        if (!basicSettings.value.password && !loginEnabledOnServer.value) {
          ElMessage.warning('请输入密码')
          return
        }
      }
      
      const response = await axios.post(apiUrls.loginSettingsSave(), {
        enableLogin: basicSettings.value.enableLogin,
        username: basicSettings.value.username,
        password: basicSettings.value.password,
        currentPassword: basicSettings.value.currentPassword,
        allowExternalAccess: basicSettings.value.allowExternalAccess
      })
      
      if (response.data.success) {
        ElMessage.success(response.data.message || '设置保存成功')
        // 清空密码输入框
        basicSettings.value.password = ''
        basicSettings.value.currentPassword = ''
        loginEnabledOnServer.value = !!basicSettings.value.enableLogin
        markSaved()
      } else {
        ElMessage.error(response.data.message || '保存设置失败')
      }
    } catch (error) {
      console.error('保存设置失败:', error)
      ElMessage.error(error.response?.data?.message || '保存设置失败')
    }
  }

  const resetForm = () => {
    ElMessageBox.confirm('确定要重置当前设置吗？', '确认重置', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    }).then(() => {
      loadSettings()
      ElMessage.success('设置已重置')
    })
  }

  onMounted(() => {
    loadSettings()
  })

  return {
    basicSettings,
    loginEnabledOnServer,
    hasUnsavedChanges,
    saveSettings,
    resetForm,
    handleLoginToggle,
    handleExternalAccessToggle
  }
}
