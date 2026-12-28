"""Copy only the distributable skill to the current user's Codex directory."""
from pathlib import Path
import os
import shutil
import sys

def install():
    if sys.version_info < (3, 10):
        sys.exit('请使用 Python 3.10 或更高版本。')
    src = Path(__file__).resolve().parent / 'skills' / 'poem-cuts'
    home = Path(os.environ.get('CODEX_HOME') or Path.home() / '.codex').expanduser()
    target = home / 'skills' / 'poem-cuts'
    files = ['SKILL.md', 'agents/openai.yaml', 'assets/app.css', 'assets/app.js',
             'assets/index.html', 'assets/montage.js', 'assets/ink.jpg', 'assets/flap.png',
             'scripts/app.py', 'scripts/poem.py', 'scripts/weread.py']
    for name in files:
        if not (src / name).is_file() or (src / name).resolve().parent not in (src, src/'scripts', src/'assets', src/'agents'):
            sys.exit(f'安装包不完整，请先完整解压。缺少 {name}')
    if target.exists() or target.is_symlink():
        if not target.is_symlink() and all((target/n).is_file() and (target/n).read_bytes()==(src/n).read_bytes() for n in files):
            print('已安装相同版本。')
            return
        sys.exit(f'已有其他版本，未覆盖。请先备份并移走旧技能目录再安装。\n{target}')
    target.mkdir(mode=0o700, parents=True)
    for name in files:
        (target / name).parent.mkdir(exist_ok=True)
        shutil.copyfile(src / name, target / name)
    print(f'已安装到 {target}\n请在 Codex 新对话中输入「用 $poem-cuts 打开剪诗工具」。')

if __name__ == '__main__':
    install()
