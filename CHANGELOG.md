# Changelog

## 0.4.0

- `npx code-rewind` now reads your public year on GitHub by default. Your username comes from `git config github.user` or the GitHub CLI, or is asked once; the GitHub CLI's sign-in also raises the rate limit.
- `--local` reads local repositories instead, as before. Giving folders, `--author` or `--everyone` does the same.
- GitHub mode counts public commits only, even with a token that could see private ones.
- Your AI tools' local session logs are read for your own GitHub year too (not for `--github someone-else`).

## 0.3.0

- Make your own video: the report records a 25-second vertical video of your year in the browser (MP4 where supported, WebM otherwise), ready for Reels, Shorts, Stories, TikTok or Douyin.
- `--github <user>`: look back on anyone's public year on GitHub without cloning anything yourself. Commit search finds the commits; shallow clones of the busiest repositories add lines, files and languages. Set `GITHUB_TOKEN` for higher rate limits.
- `--card <file>`: a small SVG card of the year for a README, and a GitHub Action (`KAYSON-source/code-rewind@v0`) that keeps one up to date in your profile.
- AI usage from more local logs: Gemini CLI, Qwen Code, OpenCode and Aider, alongside Claude Code and Codex.

## 0.2.0

- Korean: the report, poster, terminal summary, README and promo video. `--lang ko`, or picked from your system language.
- The report lists every other language to switch to, each in its own name.
- Chinese and Korean weekday labels in the terminal calendar are aligned with the dots again.
- A livelier demo year, with a launch week and a 03:47 "ship it 🚀".
- Live demo page for GitHub Pages (`docs/index.html`), which follows the browser's language.
- Scripts to render the README images, a vertical promo video, a README GIF and a link preview image.
- The live demo shows a poster card when its link is shared.

## 0.1.0

First release.

- Story-style year in review in the browser, an overview page, and a downloadable poster.
- Terminal summary with a dot calendar of the year.
- Commits, lines, streaks, breaks, peak hour, latest night, weekdays, months, languages, projects, most-edited files, commit message habits and a coding persona.
- AI co-authored commits, plus Claude Code and Codex usage from their local logs.
- Multiple repositories and authors, team mode, JSON output, English and Chinese.
