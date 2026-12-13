<div align="center">

# code-rewind

**把你这一年的代码，重新播放一遍。**

一条命令，把你在 GitHub 上的这一年变成可以翻页浏览的年度报告，外加能直接分享的海报和视频。

**[打开网页版](https://code-rewind.xmwhy66.workers.dev/)** · **[在线体验 demo](https://kayson-source.github.io/code-rewind/)** · [English](README.md) · [한국어](README.ko.md)

<img src="docs/promo-zh.gif" alt="30 秒看懂 code-rewind：一条命令，提交次数、全年日历、最晚的一次提交、AI 搭档、编程人格和海报" width="300">
&nbsp;&nbsp;
<img src="docs/poster-zh.jpg" alt="code-rewind 海报示例" width="420">

</div>

```bash
npx code-rewind
```

它会自动识别你的 GitHub 用户名（来自 GitHub CLI 或 `git config github.user`，识别不到就问你一次），读取你今年的公开提交，然后在浏览器里打开你的年度报告。

想先看看效果？打开[在线 demo](https://kayson-source.github.io/code-rewind/)，或者运行 `npx code-rewind --demo`，会展示一位虚构开发者的一年。

## 你会得到什么

- **一组可以点击翻页的故事**：提交次数、改动行数、最长连续提交和最长休息、高峰时段和最晚的一次提交、最常提交的星期几、主力语言、主力项目、你写提交信息的习惯，以及你的「编程人格」。
- **一张海报**（1080 × 1350），支持中文、英文和韩语，可以直接下载分享。
- **你自己的视频**：在报告最后一页点「生成我的视频」，浏览器会直接录出一段 25 秒的竖屏视频，可以发抖音、视频号或小红书。
- **GitHub 主页卡片**：用 GitHub Action 每月自动更新（[见下文](#github-主页卡片)）。
- **一个总览页面**，所有数据一屏看完。
- **你的 AI 搭档**：统计 Claude、Copilot、Cursor、Codex、Gemini、Aider 等共同署名的提交，以及从本地日志读取的 Claude Code、Codex、Gemini CLI、Qwen Code、OpenCode 和 Aider 全年会话数和 token 用量。
- **终端摘要**，不想开浏览器时也能看。

## 用法

```bash
npx code-rewind                    # 你在 GitHub 上的公开提交
npx code-rewind --github octocat   # 看别人的
npx code-rewind --local            # 改读本地仓库：当前仓库，或当前目录下的所有仓库
npx code-rewind ~/code ~/work      # 同时统计多个本地文件夹
npx code-rewind --year 2025        # 换一年
npx code-rewind --author me@work.com --author me@home.com
npx code-rewind --everyone         # 统计整个团队
npx code-rewind --card card.svg    # 额外生成一张 SVG 卡片，可以放进 README
npx code-rewind --lang en          # English
```

| 参数 | 作用 |
|---|---|
| `-y, --year <年份>` | 统计哪一年。默认今年（1 月份默认去年）。 |
| `-a, --author <文本>` | 仅本地模式。统计作者名或邮箱包含该文本的提交，可重复使用。默认使用 `git config` 里的 `user.email` 和 `user.name`。 |
| `--everyone` | 统计所有作者，适合做团队或项目报告。 |
| `--github <用户名>` | 看谁的 GitHub 年度回放，默认是你自己。设置 `GITHUB_TOKEN` 或登录 GitHub CLI 可以放宽请求次数限制。 |
| `--local` | 改读本地仓库，不读 GitHub。指定文件夹、`--author` 或 `--everyone` 时也会读本地。 |
| `--card <文件>` | 额外生成一张年度 SVG 卡片。 |
| `--name <名字>` | 报告上显示的名字。 |
| `-d, --depth <n>` | 在文件夹里向下查找仓库的层数，默认 3。 |
| `-o, --out <文件>` | HTML 报告的保存位置，默认在系统临时目录。 |
| `--no-open` | 不自动打开浏览器。 |
| `--no-html` | 只输出终端摘要。 |
| `--json` | 以 JSON 输出全部数据，方便自己做图。 |
| `--no-ai` | 不读取 AI 编程工具的本地会话日志。 |
| `--lang <en\|zh\|ko>` | 语言，默认跟随系统。报告页面里也可以随时切换。 |
| `--demo` | 展示虚构数据。 |

需要 Node.js 18.3 以上和 git，没有其他依赖。

也可以直接从 GitHub 运行：

```bash
npx github:KAYSON-source/code-rewind
```

## GitHub 主页卡片

<img src="docs/card-zh.svg" alt="code-rewind 卡片示例：1,265 次提交、全年日历和编程人格「AI 驾驶员」" width="560">

在你的主页仓库（和用户名同名的 `<你>/<你>`）里新建 `.github/workflows/code-rewind.yml`：

```yaml
name: code-rewind card
on:
  schedule: [{ cron: '0 0 1 * *' }]   # 每月 1 号更新
  workflow_dispatch:
permissions:
  contents: write
jobs:
  card:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: KAYSON-source/code-rewind@v0
        with:
          lang: zh
```

在 Actions 页面手动运行一次，然后把卡片放进 README：

```markdown
![我的代码年度回放](code-rewind.svg)
```

这个 Action 和 `--github` 一样，统计你在 GitHub 上的公开提交。可选参数：`user`、`year`、`lang`、`path`（默认 `code-rewind.svg`）和 `commit`（设成 `'false'` 只生成文件、不提交）。

## 隐私

默认情况下，code-rewind 会向 GitHub API 查询你的公开提交，并把提交最多的几个仓库浅克隆到系统临时目录，用来统计行数和语言。即使能看到私有仓库，也只统计公开提交。除了 GitHub 不会连接任何地方，也不会上传任何数据。

加上 `--local`（或者指定文件夹）时完全不联网，只读取你电脑上的 `git log`，私有项目也能统计。

两种模式下，除非加了 `--no-ai`，都会读取 AI 编程工具本来就保存在本地的会话日志（Claude Code、Codex、Gemini CLI、Qwen Code、OpenCode 和 Aider），并且只保留总数：不会读取指令内容、文件内容或项目路径。视频在你的浏览器里录制，不会离开你的电脑。生成的报告是一个独立的 HTML 文件，不加载任何外部字体、脚本或统计代码。

报告里不会出现你的邮箱，但会出现提交信息和仓库名，分享海报前请看一眼。

## 数据怎么算的

- **提交**：本地分支、远程分支和标签上的非合并提交，跨仓库去重（fork 和上游只算一次）。
- **时间**：使用每次提交自己的时区。在东京 23:40 的提交就算 23:40，不管你在哪里运行。
- **行数**：不计 lock 文件、构建产物、第三方代码、压缩文件等生成文件，免得一次 `npm install` 成了你最大的提交。
- **语言**：按文件扩展名识别，按改动行数加权。
- **AI 合著**：识别 `Co-authored-by:`、「Generated with …」页脚和 aider 的 `aider:` 前缀。
- **编程人格**：在固定阈值上表现最突出的习惯，包括夜猫子、早起的鸟儿、周末战士、马拉松选手、日更选手、代码清洁工、救火队员、多语言玩家、建筑师、狙击手、AI 驾驶员、小说家和表情包艺术家。

## 常见问题

**识别不到我的 GitHub 用户名。** 加上 `--github <用户名>`，或者用 `git config --global github.user <用户名>` 保存一次。

**我的代码都在私有仓库或公司的仓库里。** 用 `--local`，在放这些仓库的文件夹里运行（`npx code-rewind ~/code`）。

**用 `--local` 时提示无法判断哪些提交是我的。** 说明 git 没有配置 `user.email`。用 `--author` 加上你的名字或邮箱即可，报错信息里会列出最活跃的几位作者供你选择。

**我用过好几个邮箱提交。** 每个邮箱写一个 `--author`。

**有些提交没统计到。** GitHub 只认用你账号绑定邮箱提交的 commit，而且它的搜索只覆盖默认分支。用 `--local` 时只统计本地已有的提交：先运行 `git fetch --all`，或者多指定几个文件夹。

## 参与贡献

欢迎提 issue 和 pull request。项目没有任何依赖，`npm test` 运行测试，`npm run demo` 查看演示。适合入门的方向：给报告增加更多语言、更多编程人格，以及支持更多 AI 编程工具的本地日志。

## 许可证

[MIT](LICENSE)
