<div align="center">

# code-rewind

**Your year in code, rewound.**

One command turns your year on GitHub into a year-in-review you can flip through,
plus a poster and a video you can share.

**[Open the web app](https://code-rewind.xmwhy66.workers.dev/)** · **[Try the live demo](https://kayson-source.github.io/code-rewind/)** · [中文说明](README.zh-CN.md) · [한국어](README.ko.md)

<img src="docs/promo-en.gif" alt="code-rewind in 30 seconds: one command, your commit count, a dot calendar of the year, your latest night, your AI pair programmers, your persona and a poster" width="300">
&nbsp;&nbsp;
<img src="docs/poster-en.jpg" alt="A code-rewind poster: 1,369 commits, a dot calendar of the year, and the persona 'The AI Pilot'" width="420">

</div>

```bash
npx code-rewind
```

It finds your GitHub username (from the GitHub CLI or `git config github.user`,
or asks once), reads your public commits for the year, and your browser opens
on your year:

| | |
|---|---|
| ![Commit count slide](docs/story-commits.png) | ![Dot calendar slide](docs/story-calendar.png) |
| ![Peak hour slide](docs/story-clock.png) | ![Persona slide](docs/story-persona.png) |

Want to see it before pointing it at your own code? Open the
[live demo](https://kayson-source.github.io/code-rewind/), or run
`npx code-rewind --demo` for a made-up developer's year.

## What you get

- **A story you can tap through**: commits, lines changed, your longest streak
  and longest break, your peak hour and latest night, favourite weekday, main
  language, main project, how you write commit messages, and a coding persona.
- **A poster** (1080 × 1350) to download and share, in English, Chinese or Korean.
- **Your own video**: a 25-second vertical video of your year, recorded right in
  the report (press *Make my video* on the last slide), ready for Reels, Shorts,
  Stories or TikTok.
- **A card for your GitHub profile**, kept up to date by a GitHub Action
  ([below](#a-card-for-your-github-profile)).
- **An overview page** with every number on one screen.
- **Your AI pair programmers**: commits co-authored by Claude, Copilot, Cursor,
  Codex, Gemini, Aider and others, plus your sessions and tokens for the year in
  Claude Code, Codex, Gemini CLI, Qwen Code, OpenCode and Aider, read from
  their local logs.
- **A terminal summary**, for when a browser is too much:

<img src="docs/terminal.png" alt="Terminal summary with a dot calendar of the year" width="640">

## Usage

```bash
npx code-rewind                    # your public year on GitHub
npx code-rewind --github octocat   # anyone else's
npx code-rewind --local            # local repositories instead: this one, or every one below here
npx code-rewind ~/code ~/work      # several local folders at once
npx code-rewind --year 2025        # another year
npx code-rewind --author me@work.com --author me@home.com
npx code-rewind --everyone         # a whole team's year in one repository
npx code-rewind --card card.svg    # also write an SVG card for a README
npx code-rewind --lang zh          # 中文
npx code-rewind --lang ko          # 한국어
```

| Option | What it does |
|---|---|
| `-y, --year <year>` | Year to look back on. Default: this year (last year during January). |
| `-a, --author <text>` | Local only. Count commits whose author name or email contains this. Repeat for several identities. Default: your `git config user.email` and `user.name`. |
| `--everyone` | Count every author, for a team or project report. |
| `--github <user>` | Whose GitHub year to show. Default: yours. Set `GITHUB_TOKEN`, or sign in to the GitHub CLI, for higher rate limits. |
| `--local` | Read local repositories instead of GitHub. Giving folders, `--author` or `--everyone` does this too. |
| `--card <file>` | Also write a small SVG card of the year. |
| `--name <name>` | The name shown on the report. |
| `-d, --depth <n>` | How deep to look for repositories inside folders. Default: 3. |
| `-o, --out <file>` | Where to write the HTML report. Default: your temp folder. |
| `--no-open` | Don't open the browser. |
| `--no-html` | Only print the terminal summary. |
| `--json` | Print every number as JSON, for your own charts. |
| `--no-ai` | Don't read AI tools' local session logs. |
| `--lang <en\|zh\|ko>` | Language. Default: your system's. The report can switch in place. |
| `--demo` | Show a made-up year. |

Needs Node.js 18.3 or newer and git. No other dependencies.

You can also run it straight from GitHub:

```bash
npx github:KAYSON-source/code-rewind
```

## A card for your GitHub profile

<img src="docs/card.svg" alt="A code-rewind card: 1,265 commits, a dot calendar of the year, and the persona 'The AI Pilot'" width="560">

Add this workflow to your profile repository (the one named after you,
`<you>/<you>`) as `.github/workflows/code-rewind.yml`:

```yaml
name: code-rewind card
on:
  schedule: [{ cron: '0 0 1 * *' }]   # on the first of every month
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
          lang: en        # or zh, ko
```

Run it once from the Actions tab, then put the card in your README:

```markdown
![My year in code](code-rewind.svg)
```

The action counts your public commits on GitHub, the same way `--github` does.
Inputs: `user`, `year`, `lang`, `path` (default `code-rewind.svg`) and `commit`
(`'false'` to only write the file).

## Privacy

By default code-rewind asks GitHub's API for your public commits and makes
shallow clones of your busiest repositories in your temp folder, to count lines
and languages. Only public commits are counted, even when it could see private
ones. Nothing is sent anywhere but GitHub, and nothing is uploaded.

With `--local` (or folders) it never goes online: it reads `git log` on your
machine, private work included.

Either way, unless you pass `--no-ai`, it also reads the session logs your AI
coding tools already keep (Claude Code, Codex, Gemini CLI, Qwen Code, OpenCode
and Aider) and keeps only totals: no prompts, no file contents, no project
paths. The video is recorded in your browser and never leaves it. The report is one HTML file
with no external requests: no fonts, scripts or analytics loaded from anywhere.

Your email address never appears in the report. Commit messages and repository
names do, so look over the poster before you post it.

## How the numbers are counted

- **Commits** are non-merge commits reachable from your branches, remote
  branches and tags, de-duplicated across repositories (so a fork and its
  upstream count once).
- **Times** use each commit's own time zone. A commit at 23:40 in Tokyo counts
  as 23:40, wherever you run the tool.
- **Lines** skip lockfiles, build output, vendored code, minified files and
  other generated files, so one `npm install` doesn't become your biggest
  commit.
- **Languages** come from file extensions and are weighted by lines changed.
- **AI co-authors** come from `Co-authored-by:` trailers, "Generated with …"
  footers and aider's `aider:` prefix.
- **The persona** is the habit you show most strongly against a fixed
  threshold: Night Owl, Early Bird, Weekend Warrior, Marathoner, Daily Driver,
  Cleaner, Firefighter, Polyglot, Architect, Sniper, AI Pilot, Novelist or
  Emoji Artist.

## FAQ

**It can't tell my GitHub username.** Pass `--github <username>`, or save it
once: `git config --global github.user <username>`.

**My work is in private or company repositories.** Use `--local`, in a folder
that holds them (`npx code-rewind ~/code`).

**With `--local`, it says it can't tell which commits are mine.** git has no `user.email` set.
Pass `--author` with your name or email; the error lists the most active
authors to choose from.

**My commits use several email addresses.** Repeat `--author` for each one.

**Some commits are missing.** GitHub only links commits made with an email
address on your account, and its search sees default branches. With
`--local`, only commits that exist locally are counted: run `git fetch --all`
first, or point code-rewind at more folders.

**Can I make a report for my team?** `npx code-rewind --everyone` in the
team's repository. Session logs aren't read in this mode, since they describe
only the person at this keyboard.

## Contributing

Issues and pull requests are welcome. The code has no dependencies; run the
tests with `npm test` and the demo with `npm run demo`. Ideas that would make
good first contributions: more languages for the report, more personas, and
support for other AI coding tools' local logs.

## License

[MIT](LICENSE)
