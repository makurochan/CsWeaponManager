"""
公共配置管理模块
迁移自 src/config/config_v1.py
提供配置的增删改查功能，供各平台（youpin/buff/csfloat）及爬虫任务使用
"""
import json
from flask import jsonify, request
from src.units.log import Log
from src.units.execution_db import DatabaseManager
from src.db_manager.index.model.auto_search_weapon import AutoSearchWeaponModel
from src.use_webside.settings.data_source.units.data_source_ops import mask_config, mask_secret

# 登录密码 / 会话密钥（user）和数据库连接（database）只能走各自的专用接口，通用接口一律不可读写
PROTECTED_KEY1 = ('user', 'database')
# 通用接口只允许增删改搜索任务类配置（及 Spider 写入的搜索进度）；各平台凭据走「数据来源」接口
WRITABLE_KEY1_PREFIXES = ('spider_', 'search_pendant_progress')


def _is_writable(key1):
    return str(key1 or '').startswith(WRITABLE_KEY1_PREFIXES)


def mask_config_value(key1, value):
    """列表接口返回前对凭据打码；搜索任务配置不含凭据，且前端会原样存回，保持不变"""
    if _is_writable(key1) or not isinstance(value, str) or not value:
        return value
    try:
        parsed = json.loads(value)
    except ValueError:
        return mask_secret(value)
    if isinstance(parsed, dict):
        return json.dumps(mask_config(parsed), ensure_ascii=False)
    return mask_secret(value)


def _forbidden():
    return jsonify({'success': False, 'message': '该配置不允许通过此接口访问'}), 403


