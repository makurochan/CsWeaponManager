"""
从 buy 表查询饰品购入价（库存、库存组件共用同一套规则）
"""
from datetime import datetime, timedelta

from src.db_manager.database import DatabaseManager
from src.use_spider.trade_status import BUY_COMPLETED, BUY_SETTLING, sql_in

# 各平台返回的磨损位数不同，差值在此范围内视为同一件
FLOAT_TOLERANCE = 0.0001


def get_auto_price(item_name):
    """按名称直接给出价格的物品（奖牌类 0 元、库存存储组件 14 元），其他返回 None"""
    if not item_name:
        return None
    for keyword in ['赛季奖牌', '奖牌', '勋章', '徽章', '布章', '硬币']:
        if keyword in item_name:
            return 0
    if '库存存储组件' in item_name:
        return 14
    return None


def has_price(value):
    """是否已有有效价格（空、'None'、0 都视为没有）"""
    try:
        return float(value) > 0
    except (TypeError, ValueError):
        return False


def get_cost_price(steam_hash_name, data_user, weapon_float=None, order_time=None):
    """
    查询购入价，只看同账号的记录（没有记录账号的旧数据也算）：
    1. 有磨损：hash name + 磨损匹配到的那一笔（含结算保护期内的订单）
    2. 有 order_time：前后 24 小时内已完成订单的均价；没有磨损又查不到时返回 None
    3. 最近一笔已完成订单的价格
    """
    if not steam_hash_name:
        return None

    db = DatabaseManager()
    where = "steam_hash_name = ? AND price IS NOT NULL"
    params = (steam_hash_name,)
    if data_user:
        where += " AND (data_user = ? OR data_user IS NULL OR data_user = '')"
        params += (data_user,)
    completed = f"{where} AND status IN ({sql_in(BUY_COMPLETED)})"

    float_value = _to_float(weapon_float)
    if float_value:
        rows = db.execute_query(
            f"SELECT price FROM buy WHERE {where} AND status IN ({sql_in(BUY_COMPLETED + BUY_SETTLING)}) "
            "AND weapon_float IS NOT NULL AND ABS(weapon_float - ?) < ? "
            "ORDER BY ABS(weapon_float - ?), order_time DESC LIMIT 1",
            params + (float_value, FLOAT_TOLERANCE, float_value))
        if rows:
            return rows[0][0]

    order_dt = _parse_time(order_time)
    if order_dt:
        rows = db.execute_query(
            f"SELECT AVG(price) FROM buy WHERE {completed} AND order_time >= ? AND order_time <= ?",
            params + ((order_dt - timedelta(hours=24)).strftime('%Y-%m-%d %H:%M:%S'),
                      (order_dt + timedelta(hours=24)).strftime('%Y-%m-%d %H:%M:%S')))
        if rows and rows[0][0] is not None:
            return round(rows[0][0], 2)
        if not float_value:
            return None

    rows = db.execute_query(
        f"SELECT price FROM buy WHERE {completed} ORDER BY order_time DESC LIMIT 1", params)
    return rows[0][0] if rows else None


def _to_float(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _parse_time(value):
    """解析时间字符串 / 时间戳，无法解析返回 None"""
    if not value:
        return None
    if isinstance(value, datetime):
        return value
    for fmt in ('%Y-%m-%d %H:%M:%S', '%Y-%m-%d', '%Y/%m/%d %H:%M:%S', '%Y/%m/%d'):
        try:
            return datetime.strptime(str(value), fmt)
        except ValueError:
            continue
    try:
        return datetime.fromtimestamp(float(value))
    except (TypeError, ValueError, OSError, OverflowError):
        return None
