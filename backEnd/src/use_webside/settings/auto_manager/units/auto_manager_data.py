"""
自动化管理数据模块
提供任务的 CRUD 操作
"""
from flask import jsonify, request
from src.units.log import Log
from src.db_manager.database import DatabaseManager
from src.units.auto_process.task_scheduler import get_scheduler, parse_next_run, task_config_lock, task_interval
from datetime import datetime, timedelta
import json


# 由调度器写入的字段：前端提交的是打开页面时的旧值，保存配置时一律以数据库里的为准
_RUNTIME_KEYS = ('nextRun', 'lastRun', 'lastStatus', 'lastError', 'failCount')


def _merge_runtime_fields(new_config, old_config):
    """保留调度器写入的运行状态；改了间隔时，按同一个起点重算还没到期的 nextRun"""
    merged = {k: v for k, v in new_config.items() if k not in _RUNTIME_KEYS}
    merged.update({k: old_config[k] for k in _RUNTIME_KEYS if k in old_config})
    next_run = parse_next_run(merged.get('nextRun'))
    delta = task_interval(merged) - task_interval(old_config)
    if delta and next_run and next_run > datetime.now():
        merged['nextRun'] = (next_run + timedelta(minutes=delta)).strftime('%Y-%m-%d %H:%M:%S')
    return merged


class AutoManagerData:
    """自动化管理数据类 - 提供任务 CRUD 操作"""

    @staticmethod
    def get_task_list():
        """获取所有自动化管理任务配置"""
        try:
            db = DatabaseManager()

            query_sql = """
            SELECT dataID, dataName, key1, value, status
            FROM config
            WHERE key2 = 'auto_manager'
            ORDER BY dataID DESC
            """

            results = db.execute_query(query_sql, ())

            tasks = []
            if results:
                for row in results:
                    try:
                        config = json.loads(row[3]) if row[3] else {}

                        last_run = config.get('lastRun', None)
                        next_run = config.get('nextRun', None)

                        tasks.append({
                            'taskId': row[0],
                            'taskName': row[1],
                            'automateType': row[2],
                            'config': config,
                            'enabled': row[4] == '1',
                            'lastRun': last_run,
                            'nextRun': next_run
                        })
                    except json.JSONDecodeError as e:
                        Log().write_log(f"解析任务配置失败 (dataID={row[0]}): {e}", 'error')
                        continue

            return jsonify({
                'success': True,
                'data': tasks
            }), 200

        except Exception as e:
            Log().write_log(f"获取自动化管理任务失败: {str(e)}", 'error')
            return jsonify({
                'success': False,
                'message': f'获取任务失败: {str(e)}'
            }), 500

    @staticmethod
    def create_task():
        """创建新的自动化管理任务"""
        try:
            data = request.get_json()

            if not data:
                return jsonify({
                    'success': False,
                    'message': '请求数据不能为空'
                }), 400

            db = DatabaseManager()

            task_name = data.get('taskName', '')
            automate_type = data.get('automateType', '')
            config_data = data.get('config', {})
            enabled = '1' if data.get('enabled', True) else '0'

            # 启用后立即执行一次（与 toggle_task 一致）
            if enabled == '1':
                config_data['nextRun'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

            config_json = json.dumps(config_data, ensure_ascii=False)

            # 参数化写入；直接取本次插入的行 ID（另开连接查 last_insert_rowid() 拿不到）
            new_id = db.execute_insert(
                "INSERT INTO config (dataName, key1, key2, value, status) VALUES (?, ?, 'auto_manager', ?, ?)",
                (task_name, automate_type, config_json, enabled))
            ok = new_id is not None

            if ok is True:

                if enabled == '1':
                    scheduler = get_scheduler()
                    scheduler.start_task(new_id, task_name, automate_type, config_data)

                Log().write_log(f"创建自动化任务成功: {task_name}, ID: {new_id}", 'info')
                return jsonify({
                    'success': True,
                    'message': '任务创建成功',
                    'taskId': new_id
                }), 200
            else:
                return jsonify({
                    'success': False,
                    'message': '任务创建失败'
                }), 500

        except Exception as e:
            Log().write_log(f"创建自动化任务失败: {str(e)}", 'error')
            return jsonify({
                'success': False,
                'message': f'服务器错误: {str(e)}'
            }), 500

    @staticmethod
    def update_task(task_id):
        """更新自动化管理任务"""
        try:
            data = request.get_json()

            if not data:
                return jsonify({
                    'success': False,
                    'message': '请求数据不能为空'
                }), 400

            db = DatabaseManager()

            task_name = data.get('taskName', '')
            automate_type = data.get('automateType', '')
            config_data = data.get('config', {})
            with task_config_lock:
                rows = db.execute_query(
                    "SELECT status, value FROM config WHERE dataID = ? AND key2 = 'auto_manager'", (task_id,))
                if not rows:
                    return jsonify({'success': False, 'message': '任务不存在或已被删除'}), 404
                if 'enabled' in data:
                    enabled = '1' if data['enabled'] else '0'
                else:
                    # 只改间隔 / 来源时不带 enabled：保持原状态，不能把已停止的任务（可能是自动购买）启动起来
                    enabled = '1' if str(rows[0][0]) == '1' else '0'

                try:
                    old_config = json.loads(rows[0][1]) if rows[0][1] else {}
                except json.JSONDecodeError:
                    old_config = {}
                config_json = json.dumps(_merge_runtime_fields(config_data, old_config), ensure_ascii=False)

                db.execute_update(
                    "UPDATE config SET dataName = ?, key1 = ?, value = ?, status = ? "
                    "WHERE dataID = ? AND key2 = 'auto_manager'",
                    (task_name, automate_type, config_json, enabled, task_id))
            ok = True

            if ok is True:
                scheduler = get_scheduler()
                scheduler.reload_task(task_id)

                Log().write_log(f"更新自动化任务成功: {task_name}", 'info')
                return jsonify({
                    'success': True,
                    'message': '任务更新成功'
                }), 200
            else:
                return jsonify({
                    'success': False,
                    'message': '任务更新失败'
                }), 500

        except Exception as e:
            Log().write_log(f"更新自动化任务失败: {str(e)}", 'error')
            return jsonify({
                'success': False,
                'message': f'服务器错误: {str(e)}'
            }), 500

    @staticmethod
    def delete_task(task_id):
        """删除自动化管理任务"""
        try:
            db = DatabaseManager()

            # 先停止后台任务
            try:
                scheduler = get_scheduler()
                scheduler.stop_task(task_id)
            except Exception as e:
                Log().write_log(f"停止任务失败 (taskId={task_id}): {str(e)}", 'warning')

            db.execute_update("DELETE FROM config WHERE dataID = ? AND key2 = 'auto_manager'", (task_id,))
            ok = True

            if ok is True:
                Log().write_log(f"删除自动化任务成功: taskId={task_id}", 'info')
                return jsonify({
                    'success': True,
                    'message': '任务删除成功'
                }), 200
            else:
                return jsonify({
                    'success': False,
                    'message': '任务删除失败,可能任务不存在'
                }), 404

        except Exception as e:
            Log().write_log(f"删除自动化任务失败: {str(e)}", 'error')
            return jsonify({
                'success': False,
                'message': f'服务器错误: {str(e)}'
            }), 500
