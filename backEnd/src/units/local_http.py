"""
访问本机服务（9001 / 9002）用的 HTTP 请求

requests 默认会读取 HTTP_PROXY 等环境变量和 Windows 系统代理，开着代理软件时，
发往 127.0.0.1 的内部请求（含会话 cookie 和凭据）也可能被送进代理。
"""
import requests


def local_request(method, url, **kwargs):
    """等同 requests.request，但不走任何代理。每次新建 Session（requests 自身也是这样），线程安全"""
    with requests.Session() as session:
        session.trust_env = False
        return session.request(method=method, url=url, **kwargs)
