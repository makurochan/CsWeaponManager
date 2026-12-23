"""
Rental 页面统计模块
提供借入数据的整体统计和按时间范围统计
查询 rental 表；统一 DatabaseManager + 参数化 SQL
"""
from flask import jsonify, request
from src.db_manager.database import DatabaseManager
from src.use_spider.trade_status import LEASE_STATS_COLUMNS
from .rental_data import RentalData


class RentalStats:

    @staticmethod
    def get_rental_stats_filtered():
        """组合查询接口：支持所有过滤条件的统计信息获取"""
        try:
            where_clause, params = RentalData._build_filter_clauses(request.get_json() or {})
            sql = f"""
            SELECT
                {LEASE_STATS_COLUMNS.strip()}
            FROM rental
            {where_clause}
            """
            stats = DatabaseManager().execute_query(sql, params)[0]
            return jsonify({
                "success": True,
                "totalCount": stats[0],
                "totalAmount": round(float(stats[1]), 2),
                "avgPrice": round(float(stats[2]), 2),
                "totalLeaseDays": stats[3],
                "avgLeaseDays": round(float(stats[4]), 2),
                "rentingCount": stats[5],
                "completedCount": stats[6],
                "cancelledCount": stats[7]
            }), 200
        except Exception as e:
            print(f"获取借入筛选统计失败: {e}")
            return jsonify({"success": False, "message": str(e)}), 500

    @staticmethod
    def get_rental_stats():
        """获取借入数据整体统计"""
        try:
            sql = f"""
            SELECT
                {LEASE_STATS_COLUMNS.strip()}
            FROM rental
            """
            rows = DatabaseManager().execute_query(sql, ())
            if not rows:
                return jsonify({"success": False, "message": "查询失败"}), 500
            stats = rows[0]
            return jsonify({
                "total_count": stats[0],
                "total_amount": round(float(stats[1]), 2),
                "avg_price": round(float(stats[2]), 2),
                "total_lease_days": stats[3],
                "avg_lease_days": round(float(stats[4]), 1),
                "renting_count": stats[5],
                "completed_count": stats[6],
                "cancelled_count": stats[7]
            }), 200
        except Exception as e:
            return jsonify({"success": False, "message": str(e)}), 500

    @staticmethod
    def get_rental_stats_by_time_range(start_date, end_date):
        """按时间范围获取借入数据统计"""
        try:
            sql = f"""
            SELECT
                {LEASE_STATS_COLUMNS.strip()}
            FROM rental
            WHERE DATE(lean_start_time) >= ? AND DATE(lean_start_time) <= ?
            """
            rows = DatabaseManager().execute_query(sql, (start_date, end_date))
            if not rows:
                return jsonify({"success": False, "message": "查询失败"}), 500
            stats = rows[0]
            return jsonify({
                "total_count": stats[0],
                "total_amount": round(float(stats[1]), 2),
                "avg_price": round(float(stats[2]), 2),
                "total_lease_days": stats[3],
                "avg_lease_days": round(float(stats[4]), 1),
                "renting_count": stats[5],
                "completed_count": stats[6],
                "cancelled_count": stats[7]
            }), 200
        except Exception as e:
            return jsonify({"success": False, "message": str(e)}), 500