class SearchConfig:

    @staticmethod
    def get_config(key1, key2):
        """
        获取单条配置值
        路径参数: key1, key2
        返回: [[value]] 格式（兼容 Spider 端 ConfigAPI.get_value 解析）
        已暂停的数据源（status='0'）不返回，避免调度继续使用失效账号
        """
        if key1 in PROTECTED_KEY1:
            return _forbidden()
        try:
            # 参数化查询：key1/key2 来自 URL 路径，拼进 SQL 可导出整张 config 表（含各平台凭据）
            try:
                data = DatabaseManager().execute_query(
                    "SELECT value FROM config WHERE key1 = ? and key2 = ? and (status IS NULL or status != '0')",
                    (key1, key2))
            except Exception as e:
                Log().write_log(f"查询配置失败 [{key1}/{key2}]: {e}", 'error')
                data = None
            return jsonify(data), 200
        except Exception as e:
            Log().write_log(f"获取配置失败 [{key1}/{key2}]: {str(e)}", 'error')
            return jsonify([]), 500

    @staticmethod
    def save_config():
        """
        新增或更新配置（upsert）
        请求体: {dataName, key1, key2, value}
        """
        try:
            data = request.get_json()
            data_name = data.get('dataName')
            key1 = data.get('key1')
            key2 = data.get('key2')
            value = data.get('value')

            if not all([data_name, key1, key2, value]):
                return jsonify({
                    'success': False,
                    'message': '缺少必要参数'
                }), 400

            if not _is_writable(key1):
                return _forbidden()

            db = DatabaseManager()
            existing = db.execute_query(
                "SELECT dataID, dataName, key1, key2, value FROM config WHERE dataName = ? AND key1 = ? AND key2 = ?",
                (data_name, key1, key2))

            if existing:
                dataID = existing[0][0]
                Log().write_log(f"更新现有配置，dataID: {dataID}", 'info')
                db.execute_update("UPDATE config SET value = ? WHERE dataID = ?", (value, dataID))
            else:
                db.execute_update(
                    "INSERT INTO config (dataName, key1, key2, value, status) VALUES (?, ?, ?, ?, '1')",
                    (data_name, key1, key2, value))

            return jsonify({
                'success': True,
                'message': '保存成功'
            }), 200

        except Exception as e:
            Log().write_log(f"保存配置失败: {str(e)}", 'error')
            return jsonify({
                'success': False,
                'message': '保存失败，详情请查看后端日志'
            }), 500

    @staticmethod
    def update_config():
        """
        更新现有配置（按 ID）
        请求体: {id, dataName, key1, key2, value}
        """
        try:
            data = request.get_json() or {}
            config_id = data.get('id')
            data_name = data.get('dataName')
            key1 = data.get('key1')
            key2 = data.get('key2')
            value = data.get('value')

            if not config_id:
                return jsonify({
                    'success': False,
                    'message': '缺少配置ID'
                }), 400

            try:
                config_id = int(config_id)
            except (TypeError, ValueError):
                return jsonify({
                    'success': False,
                    'message': '配置ID必须为整数'
                }), 400

            if not all([data_name, key1, key2, value]):
                return jsonify({
                    'success': False,
                    'message': '缺少必要参数'
                }), 400

            db = DatabaseManager()
            existing = db.execute_query("SELECT key1 FROM config WHERE dataID = ?", (config_id,))
            if not existing:
                return jsonify({
                    'success': False,
                    'message': '配置不存在或已被删除'
                }), 404
            if not (_is_writable(existing[0][0]) and _is_writable(key1)):
                return _forbidden()

            db.execute_update(
                "UPDATE config SET dataName = ?, key1 = ?, key2 = ?, value = ? WHERE dataID = ?",
                (data_name, key1, key2, value, config_id))

            Log().write_log(f"更新配置成功，dataID: {config_id}", 'info')
            return jsonify({
                'success': True,
                'message': '更新成功',
                'data': {'id': config_id}
            }), 200

        except Exception as e:
            Log().write_log(f"更新配置失败: {str(e)}", 'error')
            return jsonify({
                'success': False,
                'message': '更新失败，详情请查看后端日志'
            }), 500

    @staticmethod
    def list_configs():
        """
        按 key1/key2 查询配置列表
        参数: key1（可选）, key2（可选），至少提供一个
        """
        try:
            key1 = request.args.get('key1')
            key2 = request.args.get('key2')

            where_conditions = []
            params = []
            if key1:
                where_conditions.append("key1 = ?")
                params.append(key1)
            if key2:
                where_conditions.append("key2 = ?")
                params.append(key2)

            if not where_conditions:
                return jsonify({
                    'success': False,
                    'message': '至少需要提供 key1 或 key2 参数'
                }), 400

            where_conditions.append(f"key1 NOT IN ({', '.join('?' * len(PROTECTED_KEY1))})")
            params.extend(PROTECTED_KEY1)

            where_clause = ' AND '.join(where_conditions)
            sql = f"""
                SELECT dataID, dataName, key1, key2, value, status, steamID,
                       datetime('now') as updated_at
                FROM config
                WHERE {where_clause}
                ORDER BY dataID DESC
            """
            result = DatabaseManager().execute_query(sql, tuple(params))

            data = []
            if result:
                for row in result:
                    data.append({
                        'id': row[0],
                        'dataName': row[1],
                        'key1': row[2],
                        'key2': row[3],
                        'value': mask_config_value(row[2], row[4]),
                        'status': row[5],
                        'steamID': row[6],
                        'updated_at': row[7]
                    })

            return jsonify({
                'success': True,
                'data': data
            }), 200

        except Exception as e:
            Log().write_log(f"获取配置列表失败: {str(e)}", 'error')
            return jsonify({
                'success': False,
                'message': '获取失败，详情请查看后端日志'
            }), 500

    @staticmethod
    def delete_config(config_id):
        """
        删除配置，同时清理关联的搜索结果数据
        路径参数: config_id (int)
        """
        try:
            existing = DatabaseManager().execute_query("SELECT key1 FROM config WHERE dataID = ?", (config_id,))
            if existing and not _is_writable(existing[0][0]):
                return _forbidden()

            try:
                db = DatabaseManager()
                table_name = AutoSearchWeaponModel.get_table_name()

                count_sql = f"SELECT COUNT(*) FROM {table_name} WHERE config_id = ?"
                count_result = db.execute_query(count_sql, (config_id,))
                count = count_result[0][0] if count_result else 0

                if count > 0:
                    delete_sql = f"DELETE FROM {table_name} WHERE config_id = ?"
                    db.execute_update(delete_sql, (config_id,))
                    Log().write_log(
                        f"删除配置 {config_id} 时，已删除 {count} 条相关搜索结果数据",
                        'info'
                    )
                else:
                    Log().write_log(
                        f"删除配置 {config_id} 时，未找到相关搜索结果数据",
                        'info'
                    )
            except Exception as cleanup_error:
                Log().write_log(
                    f"清理配置 {config_id} 的搜索结果数据时出错: {str(cleanup_error)}",
                    'warning'
                )

            DatabaseManager().execute_update("DELETE FROM config WHERE dataID = ?", (config_id,))

            return jsonify({
                'success': True,
                'message': '删除成功'
            }), 200

        except Exception as e:
            Log().write_log(f"删除配置失败: {str(e)}", 'error')
            return jsonify({
                'success': False,
                'message': '删除失败，详情请查看后端日志'
            }), 500
