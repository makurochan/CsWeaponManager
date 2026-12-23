/**
 * 解析批量写操作的返回，统一得到成功/失败件数与逐件错误。
 *
 * 各平台、各接口的格式不一致：新接口带 success_count / fail_count，旧接口只有平台原样数据，
 * 都没有时 fail 返回 null，调用方按原来的 success 字段处理。
 */
const firstNumber = (...values) => {
  const found = values.find(v => v !== undefined && v !== null && v !== '' && Number.isFinite(Number(v)))
  return found === undefined ? null : Number(found)
}

const isFailed = (item) => {
  if (item.error) return true
  const flag = item.IsSuccess ?? item.success
  return flag === 0 || flag === false
}

/**
 * @param {object} body 接口返回体
 * @returns {{success: number|null, fail: number|null, errors: Map<string, string>}} errors 的键是商品 ID 或 assetid
 */
export const parseBatchResult = (body) => {
  const data = body?.data && typeof body.data === 'object' ? body.data : {}
  const rows = [body?.results, data.results, data.Commoditys, data.commoditys, data].find(Array.isArray)
    // BUFF 逐件结果是以 ID 为键的对象
    || Object.entries(data).filter(([, v]) => v && v.error).map(([id, v]) => ({ ...v, id }))

  const errors = new Map()
  rows.forEach(item => {
    if (!item || !isFailed(item)) return
    const id = item.CommodityId ?? item.assetid ?? item.id ?? item.commodity_id ?? ''
    errors.set(String(id), item.Message || item.FailReason || item.message || item.error || '未知原因')
  })

  const success = firstNumber(body?.success_count, data.success_count, data.successCount, data.SuccessCount, data.succ)
  const fail = firstNumber(body?.fail_count, body?.failed_count, data.fail_count, data.failed_count, data.failCount, data.FailCount, data.fail)
  return { success, fail: fail ?? (errors.size || null), errors }
}
