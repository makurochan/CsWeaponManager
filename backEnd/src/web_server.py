"""
Web 页面服务 (端口 9003)

从原独立的 WebServer 合并而来：提供 WebSite/dist 静态页面 (SPA)，
并把 /api、/spider 请求分别代理到后端 (9001) 和爬虫服务 (9002)。
由 backEnd 在独立线程中启动。
"""
import os
import sys
import gzip
import zlib
import logging
from functools import lru_cache
from urllib.parse import quote

from flask import Flask, send_from_directory, request, Response, jsonify
from werkzeug.security import safe_join

from src.units import access_guard
from src.units.local_http import local_request

# 代理目标
BACKEND_URL = 'http://127.0.0.1:9001'
SPIDER_URL = 'http://127.0.0.1:9002'


def get_static_folder():
    """获取前端静态文件目录 (WebSite/dist)"""
    if getattr(sys, 'frozen', False):
        # 打包后: 前端资源经 --add-data 嵌入 exe，运行时解压到 sys._MEIPASS
        base_path = sys._MEIPASS
        return os.path.join(base_path, 'WebSite', 'dist')

    # 开发环境: 本文件位于 backEnd/src/，上溯三级到仓库根目录
    repo_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    return os.path.join(repo_root, 'WebSite', 'dist')


# 注意：不设置 static_folder / static_url_path，完全由自定义路由处理
web_app = Flask('web_server', static_folder=None, static_url_path=None)
# 前端与代理同源，不开放跨域（原先的 CORS(web_app) 会让任意网站读写全部接口）

# 转发给 9001/9002 时去掉的请求头：Host 由 requests 重新生成；Origin/Referer 已在这里校验过，
# 原样转发会让后端把外网访问时的局域网 Origin 当成跨站请求；其余是逐跳头，不应转发
_DROP_REQUEST_HEADERS = {'host', 'origin', 'referer', 'connection', 'keep-alive', 'transfer-encoding',
                         'te', 'trailer', 'upgrade', 'proxy-authorization', 'proxy-connection', 'content-length',
                         # 客户端自带的来源地址头不可信（可伪造来绕过登录失败节流），统一由代理重写
                         'x-real-ip', 'x-forwarded-for', 'x-forwarded-host', 'x-forwarded-proto'}

# 只给 Spider 服务端直连用的接口，不经 9003 对外（返回完整的 token / cookie，前端用不到）
_INTERNAL_ONLY_API_PREFIXES = (
    'backENDV2/src/use_webside/settings/data_source/csqaq/config/',
    'backENDV2/src/unites/search_config/get/',
    'backENDV2/src/use_webside/inventory/units/accounts/steam_config/',
)


def _is_internal_only(path):
    normalized = '/'.join(seg for seg in path.split('/') if seg) + '/'
    return normalized.startswith(_INTERNAL_ONLY_API_PREFIXES)


def _upstream_path(path):
    """
    path 是 Flask 解码后的值，转发前必须重新编码：否则其中的 ? # % 会被当成分隔符或再解码一次，
    实际请求的接口就和上面校验过的不是同一个。含 . / .. 路径段的返回 None（会被 requests 归并成别的路径）。
    """
    if any(seg in ('.', '..') for seg in path.split('/')):
        return None
    return quote(path, safe='/')


def _forward_headers():
    headers = {key: value for key, value in request.headers if key.lower() not in _DROP_REQUEST_HEADERS}
    headers['X-Real-IP'] = request.remote_addr or ''
    return headers


# 读超时（两次收到数据之间的最长间隔）。原来固定 30 秒，迁移/备份等长任务在前端显示失败、后台却还在跑
_CONNECT_TIMEOUT = 5
_READ_TIMEOUT = 300
_LONG_TASK_READ_TIMEOUT = 3600
_LONG_TASK_PATHS = ('migrateToMysql', 'migrateToSqlite', 'backupToMysql', 'executeSqlFile',
                    'database_manager/units/data/restore', 'database_manager/units/data/download',
                    'database_manager/units/data/backup',
                    'version_update/units/update/downloadUpdate', 'dev_tools/units/csqaq/fetchPriceHistory',
                    'data_source/syncNewData', 'data_source/syncHistoryData')


def _read_timeout(path):
    return _LONG_TASK_READ_TIMEOUT if any(key in path for key in _LONG_TASK_PATHS) else _READ_TIMEOUT


