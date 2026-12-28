"""Read highlights for a calendar year from the WeRead gateway."""
import json, os, subprocess, sys, time
from datetime import datetime, timedelta, timezone
from urllib.error import HTTPError
from urllib.request import Request, urlopen

GATEWAY = 'https://i.weread.qq.com/api/agent/gateway'


def request(body, key):
    auth = 'Bearer ' + key
    if sys.platform == 'darwin' and os.access('/usr/bin/curl', os.X_OK):
        # The Python TLS connection can be reset on macOS. Use the system
        # client with no curlrc, redirects, or key in argv or the child's env.
        result = subprocess.run(
            ['/usr/bin/curl', '--disable', '--silent', '--connect-timeout', '8',
             '--max-time', '25', '--header', '@-', '--header', 'Content-Type: application/json',
             '--data-binary', body, '--write-out', r'\n%{http_code}', GATEWAY],
            input=('Authorization: ' + auth + '\n').encode(), capture_output=True,
            timeout=30, env={k: v for k, v in os.environ.items()
                             if k in ('PATH', 'HTTPS_PROXY', 'NO_PROXY', 'https_proxy', 'no_proxy')})
        if result.returncode:
            raise OSError('微信读书连接失败')
        raw, code = result.stdout.rsplit(b'\n', 1)
        return int(code), raw
    req = Request(GATEWAY, data=body.encode(),
                  headers={'Authorization': auth, 'Content-Type': 'application/json'})
    try:
        with urlopen(req, timeout=30) as response:
            return response.status, response.read()
    except HTTPError as error:
        return error.code, b''


def call(api, **params):
    key = os.environ.get('WEREAD_API_KEY', '').strip()
    if not key.startswith('wrk-') or len(key) <= 4 or any(not 33 <= ord(c) <= 126 for c in key):
        raise RuntimeError('请在微信读书官方页的第 2 步复制以 wrk- 开头的 API Key。第 1 步是安装命令。')
    body = json.dumps(dict(api_name=api, skill_version='1.0.7', **params))
    for attempt in range(3):
        try:
            code, raw = request(body, key)
            if code in (401, 403):
                raise RuntimeError('微信读书未接受这次授权。请在官方页面确认登录状态和 API Key。')
            if code == 429:
                raise RuntimeError('微信读书请求过于频繁，请稍后再试。')
            if code == 200:
                x = json.loads(raw)
                if not isinstance(x, dict):
                    raise ValueError()
                if int(x.get('errcode', 0)):
                    raise RuntimeError('微信读书接口返回错误码 ' + str(int(x['errcode'])))
                if x.get('upgrade_info'):
                    print('微信读书 Skill 有可用更新', file=sys.stderr)
                return x.get('data', x)
            if 300 <= code < 500:
                raise RuntimeError('微信读书接口返回 HTTP ' + str(code))
        except (OSError, ValueError, subprocess.TimeoutExpired):
            pass
        if attempt < 2:
            time.sleep(.7 * (attempt + 1))
    raise RuntimeError('连接微信读书时网络中断，未能完成读取。')


def collect(year, fetch=call):
    cursor={}
    seen=set()
    notes=[]
    while True:
        page=fetch('/user/notebooks',count=50,**cursor)
        for item in page['books']:
            if item.get('noteCount')==0: continue
            time.sleep(.25)
            for mark in fetch('/book/bookmarklist',bookId=item['bookId'])['updated']:
                if mark.get('type',1)!=1 or not mark.get('markText'):continue
                t=int(mark['createTime'])
                if t>10**11:t//=1000
                if datetime.fromtimestamp(t,timezone(timedelta(hours=8))).year==year:
                    notes.append(dict(date=datetime.fromtimestamp(t,timezone(timedelta(hours=8))).date().isoformat(),title=item['book']['title'],markText=mark['markText']))
        if not int(page.get('hasMore',0)):return notes
        key=page['books'][-1]['sort']
        if key in seen:raise RuntimeError('分页游标重复')
        seen.add(key)
        cursor={'lastSort':key}
