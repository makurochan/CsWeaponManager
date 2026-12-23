"""
CSFloat 订单状态映射：平台状态码 -> 系统统一状态
"""

STATE_MAPPING = {
    "verified": {"status": "已完成", "status_sub": "已验证"},
    "sold": {"status": "已完成", "status_sub": "已售出"},
    # 验证期内仍可能失败或退款，不能算已完成
    "pending": {"status": "待收货", "status_sub": "交易验证中"},
    "listed": {"status": "待收货", "status_sub": "验证中"},
    "active": {"status": "待收货", "status_sub": "进行中"},
    "failed": {"status": "已取消", "status_sub": "交易失败"},
    "cancelled": {"status": "已取消", "status_sub": "已取消"},
    "refunded": {"status": "已取消", "status_sub": "已退款"},
}


def get_status_mapping(state, state_sub=None):
    """
    返回 {"status", "status_sub"}。
    Spider 已把部分状态转成中文（state="已完成"、state_sub="verified"），此时只翻译子状态；
    未收录的状态原样返回。
    """
    mapped = STATE_MAPPING.get(str(state or '').strip().lower())
    if mapped:
        return dict(mapped)
    sub = STATE_MAPPING.get(str(state_sub or '').strip().lower())
    return {"status": state or None, "status_sub": sub["status_sub"] if sub else state_sub}