def _should_gzip(resp):
    """只压缩 JSON 响应（列表接口动辄几百 KB，外网访问时差别明显）；SSE、文件下载等原样转发"""
    if 'gzip' not in request.headers.get('Accept-Encoding', ''):
        return False
    if not resp.headers.get('Content-Type', '').startswith('application/json'):
        return False
    length = resp.headers.get('Content-Length')
    return not (length and length.isdigit() and int(length) < 1024)


def _gzip_stream(chunks):
    """边读边压缩，不必等上游响应全部读完"""
    compressor = zlib.compressobj(6, zlib.DEFLATED, 31)  # wbits=31 输出 gzip 格式
    for chunk in chunks:
        data = compressor.compress(chunk)
        if data:
            yield data
    yield compressor.flush()


def _deny(kind, path):
    denied = access_guard.check_web_request(request, kind, path)
    if denied:
        return jsonify({'success': False, 'error': denied[0], 'message': denied[0]}), denied[1]
    return None
web_app.static_folder = get_static_folder()


@web_app.route('/api/<path:path>', methods=['GET', 'POST', 'PUT', 'DELETE', 'PATCH'])
def proxy_api(path):
    """代理 /api/* 请求到后端服务器 (9001)"""
    denied = _deny('api', path)
    if denied:
        return denied
    if _is_internal_only(path):
        return jsonify({'success': False, 'message': '该接口仅供内部服务使用'}), 403
    upstream_path = _upstream_path(path)
    if upstream_path is None:
        return jsonify({'success': False, 'message': '无效的请求路径'}), 400
    try:
        url = f'{BACKEND_URL}/{upstream_path}'

        # 一律流式转发：SSE 进度能实时到达前端，下载整库等大文件也不会整个读进内存
        resp = local_request(
            method=request.method,
            url=url,
            headers=_forward_headers(),
            data=request.get_data(),
            params=request.args,
            allow_redirects=False,
            timeout=(_CONNECT_TIMEOUT, _read_timeout(path)),
            stream=True
        )

        # 返回响应
        excluded_headers = ['content-encoding', 'content-length', 'transfer-encoding', 'connection']
        headers = [(name, value) for name, value in resp.raw.headers.items()
                   if name.lower() not in excluded_headers]
        body = resp.iter_content(chunk_size=8192)
        if _should_gzip(resp):
            body = _gzip_stream(body)
            headers += [('Content-Encoding', 'gzip'), ('Vary', 'Accept-Encoding')]

        return Response(
            body,
            resp.status_code,
            headers,
            direct_passthrough=True
        )
    except Exception as e:
        # 详细错误只打印在服务端，不回显给客户端（可能含内部地址等信息）
        print(f"API代理错误: {e}")
        return {'success': False, 'error': '后端服务暂时不可用，请稍后重试'}, 502


@web_app.route('/spider/<path:path>', methods=['GET', 'POST', 'PUT', 'DELETE', 'PATCH'])
def proxy_spider(path):
    """代理 /spider/* 请求到爬虫服务器 (9002)"""
    denied = _deny('spider', path)
    if denied:
        return denied
    upstream_path = _upstream_path(path)
    if upstream_path is None:
        return jsonify({'success': False, 'message': '无效的请求路径'}), 400
    try:
        url = f'{SPIDER_URL}/{upstream_path}'

        # 转发请求
        resp = local_request(
            method=request.method,
            url=url,
            headers=_forward_headers(),
            data=request.get_data(),
            params=request.args,
            allow_redirects=False,
            timeout=(_CONNECT_TIMEOUT, _read_timeout(path)),
            stream=True  # 支持 SSE (Server-Sent Events)
        )

        # 返回响应
        excluded_headers = ['content-encoding', 'content-length', 'transfer-encoding', 'connection']
        headers = [(name, value) for name, value in resp.raw.headers.items()
                   if name.lower() not in excluded_headers]
        body = resp.iter_content(chunk_size=1024)
        if _should_gzip(resp):
            body = _gzip_stream(body)
            headers += [('Content-Encoding', 'gzip'), ('Vary', 'Accept-Encoding')]

        return Response(body, resp.status_code, headers)
    except Exception as e:
        print(f"Spider代理错误: {e}")
        return {'success': False, 'error': 'Spider 服务暂时不可用，请稍后重试'}, 502


