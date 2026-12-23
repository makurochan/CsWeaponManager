import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, User, Grid, Loading, CircleCheck, DataAnalysis } from '@element-plus/icons-vue'
import axios from 'axios'
import { apiUrls } from '@/config/api.js'
import { useCollectionState } from './useCollectionState.js'


export function useDataSource() {
  // 使用采集状态管理 composable（持久化到 localStorage）
  const { collectingSourceIds, startCollecting, stopCollecting, isCollecting } = useCollectionState()

  const submitting = ref(false)
  const editingSourceId = ref(null)
  const editDialogVisible = ref(false)
  const isListCollapsed = ref(false) // 列表收起状态
  const editSubmitting = ref(false)
  const addDialogVisible = ref(false)
  const isIndependentDataSourceMode = ref(false) // 是否是独立数据源模式
  const autoRefreshTimer = ref(null) // 数据源列表自动刷新定时器

  // 表单组件引用 - 用于调用子组件的cleanup方法
  const youpinFormRef = ref(null)
  const buffFormRef = ref(null)
  const perfectWorldFormRef = ref(null)
  const csfloatFormRef = ref(null)
  const c5gameFormRef = ref(null)
  const igxeFormRef = ref(null)

  // 注意：全局自动采集定时器在 main.js 中初始化，无需在组件中管理
  
  const proxyAddress = ref('')  // 代理地址 (从后端获取)
  
  const editForm = ref({
    name: '',
    type: '',
    apiUrl: '',
    apiKey: '',
    enabled: true,
    // 悠悠有品特有字段
    yyypLoginMethod: 'capture', // 登录方式：sms/capture
    yyypPhone: '', // 短信登录手机号
    yyypSmsCode: '', // 短信验证码
    phone: '',
    sessionid: '',
    token: '',
    deviceName: '',
    appVersion: '',
    sleepTime: 6000,
    appType: '',
    userId: '',
    steamId: '',
    devicetoken: '',
    deviceid: '',
    deviceuk: '',
    uk: '',
    sk: '',
    deviceInfo: '',
    // BUFF特有字段
    cookie: '',
    systemVersion: '',
    systemType: '',
    steamID: '',
    steamName: '', // Steam昵称（登录时获取）
    // Steam特有字段
    cookies: '',
    steamBaseCookies: '',
    steamInventoryCookies: '',
    steamCookieMethod: 'qrcode', // Cookie获取方式：qrcode/password/manual，默认扫码登录
    // Steam登录特有字段
    steamUsername: '',
    steamPassword: '',
    steamTwofactorCode: '',
    steamLoginMethod: 'qrcode', // 默认扫码登录
    steamQRSessionId: '', // 二维码会话ID
    // 完美世界APP特有字段
    appversion: '',
    device: '',
    gameType: '',
    platform: '',
    pwToken: '',
    tdSign: '',
    pwSteamID: '',
    // CsFloat特有字段
    csfloatUserAgent: '',
    csfloatReferer: '',
    csfloatAccept: '',
    csfloatXAppVersion: '',
    csfloatHost: '',
    csfloatConnection: '',
    csfloatAcceptEncoding: '',
    csfloatCookie: '',
    csfloatSteamID: '',
    // C5 GAME 特有字段
    c5gameAccessToken: '',
    c5gameDeviceId: '',
    c5gameDeviceModel: '',
    c5gameDeviceOs: '',
    c5gameUserAgent: '',
    c5gameAppVersionCode: '',
    c5gameAppChannel: '',
    c5gameSource: '',
    c5gameSign: '',
    c5gameRdi: '',
    c5gameAcceptLanguage: '',
    c5gameXUa: '',
    c5gameStartReqTime: '',
    c5gameContentType: '',
    c5gameAcceptEncoding: '',
    c5gameAutoLogin: false,
    c5gameAutoLoginUsername: '',
    c5gameAutoLoginPassword: '',
    // IGXE 特有字段
    igxeToken: '',
    igxeVersions: '',
    igxeServerVersion: '',
    igxeClientType: '',
    igxeChannel: '',
    igxeTheme: '',
    igxeDeviceInfo: '',
    igxeUserAgent: '',
    // CSQAQ特有字段
    csqaqApiToken: '',
    // SteamDT特有字段
    steamdtApiKey: '',
    steamdtCallbackDomain: ''
  })
  
  const inputForm = ref({
    name: '',
    type: '',
    apiUrl: '',
    apiKey: '',
    enabled: false,
    // 悠悠有品特有字段
    yyypLoginMethod: 'sms', // 登录方式：sms/capture，默认短信登录
    yyypPhone: '', // 短信登录手机号
    yyypSmsCode: '', // 短信验证码
    phone: '',
    sessionid: '',
    token: '',
    deviceName: '',
    appVersion: '',
    sleepTime: 6000,
    appType: '',
    userId: '',
    steamId: '',
    devicetoken: '',
    deviceid: '',
    deviceuk: '',
    uk: '',
    sk: '',
    deviceInfo: '',
    // BUFF特有字段
    cookie: '',
    systemVersion: '',
    systemType: '',
    steamID: '',
    steamName: '', // Steam昵称（登录时获取）
    // Steam特有字段
    cookies: '',
    steamBaseCookies: '',
    steamInventoryCookies: '',
    steamCookieMethod: 'qrcode', // Cookie获取方式：qrcode/password/manual，默认扫码登录
    // Steam登录特有字段
    steamUsername: '',
    steamPassword: '',
    steamTwofactorCode: '',
    steamLoginMessage: '',
    steamLoginSuccess: false,
    steamLoginMethod: 'qrcode', // 默认使用扫码登录
    steamQRSessionId: '', // 二维码会话ID
    // 完美世界APP特有字段
    appversion: '',
    device: '',
    gameType: '',
    platform: '',
    pwToken: '',
    tdSign: '',
    pwSteamID: '',
    // CsFloat特有字段
    csfloatUserAgent: '',
    csfloatReferer: '',
    csfloatAccept: '',
    csfloatXAppVersion: '',
    csfloatHost: '',
    csfloatConnection: '',
    csfloatAcceptEncoding: '',
    csfloatCookie: '',
    csfloatSteamID: '',
    // C5 GAME 特有字段
    c5gameAccessToken: '',
    c5gameDeviceId: '',
    c5gameDeviceModel: '',
    c5gameDeviceOs: '',
    c5gameUserAgent: '',
    c5gameAppVersionCode: '',
    c5gameAppChannel: '',
    c5gameSource: '',
    c5gameSign: '',
    c5gameRdi: '',
    c5gameAcceptLanguage: '',
    c5gameXUa: '',
    c5gameStartReqTime: '',
    c5gameContentType: '',
    c5gameAcceptEncoding: '',
    c5gameAutoLogin: false,
    c5gameAutoLoginUsername: '',
    c5gameAutoLoginPassword: '',
    // IGXE 特有字段
    igxeToken: '',
    igxeVersions: '',
    igxeServerVersion: '',
    igxeClientType: '',
    igxeChannel: '',
    igxeTheme: '',
    igxeDeviceInfo: '',
    igxeUserAgent: '',
    // CSQAQ特有字段
    csqaqApiToken: '',
    // SteamDT特有字段
    steamdtApiKey: '',
    steamdtCallbackDomain: ''
  })

  const dataSources = ref([])
  const currentSteamID = ref(null) // 当前要添加数据源的SteamID

  // 数据源类型排序顺序
  const sourceTypeOrder = {
    'steam': 1,
    'steam_login': 1,  // steam_login 与 steam 同优先级
    'buff': 2,
    'youpin': 3,
    'csfloat': 4,
    'c5game': 5,
    'igxe': 6,
    'ecosteam': 6,
    'perfectworld': 999
  }

  // 独立数据源类型列表
  // 注意：IGXE 绑定 Steam 账号（配置含 steam_uid），按 SteamID 分组展示，不属于独立数据源
  const independentDataSourceTypes = ['csqaq', 'steamdt', 'ecosteam']

  // 独立数据源的计算属性
  const independentDataSources = computed(() => {
    return dataSources.value.filter(source => 
      independentDataSourceTypes.includes(source.type)
    )
  })

  // 按SteamID分组的计算属性（排除独立数据源）
  const groupedDataSources = computed(() => {
    const groups = {}
    
    dataSources.value.forEach(source => {
      // 跳过独立数据源
      if (independentDataSourceTypes.includes(source.type)) {
        return
      }
      
      const steamID = source.steamID || '未设置'
      if (!groups[steamID]) {
        groups[steamID] = []
      }
      groups[steamID].push(source)
    })
    
    // 对每个分组内的数据源进行排序
    Object.keys(groups).forEach(steamID => {
      groups[steamID].sort((a, b) => {
        const orderA = sourceTypeOrder[a.type] || 999
        const orderB = sourceTypeOrder[b.type] || 999
        // 如果优先级相同，steam_login 排在 steam 后面
        if (orderA === orderB) {
          if (a.type === 'steam' && b.type === 'steam_login') return -1
          if (a.type === 'steam_login' && b.type === 'steam') return 1
          return 0
        }
        return orderA - orderB
      })
    })
    
    return groups
  })

  // 获取当前分组已有的数据源类型
  const existingTypesInCurrentGroup = computed(() => {
    if (!currentSteamID.value) return []
    const group = groupedDataSources.value[currentSteamID.value] || []
    return group.map(source => source.type)
  })

  // 检查某个类型是否已存在于当前分组
  const isTypeDisabled = (type) => {
    return existingTypesInCurrentGroup.value.includes(type)
  }

  // 检查独立数据源类型是否已存在（独立数据源全局只能有一个）
  const isIndependentTypeDisabled = (type) => {
    return independentDataSources.value.some(source => source.type === type)
  }

  const getSourceTypeLabel = (type) => {
    const labels = {
      steam: 'Steam市场',
      steam_login: 'Steam市场(登录)',
      perfectworld: '完美世界',
      buff: '网易BUFF',
      youpin: '悠悠有品',
      csfloat: 'CsFloat',
      csqaq: 'CSQAQ',
      steamdt: 'SteamDT',
      c5game: 'C5 GAME',
      igxe: 'IGXE',
      ecosteam: 'ECOsteam'
    }
    return labels[type] || type
  }

  // 分组标题：优先显示 Steam 登录时记录的昵称，没有则回退显示 SteamID
  const getSteamGroupName = (steamID, group) => {
    if (steamID === '未设置') return 'SteamID: 未设置'
    const named = (group || []).find(s => s.config?.steamName)
    return named ? named.config.steamName : `SteamID: ${steamID}`
  }

  // 平台 APP 图标（public/icons/platforms/<type>.png），缺图时卡片回退为文字徽标
  const PLATFORM_ICON_TYPES = ['steam', 'csfloat', 'buff', 'youpin', 'c5game', 'igxe', 'perfectworld', 'csqaq', 'steamdt']
  const getSourceIcon = (type) => {
    if (type === 'steam_login') type = 'steam'
    return PLATFORM_ICON_TYPES.includes(type) ? `/icons/platforms/${type}.png` : ''
  }
  const getSourceBadge = (type) => {
    const badges = {
      ecosteam: { text: 'ECO', color: '#0f766e' }
    }
    return badges[type] || { text: (getSourceTypeLabel(type) || '?').slice(0, 2).toUpperCase(), color: '#4b5563' }
  }

  // 注意：自动采集定时器已移至全局管理（useAutoCollection.js）
  // 前端组件不再需要管理单独的定时器

  // 更新数据库中的 lastUpdate 时间
  // 注意: 此功能已被禁用，因为后端更新接口已删除
  const updateLastUpdateInDatabase = async (dataID, lastUpdateTime) => {
    // 功能已禁用，不再调用后端更新接口
  }

  const handleSubmit = async () => {
    if (!inputForm.value.name || !inputForm.value.type) {
      ElMessage.error('请填写必要信息')
      return
    }

    // 独立数据源类型检查：每种类型只能存在一个
    if (independentDataSourceTypes.includes(inputForm.value.type)) {
      const existingSource = independentDataSources.value.find(
        source => source.type === inputForm.value.type
      )
      if (existingSource) {
        ElMessage.error(`${getSourceTypeLabel(inputForm.value.type)} 数据源已存在，每种独立数据源只能配置一个`)
        return
      }
    }

    // BUFF类型的字段校验 - 简化验证，只检查必要字段
    if (inputForm.value.type === 'buff') {
      if (!inputForm.value.cookie && !inputForm.value.buffAppVersion) {
        ElMessage.error('请先获取BUFF令牌或填写必要信息')
        return
      }
    }

    if (['steam', 'steam_login'].includes(inputForm.value.type)) {
      if (!inputForm.value.steamInventoryCookies && inputForm.value.cookies) {
        inputForm.value.steamInventoryCookies = inputForm.value.cookies
      }
      inputForm.value.cookies = inputForm.value.steamInventoryCookies || inputForm.value.cookies
    }

    // Steam类型的字段校验
    if (inputForm.value.type === 'steam') {
      // 检查Cookie（无论哪种方式都需要Cookie）
      if (!inputForm.value.cookies) {
        ElMessage.error('请先获取Cookie（扫码/账号密码登录）或手动输入Cookie')
        return
      }
      if (!inputForm.value.steamID) {
        ElMessage.error('请填写SteamID')
        return
      }
    }

    // Steam登录类型的字段校验
    if (inputForm.value.type === 'steam_login') {
      // 检查是否已完成登录
      if (!inputForm.value.cookies) {
        ElMessage.error('请先完成Steam登录（扫码或账号密码登录）')
        return
      }
      if (!inputForm.value.steamID) {
        ElMessage.error('请填写SteamID')
        return
      }
    }

    // 悠悠有品类型的字段校验
    if (inputForm.value.type === 'youpin') {
      if (!inputForm.value.phone) {
        ElMessage.error('请填写手机号')
        return
      }
      if (!inputForm.value.sessionid) {
        ElMessage.error('请填写Session ID')
        return
      }
      if (!inputForm.value.token) {
        ElMessage.error('请填写Token')
        return
      }
      if (!inputForm.value.deviceName) {
        ElMessage.error('请填写设备名称')
        return
      }
      if (!inputForm.value.appVersion) {
        ElMessage.error('请填写应用版本')
        return
      }
      if (!inputForm.value.appType) {
        ElMessage.error('请填写应用类型')
        return
      }
      if (!inputForm.value.userId) {
        ElMessage.error('请填写用户ID')
        return
      }
      if (!inputForm.value.steamId) {
        ElMessage.error('请填写SteamID')
        return
      }
      if (!inputForm.value.devicetoken) {
        ElMessage.error('请填写Device Token')
        return
      }
      if (!inputForm.value.deviceid) {
        ElMessage.error('请填写Device ID')
        return
      }
      if (!inputForm.value.deviceuk) {
        ElMessage.error('请填写Device UK')
        return
      }
      if (!inputForm.value.uk) {
        ElMessage.error('请填写UK')
        return
      }
      if (!inputForm.value.sk) {
        ElMessage.error('请填写SK')
        return
      }
      if (!inputForm.value.deviceInfo) {
        ElMessage.error('请填写Device Info')
        return
      }
    }

    // 完美世界APP类型的字段校验
    if (inputForm.value.type === 'perfectworld') {
      if (!inputForm.value.appversion) {
        ElMessage.error('请填写appversion')
        return
      }
      if (!inputForm.value.device) {
        ElMessage.error('请填写device')
        return
      }
      if (!inputForm.value.gameType) {
        ElMessage.error('请填写gameType')
        return
      }
      if (!inputForm.value.platform) {
        ElMessage.error('请填写platform')
        return
      }
      if (!inputForm.value.pwToken) {
        ElMessage.error('请填写token')
        return
      }
      if (!inputForm.value.tdSign) {
        ElMessage.error('请填写tdSign')
        return
      }
      if (!inputForm.value.pwSteamID) {
        ElMessage.error('请填写SteamID')
        return
      }
    }

    // CsFloat类型的字段校验
    if (inputForm.value.type === 'csfloat') {
      if (!inputForm.value.csfloatUserAgent) {
        ElMessage.error('请填写User-Agent')
        return
      }
      if (!inputForm.value.csfloatReferer) {
        ElMessage.error('请填写Referer')
        return
      }
      if (!inputForm.value.csfloatAccept) {
        ElMessage.error('请填写Accept')
        return
      }
      if (!inputForm.value.csfloatXAppVersion) {
        ElMessage.error('请填写X-App-Version')
        return
      }
      if (!inputForm.value.csfloatHost) {
        ElMessage.error('请填写Host')
        return
      }
      if (!inputForm.value.csfloatConnection) {
        ElMessage.error('请填写Connection')
        return
      }
      if (!inputForm.value.csfloatAcceptEncoding) {
        ElMessage.error('请填写Accept-Encoding')
        return
      }
      if (!inputForm.value.csfloatCookie) {
        ElMessage.error('请填写Cookie')
        return
      }
      if (!inputForm.value.csfloatSteamID) {
        ElMessage.error('请填写SteamID')
        return
      }
    }

    // CSQAQ类型的字段校验
    if (inputForm.value.type === 'csqaq') {
      if (!inputForm.value.csqaqApiToken) {
        ElMessage.error('请填写ApiToken')
        return
      }
    }

    // SteamDT类型的字段校验
    if (inputForm.value.type === 'steamdt') {
      if (!inputForm.value.steamdtApiKey) {
        ElMessage.error('请填写API_KEY')
        return
      }
      if (!inputForm.value.steamdtCallbackDomain) {
        ElMessage.error('请填写回调域名')
        return
      }
    }

    if (inputForm.value.type === 'c5game') {
      if (!inputForm.value.steamID) {
        ElMessage.error('请填写SteamID')
        return
      }
      if (!inputForm.value.c5gameAccessToken) {
        ElMessage.error('请填写访问令牌（x-access-token）')
        return
      }
      if (!inputForm.value.c5gameUserAgent) {
        ElMessage.error('请填写 User Agent')
        return
      }
      if (inputForm.value.c5gameAutoLogin) {
        if (!inputForm.value.c5gameAutoLoginUsername) {
          ElMessage.error('请填写 C5 自动登录用户名')
          return
        }
        if (!inputForm.value.c5gameAutoLoginPassword) {
          ElMessage.error('请填写 C5 自动登录密码')
          return
        }
      }
    }

    if (inputForm.value.type === 'igxe') {
      if (!inputForm.value.steamID) {
        ElMessage.error('请填写SteamID')
        return
      }
      if (!inputForm.value.igxeToken) {
        ElMessage.error('请填写登录令牌（token）')
        return
      }
    }

    submitting.value = true
    try {
      // 获取当前时间作为创建时间
      const now = new Date().toISOString()
      
      let requestData = {
        dataName: inputForm.value.name,
        type: inputForm.value.type,
        enabled: inputForm.value.enabled
      }

      // 根据数据源类型构建配置JSON字符串
      if (inputForm.value.type === 'youpin') {
        // 悠悠有品特殊配置
        requestData.configJson = JSON.stringify({
          phone: inputForm.value.phone,
          Sessionid: inputForm.value.sessionid,
          token: inputForm.value.token,
          DeviceName: inputForm.value.deviceName,
          app_version: inputForm.value.appVersion,
          sleep_time: inputForm.value.sleepTime.toString(),
          app_type: inputForm.value.appType,
          userId: inputForm.value.userId,
          steamId: inputForm.value.steamId,
          devicetoken: inputForm.value.devicetoken,
          deviceid: inputForm.value.deviceid,
          deviceuk: inputForm.value.deviceuk,
          uk: inputForm.value.uk,
          sk: inputForm.value.sk,
          device_info: inputForm.value.deviceInfo
        })
      } else if (inputForm.value.type === 'perfectworld') {
        // 完美世界APP特殊配置
        requestData.configJson = JSON.stringify({
          appversion: inputForm.value.appversion,
          device: inputForm.value.device,
          gameType: inputForm.value.gameType,
          platform: inputForm.value.platform,
          token: inputForm.value.pwToken,
          tdSign: inputForm.value.tdSign,
          steamID: inputForm.value.pwSteamID,
          sleep_time: '6000'
        })
      } else if (inputForm.value.type === 'buff') {
        // BUFF特殊配置
        requestData.configJson = JSON.stringify({
          app_version: inputForm.value.buffAppVersion,
          app_version_code: inputForm.value.buffAppVersionCode,
          brand: inputForm.value.buffBrand,
          build_fingerprint: inputForm.value.buffBuildFingerprint,
          channel: inputForm.value.buffChannel,
          device_id: inputForm.value.buffDeviceId,
          device_id_weak: inputForm.value.buffDeviceIdWeak,
          manufacturer: inputForm.value.buffManufacturer,
          model: inputForm.value.buffModel,
          network: inputForm.value.buffNetwork,
          product: inputForm.value.buffProduct,
          resolution: inputForm.value.buffResolution,
          rom: inputForm.value.buffRom,
          rom_id: inputForm.value.buffRomId,
          screen_density: inputForm.value.buffScreenDensity,
          screen_size: inputForm.value.buffScreenSize,
          seed: inputForm.value.buffSeed,
          system_type: inputForm.value.buffSystemType,
          system_version: inputForm.value.buffSystemVersion,
          timestamp: inputForm.value.buffTimestamp,
          timezone: inputForm.value.buffTimezone,
          timezone_offset: inputForm.value.buffTimezoneOffset,
          timezone_offset_dst: inputForm.value.buffTimezoneOffsetDst,
          user_agent: inputForm.value.buffUserAgent,
          locale: inputForm.value.buffLocale,
          locale_supported: inputForm.value.buffLocaleSupported,
          devicename: inputForm.value.buffDevicename,
          cookie: inputForm.value.cookie,
          steamID: inputForm.value.steamID,
          sleep_time: '6000'
        })
      } else if (inputForm.value.type === 'steam') {
        // Steam特殊配置（支持三种Cookie获取方式）
        const baseCookies = inputForm.value.steamBaseCookies || inputForm.value.cookies || ''
        const inventoryCookies = inputForm.value.steamInventoryCookies || inputForm.value.cookies || ''
        requestData.configJson = JSON.stringify({
          baseCookies,
          inventoryCookies,
          cookies: inventoryCookies,
          steamID: inputForm.value.steamID,
          steamName: inputForm.value.steamName || '',
          steamCookieMethod: inputForm.value.steamCookieMethod, // 记录获取方式
          steamUsername: inputForm.value.steamUsername || '',
          steamPassword: inputForm.value.steamPassword || '',
          sleep_time: '6000'
        })
      } else if (inputForm.value.type === 'steam_login') {
        // Steam登录特殊配置
        const baseCookies = inputForm.value.steamBaseCookies || inputForm.value.cookies || ''
        const inventoryCookies = inputForm.value.steamInventoryCookies || inputForm.value.cookies || ''
        requestData.configJson = JSON.stringify({
          baseCookies,
          inventoryCookies,
          cookies: inventoryCookies,
          steamID: inputForm.value.steamID,
          steamName: inputForm.value.steamName || '',
          steamUsername: inputForm.value.steamUsername,
          steamPassword: inputForm.value.steamPassword,
          sleep_time: '6000'
        })
      } else if (inputForm.value.type === 'csfloat') {
        // CsFloat特殊配置
        requestData.configJson = JSON.stringify({
          'User-Agent': inputForm.value.csfloatUserAgent,
          'Referer': inputForm.value.csfloatReferer,
          'Accept': inputForm.value.csfloatAccept,
          'X-App-Version': inputForm.value.csfloatXAppVersion,
          'Host': inputForm.value.csfloatHost,
          'Connection': inputForm.value.csfloatConnection,
          'Accept-Encoding': inputForm.value.csfloatAcceptEncoding,
          'Cookie': inputForm.value.csfloatCookie,
          steamID: inputForm.value.csfloatSteamID,
          sleep_time: '6000'
        })
      } else if (inputForm.value.type === 'c5game') {
        requestData.configJson = JSON.stringify({
          steamID: inputForm.value.steamID,
          user_agent: inputForm.value.c5gameUserAgent,
          accept_encoding: inputForm.value.c5gameAcceptEncoding,
          x_device_os: inputForm.value.c5gameDeviceOs,
          content_type: inputForm.value.c5gameContentType,
          x_source: inputForm.value.c5gameSource,
          x_device_model: inputForm.value.c5gameDeviceModel,
          rdi: inputForm.value.c5gameRdi,
          accept_language: inputForm.value.c5gameAcceptLanguage,
          x_ua: inputForm.value.c5gameXUa,
          x_start_req_time: inputForm.value.c5gameStartReqTime,
          x_device_id: inputForm.value.c5gameDeviceId,
          x_access_token: inputForm.value.c5gameAccessToken,
          x_app_channel: inputForm.value.c5gameAppChannel,
          x_app_version_code: inputForm.value.c5gameAppVersionCode,
          x_sign: inputForm.value.c5gameSign,
          auto_login: inputForm.value.c5gameAutoLogin,
          auto_login_username: inputForm.value.c5gameAutoLoginUsername,
          auto_login_password: inputForm.value.c5gameAutoLoginPassword,
          sleep_time: '6000'
        })
      } else if (inputForm.value.type === 'igxe') {
        // IGXE特殊配置，字段名与 Spider 的 IGXE_HEADER_FIELDS 对应
        requestData.configJson = JSON.stringify({
          steamID: inputForm.value.steamID,
          token: inputForm.value.igxeToken,
          versions: inputForm.value.igxeVersions,
          server_version: inputForm.value.igxeServerVersion,
          client_type: inputForm.value.igxeClientType,
          channel: inputForm.value.igxeChannel,
          theme: inputForm.value.igxeTheme,
          device_info: inputForm.value.igxeDeviceInfo,
          user_agent: inputForm.value.igxeUserAgent,
          sleep_time: '6000'
        })
      } else if (inputForm.value.type === 'csqaq') {
        // CSQAQ特殊配置
        requestData.configJson = JSON.stringify({
          ApiToken: inputForm.value.csqaqApiToken
        })
      } else if (inputForm.value.type === 'steamdt') {
        // SteamDT特殊配置
        requestData.configJson = JSON.stringify({
          API_KEY: inputForm.value.steamdtApiKey,
          CallbackDomain: inputForm.value.steamdtCallbackDomain
        })
      } else {
        requestData.configJson = JSON.stringify({
          apiUrl: inputForm.value.apiUrl,
          apiKey: inputForm.value.apiKey,
          sleep_time: (inputForm.value.sleepTime?.toString?.() || '6000')
        })
      }

      let response
      if (editingSourceId.value) {
        const url = apiUrls.dataSourceUpdate(editingSourceId.value)
        response = await axios.put(url, requestData)
      } else {
        const url = apiUrls.dataSourceCreate()
        response = await axios.post(url, requestData)
      }

      const result = response.data
      
      if (result.success) {
        const action = editingSourceId.value ? '更新' : '添加'
        ElMessage.success(`数据源${action}成功`)
        resetForm()
        editingSourceId.value = null
        addDialogVisible.value = false // 关闭添加对话框
        loadDataSources()
      } else {
        const action = editingSourceId.value ? '更新' : '添加'
        ElMessage.error(result.message || `${action}数据源失败`)
      }
    } catch (error) {
      let errorMessage = '操作失败'
      
      if (error.response) {
        // 服务器返回了错误响应
        errorMessage = error.response.data?.message || `服务器错误 (${error.response.status})`
      } else if (error.request) {
        // 请求发送了但没有收到响应
        errorMessage = '网络连接失败，请检查API服务器是否运行'
      } else {
        // 其他错误
        errorMessage = error.message || '未知错误'
      }
      
      ElMessage.error(errorMessage)
    } finally {
      submitting.value = false
    }
  }

  const resetForm = () => {
    inputForm.value = {
      name: '',
      type: '',
      apiUrl: '',
      apiKey: '',
      enabled: false,
      // 悠悠有品特有字段
      phone: '',
      sessionid: '',
      token: '',
      deviceName: '',
      appVersion: '',
      sleepTime: 6000,
      appType: '',
      userId: '',
      steamId: '',
      devicetoken: '',
      deviceid: '',
      deviceuk: '',
      uk: '',
      sk: '',
      deviceInfo: '',
      // BUFF特有字段
      cookie: '',
      systemVersion: '',
      systemType: '',
      steamID: '',
      steamName: '', // Steam昵称（登录时获取）
      // Steam特有字段
      cookies: '',
      steamBaseCookies: '',
      steamInventoryCookies: '',
      // Steam登录特有字段
      steamUsername: '',
      steamPassword: '',
      steamTwofactorCode: '',
      steamLoginMessage: '',
      steamLoginSuccess: false,
      // 完美世界APP特有字段
      appversion: '',
      device: '',
      gameType: '',
      platform: '',
      pwToken: '',
      tdSign: '',
      pwSteamID: '',
      // CsFloat特有字段
      csfloatUserAgent: '',
      csfloatReferer: '',
      csfloatAccept: '',
      csfloatXAppVersion: '',
      csfloatHost: '',
      csfloatConnection: '',
      csfloatAcceptEncoding: '',
      csfloatCookie: '',
      csfloatSteamID: '',
      // C5 GAME 特有字段
      c5gameAccessToken: '',
      c5gameDeviceId: '',
      c5gameDeviceModel: '',
      c5gameDeviceOs: '',
      c5gameUserAgent: '',
      c5gameAppVersionCode: '',
      c5gameAppChannel: '',
      c5gameSource: '',
      c5gameSign: '',
      c5gameRdi: '',
      c5gameAcceptLanguage: '',
      c5gameXUa: '',
      c5gameStartReqTime: '',
      c5gameContentType: '',
      c5gameAcceptEncoding: '',
      // IGXE 特有字段
      igxeToken: '',
      igxeVersions: '',
      igxeServerVersion: '',
      igxeClientType: '',
      igxeChannel: '',
      igxeTheme: '',
      igxeDeviceInfo: '',
      igxeUserAgent: '',
      // CSQAQ特有字段
      csqaqApiToken: '',
      // SteamDT特有字段
      steamdtApiKey: '',
      steamdtCallbackDomain: ''
    }
    editingSourceId.value = null
  }

  // 悠悠有品专用爬虫采集函数
  const startYoupinSpiderCollection = async (source) => {
    if (!source.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (collectingSourceIds.value.has(source.dataID)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    try {
      // 添加到采集中的列表
      startCollecting(source.dataID)
      
      ElMessage.info(`开始使用爬虫采集悠悠有品数据: ${source.dataName}`)
      
      // 准备发送给爬虫的数据 - newData接口只需要steamId，后端会根据steamId获取完整配置
      const spiderData = {
        steamId: source.config?.yyyp_steamId || source.steamID || ''
      }
      

      // 调用爬虫API
      const response = await axios.post(apiUrls.youpinSyncNewData(), spiderData)

      // 后端成功返回 200 状态码和 "获取完成" 消息
      if (response.data?.success === false) {
        ElMessage.error(response.data.message || '悠悠有品爬虫采集失败')
      } else if (response.status === 200) {
        ElMessage.success(`${source.dataName} 悠悠有品爬虫采集完成！`)
        
        // 更新数据源的最后更新时间
        const now = new Date()
        source.lastUpdate = now
        
        // 更新数据库中的 lastUpdate
        await updateLastUpdateInDatabase(source.dataID, now.toISOString())
      } else {
        ElMessage.error(`悠悠有品爬虫采集失败: ${response.data}`)
      }
    } catch (error) {
      console.error('悠悠有品爬虫采集失败:', error)
      let errorMessage = `悠悠有品爬虫采集 ${source.dataName} 失败`
      
      if (error.response) {
        errorMessage = error.response.data?.message || `悠悠有品爬虫采集失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到悠悠有品爬虫服务器'
      } else {
        errorMessage = error.message || '悠悠有品爬虫采集失败'
      }
      
      ElMessage.error(errorMessage)
    } finally {
      // 从采集中的列表移除
      stopCollecting(source.dataID)
    }
  }

  // BUFF专用爬虫采集函数
  const startBuffSpiderCollection = async (source) => {
    if (!source.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (collectingSourceIds.value.has(source.dataID)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    try {
      // 添加到采集中的列表
      startCollecting(source.dataID)
      
      ElMessage.info(`开始使用爬虫采集BUFF数据: ${source.dataName}`)

      // 准备发送给爬虫的数据 - 只需要发送steamID即可
      // 后端会根据steamID自动从数据库获取完整配置
      const spiderData = {
        steamID: source.steamID || ''
      }
      
      
      // 调用爬虫API
      const response = await axios.post(apiUrls.buffSyncNewData(), spiderData)

      // 后端成功返回 200 状态码和 "获取完成" 消息
      if (response.data?.success === false) {
        ElMessage.error(response.data.message || 'BUFF爬虫采集失败')
      } else if (response.status === 200) {
        ElMessage.success(`${source.dataName} BUFF爬虫采集完成！`)
        
        // 更新数据源的最后更新时间
        const now = new Date()
        source.lastUpdate = now
        
        // 更新数据库中的 lastUpdate
        await updateLastUpdateInDatabase(source.dataID, now.toISOString())
      } else {
        ElMessage.error(`BUFF爬虫采集失败: ${response.data}`)
      }
    } catch (error) {
      console.error('BUFF爬虫采集失败:', error)
      let errorMessage = `BUFF爬虫采集 ${source.dataName} 失败`
      
      if (error.response) {
        errorMessage = error.response.data?.message || `BUFF爬虫采集失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到BUFF爬虫服务器'
      } else {
        errorMessage = error.message || 'BUFF爬虫采集失败'
      }
      
      ElMessage.error(errorMessage)
    } finally {
      // 从采集中的列表移除
      stopCollecting(source.dataID)
    }
  }

  // CsFloat 专用爬虫采集函数
  const startCsfloatSpiderCollection = async (source) => {
    if (!source.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (collectingSourceIds.value.has(source.dataID)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    const steamId =
      source.steamID ||
      source.config?.steamID ||
      source.config?.steamId ||
      source.config?.steam_id ||
      ''

    if (!steamId) {
      ElMessage.error('请先在数据源配置中填写 SteamID')
      return
    }

    try {
      startCollecting(source.dataID)

      ElMessage.info(`开始采集CsFloat数据: ${source.dataName}`)

      const spiderData = { steamId }

      const response = await axios.post(apiUrls.csfloatSyncNewData(), spiderData)

      if (response.status === 200) {
        const result = response.data || {}
        if (result.success === false) {
          ElMessage.error(result.message || 'CsFloat采集失败')
        } else {
          const message = result.message || 'CsFloat采集完成'
          const buyNew = result.data?.buy_new ?? '0'
          const sellNew = result.data?.sell_new ?? '0'
          ElMessage.success(`${source.dataName} - ${message} (买:${buyNew} / 卖:${sellNew})`)

          const now = new Date()
          source.lastUpdate = now
          await updateLastUpdateInDatabase(source.dataID, now.toISOString())
        }
      } else {
        ElMessage.error(`CsFloat采集失败: ${response.data}`)
      }
    } catch (error) {
      console.error('CsFloat采集失败:', error)
      let errorMessage = `CsFloat采集 ${source.dataName} 失败`

      if (error.response) {
        errorMessage =
          error.response.data?.message ||
          `CsFloat采集失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到CsFloat爬虫服务器'
      } else {
        errorMessage = error.message || 'CsFloat采集失败'
      }

      ElMessage.error(errorMessage)
    } finally {
      stopCollecting(source.dataID)
    }
  }

  // C5 GAME 专用爬虫采集（增量）
  const startC5gameSpiderCollection = async (source) => {
    if (!source.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (collectingSourceIds.value.has(source.dataID)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    const steamId =
      source.steamID ||
      source.config?.steamID ||
      source.config?.steamId ||
      source.config?.steam_id ||
      ''

    if (!steamId) {
      ElMessage.error('请先在数据源配置中填写 SteamID')
      return
    }

    try {
      startCollecting(source.dataID)

      ElMessage.info(`开始采集C5 GAME数据: ${source.dataName}`)

      const spiderData = { steamId }
      const response = await axios.post(apiUrls.c5gameSyncNewData(), spiderData)

      if (response.status === 200) {
        const result = response.data || {}
        if (result.success === false) {
          ElMessage.error(result.message || 'C5 GAME采集失败')
        } else {
          const message = result.message || 'C5 GAME采集完成'
          const sellNew = result.data?.sell_new ?? '0'
          ElMessage.success(`${source.dataName} - ${message} (卖:${sellNew})`)

          const now = new Date()
          source.lastUpdate = now
          await updateLastUpdateInDatabase(source.dataID, now.toISOString())
        }
      } else {
        ElMessage.error(`C5 GAME采集失败: ${response.data}`)
      }
    } catch (error) {
      console.error('C5 GAME采集失败:', error)
      let errorMessage = `C5 GAME采集 ${source.dataName} 失败`

      if (error.response) {
        errorMessage =
          error.response.data?.message ||
          `C5 GAME采集失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到C5 GAME爬虫服务器'
      } else {
        errorMessage = error.message || 'C5 GAME采集失败'
      }

      ElMessage.error(errorMessage)
    } finally {
      stopCollecting(source.dataID)
    }
  }

  // IGXE专用爬虫采集函数（增量采集 - 只获取新数据）
  const startIgxeSpiderCollection = async (source) => {
    if (!source.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (collectingSourceIds.value.has(source.dataID)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    const steamID =
      source.steamID ||
      source.config?.steamID ||
      source.config?.steamId ||
      source.config?.steam_id ||
      ''

    if (!steamID) {
      ElMessage.error('请先在数据源配置中填写 SteamID')
      return
    }

    try {
      startCollecting(source.dataID)

      ElMessage.info(`开始采集IGXE数据: ${source.dataName}`)

      const response = await axios.post(apiUrls.igxeSyncNewData(), { steamID })

      if (response.status === 200) {
        const result = response.data || {}
        if (result.success === false) {
          ElMessage.error(result.message || 'IGXE采集失败')
        } else {
          ElMessage.success(`${source.dataName} - ${result.message || 'IGXE采集完成'}`)

          const now = new Date()
          source.lastUpdate = now
          await updateLastUpdateInDatabase(source.dataID, now.toISOString())
        }
      } else {
        ElMessage.error(`IGXE采集失败: ${response.data}`)
      }
    } catch (error) {
      console.error('IGXE采集失败:', error)
      let errorMessage = `IGXE采集 ${source.dataName} 失败`

      if (error.response) {
        errorMessage =
          error.response.data?.message ||
          `IGXE采集失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到IGXE爬虫服务器'
      } else {
        errorMessage = error.message || 'IGXE采集失败'
      }

      ElMessage.error(errorMessage)
    } finally {
      stopCollecting(source.dataID)
    }
  }

  // Steam专用爬虫采集函数（增量采集 - 只获取新数据）
  const startSteamSpiderCollection = async (source) => {
    if (!source.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (collectingSourceIds.value.has(source.dataID)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    try {
      // 添加到采集中的列表
      startCollecting(source.dataID)
      
      ElMessage.info(`开始增量采集Steam新数据: ${source.dataName}`)

      // 准备发送给爬虫的数据 - 按照后端API期望的字段名
      const spiderData = {
        // 后端API只需要 steamId，会自动从配置中读取cookie
        steamId: source.config?.steamID || '',
      }
      
      
      // 验证必要参数
      if (!spiderData.steamId) {
        ElMessage.error('Steam ID 未配置，请先在数据源配置中添加 Steam ID')
        stopCollecting(source.dataID)
        return
      }
      
      // 调用增量采集爬虫API（getNewData接口）
      const response = await axios.post(apiUrls.steamSyncNewData(), spiderData)

      // 后端成功返回 200 状态码
      if (response.data?.success === false) {
        ElMessage.error(response.data.message || 'Steam增量采集失败')
      } else if (response.status === 200) {
        const message = response.data?.message || 'Steam增量采集完成'
        ElMessage.success(`${source.dataName} - ${message}`)
        
        // 更新数据源的最后更新时间
        const now = new Date()
        source.lastUpdate = now
        
        // 更新数据库中的 lastUpdate
        await updateLastUpdateInDatabase(source.dataID, now.toISOString())
      } else {
        ElMessage.error(`Steam增量采集失败: ${response.data}`)
      }
    } catch (error) {
      console.error('Steam增量采集失败:', error)
      let errorMessage = `Steam增量采集 ${source.dataName} 失败`
      
      if (error.response) {
        errorMessage = error.response.data?.message || `Steam增量采集失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到Steam爬虫服务器'
      } else {
        errorMessage = error.message || 'Steam增量采集失败'
      }
      
      ElMessage.error(errorMessage)
    } finally {
      // 从采集中的列表移除
      stopCollecting(source.dataID)
    }
  }

  const startCollection = async (source) => {
    // 二次确认，避免误触发采集
    try {
      await ElMessageBox.confirm(
        `确定要立即获取「${getSourceTypeLabel(source.type)} - ${source.dataName}」的数据吗？`,
        '获取确认',
        { confirmButtonText: '确定获取', cancelButtonText: '取消', type: 'warning' }
      )
    } catch {
      return
    }

    // 如果是悠悠有品，调用爬虫采集
    if (source.type === 'youpin') {
      return startYoupinSpiderCollection(source)
    }
    
    // 如果是BUFF，调用BUFF爬虫采集
    if (source.type === 'buff') {
      return startBuffSpiderCollection(source)
    }
    
    if (source.type === 'csfloat') {
      return startCsfloatSpiderCollection(source)
    }

    if (source.type === 'c5game') {
      return startC5gameSpiderCollection(source)
    }

    if (source.type === 'igxe') {
      return startIgxeSpiderCollection(source)
    }

    // 如果是Steam，调用Steam爬虫采集
    if (source.type === 'steam') {
      return startSteamSpiderCollection(source)
    }
    
    // 其他数据源使用原有的采集逻辑
    if (!source.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (collectingSourceIds.value.has(source.dataID)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    try {
      // 添加到采集中的列表
      startCollecting(source.dataID)
      
      ElMessage.info(`开始采集数据源: ${source.dataName}`)
      
      // 调用采集API
      const response = await axios.post(apiUrls.dataSourceCollect(source.dataID), {
        dataSourceId: source.dataID,
        dataSourceName: source.dataName,
        type: source.type
      })

      const result = response.data
      
      if (result.success) {
        ElMessage.success(`${source.dataName} 采集完成！采集到 ${result.data?.count || 0} 条数据`)
        
        // 更新数据源的最后更新时间
        const now = new Date()
        source.lastUpdate = now
        
        // 更新数据库中的 lastUpdate
        await updateLastUpdateInDatabase(source.dataID, now.toISOString())
      } else {
        ElMessage.error(`采集失败: ${result.message}`)
      }
    } catch (error) {
      console.error('采集失败:', error)
      let errorMessage = `采集 ${source.dataName} 失败`
      
      if (error.response) {
        errorMessage = error.response.data?.message || `采集失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到API服务器'
      } else {
        errorMessage = error.message || '采集失败'
      }
      
      ElMessage.error(errorMessage)
    } finally {
      // 从采集中的列表移除
      stopCollecting(source.dataID)
    }
  }

  const toggleEditSourceStatus = async (enabled) => {
    const sourceId = editingSourceId.value
    if (!sourceId) return
    try {
      const response = await axios.put(apiUrls.dataSourceToggle(sourceId), {
        enabled: !!enabled
      })
      const result = response.data
      if (result.success) {
        const current = dataSources.value.find(item => item.dataID === sourceId)
        if (current) {
          current.enabled = !!enabled
        }
        ElMessage.success(`数据源已${enabled ? '启用' : '禁用'}`)
      } else {
        ElMessage.error(result.message || '状态更新失败')
        if (editingSourceId.value === sourceId) editForm.value.enabled = !enabled
      }
    } catch (error) {
      let errorMessage = '状态更新失败'
      if (error.response) {
        errorMessage = error.response.data?.message || `更新失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到API服务器'
      } else {
        errorMessage = error.message || '状态更新失败'
      }
      ElMessage.error(errorMessage)
      if (editingSourceId.value === sourceId) editForm.value.enabled = !enabled
    }
  }

  // 编辑表单的空白值
  const createEmptyEditForm = () => ({
    name: '',
    type: '',
    apiUrl: '',
    apiKey: '',
    enabled: true,
    // 悠悠有品特有字段
    phone: '',
    sessionid: '',
    token: '',
    deviceName: '',
    appVersion: '',
    sleepTime: 6000,
    appType: '',
    userId: '',
    steamId: '',
    devicetoken: '',
    deviceid: '',
    deviceuk: '',
    uk: '',
    sk: '',
    deviceInfo: '',
    // 悠悠有品短信登录字段
    yyypLoginMethod: 'sms',
    yyypSessionId: '',
    yyypDeviceId: '',
    yyypPhone: '',
    yyypSmsCode: '',
    // BUFF特有字段
    cookie: '',
    systemVersion: '',
    systemType: '',
    steamID: '',
    steamName: '', // Steam昵称（登录时获取）
    // Steam特有字段
    cookies: '',
    steamCookieMethod: 'qrcode',
    steamUsername: '',
    steamPassword: '',
    steamTwofactorCode: '',
    steamLoginMethod: 'password',
    steamQRSessionId: '',
    // 完美世界APP特有字段
    appversion: '',
    device: '',
    gameType: '',
    platform: '',
    pwToken: '',
    tdSign: '',
    pwSteamID: '',
    // CsFloat特有字段
    csfloatUserAgent: '',
    csfloatReferer: '',
    csfloatAccept: '',
    csfloatXAppVersion: '',
    csfloatHost: '',
    csfloatConnection: '',
    csfloatAcceptEncoding: '',
    csfloatCookie: '',
    csfloatSteamID: '',
    // C5 GAME 特有字段
    c5gameAccessToken: '',
    c5gameDeviceId: '',
    c5gameDeviceModel: '',
    c5gameDeviceOs: '',
    c5gameUserAgent: '',
    c5gameAppVersionCode: '',
    c5gameAppChannel: '',
    c5gameSource: '',
    c5gameSign: '',
    c5gameRdi: '',
    c5gameAcceptLanguage: '',
    c5gameXUa: '',
    c5gameStartReqTime: '',
    c5gameContentType: '',
    c5gameAcceptEncoding: '',
    c5gameAutoLogin: false,
    c5gameAutoLoginUsername: '',
    c5gameAutoLoginPassword: '',
    // IGXE 特有字段
    igxeToken: '',
    igxeVersions: '',
    igxeServerVersion: '',
    igxeClientType: '',
    igxeChannel: '',
    igxeTheme: '',
    igxeDeviceInfo: '',
    igxeUserAgent: '',
    // CSQAQ特有字段
    csqaqApiToken: ''
  })

  const editSource = (source) => {
    // 记录当前编辑的数据源ID
    editingSourceId.value = source.dataID
    
    // 自动收起列表
    isListCollapsed.value = true
    
    // 填充编辑表单，显示所有现有配置
    const config = source.config || {}
    
    // 先清空，避免残留上一个数据源的内容
    editForm.value = createEmptyEditForm()

    // 基础信息
    editForm.value.name = source.dataName
    editForm.value.type = source.type
    editForm.value.enabled = source.enabled
    
    
    // 根据数据源类型解析不同的配置
    if (source.type === 'youpin') {
      // 解析悠悠有品的配置 - 现在从JSON展开的字段中读取
      editForm.value.phone = config.yyyp_phone || ''
      editForm.value.sessionid = config.yyyp_Sessionid || ''
      editForm.value.token = config.yyyp_token || ''
      editForm.value.deviceName = config.yyyp_DeviceName || ''
      editForm.value.appVersion = config.yyyp_app_version || ''
      editForm.value.sleepTime = parseInt(config.yyyp_sleep_time || '6000')
      editForm.value.appType = config.yyyp_app_type || ''
      editForm.value.userId = config.yyyp_userId || ''
      editForm.value.steamId = config.yyyp_steamId || ''
      editForm.value.devicetoken = config.yyyp_devicetoken || ''
      editForm.value.deviceid = config.yyyp_deviceid || ''
      editForm.value.deviceuk = config.yyyp_deviceuk || ''
      editForm.value.uk = config.yyyp_uk || ''
      editForm.value.sk = config.yyyp_sk || ''
      editForm.value.deviceInfo = config.yyyp_device_info || ''
      
      // 短信登录相关字段 - 将已存储的 sessionid 同步到短信登录的 Session ID 输入框
      editForm.value.yyypLoginMethod = config.yyypLoginMethod || 'capture'  // 默认为抓包方式
      editForm.value.yyypSessionId = config.yyyp_Sessionid || ''  // 同步 Session ID
      editForm.value.yyypDeviceId = config.yyyp_deviceid || ''  // 同步 Device ID
      editForm.value.yyypPhone = config.yyyp_phone || ''
      editForm.value.yyypSmsCode = ''  // 验证码不保存，每次都需要重新获取
      
    } else if (source.type === 'buff') {
      // BUFF配置
      editForm.value.buffAppVersion = config.app_version || ''
      editForm.value.buffAppVersionCode = config.app_version_code || ''
      editForm.value.buffBrand = config.brand || ''
      editForm.value.buffBuildFingerprint = config.build_fingerprint || ''
      editForm.value.buffChannel = config.channel || ''
      editForm.value.buffDeviceId = config.device_id || ''
      editForm.value.buffDeviceIdWeak = config.device_id_weak || ''
      editForm.value.buffManufacturer = config.manufacturer || ''
      editForm.value.buffModel = config.model || ''
      editForm.value.buffNetwork = config.network || ''
      editForm.value.buffProduct = config.product || ''
      editForm.value.buffResolution = config.resolution || ''
      editForm.value.buffRom = config.rom || ''
      editForm.value.buffRomId = config.rom_id || ''
      editForm.value.buffScreenDensity = config.screen_density || ''
      editForm.value.buffScreenSize = config.screen_size || ''
      editForm.value.buffSeed = config.seed || ''
      editForm.value.buffSystemType = config.system_type || ''
      editForm.value.buffSystemVersion = config.system_version || ''
      editForm.value.buffTimestamp = config.timestamp || ''
      editForm.value.buffTimezone = config.timezone || ''
      editForm.value.buffTimezoneOffset = config.timezone_offset || ''
      editForm.value.buffTimezoneOffsetDst = config.timezone_offset_dst || ''
      editForm.value.buffUserAgent = config.user_agent || ''
      editForm.value.buffLocale = config.locale || ''
      editForm.value.buffLocaleSupported = config.locale_supported || ''
      editForm.value.buffDevicename = config.devicename || ''
      editForm.value.cookie = config.cookie || ''
      editForm.value.steamID = config.steamID || ''
      editForm.value.updateFreq = config.updateFreq || source.updateFreq || '15min'
    } else if (source.type === 'steam') {
      // Steam配置
      const baseCookies = config.baseCookies || config.baseCookie || config.cookie || ''
      const inventoryCookies = config.inventoryCookies || config.cookies || config.cookie || ''
      editForm.value.steamBaseCookies = baseCookies
      editForm.value.steamInventoryCookies = inventoryCookies
      editForm.value.cookies = inventoryCookies
      editForm.value.steamID = config.steamID || ''
      editForm.value.steamName = config.steamName || ''
      // 使用配置中记录的 Cookie 获取方式，支持 password
      const cookieMethod = config.steamCookieMethod || 'qrcode'
      editForm.value.steamCookieMethod = cookieMethod
      editForm.value.steamUsername = config.steamUsername || ''
      editForm.value.steamPassword = config.steamPassword || ''
      editForm.value.updateFreq = config.updateFreq || source.updateFreq || '15min'
    } else if (source.type === 'steam_login') {
      // Steam登录配置（兼容旧数据，使用与steam相同的逻辑）
      const baseCookies = config.baseCookies || config.baseCookie || config.cookie || ''
      const inventoryCookies = config.inventoryCookies || config.cookies || config.cookie || ''
      editForm.value.steamBaseCookies = baseCookies
      editForm.value.steamInventoryCookies = inventoryCookies
      editForm.value.cookies = inventoryCookies
      editForm.value.steamID = config.steamID || ''
      editForm.value.steamName = config.steamName || ''
      // 如果有steamCookieMethod则使用，否则根据是否有用户名密码来判断
      let cookieMethod
      if (config.steamCookieMethod) {
        cookieMethod = config.steamCookieMethod
      } else if (config.steamUsername) {
        cookieMethod = 'password'
      } else {
        cookieMethod = 'qrcode'
      }
      // 直接使用推断出的 cookie 获取方式，允许 password
      editForm.value.steamCookieMethod = cookieMethod
      editForm.value.steamUsername = config.steamUsername || ''
      editForm.value.steamPassword = config.steamPassword || ''
      editForm.value.updateFreq = config.updateFreq || source.updateFreq || '15min'
    } else if (source.type === 'perfectworld') {
      // 完美世界APP配置
      editForm.value.appversion = config.appversion || ''
      editForm.value.device = config.device || ''
      editForm.value.gameType = config.gameType || ''
      editForm.value.platform = config.platform || ''
      editForm.value.pwToken = config.token || ''
      editForm.value.tdSign = config.tdSign || ''
      editForm.value.pwSteamID = config.steamID || ''
      editForm.value.updateFreq = config.updateFreq || source.updateFreq || '15min'
    } else if (source.type === 'csfloat') {
      // CsFloat配置
      editForm.value.csfloatUserAgent = config['User-Agent'] || config.userAgent || ''
      editForm.value.csfloatReferer = config.Referer || config.referer || ''
      editForm.value.csfloatAccept = config.Accept || config.accept || ''
      editForm.value.csfloatXAppVersion = config['X-App-Version'] || config.xAppVersion || ''
      editForm.value.csfloatHost = config.Host || config.host || ''
      editForm.value.csfloatConnection = config.Connection || config.connection || ''
      editForm.value.csfloatAcceptEncoding = config['Accept-Encoding'] || config.acceptEncoding || ''
      editForm.value.csfloatCookie = config.Cookie || config.cookie || ''
      editForm.value.csfloatSteamID = config.steamID || ''
      editForm.value.updateFreq = config.updateFreq || source.updateFreq || '15min'
    } else if (source.type === 'c5game') {
      editForm.value.steamID = config.steamID || source.steamID || ''
      editForm.value.c5gameAccessToken = config.x_access_token || ''
      editForm.value.c5gameDeviceId = config.x_device_id || ''
      editForm.value.c5gameDeviceModel = config.x_device_model || ''
      editForm.value.c5gameDeviceOs = config.x_device_os || ''
      editForm.value.c5gameUserAgent = config.user_agent || ''
      editForm.value.c5gameAppVersionCode = config.x_app_version_code != null && config.x_app_version_code !== ''
        ? String(config.x_app_version_code)
        : ''
      editForm.value.c5gameAppChannel = config.x_app_channel || ''
      editForm.value.c5gameSource = config.x_source != null && config.x_source !== '' ? String(config.x_source) : ''
      editForm.value.c5gameSign = config.x_sign || ''
      editForm.value.c5gameRdi = config.rdi || ''
      editForm.value.c5gameAcceptLanguage = config.accept_language || ''
      editForm.value.c5gameXUa = config.x_ua || ''
      editForm.value.c5gameStartReqTime = config.x_start_req_time != null && config.x_start_req_time !== ''
        ? String(config.x_start_req_time)
        : ''
      editForm.value.c5gameContentType = config.content_type || ''
      editForm.value.c5gameAcceptEncoding = config.accept_encoding || ''
      editForm.value.c5gameAutoLogin = !!config.auto_login
      editForm.value.c5gameAutoLoginUsername = config.auto_login_username || ''
      editForm.value.c5gameAutoLoginPassword = config.auto_login_password || ''
      editForm.value.updateFreq = config.updateFreq || source.updateFreq || '15min'
    } else if (source.type === 'igxe') {
      editForm.value.steamID = config.steamID || source.steamID || ''
      editForm.value.igxeToken = config.token || ''
      editForm.value.igxeVersions = config.versions != null && config.versions !== '' ? String(config.versions) : ''
      editForm.value.igxeServerVersion = config.server_version || ''
      editForm.value.igxeClientType = config.client_type != null && config.client_type !== '' ? String(config.client_type) : ''
      editForm.value.igxeChannel = config.channel || ''
      editForm.value.igxeTheme = config.theme || ''
      editForm.value.igxeDeviceInfo = config.device_info || ''
      editForm.value.igxeUserAgent = config.user_agent || ''
      editForm.value.updateFreq = config.updateFreq || source.updateFreq || '15min'
    } else if (source.type === 'csqaq') {
      // CSQAQ配置
      editForm.value.csqaqApiToken = config.ApiToken || ''
    } else if (source.type === 'steamdt') {
      // SteamDT配置
      editForm.value.steamdtApiKey = config.API_KEY || ''
      editForm.value.steamdtCallbackDomain = config.CallbackDomain || ''
    } else {
      // 通用配置 - 检查多种可能的字段名
      editForm.value.apiUrl = config.api_url || source.apiUrl || ''
      editForm.value.apiKey = config.api_key || config.token || ''
      editForm.value.sleepTime = parseInt(config.sleep_time || '6000')
    }
    
    
    // 打开编辑对话框
    editDialogVisible.value = true
  }

  // 停止各平台表单的抓包代理（同步取出当前表单的 cleanup，避免等待期间误停新打开弹窗的代理）
  const cleanupTokenForms = () => Promise.all(
    [youpinFormRef, buffFormRef, perfectWorldFormRef, csfloatFormRef, c5gameFormRef, igxeFormRef]
      .map(formRef => formRef.value?.cleanup?.())
  )

  const handleEditDialogClose = async () => {
    // 展开列表
    isListCollapsed.value = false

    await cleanupTokenForms()

    // 关闭编辑弹窗时同步最新状态，确保主页面列表与弹窗操作一致
    await loadDataSources()

    // 等待期间又打开了另一个数据源：不能清掉它的表单和 ID
    if (editDialogVisible.value) return

    // 对话框关闭时清理状态
    editingSourceId.value = null
    editForm.value = createEmptyEditForm()
  }

  // 打开添加数据源对话框
  const openAddDialog = (steamID) => {
    currentSteamID.value = steamID // 记录当前分组的steamID
    isIndependentDataSourceMode.value = false // 清除独立数据源模式
    resetForm() // 先重置表单
    addDialogVisible.value = true
  }

  // 打开新建SteamID分组的对话框（不限制类型）
  const openAddDialogForNewSteam = () => {
    currentSteamID.value = null // 清空steamID，不限制类型
    isIndependentDataSourceMode.value = false // 清除独立数据源模式
    resetForm() // 先重置表单
    addDialogVisible.value = true
  }

  // 打开添加独立数据源对话框（CSQAQ等独立数据源）
  const openAddIndependentDataSource = () => {
    // 检查是否所有独立数据源类型都已存在
    const availableTypes = independentDataSourceTypes.filter(
      type => !isIndependentTypeDisabled(type)
    )
    
    if (availableTypes.length === 0) {
      ElMessage.warning('所有独立数据源类型都已配置，每种类型只能存在一个配置')
      return
    }
    
    currentSteamID.value = null // 清空steamID
    resetForm() // 先重置表单
    isIndependentDataSourceMode.value = true // 设置为独立数据源模式
    
    // 默认选择第一个可用的独立数据源类型
    const defaultType = availableTypes[0]
    inputForm.value.type = defaultType
    inputForm.value.name = getSourceTypeLabel(defaultType)
    inputForm.value.enabled = true // 独立数据源创建时默认开启 status = 1
    
    addDialogVisible.value = true
  }

  // 关闭添加数据源对话框
  const handleAddDialogClose = async () => {
    await cleanupTokenForms()

    // 等待期间又打开了弹窗：打开时已重置过表单，这里不能再清空（resetForm 会一并清掉 editingSourceId）
    if (addDialogVisible.value || editDialogVisible.value) return

    resetForm() // 关闭时重置表单
  }

  // 编辑对话框中的悠悠有品"首次数据获取/全部获取"功能
  // limitParams: { limitType: 'all'|'count'|'date', limitCount: number, limitDate: 'YYYY-MM-DD' }
  const handleEditCollectAll = async (limitParams = {}) => {
    // 采集耗时较长，期间弹窗可能已关闭或切换到别的数据源，先固定当前的 ID 和名称
    const sourceId = editingSourceId.value
    const sourceName = editForm.value.name

    if (!sourceName) {
      ElMessage.error('数据源信息不完整')
      return
    }

    if (!editForm.value.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    // 确保只有悠悠有品类型才能调用全部采集
    if (editForm.value.type !== 'youpin') {
      ElMessage.error('只有悠悠有品数据源才支持全部采集功能')
      return
    }

    if (collectingSourceIds.value.has(sourceId)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    const { limitType = 'all', limitCount = null, limitDate = null } = limitParams

    let limitDesc = ''
    if (limitType === 'count') limitDesc = `（条数限制: ${limitCount}）`
    else if (limitType === 'date') limitDesc = `（日期限制: ${limitDate} 之后）`

    try {
      startCollecting(sourceId)

      ElMessage.info(`开始执行悠悠有品首次数据获取: ${sourceName}${limitDesc}`)

      const spiderData = {
        steamId: editForm.value.steamId || '',
        limit_type: limitType,
        limit_count: limitCount,
        limit_date: limitDate,
      }


      const response = await axios.post(apiUrls.youpinSyncHistoryData(), spiderData)

      if (response.data?.success === false) {
        ElMessage.error(response.data.message || '悠悠有品数据获取失败')
      } else if (response.status === 200) {
        ElMessage.success(`${sourceName} 悠悠有品数据获取完成！`)
      } else {
        ElMessage.error(`悠悠有品数据获取失败: ${response.data}`)
      }
    } catch (error) {
      console.error('悠悠有品数据获取失败:', error)
      let errorMessage = `悠悠有品数据获取 ${sourceName} 失败`

      if (error.response) {
        errorMessage = error.response.data?.message || `悠悠有品数据获取失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到悠悠有品爬虫服务器'
      } else {
        errorMessage = error.message || '悠悠有品数据获取失败'
      }

      ElMessage.error(errorMessage)
    } finally {
      // 从采集中的列表移除
      stopCollecting(sourceId)
    }
  }

  // 编辑对话框中的BUFF"首次数据获取/全部获取"功能
  // limitParams: { limitType: 'all'|'count'|'date', limitCount: number, limitDate: 'YYYY-MM-DD' }
  const handleEditBuffCollectAll = async (limitParams = {}) => {
    // 采集耗时较长，期间弹窗可能已关闭或切换到别的数据源，先固定当前的 ID 和名称
    const sourceId = editingSourceId.value
    const sourceName = editForm.value.name

    if (!sourceName) {
      ElMessage.error('数据源信息不完整')
      return
    }

    if (!editForm.value.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (editForm.value.type !== 'buff') {
      ElMessage.error('只有BUFF数据源才支持全部获取功能')
      return
    }

    if (collectingSourceIds.value.has(sourceId)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    const { limitType = 'all', limitCount = null, limitDate = null } = limitParams

    const limitDesc = limitType === 'count'
      ? `（条数限制: ${limitCount}）`
      : limitType === 'date'
        ? `（日期限制: ${limitDate} 及之后）`
        : '（全量）'

    try {
      startCollecting(sourceId)

      ElMessage.info(`开始执行BUFF数据获取 ${limitDesc}: ${sourceName}`)

      const spiderData = {
        steamID: editForm.value.steamID || '',
        dataID: sourceId,
        dataName: sourceName,
        type: editForm.value.type,
        enabled: editForm.value.enabled,
        // 限制参数
        limit_type: limitType,
        limit_count: limitCount,
        limit_date: limitDate,
      }


      const response = await axios.post(apiUrls.buffSyncHistoryData(), spiderData)

      if (response.data?.success === false) {
        ElMessage.error(response.data.message || 'BUFF数据获取失败')
      } else if (response.status === 200) {
        ElMessage.success(`${sourceName} BUFF数据获取完成！`)
      } else {
        ElMessage.error(`BUFF数据获取失败: ${response.data}`)
      }
    } catch (error) {
      console.error('BUFF数据获取失败:', error)
      let errorMessage = `BUFF数据获取 ${sourceName} 失败`

      if (error.response) {
        errorMessage = error.response.data?.message || `BUFF数据获取失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到BUFF爬虫服务器'
      } else {
        errorMessage = error.message || 'BUFF数据获取失败'
      }

      ElMessage.error(errorMessage)
    } finally {
      stopCollecting(sourceId)
    }
  }

  // 编辑对话框中的 CsFloat "全部采集" 功能
  // limitParams: { limitType: 'all'|'count'|'date', limitCount: number, limitDate: 'YYYY-MM-DD' }
  const handleEditCsfloatCollectAll = async (limitParams = {}) => {
    // 采集耗时较长，期间弹窗可能已关闭或切换到别的数据源，先固定当前的 ID 和名称
    const sourceId = editingSourceId.value
    const sourceName = editForm.value.name

    if (!sourceName) {
      ElMessage.error('数据源信息不完整')
      return
    }

    if (!editForm.value.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (editForm.value.type !== 'csfloat') {
      ElMessage.error('只有CsFloat数据源才支持全部采集功能')
      return
    }

    if (collectingSourceIds.value.has(sourceId)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    const steamId =
      editForm.value.csfloatSteamID ||
      editForm.value.steamID ||
      editForm.value.steamId ||
      ''

    if (!steamId) {
      ElMessage.error('请先填写 CsFloat 数据源的 SteamID')
      return
    }

    const { limitType = 'all', limitCount = null, limitDate = null } = limitParams

    let limitDesc = ''
    if (limitType === 'count') limitDesc = `（条数限制: ${limitCount}）`
    else if (limitType === 'date') limitDesc = `（日期限制: ${limitDate} 之后）`

    try {
      startCollecting(sourceId)

      ElMessage.info(`开始执行CsFloat首次数据获取: ${sourceName}${limitDesc}`)

      const response = await axios.post(apiUrls.csfloatSyncHistoryData(), {
        steamId,
        limit_type: limitType,
        limit_count: limitCount,
        limit_date: limitDate,
      })

      if (response.status === 200) {
        const result = response.data || {}
        if (result.success === false) {
          ElMessage.error(result.message || 'CsFloat 数据获取失败')
        } else {
          ElMessage.success(result.message || 'CsFloat 数据获取完成！')
        }
      } else {
        ElMessage.error(`CsFloat 数据获取失败: ${response.data}`)
      }
    } catch (error) {
      console.error('CsFloat 数据获取失败:', error)
      let errorMessage = `CsFloat 数据获取 ${sourceName} 失败`

      if (error.response) {
        errorMessage =
          error.response.data?.message ||
          `CsFloat 数据获取失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到CsFloat爬虫服务器'
      } else {
        errorMessage = error.message || 'CsFloat 数据获取失败'
      }

      ElMessage.error(errorMessage)
    } finally {
      stopCollecting(sourceId)
    }
  }

  // 编辑对话框中的 C5 GAME「首次数据获取」
  // limitParams: { limitType: 'all'|'count'|'date', limitCount: number, limitDate: 'YYYY-MM-DD' }
  const handleEditC5gameCollectAll = async (limitParams = {}) => {
    // 采集耗时较长，期间弹窗可能已关闭或切换到别的数据源，先固定当前的 ID 和名称
    const sourceId = editingSourceId.value
    const sourceName = editForm.value.name

    if (!sourceName) {
      ElMessage.error('数据源信息不完整')
      return
    }

    if (!editForm.value.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (editForm.value.type !== 'c5game') {
      ElMessage.error('只有 C5 GAME 数据源才支持该功能')
      return
    }

    if (collectingSourceIds.value.has(sourceId)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    const steamId =
      editForm.value.steamID ||
      editForm.value.steamId ||
      ''

    if (!steamId) {
      ElMessage.error('请先填写 C5 GAME 数据源的 SteamID')
      return
    }

    const { limitType = 'all', limitCount = null, limitDate = null } = limitParams

    let limitDesc = ''
    if (limitType === 'count') limitDesc = `（条数限制: ${limitCount}）`
    else if (limitType === 'date') limitDesc = `（日期限制: ${limitDate} 之后）`

    try {
      startCollecting(sourceId)

      ElMessage.info(`开始执行 C5 GAME 首次数据获取: ${sourceName}${limitDesc}`)

      const response = await axios.post(apiUrls.c5gameSyncHistoryData(), {
        steamId,
        limit_type: limitType,
        limit_count: limitCount,
        limit_date: limitDate,
      })

      if (response.status === 200) {
        const result = response.data || {}
        if (result.success === false) {
          ElMessage.error(result.message || 'C5 GAME 数据获取失败')
        } else {
          ElMessage.success(result.message || 'C5 GAME 数据获取完成！')
        }
      } else {
        ElMessage.error(`C5 GAME 数据获取失败: ${response.data}`)
      }
    } catch (error) {
      console.error('C5 GAME 数据获取失败:', error)
      let errorMessage = `C5 GAME 数据获取 ${sourceName} 失败`

      if (error.response) {
        errorMessage =
          error.response.data?.message ||
          `C5 GAME 数据获取失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到 C5 GAME 爬虫服务器'
      } else {
        errorMessage = error.message || 'C5 GAME 数据获取失败'
      }

      ElMessage.error(errorMessage)
    } finally {
      stopCollecting(sourceId)
    }
  }

  // 编辑对话框中的 IGXE「首次数据获取」
  // limitParams: { limitType: 'all'|'count'|'date', limitCount: number, limitDate: 'YYYY-MM-DD' }
  const handleEditIgxeCollectAll = async (limitParams = {}) => {
    // 采集耗时较长，期间弹窗可能已关闭或切换到别的数据源，先固定当前的 ID 和名称
    const sourceId = editingSourceId.value
    const sourceName = editForm.value.name

    if (!sourceName) {
      ElMessage.error('数据源信息不完整')
      return
    }

    if (!editForm.value.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (editForm.value.type !== 'igxe') {
      ElMessage.error('只有 IGXE 数据源才支持该功能')
      return
    }

    if (collectingSourceIds.value.has(sourceId)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    const steamID =
      editForm.value.steamID ||
      editForm.value.steamId ||
      ''

    if (!steamID) {
      ElMessage.error('请先填写 IGXE 数据源的 SteamID')
      return
    }

    const { limitType = 'all', limitCount = null, limitDate = null } = limitParams

    let limitDesc = ''
    if (limitType === 'count') limitDesc = `（条数限制: ${limitCount}）`
    else if (limitType === 'date') limitDesc = `（日期限制: ${limitDate} 之后）`

    try {
      startCollecting(sourceId)

      ElMessage.info(`开始执行 IGXE 首次数据获取: ${sourceName}${limitDesc}`)

      const response = await axios.post(apiUrls.igxeSyncHistoryData(), {
        steamID,
        limit_type: limitType,
        limit_count: limitCount,
        limit_date: limitDate,
      })

      if (response.status === 200) {
        const result = response.data || {}
        if (result.success === false) {
          ElMessage.error(result.message || 'IGXE 数据获取失败')
        } else {
          ElMessage.success(result.message || 'IGXE 数据获取完成！')
        }
      } else {
        ElMessage.error(`IGXE 数据获取失败: ${response.data}`)
      }
    } catch (error) {
      console.error('IGXE 数据获取失败:', error)
      let errorMessage = `IGXE 数据获取 ${sourceName} 失败`

      if (error.response) {
        errorMessage =
          error.response.data?.message ||
          `IGXE 数据获取失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到 IGXE 爬虫服务器'
      } else {
        errorMessage = error.message || 'IGXE 数据获取失败'
      }

      ElMessage.error(errorMessage)
    } finally {
      stopCollecting(sourceId)
    }
  }

  // 编辑对话框中的Steam"首次数据获取"功能
  // limitParams: { limitType: 'all'|'count'|'date', limitCount: number, limitDate: 'YYYY-MM-DD' }
  const handleEditSteamCollectAll = async (limitParams = {}) => {
    // 采集耗时较长，期间弹窗可能已关闭或切换到别的数据源，先固定当前的 ID 和名称
    const sourceId = editingSourceId.value
    const sourceName = editForm.value.name

    if (!sourceName) {
      ElMessage.error('数据源信息不完整')
      return
    }

    if (!editForm.value.enabled) {
      ElMessage.warning('请先启用数据源')
      return
    }

    if (editForm.value.type !== 'steam') {
      ElMessage.error('只有Steam数据源才支持全部采集功能')
      return
    }

    if (collectingSourceIds.value.has(sourceId)) {
      ElMessage.info('该数据源正在采集中...')
      return
    }

    const { limitType = 'all', limitCount = null, limitDate = null } = limitParams

    let limitDesc = ''
    if (limitType === 'count') limitDesc = `（条数限制: ${limitCount}）`
    else if (limitType === 'date') limitDesc = `（日期限制: ${limitDate} 之后）`

    try {
      startCollecting(sourceId)

      ElMessage.info(`开始执行Steam首次数据获取: ${sourceName}${limitDesc}`)

      const spiderData = {
        steamId: editForm.value.steamID || '',
        limit_type: limitType,
        limit_count: limitCount,
        limit_date: limitDate,
      }


      const response = await axios.post(apiUrls.steamSyncHistoryData(), spiderData)

      if (response.data?.success === false) {
        ElMessage.error(response.data.message || 'Steam数据获取失败')
      } else if (response.status === 200) {
        ElMessage.success(`${sourceName} Steam数据获取完成！`)
      } else {
        ElMessage.error(`Steam数据获取失败: ${response.data}`)
      }
    } catch (error) {
      console.error('Steam数据获取失败:', error)
      let errorMessage = `Steam数据获取 ${sourceName} 失败`

      if (error.response) {
        errorMessage = error.response.data?.message || `Steam数据获取失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到Steam爬虫服务器'
      } else {
        errorMessage = error.message || 'Steam数据获取失败'
      }

      ElMessage.error(errorMessage)
    } finally {
      stopCollecting(sourceId)
    }
  }

  // 编辑对话框中的删除功能
  const handleEditDelete = () => {
    if (!editForm.value.name || !editingSourceId.value) {
      ElMessage.error('数据源信息不完整')
      return
    }

    ElMessageBox.confirm(
      `确定要删除数据源 "${editForm.value.name}" 吗？\n\n删除后将无法恢复，该数据源的所有配置信息都会被永久删除。`,
      '⚠️ 危险操作 - 确认删除',
      {
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        type: 'error',
        buttonSize: 'default',
        showClose: true,
        closeOnClickModal: false,
        closeOnPressEscape: false,
        beforeClose: (action, instance, done) => {
          if (action === 'confirm') {
            ElMessageBox.confirm(
              '这是最后确认，删除后无法恢复！',
              '最终确认',
              {
                confirmButtonText: '我确定要删除',
                cancelButtonText: '取消',
                type: 'error'
              }
            ).then(() => {
              done()
            }).catch(() => {
              // 取消最终确认，不关闭第一个对话框
            })
          } else {
            done()
          }
        }
      }
    ).then(async () => {
      try {
        const response = await axios.delete(apiUrls.dataSourceDelete(editingSourceId.value))

        const result = response.data

        if (result.success) {
          const index = dataSources.value.findIndex(s => s.dataID === editingSourceId.value)
          if (index > -1) {
            dataSources.value.splice(index, 1)
            ElMessage.success('数据源删除成功')
            editDialogVisible.value = false // 关闭编辑对话框
          }
        } else {
          ElMessage.error(result.message || '删除数据源失败')
        }
      } catch (error) {
        console.error('删除数据源失败:', error)
        let errorMessage = '删除数据源失败'
        
        if (error.response) {
          errorMessage = error.response.data?.message || `删除失败 (${error.response.status})`
        } else if (error.request) {
          errorMessage = '无法连接到API服务器'
        } else {
          errorMessage = error.message || '删除失败'
        }
        
        ElMessage.error(errorMessage)
      }
    })
  }

  const handleEditSubmit = async () => {
    if (!editForm.value.name) {
      ElMessage.error('请填写数据源名称')
      return
    }

    // BUFF类型的字段校验 - 简化验证，只检查必要字段
    if (editForm.value.type === 'buff') {
      
      if (!editForm.value.cookie && !editForm.value.buffAppVersion) {
        ElMessage.error('请先获取BUFF令牌或填写必要信息')
        return
      }
    }

    if (['steam', 'steam_login'].includes(editForm.value.type)) {
      if (!editForm.value.steamInventoryCookies && editForm.value.cookies) {
        editForm.value.steamInventoryCookies = editForm.value.cookies
      }
      editForm.value.cookies = editForm.value.steamInventoryCookies || editForm.value.cookies
    }

    // Steam类型的字段校验
    if (editForm.value.type === 'steam') {
      // 检查Cookie（无论哪种方式都需要Cookie）
      if (!editForm.value.cookies) {
        ElMessage.error('请先获取Cookie（扫码/账号密码登录）或手动输入Cookie')
        return
      }
      if (!editForm.value.steamID) {
        ElMessage.error('请填写SteamID')
        return
      }
    }

    // Steam登录类型的字段校验（兼容旧数据，使用与steam相同的逻辑）
    if (editForm.value.type === 'steam_login') {
      // 检查Cookie（无论哪种方式都需要Cookie）
      if (!editForm.value.cookies) {
        ElMessage.error('请先获取Cookie（扫码/账号密码登录）或手动输入Cookie')
        return
      }
      if (!editForm.value.steamID) {
        ElMessage.error('请填写SteamID')
        return
      }
    }

    // 悠悠有品类型的字段校验
    if (editForm.value.type === 'youpin') {
      if (!editForm.value.phone) {
        ElMessage.error('请填写手机号')
        return
      }
      if (!editForm.value.sessionid) {
        ElMessage.error('请填写Session ID')
        return
      }
      if (!editForm.value.token) {
        ElMessage.error('请填写Token')
        return
      }
      if (!editForm.value.deviceName) {
        ElMessage.error('请填写设备名称')
        return
      }
      if (!editForm.value.appVersion) {
        ElMessage.error('请填写应用版本')
        return
      }
      if (!editForm.value.appType) {
        ElMessage.error('请填写应用类型')
        return
      }
      if (!editForm.value.userId) {
        ElMessage.error('请填写用户ID')
        return
      }
      if (!editForm.value.steamId) {
        ElMessage.error('请填写SteamID')
        return
      }
      if (!editForm.value.devicetoken) {
        ElMessage.error('请填写Device Token')
        return
      }
      if (!editForm.value.deviceid) {
        ElMessage.error('请填写Device ID')
        return
      }
      if (!editForm.value.deviceuk) {
        ElMessage.error('请填写Device UK')
        return
      }
      if (!editForm.value.uk) {
        ElMessage.error('请填写UK')
        return
      }
      if (!editForm.value.sk) {
        ElMessage.error('请填写SK')
        return
      }
      if (!editForm.value.deviceInfo) {
        ElMessage.error('请填写Device Info')
        return
      }
    }

    // 完美世界APP类型的字段校验
    if (editForm.value.type === 'perfectworld') {
      if (!editForm.value.appversion) {
        ElMessage.error('请填写appversion')
        return
      }
      if (!editForm.value.device) {
        ElMessage.error('请填写device')
        return
      }
      if (!editForm.value.gameType) {
        ElMessage.error('请填写gameType')
        return
      }
      if (!editForm.value.platform) {
        ElMessage.error('请填写platform')
        return
      }
      if (!editForm.value.pwToken) {
        ElMessage.error('请填写token')
        return
      }
      if (!editForm.value.tdSign) {
        ElMessage.error('请填写tdSign')
        return
      }
      if (!editForm.value.pwSteamID) {
        ElMessage.error('请填写SteamID')
        return
      }
    }

    // CsFloat类型的字段校验
    if (editForm.value.type === 'csfloat') {
      if (!editForm.value.csfloatUserAgent) {
        ElMessage.error('请填写User-Agent')
        return
      }
      if (!editForm.value.csfloatReferer) {
        ElMessage.error('请填写Referer')
        return
      }
      if (!editForm.value.csfloatAccept) {
        ElMessage.error('请填写Accept')
        return
      }
      if (!editForm.value.csfloatXAppVersion) {
        ElMessage.error('请填写X-App-Version')
        return
      }
      if (!editForm.value.csfloatHost) {
        ElMessage.error('请填写Host')
        return
      }
      if (!editForm.value.csfloatConnection) {
        ElMessage.error('请填写Connection')
        return
      }
      if (!editForm.value.csfloatAcceptEncoding) {
        ElMessage.error('请填写Accept-Encoding')
        return
      }
      if (!editForm.value.csfloatCookie) {
        ElMessage.error('请填写Cookie')
        return
      }
      if (!editForm.value.csfloatSteamID) {
        ElMessage.error('请填写SteamID')
        return
      }
    }

    // CSQAQ类型的字段校验
    if (editForm.value.type === 'csqaq') {
      if (!editForm.value.csqaqApiToken) {
        ElMessage.error('请填写ApiToken')
        return
      }
    }

    // SteamDT类型的字段校验
    if (editForm.value.type === 'steamdt') {
      if (!editForm.value.steamdtApiKey) {
        ElMessage.error('请填写API_KEY')
        return
      }
      if (!editForm.value.steamdtCallbackDomain) {
        ElMessage.error('请填写回调域名')
        return
      }
    }

    if (editForm.value.type === 'c5game') {
      if (!editForm.value.steamID) {
        ElMessage.error('请填写SteamID')
        return
      }
      if (!editForm.value.c5gameAccessToken) {
        ElMessage.error('请填写访问令牌（x-access-token）')
        return
      }
      if (!editForm.value.c5gameUserAgent) {
        ElMessage.error('请填写 User Agent')
        return
      }
      if (editForm.value.c5gameAutoLogin) {
        if (!editForm.value.c5gameAutoLoginUsername) {
          ElMessage.error('请填写 C5 自动登录用户名')
          return
        }
        if (!editForm.value.c5gameAutoLoginPassword) {
          ElMessage.error('请填写 C5 自动登录密码')
          return
        }
      }
    }

    if (editForm.value.type === 'igxe') {
      if (!editForm.value.steamID) {
        ElMessage.error('请填写SteamID')
        return
      }
      if (!editForm.value.igxeToken) {
        ElMessage.error('请填写登录令牌（token）')
        return
      }
    }

    editSubmitting.value = true
    try {
      let requestData = {
        dataName: editForm.value.name,
        type: editForm.value.type,
        enabled: editForm.value.enabled
      }

      // 根据数据源类型构建配置JSON字符串
      if (editForm.value.type === 'youpin') {
        // 修复：编辑时也使用不带前缀的字段名，与添加时保持一致
        // 后端会统一添加 yyyp_ 前缀
        requestData.configJson = JSON.stringify({
          phone: editForm.value.phone,
          Sessionid: editForm.value.sessionid,
          token: editForm.value.token,
          DeviceName: editForm.value.deviceName,
          app_version: editForm.value.appVersion,
          sleep_time: editForm.value.sleepTime.toString(),
          app_type: editForm.value.appType,
          userId: editForm.value.userId,
          steamId: editForm.value.steamId,
          devicetoken: editForm.value.devicetoken,
          deviceid: editForm.value.deviceid,
          deviceuk: editForm.value.deviceuk,
          uk: editForm.value.uk,
          sk: editForm.value.sk,
          device_info: editForm.value.deviceInfo
        })
      } else if (editForm.value.type === 'perfectworld') {
        // 完美世界APP特殊配置
        requestData.configJson = JSON.stringify({
          appversion: editForm.value.appversion,
          device: editForm.value.device,
          gameType: editForm.value.gameType,
          platform: editForm.value.platform,
          token: editForm.value.pwToken,
          tdSign: editForm.value.tdSign,
          steamID: editForm.value.pwSteamID,
          updateFreq: editForm.value.updateFreq,
          sleep_time: '6000'
        })
      } else if (editForm.value.type === 'buff') {
        // BUFF特殊配置
        requestData.configJson = JSON.stringify({
          app_version: editForm.value.buffAppVersion,
          app_version_code: editForm.value.buffAppVersionCode,
          brand: editForm.value.buffBrand,
          build_fingerprint: editForm.value.buffBuildFingerprint,
          channel: editForm.value.buffChannel,
          device_id: editForm.value.buffDeviceId,
          device_id_weak: editForm.value.buffDeviceIdWeak,
          manufacturer: editForm.value.buffManufacturer,
          model: editForm.value.buffModel,
          network: editForm.value.buffNetwork,
          product: editForm.value.buffProduct,
          resolution: editForm.value.buffResolution,
          rom: editForm.value.buffRom,
          rom_id: editForm.value.buffRomId,
          screen_density: editForm.value.buffScreenDensity,
          screen_size: editForm.value.buffScreenSize,
          seed: editForm.value.buffSeed,
          system_type: editForm.value.buffSystemType,
          system_version: editForm.value.buffSystemVersion,
          timestamp: editForm.value.buffTimestamp,
          timezone: editForm.value.buffTimezone,
          timezone_offset: editForm.value.buffTimezoneOffset,
          timezone_offset_dst: editForm.value.buffTimezoneOffsetDst,
          user_agent: editForm.value.buffUserAgent,
          locale: editForm.value.buffLocale,
          locale_supported: editForm.value.buffLocaleSupported,
          devicename: editForm.value.buffDevicename,
          cookie: editForm.value.cookie,
          steamID: editForm.value.steamID,
          updateFreq: editForm.value.updateFreq,
          sleep_time: '6000'
        })
      } else if (editForm.value.type === 'steam') {
        // Steam特殊配置（支持三种Cookie获取方式）
        const baseCookies = editForm.value.steamBaseCookies || editForm.value.cookies || ''
        const inventoryCookies = editForm.value.steamInventoryCookies || editForm.value.cookies || ''
        requestData.configJson = JSON.stringify({
          baseCookies,
          inventoryCookies,
          cookies: inventoryCookies,
          steamID: editForm.value.steamID,
          steamName: editForm.value.steamName || '',
          steamCookieMethod: editForm.value.steamCookieMethod, // 记录获取方式
          steamUsername: editForm.value.steamUsername || '',
          steamPassword: editForm.value.steamPassword || '',
          updateFreq: editForm.value.updateFreq,
          sleep_time: '6000'
        })
      } else if (editForm.value.type === 'csfloat') {
        // CsFloat特殊配置
        requestData.configJson = JSON.stringify({
          'User-Agent': editForm.value.csfloatUserAgent,
          'Referer': editForm.value.csfloatReferer,
          'Accept': editForm.value.csfloatAccept,
          'X-App-Version': editForm.value.csfloatXAppVersion,
          'Host': editForm.value.csfloatHost,
          'Connection': editForm.value.csfloatConnection,
          'Accept-Encoding': editForm.value.csfloatAcceptEncoding,
          'Cookie': editForm.value.csfloatCookie,
          steamID: editForm.value.csfloatSteamID,
          updateFreq: editForm.value.updateFreq,
          sleep_time: '6000'
        })
      } else if (editForm.value.type === 'c5game') {
        requestData.configJson = JSON.stringify({
          steamID: editForm.value.steamID,
          user_agent: editForm.value.c5gameUserAgent,
          accept_encoding: editForm.value.c5gameAcceptEncoding,
          x_device_os: editForm.value.c5gameDeviceOs,
          content_type: editForm.value.c5gameContentType,
          x_source: editForm.value.c5gameSource,
          x_device_model: editForm.value.c5gameDeviceModel,
          rdi: editForm.value.c5gameRdi,
          accept_language: editForm.value.c5gameAcceptLanguage,
          x_ua: editForm.value.c5gameXUa,
          x_start_req_time: editForm.value.c5gameStartReqTime,
          x_device_id: editForm.value.c5gameDeviceId,
          x_access_token: editForm.value.c5gameAccessToken,
          x_app_channel: editForm.value.c5gameAppChannel,
          x_app_version_code: editForm.value.c5gameAppVersionCode,
          x_sign: editForm.value.c5gameSign,
          auto_login: editForm.value.c5gameAutoLogin,
          auto_login_username: editForm.value.c5gameAutoLoginUsername,
          auto_login_password: editForm.value.c5gameAutoLoginPassword,
          updateFreq: editForm.value.updateFreq,
          sleep_time: '6000'
        })
      } else if (editForm.value.type === 'igxe') {
        // IGXE特殊配置，字段名与 Spider 的 IGXE_HEADER_FIELDS 对应
        requestData.configJson = JSON.stringify({
          steamID: editForm.value.steamID,
          token: editForm.value.igxeToken,
          versions: editForm.value.igxeVersions,
          server_version: editForm.value.igxeServerVersion,
          client_type: editForm.value.igxeClientType,
          channel: editForm.value.igxeChannel,
          theme: editForm.value.igxeTheme,
          device_info: editForm.value.igxeDeviceInfo,
          user_agent: editForm.value.igxeUserAgent,
          updateFreq: editForm.value.updateFreq,
          sleep_time: '6000'
        })
      } else if (editForm.value.type === 'csqaq') {
        // CSQAQ特殊配置
        requestData.configJson = JSON.stringify({
          ApiToken: editForm.value.csqaqApiToken
        })
      } else if (editForm.value.type === 'steamdt') {
        // SteamDT特殊配置
        requestData.configJson = JSON.stringify({
          API_KEY: editForm.value.steamdtApiKey,
          CallbackDomain: editForm.value.steamdtCallbackDomain
        })
      } else if (editForm.value.type === 'steam_login') {
        // Steam登录特殊配置（兼容旧数据，使用与steam相同的配置）
        const baseCookies = editForm.value.steamBaseCookies || editForm.value.cookies || ''
        const inventoryCookies = editForm.value.steamInventoryCookies || editForm.value.cookies || ''
        requestData.configJson = JSON.stringify({
          baseCookies,
          inventoryCookies,
          cookies: inventoryCookies,
          steamID: editForm.value.steamID,
          steamName: editForm.value.steamName || '',
          steamCookieMethod: editForm.value.steamCookieMethod, // 记录获取方式
          steamUsername: editForm.value.steamUsername || '',
          steamPassword: editForm.value.steamPassword || '',
          updateFreq: editForm.value.updateFreq,
          sleep_time: '6000'
        })
      } else {
        requestData.configJson = JSON.stringify({
          apiUrl: editForm.value.apiUrl,
          apiKey: editForm.value.apiKey,
          updateFreq: editForm.value.updateFreq,
          sleep_time: editForm.value.sleepTime?.toString() || '6000'
        })
      }

      const response = await axios.put(
        apiUrls.dataSourceUpdate(editingSourceId.value),
        requestData
      )

      const result = response.data
      
      if (result.success) {
        ElMessage.success('数据源更新成功')
        editDialogVisible.value = false
        loadDataSources() // 重新加载数据源列表
      } else {
        ElMessage.error(result.message || '更新数据源失败')
      }
    } catch (error) {
      console.error('更新数据源失败:', error)
      let errorMessage = '更新失败'
      
      if (error.response) {
        errorMessage = error.response.data?.message || `更新失败 (${error.response.status})`
      } else if (error.request) {
        errorMessage = '无法连接到API服务器'
      } else {
        errorMessage = error.message || '更新失败'
      }
      
      ElMessage.error(errorMessage)
    } finally {
      editSubmitting.value = false
    }
  }

  const loadDataSources = async () => {
    try {
      // console.log('开始请求数据源API...')
      const response = await axios.get(apiUrls.dataSourceList())
      // console.log('Axios response:', response)
      
      const result = response.data
      // console.log('API响应结果:', result)
      
      if (result.success) {
        // console.log('成功获取数据源，数量:', result.data.length)
        
        dataSources.value = result.data.map(item => {
          // console.log(`[DEBUG] 数据源 ${item.dataName}:`)
          // console.log(`  - 原始steamID值:`, item.steamID)
          // console.log(`  - steamID类型:`, typeof item.steamID)
          
          return {
            id: item.dataID,
            dataID: item.dataID,
            name: item.dataName,
            dataName: item.dataName,
            type: item.type || 'other',  // 直接使用后端返回的type字段
            apiUrl: item.config?.apiUrl || '',
            updateFreq: item.updateFreq || '15min',
            enabled: item.enabled,
            status: item.enabled ? 'online' : 'offline',
            lastUpdate: item.lastUpdate ? new Date(item.lastUpdate) : null,
            config: item.config || {},
            steamID: item.steamID || ''  // 直接使用config表的steamID字段
          }
        })
        // console.log('处理后的数据源:', dataSources.value)
        // console.log('分组数据:', groupedDataSources.value)
        
        // 注意：全局定时器已在 main.js 中初始化，无需在组件中调用
      } else {
        console.error('API返回失败:', result.message)
        ElMessage.error(result.message || '获取数据源失败')
      }
    } catch (error) {
      console.error('获取数据源失败:', error)
      let errorMessage = '获取数据源失败'
      
      if (error.response) {
        // 服务器返回了错误响应
        errorMessage = error.response.data?.message || `服务器错误 (${error.response.status})`
        console.error('服务器响应错误:', error.response.data)
      } else if (error.request) {
        // 请求发送了但没有收到响应
        errorMessage = '无法连接到API服务器，请检查服务器是否运行在端口9001'
        console.error('网络请求错误，无响应')
      } else {
        // 其他错误
        errorMessage = error.message || '未知错误'
        console.error('请求设置错误:', error.message)
      }
      
      console.error('详细错误信息:', {
        name: error.name,
        message: error.message,
        response: error.response?.data,
        status: error.response?.status
      })
      
      ElMessage.error(errorMessage)
    }
  }


  // 启动数据源列表自动刷新
  const startAutoRefresh = () => {
    // 清除已有定时器
    if (autoRefreshTimer.value) {
      clearInterval(autoRefreshTimer.value)
    }
    
    // 每30分钟自动刷新数据源列表
    autoRefreshTimer.value = setInterval(() => {
      loadDataSources()
    }, 1800000) // 30分钟 = 1800秒 = 1800000毫秒
  }

  // 停止自动刷新
  const stopAutoRefresh = () => {
    if (autoRefreshTimer.value) {
      clearInterval(autoRefreshTimer.value)
      autoRefreshTimer.value = null
    }
  }

  
  onMounted(() => {
    loadDataSources()
    startAutoRefresh() // 启动自动刷新
  })
  
  // 页面卸载时清理定时器
  onBeforeUnmount(() => {
    stopAutoRefresh()
    // 注意：全局定时器不需要在组件卸载时清理，它会持续运行
  })

  return {
    submitting,
    editingSourceId,
    collectingSourceIds,
    editDialogVisible,
    editSubmitting,
    addDialogVisible,
    isIndependentDataSourceMode,
    isListCollapsed,
    editForm,
    inputForm,
    dataSources,
    independentDataSources,
    groupedDataSources,
    currentSteamID,
    existingTypesInCurrentGroup,
    isTypeDisabled,
    isIndependentTypeDisabled,
    getSourceTypeLabel,
    getSteamGroupName,
    getSourceIcon,
    getSourceBadge,
    handleSubmit,
    resetForm,
    startCollection,
    editSource,
    toggleEditSourceStatus,
    handleEditDialogClose,
    handleEditSubmit,
    handleEditCollectAll,
    // 表单组件引用
    youpinFormRef,
    buffFormRef,
    perfectWorldFormRef,
    csfloatFormRef,
    c5gameFormRef,
    igxeFormRef,
    // GetAppToken 相关
    proxyAddress,
    handleEditBuffCollectAll,
    handleEditCsfloatCollectAll,
    handleEditC5gameCollectAll,
    handleEditIgxeCollectAll,
    handleEditSteamCollectAll,
    handleEditDelete,
    openAddDialog,
    openAddDialogForNewSteam,
    openAddIndependentDataSource,
    handleAddDialogClose,
  }
}
