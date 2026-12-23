"""
订单状态集合（各平台入库后的统一状态）

供统计、待更新列表、成本价查询共用，避免各处各写一套口径。
"""

# 已取消：不计入金额、均价、天数
CANCELLED = '已取消'

# 买入已完成：悠悠 / BUFF / C5 / IGXE / CSFloat / Steam 市场(SMK) 都是「已完成」，
# 「已成功」是 C5 旧数据，「游戏内购买」是游戏商城购买(ING)
BUY_COMPLETED = ('已完成', '已成功', '游戏内购买')

# 饰品已到手、平台还在结算保护期（如 BUFF「待 X-Y 结算」）
BUY_SETTLING = ('待收货',)

# 租赁（租入 / 租出）已完成：各平台的终态，不含已取消
LEASE_COMPLETED = ('已完成', '已归还', '已转租', '被买断', '已买断', '已赔付', '已赔付饰品', '已同步')

# 租赁终态：不需要再向平台查询
LEASE_FINAL = LEASE_COMPLETED + (CANCELLED,)


def sql_in(statuses):
    """把上面的常量集合拼成 IN (...) 的内容；只用于代码常量，不接受外部输入"""
    return ', '.join(f"'{s}'" for s in statuses)


# 租赁统计列：金额、均价、天数不含已取消；已完成包含各平台的终态
LEASE_STATS_COLUMNS = f"""
                COUNT(*) as total_count,
                COALESCE(SUM(CASE WHEN status != '{CANCELLED}' THEN price * total_Lease_Days ELSE 0 END), 0) as total_amount,
                COALESCE(AVG(CASE WHEN status != '{CANCELLED}' THEN price ELSE NULL END), 0) as avg_price,
                COALESCE(SUM(CASE WHEN status != '{CANCELLED}' THEN total_Lease_Days ELSE 0 END), 0) as total_lease_days,
                COALESCE(AVG(CASE WHEN status != '{CANCELLED}' THEN total_Lease_Days ELSE NULL END), 0) as avg_lease_days,
                COUNT(CASE WHEN status = '租赁中' THEN 1 END) as renting_count,
                COUNT(CASE WHEN status IN ({sql_in(LEASE_COMPLETED)}) THEN 1 END) as completed_count,
                COUNT(CASE WHEN status = '{CANCELLED}' THEN 1 END) as cancelled_count
"""
