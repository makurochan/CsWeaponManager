"""
Steam inventory 处理模块
提供 Spider/前端所需的 Steam 库存插入、查询、删除与价格更新接口
逻辑完整迁移自 web_side/steam/inventory.py
"""
import json
from flask import jsonify, request
from src.db_manager.steam.model.steam_inventory import SteamInventoryModel
from src.db_manager.index.model.weapon_classID import WeaponClassIDModel
from src.db_manager.index.model.buy import BuyModel
from src.use_spider.cost_price import get_auto_price, get_cost_price


def _parse_accessory_names(item_data):
    """取出单件物品的印花名称列表和挂件名称；没有或解析不了时对应为 None"""
    stickers = pendant = None
    try:
        parsed = json.loads(item_data.get('sticker') or 'null')
        if isinstance(parsed, list):
            stickers = parsed
    except (TypeError, ValueError):
        pass
    pendant_info = item_data.get('pendant')
    try:
        pendant = json.loads(pendant_info) if isinstance(pendant_info, str) else pendant_info
    except ValueError:
        pass
    return stickers, pendant if isinstance(pendant, str) else None


def _load_accessory_hash_names(items):
    """一次性查出所有印花 / 挂件的 steam_hash_name，返回 {Steam 中文市场名: steam_hash_name}"""
    names = set()
    for item in items:
        stickers, pendant = _parse_accessory_names(item)
        names.update(f'印花 | {name}' for name in stickers or [] if isinstance(name, str))
        if pendant:
            names.add(f'挂件 | {pendant}')

    from src.db_manager.database import DatabaseManager
    db = DatabaseManager()
    names = sorted(names)
    hash_names = {}
    for start in range(0, len(names), 500):
        chunk = names[start:start + 500]
        placeholders = ','.join(['?'] * len(chunk))
        rows = db.execute_query(
            f"SELECT market_listing_item_name, steam_hash_name FROM {WeaponClassIDModel.get_table_name()} "
            f"WHERE market_listing_item_name IN ({placeholders}) ORDER BY steam_hash_name",
            tuple(chunk))
        for market_name, steam_hash_name in rows:
            hash_names.setdefault(market_name, steam_hash_name)
    return hash_names


def _build_inventory_record(item_data, accessory_hash_names, steam_id=None):
    """从请求数据构建 SteamInventoryModel 实例；accessory_hash_names 见 _load_accessory_hash_names"""
    record = SteamInventoryModel()
    record.assetid = item_data.get('assetid')
    record.instanceid = item_data.get('instanceid')
    record.classid = item_data.get('classid')
    record.data_user = item_data.get('steamId') or steam_id

    tags = item_data.get('tags', {})
    parsed_name = tags.get('parsed_name', {})
    record.weapon_type = parsed_name.get('weapon_type')
    record.weapon_name = parsed_name.get('weapon_name')
    record.item_name = parsed_name.get('item_name') or item_data.get('name')
    record.steam_hash_name = item_data.get('market_hash_name')

    exterior = tags.get('Exterior', {})
    record.float_range = exterior.get('localized_tag_name')

    weapon_float = item_data.get('weapon_float')
    rename_value = item_data.get('rename')
    certificate_value = item_data.get('weapon_certificate')

    if weapon_float is None or rename_value is None or certificate_value is None:
        for prop in item_data.get('asset_properties', []):
            pid = prop.get('propertyid')
            if pid == 2 and weapon_float is None:
                weapon_float = prop.get('float_value')
            elif pid == 5 and rename_value is None:
                rename_value = prop.get('string_value')
            elif pid == 6 and certificate_value is None:
                certificate_value = prop.get('string_value')

    record.weapon_float = weapon_float
    record.rename = rename_value or None
    record.weapon_certificate = certificate_value or None

    remake = item_data.get('remake')
    record.remark = remake if remake else item_data.get('trade_lock_info') or None

    # 处理印花、挂件：解析不了的原样保存
    stickers, pendant = _parse_accessory_names(item_data)
    if stickers:
        record.sticker = json.dumps(
            [{'name': name, 'steam_hash_name': accessory_hash_names.get(f'印花 | {name}')} for name in stickers],
            ensure_ascii=False)
    else:
        record.sticker = item_data.get('sticker') or None
    if pendant:
        record.pendant = json.dumps(
            {'name': pendant, 'steam_hash_name': accessory_hash_names.get(f'挂件 | {pendant}')},
            ensure_ascii=False)
    else:
        record.pendant = item_data.get('pendant') or None

    return record, weapon_float


