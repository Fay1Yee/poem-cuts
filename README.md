# 把这一年剪成诗 ✂️

把几本书里的句子剪开，看看来自不同书页的两个词，相遇以后会发生什么。

## 一行安装到 Codex

把这一整行复制到 **Codex 对话框**，发送后按提示确认安装。

```text
$skill-installer https://github.com/Fay1Yee/poem-cuts/tree/main/skills/poem-cuts
```

安装后在新对话中说「用 $poem-cuts 把下面的划线剪成诗」，再贴上你的摘录。遇到同名版本时，请先备份自己的改动。

<details>
<summary>也可以从终端安装（需要 Node.js、npx 和 Git）</summary>


```sh
npx -y skills add Fay1Yee/poem-cuts -g -a codex -y
```

这条命令会把 poem-cuts 安装到当前用户的 Codex 技能目录并自动确认。若已有自己改过的同名技能，请先备份。
</details>

想打开可以抽卡的本地应用，在新对话试试这句话。

> 用 $poem-cuts 打开剪诗工具。请检查运行环境，缺分词依赖就帮我建独立虚拟环境安装。我想直接粘贴划线。

只在对话里剪诗不需要 Python。要使用本地交互诗卡，见文末运行条件。自动同步用的是微信读书的个人笔记接口，本项目已包含读取脚本，无需另装插件。安装不会自动连接你的账号。

<details>
<summary>不用 npx 的手动安装方式</summary>

从 GitHub 的 Code 菜单下载 ZIP，完整解压。在含 install.py 的目录运行 `python3 install.py`（Windows 可用 `py -3 install.py`）。此脚本只复制技能到个人 Codex 技能目录，不联网、不安装依赖，也不覆盖其他版本。

</details>

## 选一种玩法

**只想看一首诗**　把下面这段连同自己的划线贴进 Codex。无需微信读书授权。发进聊天的原文会交给模型。

    用 $poem-cuts 把下面的划线剪成一首诗，列出每个词片的出处。
    《第一本书》
    风吹进了空空的车站。
    一只鸟在候车。
    《第二本书》
    海水刚刚漫过鞋尖。
    月亮住在远方的港口。

**想抽一张诗卡**　在新对话说「用 $poem-cuts 打开剪诗工具」。在浏览器里点「粘贴划线」，核对后点「剪一首诗」。建议贴十来条，一条一行，可不写书名。遇到微信读书带 ◆ 的导出，只提取有 ◆ 的摘录，混合格式请先核对。单次最多 3 万字。

点词片看书名，再点书名看原句。纸条能拖动，右上角可换一幅拼贴。保存得到 1440 × 1920 的 PNG，不带出处面板。分享前记得看看诗里有没有想留给自己的句子。

**想从全年划线里挑**　选择「同步微信读书」，按年份读取。仅此功能需要[微信读书个人授权](https://weread.qq.com/r/weread-skills)。密钥只在本机应用填写，切勿发到聊天里或发给别人。同步到空诗集时会生成第一张卡。

## 运行条件和隐私

本机诗卡应用使用 Python 3.10+。写诗和配图还需联网、已登录并支持生图的 Codex CLI，以及同一 Python 环境中的 jieba。手动安装时，可在解压目录按以下命令运行，无需改系统 Python。

    python3 -m venv .venv
    .venv/bin/python -m pip install "setuptools<81" jieba==0.42.1
    .venv/bin/python -B skills/poem-cuts/scripts/app.py

Windows 将首行的 python3 换成 py -3，后两行的 .venv/bin/python 换成 .venv\Scripts\python.exe。运行时保持终端打开，按 Ctrl+C 停止。

核对粘贴内容只在本机完成。生成时，词表、近期诗题和必要的原文片段会交给 Codex，配图使用提炼的场景。生成会消耗自己的 AI 额度。重看已完成的诗卡无需重新生成。

手贴和年度诗集分开保存。再次粘贴并确认生成会替换手贴词库和未完成的草稿，保留已完成诗卡及其出处。默认数据目录是用户主目录下的 Library/Application Support/PoemCuts，可用 POEM_LIBRARY 自定义。只分享原安装包，别分享私人数据目录或本机访问地址。

独立创作工具。年度同步沿用[腾讯微信读书技能](https://github.com/Tencent/WeChatReading)的个人笔记接口。