@web_app.route('/', defaults={'path': ''})
@web_app.route('/<path:path>')
def serve_static(path):
    """
    提供静态文件服务
    - 如果文件存在，返回文件
    - 如果文件不存在，返回 index.html（用于 SPA 前端路由）
    """
    # 如果是根路径，直接返回 index.html
    if path == '':
        return _send_index()

    # 构建完整的文件路径。必须先经 safe_join 校验再碰文件系统：路径里的 \\主机\共享 会让 os.path.join
    # 丢掉前面的目录，仅仅判断文件是否存在就会让 Windows 去连那台主机
    static_file_path = safe_join(web_app.static_folder, path)

    # 如果文件存在且是文件（不是目录），返回该文件
    if static_file_path and os.path.isfile(static_file_path):
        if path.startswith('assets/'):
            return _send_asset(path)
        return send_from_directory(web_app.static_folder, path)

    # 构建产物不存在就是 404：回 index.html 会让浏览器把网页当成 JS/CSS 解析，报出难懂的错误
    if path.startswith('assets/'):
        return jsonify({'success': False, 'message': '文件不存在'}), 404

    # SPA fallback - 所有未匹配的路由返回 index.html（支持 /inventory、/settings 等前端路由）
    return _send_index()


# assets/ 下的文件名带内容 hash，内容不会变：让浏览器长期缓存，并对文本资源做 gzip（element-plus 约 980KB → 320KB）
_GZIP_MIMETYPES = {'.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json'}
_GZIP_MIN_SIZE = 1024


@lru_cache(maxsize=256)
def _gzip_file(file_path, mtime):
    """压缩结果按 (路径, 修改时间) 缓存在内存里，每个文件只压缩一次"""
    with open(file_path, 'rb') as f:
        return gzip.compress(f.read(), compresslevel=6)


def _send_asset(path):
    file_path = safe_join(web_app.static_folder, path)
    mimetype = _GZIP_MIMETYPES.get(os.path.splitext(path)[1].lower())
    if (file_path and mimetype and 'gzip' in request.headers.get('Accept-Encoding', '')
            and os.path.getsize(file_path) >= _GZIP_MIN_SIZE):
        resp = Response(_gzip_file(file_path, os.path.getmtime(file_path)), mimetype=mimetype)
        resp.headers['Content-Encoding'] = 'gzip'
        resp.headers['Vary'] = 'Accept-Encoding'
    else:
        resp = send_from_directory(web_app.static_folder, path)
    resp.headers['Cache-Control'] = 'public, max-age=31536000, immutable'
    return resp


def _send_index():
    # index.html 引用的 assets 文件名每次构建都会变，必须每次向服务器确认，否则更新后浏览器可能还用旧页面
    resp = send_from_directory(web_app.static_folder, 'index.html')
    resp.headers['Cache-Control'] = 'no-cache'
    return resp


def run_web_server():
    """在独立线程中启动 Web 页面服务 (端口 9003)"""
    # 开发环境下若未构建前端 (dist 不存在)，则跳过，把 9003 让给 Vite 开发服务器
    if not os.path.exists(web_app.static_folder):
        print(f"⚠️  未找到前端构建目录，跳过 Web 页面服务: {web_app.static_folder}")
        return

    # 禁用 werkzeug 的 HTTP 请求日志
    logging.getLogger('werkzeug').setLevel(logging.ERROR)

    print("=" * 50)
    print("🌐 Web 页面服务已启动 (线程)")
    print(f"📁 静态文件目录: {os.path.abspath(web_app.static_folder)}")
    print(f"🔗 访问地址: http://localhost:9003")
    print(f"🔗 访问地址: http://127.0.0.1:9003")
    # 「外网访问」开关决定监听地址（改开关后需重启生效）；开了外网但没开登录验证时，外部请求会被 access_guard 拒绝
    host = '0.0.0.0' if access_guard.external_access_enabled() else '127.0.0.1'
    if host == '0.0.0.0':
        print("🔗 已开启外网访问，监听 0.0.0.0:9003")
        if not access_guard.login_enabled():
            print("⚠️  已开启外网访问但未开启登录验证：外部设备的接口请求将被拒绝，请在「系统设置」中开启登录验证")
    print("=" * 50)

    # 线程内运行，必须关闭 reloader（reloader 仅能在主线程工作）
    web_app.run(debug=False, port=9003, host=host, threaded=True, use_reloader=False)
