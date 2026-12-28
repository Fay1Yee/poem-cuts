import json, os, re, sys, tempfile
from collections import defaultdict
from secrets import SystemRandom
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
    print('已按北京时间读入全年划线，原文已就绪。')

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

def prepare(notes, folder):
    folder = Path(folder)
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    save(folder/'private.json', json.dumps(notes, ensure_ascii=False))


# Keep the exact source span. Never join text across punctuation or line breaks.
CLAUSE = re.compile(r'[^\W_]+(?:[ \t]+[^\W_]+)*')


def excerpts(notes, limit=72):
    """Sample clauses fairly across books and highlights, including legacy libraries."""
    rng = SystemRandom()
    by_book = defaultdict(list)
    for index, note in enumerate(notes):
        parts = []
        for match in CLAUSE.finditer(note['markText']):
            text = match.group()
            if len(text.replace(' ', '').replace('\t', '')) < 3:
                continue
            # Bound the amount sent to the model, retaining offsets for source checks.
            for start in range(0, len(text), 24):
                part = text[start:start+36]
                if len(''.join(part.split())) >= 3:
                    parts.append((index, match.start()+start, part))
                if start+36 >= len(text):
                    break
        if parts:
            rng.shuffle(parts)
            by_book[note.get('title', '')].append(parts)
    if sum(map(len, by_book.values())) < 2:
        raise ValueError('至少需要两条含连续短句的划线，每段至少三个字。请换一年或补充划线。')
    books = list(by_book.values())
    rng.shuffle(books)
    for book in books:
        rng.shuffle(book)
    pool = []
    while books and len(pool) < limit:
        for book in books:
            parts = book.pop(0)
            pool.append(parts.pop())
            if parts:
                book.append(parts)
            if len(pool) >= limit:
                break
        books = [book for book in books if book]
    return pool


def bind(notes, draft, pool):
    """Resolve each [excerpt ID, exact quote] to a single verified source span."""
    if not isinstance(draft, dict):
        raise ValueError('请输出一个 JSON 对象')
    used = defaultdict(list)
    books = set()

    def resolve(pair, heading=False):
        if not isinstance(pair, list) or len(pair) != 2:
            raise ValueError('每段必须是 [编号, 原文短句]')
        num, text = pair
        if type(num) is not int or not 0 <= num < len(pool):
            raise ValueError('请使用候选原文的编号')
        minimum, maximum = (2, 8) if heading else (3, 16)
        if (not isinstance(text, str) or len(text) > maximum or
                len(''.join(text.split())) < minimum or not CLAUSE.fullmatch(text)):
            raise ValueError('标题须连续 2–8 字，正文每段须连续 3–16 字，不可拆字补词')
        # Some models number output lines instead of copying excerpt IDs.
        # Correct only an unambiguous exact match, never the text itself.
        if text not in pool[num][2]:
            hits = [k for k, (_, _, part) in enumerate(pool) if text in part]
            if len(hits) != 1:
                raise ValueError('找不到唯一出处，请原样复制短句与对应编号')
            num = hits[0]
        index, base, part = pool[num]
        note = notes[index]
        source = note['markText']
        pos = part.find(text)
        while pos >= 0:
            start = base + pos
            end = start + len(text)
            if source[start:end] != text:
                raise ValueError('请核对出处')
            if heading or all(end <= a or start >= b for a, b in used[index]):
                break
            pos = part.find(text, pos + 1)
        else:
            raise ValueError('每段必须在指定编号中连续出现，正文不可重复剪同一处')
        title = note.get('title', '')
        if not heading:
            used[index].append((start, end))
            if title:
                books.add(title)
        return [text, title, note.get('date', ''), source]

    lines = draft.get('lines')
    if not isinstance(lines, list) or not 2 <= len(lines) <= 6:
        raise ValueError('正文需要 2–6 行')
    rows = [[resolve(draft.get('title'), heading=True)]]
    for line in lines:
        if not isinstance(line, list) or not 1 <= len(line) <= 2:
            raise ValueError('每行只剪一段，最多两段连续短句')
        row = [resolve(pair) for pair in line]
        if sum(len(piece[0]) for piece in row) > 16:
            raise ValueError('每行最多 16 字')
        rows.append(row)
    if len(used) < 2:
        raise ValueError('正文至少要用两条不同划线')
    available = {notes[i].get('title') for i, _, _ in pool} - {None, ''}
    if len(available) > 1 and len(books) < 2:
        raise ValueError('请从不同的书里剪句子')
    return rows


if __name__=='__main__':
    os.umask(0o077)
    if sys.argv[1]=='sync': sync(*sys.argv[2:])
    else:sys.exit('sync YEAR PRIVATE_DIR')
