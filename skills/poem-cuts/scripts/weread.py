"""Export WeRead highlights for a calendar year to stdout, using only stdlib."""
import json, os, sys, time
from datetime import datetime, timedelta, timezone
from urllib.request import Request, urlopen

def call(api, **params):
    payload=dict(api_name=api, skill_version='1.0.7', **params)
    r=Request('https://i.weread.qq.com/api/agent/gateway',
              data=json.dumps(payload).encode(),
              headers={'Authorization':'Bearer '+os.environ['WEREAD_API_KEY'],'Content-Type':'application/json'})
    with urlopen(r,timeout=30) as response:
        x=json.load(response)
    if int(x.get("errcode",0)): raise RuntimeError("微信读书授权或接口异常")
    if x.get("upgrade_info"):print("微信读书 Skill 有可用更新",file=sys.stderr)
    return x.get('data',x)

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
