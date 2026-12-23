# -*- coding: utf-8 -*-
"""
数据库模型基础类
"""

from abc import ABC, abstractmethod
from typing import Dict, List, Any, Optional, Type
from datetime import datetime
from .database import DatabaseManager


class BaseModel(ABC):
    """数据库模型基础类"""
    
    def __init__(self, **kwargs):
        """初始化模型实例"""
        self.db = DatabaseManager()
        self._data = {}
        self._original_data = {}
        self._from_db = False  # 是否由数据库行还原而来（见 _create_from_row）
        # 调用方明确给过值的字段（kwargs 或逐字段赋值），用于区分「没传、只是模型默认值」
        self._assigned = {name for name in kwargs if name in self.get_fields()}
        
        # 设置字段值
        for field_name, field_def in self.get_fields().items():
            value = kwargs.get(field_name, field_def.get('default'))
            # 处理空字符串，将其转换为 None
            if isinstance(value, str) and value.strip() == '':
                value = None
            self._data[field_name] = value
            self._original_data[field_name] = value
    
    @classmethod
    @abstractmethod
    def get_table_name(cls) -> str:
        """获取表名"""
        pass
    
    @classmethod
    @abstractmethod
    def get_fields(cls) -> Dict[str, Dict[str, Any]]:
        """获取字段定义"""
        pass
    
    @classmethod
    def get_indexes(cls) -> List[Dict[str, Any]]:
        """获取索引定义"""
        return []

    @classmethod
    def get_keep_existing_fields(cls) -> List[str]:
        """用户可能手动改过的字段：重复推送同一主键的记录时，库里已有值就不覆盖（见 _update_existing）"""
        return []
    
    def __getattr__(self, name: str):
        """获取字段值"""
        if name in self._data:
            return self._data[name]
        raise AttributeError(f"'{self.__class__.__name__}' object has no attribute '{name}'")
    
    def __setattr__(self, name: str, value):
        """设置字段值"""
        if name.startswith('_') or name in ['db']:
            super().__setattr__(name, value)
        elif hasattr(self, '_data') and name in self.get_fields():
            # 处理空字符串，将其转换为 None
            if isinstance(value, str) and value.strip() == '':
                value = None
            self._data[name] = value
            self._assigned.add(name)
        else:
            super().__setattr__(name, value)
    
    def to_dict(self) -> Dict[str, Any]:
        """转换为字典"""
        return self._data.copy()
    
    def save(self) -> bool:
        """保存到数据库"""
        if self._is_new_record():
            return self._insert()
        elif self._from_db:
            return self._update()
        else:
            return self._update_existing()
    
    def delete(self) -> bool:
        """从数据库删除"""
        primary_keys = self._get_primary_keys()
        if not primary_keys:
            return False
        
        where_conditions = []
        params = []
        for key in primary_keys:
            where_conditions.append(f"[{key}] = ?")
            params.append(self._data[key])
        
        sql = f"DELETE FROM {self.get_table_name()} WHERE {' AND '.join(where_conditions)}"
        
        try:
            affected_rows = self.db.execute_update(sql, tuple(params))
            return affected_rows > 0
        except Exception as e:
            print(f"删除记录失败: {e}")
            return False
    
    @classmethod
    def delete_all(cls, where_clause: str = None, params: tuple = None) -> int:
        """
        删除满足条件的所有记录

        Args:
            where_clause: WHERE 子句（不包含 WHERE 关键字）。
                只接受代码中的常量 SQL 片段，外部输入必须通过 ? 占位符放进 params，
                不能拼接进 where_clause。
            params: 参数元组

        Returns:
            int: 删除的记录数

        Raises:
            Exception: 删除失败时抛出（不再返回 0 伪装成"删除了 0 条"）
        """
        from .database import DatabaseManager
        db = DatabaseManager()
        
        table_name = cls.get_table_name()
        sql = f"DELETE FROM {table_name}"
        
        if where_clause:
            sql += f" WHERE {where_clause}"
        
        try:
            if params:
                affected_rows = db.execute_update(sql, params)
            else:
                affected_rows = db.execute_update(sql)
            return affected_rows
        except Exception as e:
            print(f"删除 {table_name} 数据失败: {e}")
            raise

    def _is_new_record(self) -> bool:
        """判断是否为新记录"""
        primary_keys = self._get_primary_keys()
        if not primary_keys:
            return True

        # 从数据库读出来的一定不是新记录：sell 的复合主键 (ID, ID_sub) 中 ID_sub 常为空，
        # 按「主键有空值就是新记录」判断会把每次状态更新都变成 INSERT
        if self._from_db:
            return False
        
        # 主键全空必为新记录（0 / '0' 是合法主键；空串已在赋值时归一化为 None）；部分为空时按空值匹配
        if all(self._data.get(key) is None for key in primary_keys):
            return True
        
        # 检查数据库中是否存在该记录
        where_clause, params = self._primary_key_where(self._data)
        
        sql = f"SELECT 1 FROM {self.get_table_name()} WHERE {where_clause} LIMIT 1"
        
        try:
            result = self.db.execute_query(sql, tuple(params))
            return len(result) == 0
        except Exception:
            return True
    
    def _insert(self) -> bool:
        """插入新记录"""
        fields = []
        placeholders = []
        params = []
        
        for field_name, value in self._data.items():
            # 处理 None 和空字符串，将它们都转换为 None（数据库中的 NULL）
            if value is not None and (not isinstance(value, str) or value.strip() != ''):
                fields.append(field_name)
                placeholders.append('?')
                params.append(value)
        
        # 对字段名进行转义以处理保留关键字
        escaped_fields = [f'[{field}]' for field in fields]
        sql = f"INSERT INTO {self.get_table_name()} ({', '.join(escaped_fields)}) VALUES ({', '.join(placeholders)})"
        
        try:
            self.db.execute_insert(sql, tuple(params))
            self._mark_saved()
            return True
        except Exception as e:
            print(f"[错误] 插入记录失败 - 表: {self.get_table_name()}, 错误: {e}")
            return False
    
    def _mark_saved(self):
        """保存成功后与库中的行对应起来；自增主键的值拿不到（仍为 None）时不算"""
        self._original_data = self._data.copy()
        self._from_db = any(self._data.get(key) is not None for key in self._get_primary_keys())

    def _update_existing(self) -> bool:
        """
        新建的实例，但主键在库中已存在（Spider 重复推送同一条记录）：更新调用方给出的字段。
        空值（None / 空串 / 'NULL'）不覆盖库中旧值；get_keep_existing_fields() 中的字段只在库中为空时补上。
        """
        primary_keys = self._get_primary_keys()
        keep_existing = self.get_keep_existing_fields()
        set_fields = []
        params = []
        for field_name, value in self._data.items():
            if field_name in primary_keys or field_name not in self._assigned:
                continue
            if value is None or value == 'NULL':
                continue
            if field_name in keep_existing:
                set_fields.append(f"[{field_name}] = COALESCE(NULLIF([{field_name}], ''), ?)")
            else:
                set_fields.append(f"[{field_name}] = ?")
            params.append(value)

        if not set_fields:
            return True

        where_clause, where_params = self._primary_key_where(self._data)
        params.extend(where_params)
        # 主键不含平台的表（sell / lent / rental）：同一 ID 属于别的平台时不能覆盖
        platform = self._data.get('from')
        if platform is not None and 'from' not in primary_keys:
            where_clause += " AND ([from] = ? OR [from] IS NULL OR [from] = '')"
            params.append(platform)

        sql = f"UPDATE {self.get_table_name()} SET {', '.join(set_fields)} WHERE {where_clause}"
        try:
            if self.db.execute_update(sql, tuple(params)) > 0:
                self._mark_saved()
                return True
            print(f"更新记录失败: {self.get_table_name()} 中相同主键的记录属于其他平台")
            return False
        except Exception as e:
            print(f"更新记录失败: {e}")
            return False

    def _update(self) -> bool:
        """更新从数据库读出的记录（只写改动过的字段）"""
        primary_keys = self._get_primary_keys()
        if not primary_keys:
            return False
        
        # 找出已更改的字段
        changed_fields = []
        params = []
        
        for field_name, value in self._data.items():
            if field_name not in primary_keys and value != self._original_data.get(field_name):
                # 对字段名进行转义以处理保留关键字
                changed_fields.append(f"[{field_name}] = ?")
                # 处理空字符串，将其转换为 None（数据库中的 NULL）
                if isinstance(value, str) and value.strip() == '':
                    params.append(None)
                else:
                    params.append(value)
        
        if not changed_fields:
            return True  # 没有更改
        
        # 添加WHERE条件
        where_clause, where_params = self._primary_key_where(self._original_data)
        params.extend(where_params)
        
        sql = f"UPDATE {self.get_table_name()} SET {', '.join(changed_fields)} WHERE {where_clause}"
        
        try:
            affected_rows = self.db.execute_update(sql, tuple(params))
            if affected_rows > 0:
                # 更新原始数据
                self._original_data = self._data.copy()
                return True
            return False
        except Exception as e:
            print(f"更新记录失败: {e}")
            return False
    
    def _primary_key_where(self, values: Dict[str, Any]):
        """按主键生成 WHERE 片段和参数；空主键列同时匹配 NULL（SQLite）和空串（MySQL 主键列 NOT NULL）"""
        conditions = []
        params = []
        for key in self._get_primary_keys():
            value = values.get(key)
            if value is None:
                conditions.append(f"([{key}] IS NULL OR [{key}] = '')")
            else:
                conditions.append(f"[{key}] = ?")
                params.append(value)
        return ' AND '.join(conditions), params

    def _get_primary_keys(self) -> List[str]:
        """获取主键字段"""
        primary_keys = []
        for field_name, field_def in self.get_fields().items():
            if field_def.get('primary_key', False):
                primary_keys.append(field_name)
        return primary_keys
    
    @classmethod
    def find_by_id(cls, **primary_key_values):
        """根据主键查找记录"""
        instance = cls()
        primary_keys = instance._get_primary_keys()
        
        if not primary_keys or len(primary_key_values) != len(primary_keys):
            return None
        
        where_conditions = []
        params = []
        for key in primary_keys:
            if key not in primary_key_values:
                return None
            where_conditions.append(f"[{key}] = ?")
            params.append(primary_key_values[key])
        
        sql = f"SELECT {cls._select_columns()} FROM {cls.get_table_name()} WHERE {' AND '.join(where_conditions)} LIMIT 1"
        
        try:
            result = instance.db.execute_query(sql, tuple(params))
            if result:
                return cls._create_from_row(result[0])
            return None
        except Exception as e:
            print(f"查找记录失败: {e}")
            return None
    
    @classmethod
    def find_all(cls, where: str = "", params: tuple = (), limit: int = None, offset: int = None, order_by: str = None):
        """
        查找多条记录

        Args:
            where: WHERE 子句（不含 WHERE 关键字）。只接受代码中的常量 SQL 片段
                （历史调用里可能带 ORDER BY 尾巴），外部输入必须走 ? 占位符放进 params。
            order_by: 只允许模型字段（可用 [] 或 "" 包裹）+ 可选 ASC/DESC，逗号分隔多列；
                不合法时抛 ValueError。
            limit / offset: 强制转换为 int。
        """
        sql = f"SELECT {cls._select_columns()} FROM {cls.get_table_name()}"

        if where:
            sql += f" WHERE {where}"

        if order_by:
            sql += f" ORDER BY {cls._safe_order_by(order_by)}"

        if limit:
            sql += f" LIMIT {int(limit)}"
            if offset:
                sql += f" OFFSET {int(offset)}"
        
        try:
            instance = cls()
            result = instance.db.execute_query(sql, params)
            return [cls._create_from_row(row) for row in result]
        except Exception as e:
            print(f"查找记录失败: {e}")
            return []
    
    @classmethod
    def _safe_order_by(cls, order_by: str) -> str:
        """校验 ORDER BY：字段必须是模型字段，方向只能是 ASC/DESC；返回规范化后的片段"""
        fields = cls.get_fields()
        parts = []
        for term in str(order_by).split(','):
            tokens = term.split()
            if not tokens or len(tokens) > 2:
                raise ValueError(f"非法的 order_by: {order_by!r}")
            name = tokens[0]
            if len(name) >= 2 and ((name[0] == '[' and name[-1] == ']') or (name[0] == '"' and name[-1] == '"')):
                name = name[1:-1]
            if name not in fields:
                raise ValueError(f"order_by 字段不在模型 {cls.__name__} 中: {name!r}")
            direction = tokens[1].upper() if len(tokens) == 2 else ''
            if direction not in ('', 'ASC', 'DESC'):
                raise ValueError(f"order_by 方向非法: {tokens[1]!r}")
            parts.append(f"[{name}] {direction}".rstrip())
        return ', '.join(parts)

    @classmethod
    def count(cls, where: str = "", params: tuple = ()) -> int:
        """
        统计记录数

        where 只接受代码中的常量 SQL 片段，外部输入必须走 ? 占位符放进 params。
        """
        sql = f"SELECT COUNT(*) FROM {cls.get_table_name()}"
        
        if where:
            sql += f" WHERE {where}"
        
        try:
            instance = cls()
            result = instance.db.execute_query(sql, params)
            return result[0][0] if result else 0
        except Exception as e:
            print(f"统计记录失败: {e}")
            return 0
    
    @classmethod
    def _select_columns(cls) -> str:
        """按模型字段顺序显式列出查询列（物理列序在 SQLite / MySQL 之间可能不同，不能用 SELECT *）"""
        return ', '.join(f'[{name}]' for name in cls.get_fields())

    @classmethod
    def _create_from_row(cls, row: tuple):
        """从数据库行创建模型实例（row 的列序与 _select_columns 一致）"""
        kwargs = {}

        for column_name, value in zip(cls.get_fields(), row):
            if isinstance(value, str) and value.strip() == '':
                value = None
            kwargs[column_name] = value
        
        instance = cls(**kwargs)
        instance._original_data = instance._data.copy()
        instance._from_db = True
        return instance
    
    @classmethod
    def ensure_table_exists(cls) -> bool:
        """确保表存在，如果不存在则创建"""
        db = DatabaseManager()
        
        if db.table_exists(cls.get_table_name()):
            # 检查字段是否完整
            return cls._check_and_update_table_structure()
        else:
            # 创建新表
            return cls._create_table()
    
    @classmethod
    def _create_table(cls) -> bool:
        """创建表"""
        db = DatabaseManager()
        
        # 转换字段定义格式
        columns = []
        for field_name, field_def in cls.get_fields().items():
            columns.append({
                'name': field_name,
                'type': field_def['type'],
                'primary_key': field_def.get('primary_key', False),
                'not_null': field_def.get('not_null', False),
                'default': field_def.get('default'),
                'autoincrement': field_def.get('autoincrement', False),
                'mysql_type': field_def.get('mysql_type'),
                'length': field_def.get('length')
            })
        
        return db.create_table(cls.get_table_name(), columns, cls.get_indexes())
    
    @classmethod
    def _check_and_update_table_structure(cls) -> bool:
        """检查并更新表结构：添加缺失字段；多余字段只记录警告不删除；补建缺失的索引"""
        db = DatabaseManager()
        table_name = cls.get_table_name()
        
        # 获取现有列
        existing_columns = {col['name']: col for col in db.get_table_columns(table_name)}
        
        # 获取模型定义的字段
        defined_fields = set(cls.get_fields().keys())
        existing_field_names = set(existing_columns.keys())
        
        # 检查缺失的列并添加
        for field_name, field_def in cls.get_fields().items():
            if field_name not in existing_columns:
                print(f"表 {table_name} 缺少字段 {field_name}，正在添加...")
                column_def = {
                    'name': field_name,
                    'type': field_def['type'],
                    'not_null': field_def.get('not_null', False),
                    'default': field_def.get('default'),
                    'mysql_type': field_def.get('mysql_type'),
                    'length': field_def.get('length')
                }
                
                if not db.add_column(table_name, column_def):
                    print(f"添加字段 {field_name} 失败")
                    return False
        
        # 多余的列只报告不删除：版本回退或与其他程序共用库时，自动 DROP 会造成不可逆的数据丢失
        extra_columns = existing_field_names - defined_fields
        if extra_columns:
            msg = f"表 {table_name} 存在模型未定义的字段（已保留，未删除）: {', '.join(sorted(extra_columns))}"
            print(f"⚠️  {msg}")
            _log_warning(msg)

        for field_name, field_def in cls.get_fields().items():
            if field_def.get('autoincrement'):
                try:
                    db.ensure_autoincrement(table_name, field_name)
                except Exception as e:
                    msg = f"表 {table_name} 的主键 {field_name} 补自增属性失败，新增记录可能写不进去: {e}"
                    print(f"⚠️  {msg}")
                    _log_warning(msg)

        # 已有表补建模型中新增的索引；失败只记录警告，不影响启动
        indexes = cls.get_indexes()
        if indexes:
            ok, err = db.ensure_indexes(table_name, indexes)
            if not ok:
                msg = f"表 {table_name} 创建索引失败（唯一索引可能是存在重复数据），已跳过: {err}"
                print(f"⚠️  {msg}")
                _log_warning(msg)

        return True


def _log_warning(text: str):
    """写入 warning 日志（日志模块不可用时静默忽略）"""
    try:
        from ..units.log import Log
        Log().write_log(text, 'warning')
    except Exception:
        pass
