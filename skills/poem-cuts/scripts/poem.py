import json, os, re, sys, tempfile
from collections import Counter, defaultdict
from pathlib import Path
from weread import collect

def save(path,data):
    path=Path(path)
    with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as f:
        f.write(data.encode())
    os.replace(f.name,path)

def sync(year,folder):
    if not os.environ.get('WEREAD_API_KEY'):
        sys.exit('未连接微信读书。请在本机配置 WEREAD_API_KEY，切勿将凭证发到对话中。')
    notes=collect(int(year))
    if not notes:sys.exit('该年没有可用划线。')
    prepare(notes,folder)
    print('已按北京时间读入全年划线，词库已就绪。')

def parse_paste(text):
    """Parse plain lines, 《title》 blocks and WeRead's ◆ export."""
    if not isinstance(text,str) or len(text)>30000:
        raise ValueError('一次最多粘贴 30000 个字。')
    if re.search(r'(?im)^\s*(?:export\s+)?(?:WEREAD_API_KEY|OPENAI_API_KEY|Authorization)\s*[:=]|\b(?:sk-[A-Za-z0-9_-]{24,}|wrk-[A-Za-z0-9_-]{8,})',text):
        raise ValueError('请去掉密钥或授权信息，只粘贴划线。')
    lines=[line.strip() for line in text.splitlines() if line.strip()]
    exported=any(line.startswith('◆') for line in lines)
    title=''
    notes=[]
    seen=set()
    for line in lines:
        if re.match(r'^[-—–]*\s*来自微信读书',line):
            title=''
            continue
        heading=re.fullmatch(r'《([^《》]{1,160})》\s*(.*)',line)
        if heading:
            title=heading[1].strip()
            line=heading[2].lstrip('：:｜| \t')
            if not line:continue
        if exported and not line.startswith('◆'):continue
        line=re.sub(r'^(?:◆|[•●]|[-*]\s+)\s*','',line).strip()
        if not re.search(r'\w',line) or (title,line) in seen:continue
        seen.add((title,line))
        notes.append(dict(title=title,date='',markText=line))
    if len(notes)<2:
        raise ValueError('至少需要两条不同的划线，每条单独一行。建议贴十来条。')
    return notes

def prepare(notes,folder):
    try:
        import jieba
    except ImportError:
        raise RuntimeError('请先在启动应用的 Python 环境安装 jieba 和兼容的 setuptools，详见安装说明。')
    for n in notes:
        n['words']=[w for w in jieba.lcut(n['markText']) if re.fullmatch(r'[\w]+',w)]
    folder=Path(folder)
    folder.mkdir(mode=0o700,parents=True,exist_ok=True)
    save(folder/'private.json',json.dumps(notes,ensure_ascii=False))
    if folder.name!='paste':
        words=Counter(w for n in notes for w in n['words'])
        save(folder/'words.txt',' '.join(words))

def bind(notes,poem):
    locations=defaultdict(list)
    for i,n in enumerate(notes):
        for w in n['words']:locations[w].append(i)
    uses=Counter()
    books=Counter()
    def line(words):
        if not isinstance(words,list) or not words or len(''.join(words))>16:raise ValueError('每行限 1 到 16 字')
        out=[]
        for w in words:
            if not locations.get(w):raise ValueError('词库里没有 '+w)
            i=min(locations[w],key=lambda k:(uses[k],books[notes[k]['title']]))
            locations[w].remove(i)
            n=notes[i];uses[i]+=1;books[n['title']]+=1
            out.append([w,n['title'],n['date'],n['markText']])
        return out
    if not 2<=len(poem['lines'])<=9:raise ValueError('需要 2 到 9 行')
    rows=[line(words) for words in poem['lines']]
    if len(notes)>1 and len(uses)<2:raise ValueError('请跨划线选词')
    if len({n['title'] for n in notes if n['title']})>1 and len(set(books)-{''})<2:raise ValueError('请从不同书中选词')
    if all(any(''.join(w[0] for w in row) in n['markText'] for n in notes) for row in rows):raise ValueError('仍是原句，请重组词片')
    # The title can reuse a word from the body.
    locations.clear()
    for i,n in enumerate(notes):
        for w in n['words']:locations[w].append(i)
    return [line(poem['title'])]+rows

if __name__=='__main__':
    os.umask(0o077)
    if sys.argv[1]=='sync': sync(*sys.argv[2:])
    else:sys.exit('sync YEAR PRIVATE_DIR')