class InventoryHandler:

    @staticmethod
    def insert_inventory():
        """插入单条 Steam 库存数据"""
        try:
            data = request.get_json()
            if not data:
                return jsonify({'success': False, 'error': '无效的JSON数据'}), 400

            record, weapon_float = _build_inventory_record(data, _load_accessory_hash_names([data]))
            buy_price = data.get('buy_price')
            order_time = data.get('order_time')
            steam_hash_name = record.steam_hash_name

            if buy_price is None or buy_price in ('', 'None'):
                auto_price = get_auto_price(record.item_name)
                if auto_price is not None:
                    buy_price = auto_price
                else:
                    buy_price = get_cost_price(steam_hash_name, record.data_user, weapon_float, order_time)

            record.buy_price = buy_price
            record.if_inventory = '1'
            saved = record.save()

            if saved:
                return jsonify({'success': True, 'message': '库存数据插入成功', 'data': {'assetid': data.get('assetid'), 'weapon_name': record.weapon_name, 'item_name': record.item_name, 'weapon_float': weapon_float}}), 200
            return jsonify({'success': False, 'error': '数据插入失败'}), 500
        except Exception as e:
            import traceback
            print(f"服务器错误: {str(e)}\n{traceback.format_exc()}")
            return jsonify({'success': False, 'error': f'服务器错误: {str(e)}'}), 500

    @staticmethod
    def get_inventory_by_user(data_user):
        """根据 Steam ID 获取库存列表"""
        try:
            limit = request.args.get('limit', 100, type=int)
            offset = request.args.get('offset', 0, type=int)
            records = SteamInventoryModel.find_by_user(data_user, limit, offset)
            inventory_list = [{'assetid': r.assetid, 'instanceid': r.instanceid, 'classid': r.classid, 'weapon_name': r.weapon_name, 'item_name': r.item_name, 'weapon_type': r.weapon_type, 'weapon_float': r.weapon_float, 'float_range': r.float_range, 'remark': r.remark, 'steam_hash_name': r.steam_hash_name, 'buy_price': r.buy_price, 'yyyp_price': r.yyyp_price, 'buff_price': r.buff_price, 'steam_price': r.steam_price, 'order_time': r.order_time, 'rename': r.rename, 'sticker': r.sticker, 'pendant': r.pendant} for r in records]
            return jsonify({'success': True, 'data': inventory_list, 'count': len(inventory_list)}), 200
        except Exception as e:
            import traceback
            print(f"查询库存失败: {e}\n{traceback.format_exc()}")
            return jsonify({'success': False, 'error': f'查询失败: {str(e)}'}), 500

    @staticmethod
    def count_inventory(data_user):
        """统计用户库存数量"""
        try:
            count = len(SteamInventoryModel.find_by_user(data_user))
            return jsonify({'success': True, 'data': {'user_id': data_user, 'count': count}}), 200
        except Exception as e:
            import traceback
            print(f"统计库存失败: {e}\n{traceback.format_exc()}")
            return jsonify({'success': False, 'error': f'统计失败: {str(e)}'}), 500

    @staticmethod
    def delete_user_inventory(data_user):
        """删除指定用户的所有库存记录"""
        try:
            count_before = SteamInventoryModel.count("data_user = ?", (data_user,))
            if count_before == 0:
                return jsonify({'success': True, 'message': '没有需要删除的记录', 'deleted_count': 0}), 200
            from src.db_manager.database import DatabaseManager
            db = DatabaseManager()
            sql = f"DELETE FROM {SteamInventoryModel.get_table_name()} WHERE data_user = ?"
            deleted_count = db.execute_update(sql, (data_user,))
            return jsonify({'success': True, 'message': f'成功删除 {deleted_count} 条库存记录', 'deleted_count': deleted_count}), 200
        except Exception as e:
            import traceback
            print(f"删除库存失败: {e}\n{traceback.format_exc()}")
            return jsonify({'success': False, 'error': f'删除失败: {str(e)}'}), 500

    @staticmethod
    def insert_inventory_batch():
        """
        批量插入/更新 Steam 库存数据
        请求体: {steamId, items, complete?}；complete=false 表示 items 不是完整库存，
        此时只写入，不把未出现的物品标记为已移出。缺省视为完整
        """
        try:
            data = request.get_json()
            if not data:
                return jsonify({'success': False, 'error': '无效的JSON数据'}), 400

            steam_id = data.get('steamId')
            items = data.get('items', [])
            if not steam_id or not items:
                return jsonify({'success': False, 'error': 'steamId和items不能为空'}), 400

            new_assetids = [item.get('assetid') for item in items if item.get('assetid')]
            removed_count = 0
            success_count = update_count = insert_count = fail_count = 0
            price_filled_count = price_not_filled_count = 0
            failed_items = []

            # 事务期间持有 SQLite 写锁，名称查询放到事务外一次做完
            accessory_hash_names = _load_accessory_hash_names(items)

            from src.db_manager.database import DatabaseManager
            db = DatabaseManager()
            with db.transaction():
                if new_assetids and data.get('complete') is not False:
                    placeholders = ','.join(['?' for _ in new_assetids])
                    mark_removed_sql = f"UPDATE {SteamInventoryModel.get_table_name()} SET if_inventory = '0' WHERE data_user = ? AND if_inventory = '1' AND assetid NOT IN ({placeholders})"
                    removed_count = db.execute_update(mark_removed_sql, tuple([steam_id] + new_assetids))

                for item_data in items:
                    try:
                        record, weapon_float = _build_inventory_record(item_data, accessory_hash_names, steam_id)
                        assetid = item_data.get('assetid')
                        existing_record = SteamInventoryModel.find_by_assetid(assetid)

                        buy_price = item_data.get('buy_price')
                        order_time = item_data.get('order_time')
                        steam_hash_name = record.steam_hash_name
                        price_auto_filled = False

                        if buy_price is None or buy_price in ('', 'None'):
                            if existing_record and existing_record.buy_price:
                                buy_price = existing_record.buy_price
                            else:
                                auto_price = get_auto_price(record.item_name)
                                if auto_price is not None:
                                    buy_price = auto_price
                                    price_auto_filled = True
                                else:
                                    buy_price_from_db = get_cost_price(steam_hash_name, steam_id, weapon_float, order_time)
                                    if buy_price_from_db is not None:
                                        buy_price = buy_price_from_db
                                        price_auto_filled = True
                                if price_auto_filled:
                                    price_filled_count += 1
                                else:
                                    price_not_filled_count += 1

                        record.buy_price = buy_price
                        record.if_inventory = '1'

                        if existing_record:
                            update_sql = f"UPDATE {SteamInventoryModel.get_table_name()} SET instanceid=?, classid=?, item_name=?, weapon_name=?, float_range=?, weapon_type=?, weapon_float=?, remark=?, data_user=?, buy_price=?, steam_hash_name=?, rename=?, sticker=?, pendant=?, if_inventory='1' WHERE assetid=?"
                            affected = db.execute_update(update_sql, (record.instanceid, record.classid, record.item_name, record.weapon_name, record.float_range, record.weapon_type, record.weapon_float, record.remark, steam_id, record.buy_price, record.steam_hash_name, record.rename, record.sticker, record.pendant, assetid))
                            if affected > 0:
                                success_count += 1
                                update_count += 1
                            else:
                                fail_count += 1
                                failed_items.append({'assetid': assetid, 'reason': '更新失败'})
                        else:
                            saved = record.save()
                            if saved:
                                success_count += 1
                                insert_count += 1
                                if item_data.get('classid') == '3604678661':
                                    db.execute_update(f"UPDATE {SteamInventoryModel.get_table_name()} SET item_name=?, weapon_float=? WHERE assetid=?", (record.item_name, record.weapon_float, assetid))
                            else:
                                fail_count += 1
                                failed_items.append({'assetid': assetid, 'reason': '插入失败'})
                    except Exception as e:
                        fail_count += 1
                        failed_items.append({'assetid': item_data.get('assetid'), 'reason': str(e)})

            return jsonify({'success': True, 'message': '批量更新完成', 'data': {'success_count': success_count, 'update_count': update_count, 'insert_count': insert_count, 'removed_count': removed_count, 'fail_count': fail_count, 'total': len(items), 'price_filled_count': price_filled_count, 'price_not_filled_count': price_not_filled_count, 'failed_items': failed_items or None}}), 200
        except Exception as e:
            import traceback
            print(f"批量插入服务器错误: {str(e)}\n{traceback.format_exc()}")
            return jsonify({'success': False, 'error': f'服务器错误: {str(e)}'}), 500

    @staticmethod
    def update_buy_price(steam_id, assetid):
        """更新库存物品的购入价格"""
        try:
            data = request.get_json()
            if not data:
                return jsonify({'success': False, 'error': '无效的JSON数据'}), 400
            buy_price = data.get('buy_price')
            from src.db_manager.database import DatabaseManager
            db = DatabaseManager()
            affected = db.execute_update(
                'UPDATE [steam_inventory] SET [buy_price] = ? WHERE [data_user] = ? AND [assetid] = ?',
                (buy_price, steam_id, assetid))
            if affected > 0:
                return jsonify({'success': True, 'message': '更新成功', 'affected': affected}), 200
            return jsonify({'success': False, 'error': '未找到匹配的记录'}), 404
        except Exception as e:
            import traceback
            print(f"更新buy_price时出错: {str(e)}\n{traceback.format_exc()}")
            return jsonify({'success': False, 'error': f'服务器错误: {str(e)}'}), 500

    @staticmethod
    def insert_ingame_buy():
        """插入游戏内购买记录到 buy 主表（Steam 交易历史调用）
        请求体: {"ID": "...", "weapon_name": "...", "item_name": "...", "price": 1.0, "order_time": "...", "steam_id": "...", "data_user": "..."}
        """
        try:
            data = request.get_json()
            if not data:
                return jsonify({'success': False, 'error': '无效的JSON数据'}), 400

            buy_id = data.get('ID')
            if not buy_id:
                return jsonify({'success': False, 'error': 'ID不能为空'}), 400

            # 检查是否已存在（前端约定游戏内购买的来源为 ING）
            if BuyModel.find_all("ID = ? AND [from] = 'ING'", (buy_id,)):
                return jsonify({'success': True, 'message': '记录已存在，跳过插入'}), 200

            # Spider 的价格表没有收录该物品时传 999 占位，不能当成真实价格入库
            price = data.get('price')
            if price == 999:
                price = None

            record = BuyModel()
            record.ID = buy_id
            record.weapon_name = data.get('weapon_name', '')
            record.weapon_type = data.get('weapon_type', '')
            record.item_name = data.get('item_name', '')
            record.steam_hash_name = data.get('steam_hash_name')
            record.weapon_float = data.get('weapon_float')
            record.float_range = data.get('float_range', '')
            record.price = price
            record.order_time = data.get('order_time')
            record.steam_id = data.get('steam_id', '')
            record.data_user = data.get('data_user', '')
            record.status = data.get('status', '游戏内购买')
            setattr(record, 'from', 'ING')
            if not record.save():
                return jsonify({'success': False, 'error': '数据插入失败'}), 500

            return jsonify({'success': True, 'message': '插入成功'}), 200
        except Exception as e:
            import traceback
            print(f"插入游戏内购买记录失败: {e}\n{traceback.format_exc()}")
            return jsonify({'success': False, 'error': f'服务器错误: {str(e)}'}), 500

    @staticmethod
    def batch_update_buff_price():
        """批量更新 Steam 库存中 BUFF 平台价格
        请求体: {"weapon_list": [{"assetid": "...", "instanceid": "...", "steam_price": 1.0, "buff_price": 2.0}, ...]}
        """
        try:
            data = request.get_json()
            if not data:
                return jsonify({'success': False, 'error': '无效的JSON数据'}), 400
            weapon_list = data.get('weapon_list', [])
            if not weapon_list:
                return jsonify({'success': False, 'error': 'weapon_list不能为空'}), 400

            from src.db_manager.database import DatabaseManager
            db = DatabaseManager()
            success_count = failed_count = 0
            with db.transaction():
                for item in weapon_list:
                    try:
                        assetid = item.get('assetid')
                        instanceid = item.get('instanceid')
                        buff_price = item.get('buff_price')
                        steam_price = item.get('steam_price')
                        if not assetid:
                            failed_count += 1
                            continue
                        sql = "UPDATE steam_inventory SET buff_price = ?, steam_price = ? WHERE assetid = ? AND instanceid = ?"
                        affected = db.execute_update(sql, (buff_price, steam_price, assetid, instanceid))
                        if affected > 0:
                            success_count += 1
                        else:
                            failed_count += 1
                    except Exception:
                        failed_count += 1

            return jsonify({
                'success': True,
                'data': {'total': len(weapon_list), 'success_count': success_count, 'failed_count': failed_count}
            }), 200
        except Exception as e:
            import traceback
            print(f"批量更新BUFF价格失败: {e}\n{traceback.format_exc()}")
            return jsonify({'success': False, 'error': f'服务器错误: {str(e)}'}), 500

    @staticmethod
    def batch_update_yyyp_price():
        """批量更新 Steam 库存中悠悠有品平台价格
        请求体: {"weapon_list": [{"assetid": "...", "instanceid": "...", "yyyp_price": 1.0, "steam_price": 2.0, ...}, ...]}
        """
        try:
            data = request.get_json()
            if not data:
                return jsonify({'success': False, 'error': '无效的JSON数据'}), 400
            weapon_list = data.get('weapon_list', [])
            if not weapon_list:
                return jsonify({'success': False, 'error': 'weapon_list不能为空'}), 400

            from src.db_manager.database import DatabaseManager
            db = DatabaseManager()
            success_count = failed_count = 0
            error_messages = []
            with db.transaction():
                for item in weapon_list:
                    try:
                        assetid = item.get('assetid')
                        instanceid = item.get('instanceid')
                        yyyp_price = item.get('yyyp_price')
                        steam_price = item.get('steam_price')
                        if not assetid:
                            failed_count += 1
                            continue
                        sql = "UPDATE steam_inventory SET yyyp_price = ?, steam_price = ? WHERE assetid = ? AND instanceid = ?"
                        affected = db.execute_update(sql, (yyyp_price, steam_price, assetid, instanceid))
                        if affected > 0:
                            success_count += 1
                        else:
                            failed_count += 1
                            error_messages.append(f"assetid={assetid} 未找到匹配记录")
                    except Exception as ex:
                        failed_count += 1
                        error_messages.append(str(ex))

            return jsonify({
                'success': True,
                'data': {
                    'total': len(weapon_list),
                    'success_count': success_count,
                    'failed_count': failed_count,
                    'error_messages': error_messages[:10]
                }
            }), 200
        except Exception as e:
            import traceback
            print(f"批量更新悠悠有品价格失败: {e}\n{traceback.format_exc()}")
            return jsonify({'success': False, 'error': f'服务器错误: {str(e)}'}), 500
