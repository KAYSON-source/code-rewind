<div align="center">

# code-rewind

**나의 한 해 코드를 처음부터 다시 재생합니다.**

명령어 한 줄로 git 커밋 기록을 넘겨 보는 연말 결산 리포트와 공유용 포스터로 바꿔 줍니다.
모든 계산은 내 컴퓨터에서 이루어지고, 아무것도 업로드되지 않아요.

**[라이브 데모 보기](https://kayson-source.github.io/code-rewind/)** · [English](README.md) · [中文说明](README.zh-CN.md)

<img src="docs/promo-ko.gif" alt="30초 만에 보는 code-rewind: 명령어 한 줄, 커밋 수, 한 해 달력, 가장 늦은 밤의 커밋, AI 페어 프로그래머, 코딩 페르소나, 포스터" width="300">
&nbsp;&nbsp;
<img src="docs/poster-ko.jpg" alt="code-rewind 포스터 예시" width="420">

</div>

```bash
npx code-rewind
```

저장소 안에서 실행하거나, 저장소가 여러 개 들어 있는 폴더(`~/code` 같은 곳)에서 실행하면 브라우저에 나의 한 해가 열립니다.

먼저 구경해 보고 싶다면 [라이브 데모](https://kayson-source.github.io/code-rewind/)를 열거나 `npx code-rewind --demo`를 실행해 보세요. 가상의 개발자 한 명의 한 해를 보여 줍니다.

## 무엇을 볼 수 있나요

- **넘겨 보는 스토리**: 커밋 수, 바꾼 코드 줄 수, 최장 연속 커밋과 가장 길게 쉰 기간, 가장 활발한 시간과 가장 늦은 밤의 커밋, 가장 많이 커밋한 요일, 주력 언어, 메인 프로젝트, 커밋 메시지 습관, 그리고 나의 코딩 페르소나.
- **포스터**(1080 × 1350): 한국어, 영어, 중국어로 저장해서 바로 공유할 수 있어요.
- **나만의 영상**: 리포트 마지막 장에서 「내 영상 만들기」를 누르면 브라우저가 25초짜리 세로 영상을 바로 녹화해 줘요. 릴스, 쇼츠, 스토리, 틱톡에 올릴 수 있어요.
- **GitHub 프로필 카드**: GitHub Action이 매달 자동으로 업데이트해요([아래 참고](#github-프로필-카드)).
- **요약 페이지**: 모든 숫자를 한 화면에서 볼 수 있어요.
- **AI 페어 프로그래머**: Claude, Copilot, Cursor, Codex, Gemini, Aider 등이 공동 작성한 커밋, 그리고 로컬 로그에서 읽은 Claude Code, Codex, Gemini CLI, Qwen Code, OpenCode, Aider의 한 해 세션 수와 토큰 사용량.
- **터미널 요약**: 브라우저를 열기 귀찮을 때를 위해.

## 사용법

```bash
npx code-rewind                    # 현재 저장소, 또는 현재 폴더 아래의 모든 저장소
npx code-rewind ~/code ~/work      # 여러 폴더를 한 번에
npx code-rewind --year 2025        # 다른 해
npx code-rewind --author me@work.com --author me@home.com
npx code-rewind --everyone         # 팀 전체의 한 해
npx code-rewind --github octocat   # 누구든 GitHub 공개 커밋으로, 클론 없이
npx code-rewind --card card.svg    # README용 SVG 카드도 함께 만들기
npx code-rewind --lang ko          # 한국어
```

| 옵션 | 설명 |
|---|---|
| `-y, --year <연도>` | 결산할 연도. 기본값은 올해(1월에는 작년). |
| `-a, --author <텍스트>` | 작성자 이름이나 이메일에 이 텍스트가 들어간 커밋을 셉니다. 여러 번 쓸 수 있어요. 기본값은 `git config`의 `user.email`과 `user.name`. |
| `--everyone` | 모든 작성자를 셉니다. 팀이나 프로젝트 리포트용. |
| `--github <사용자>` | 로컬 폴더 대신 GitHub 사용자의 공개 커밋을 셉니다. `GITHUB_TOKEN`을 설정하면 요청 한도가 늘어나요. |
| `--card <파일>` | 한 해를 담은 작은 SVG 카드도 만들어요. |
| `--name <이름>` | 리포트에 표시할 이름. |
| `-d, --depth <n>` | 폴더 안에서 저장소를 찾을 깊이. 기본값 3. |
| `-o, --out <파일>` | HTML 리포트를 저장할 위치. 기본값은 시스템 임시 폴더. |
| `--no-open` | 브라우저를 열지 않아요. |
| `--no-html` | 터미널 요약만 출력해요. |
| `--json` | 모든 숫자를 JSON으로 출력해요. 직접 차트를 만들 때 쓰세요. |
| `--no-ai` | AI 코딩 도구의 로컬 세션 로그를 읽지 않아요. |
| `--lang <en\|zh\|ko>` | 언어. 기본값은 시스템 언어. 리포트 안에서도 바로 바꿀 수 있어요. |
| `--demo` | 가상의 데이터를 보여 줘요. |

Node.js 18.3 이상과 git만 있으면 됩니다. 다른 의존성은 없어요.

GitHub에서 바로 실행할 수도 있어요:

```bash
npx github:KAYSON-source/code-rewind
```

## GitHub 프로필 카드

<img src="docs/card-ko.svg" alt="code-rewind 카드 예시: 커밋 1,265개, 한 해 달력, 코딩 페르소나 'AI 파일럿'" width="560">

프로필 저장소(사용자 이름과 같은 `<나>/<나>`)에 `.github/workflows/code-rewind.yml`을 추가하세요:

```yaml
name: code-rewind card
on:
  schedule: [{ cron: '0 0 1 * *' }]   # 매달 1일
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
          lang: ko
```

Actions 탭에서 한 번 실행한 다음, README에 카드를 넣으세요:

```markdown
![나의 코드 되감기](code-rewind.svg)
```

이 Action은 `--github`처럼 GitHub의 공개 커밋을 셉니다. 입력값: `user`, `year`, `lang`, `path`(기본값 `code-rewind.svg`), `commit`(`'false'`면 파일만 만들고 커밋하지 않아요).

## 개인정보

모든 계산은 내 컴퓨터에서 이루어집니다. code-rewind는 `git log`와, `--no-ai`를 붙이지 않았다면 AI 코딩 도구(Claude Code, Codex, Gemini CLI, Qwen Code, OpenCode, Aider)가 원래 로컬에 남기는 세션 로그만 읽어요. 그 로그에서는 합계만 가져오고, 프롬프트 내용, 파일 내용, 프로젝트 경로는 읽지 않아요. 영상은 브라우저 안에서 녹화되고 밖으로 나가지 않아요.

인터넷을 쓰는 건 `--github` 모드뿐이에요. GitHub API에 그 사용자의 공개 커밋을 묻고, 커밋이 가장 많은 저장소들을 임시 폴더에 얕게 클론해요. 그 밖에는 아무 데도 보내지 않아요. 리포트는 하나의 HTML 파일이고, 외부 폰트, 스크립트, 분석 도구를 전혀 불러오지 않아요.

리포트에 이메일 주소는 나오지 않지만, 커밋 메시지와 저장소 이름은 나와요. 포스터를 공유하기 전에 한번 확인해 주세요.

## 숫자는 어떻게 세나요

- **커밋**: 로컬 브랜치, 원격 브랜치, 태그에서 닿을 수 있는 머지가 아닌 커밋. 저장소 사이의 중복은 한 번만 셉니다(포크와 원본은 한 번).
- **시간**: 각 커밋 자신의 시간대를 씁니다. 도쿄에서 23:40에 한 커밋은 어디서 실행하든 23:40이에요.
- **줄 수**: lock 파일, 빌드 결과물, 서드파티 코드, 압축된 파일 같은 생성 파일은 빼요. `npm install` 한 번이 가장 큰 커밋이 되지 않도록요.
- **언어**: 파일 확장자로 판단하고, 바꾼 줄 수로 가중치를 둡니다.
- **AI 공동 작성**: `Co-authored-by:` 트레일러, "Generated with …" 푸터, aider의 `aider:` 접두어를 인식해요.
- **코딩 페르소나**: 고정된 기준에서 가장 두드러진 습관. 올빼미, 얼리버드, 주말 전사, 마라토너, 매일 코딩러, 코드 청소부, 소방관, 폴리글랏, 건축가, 스나이퍼, AI 파일럿, 소설가, 이모지 아티스트가 있어요.

## 자주 묻는 질문

**어떤 커밋이 내 것인지 알 수 없다고 나와요.** git에 `user.email`이 설정되어 있지 않은 경우예요. `--author`에 이름이나 이메일을 넣어 주세요. 오류 메시지에 가장 활발한 작성자 목록이 함께 나와요.

**여러 이메일로 커밋했어요.** 이메일마다 `--author`를 하나씩 쓰세요.

**빠진 커밋이 있어요.** 로컬에 있는 커밋만 셉니다. 먼저 `git fetch --all`을 실행하거나, 폴더를 더 지정해 보세요.

**팀 리포트도 만들 수 있나요?** 팀 저장소에서 `npx code-rewind --everyone`을 실행하세요. 이 모드에서는 세션 로그를 읽지 않아요. 세션 로그는 지금 키보드 앞에 있는 한 사람의 기록이니까요.

## 기여하기

이슈와 풀 리퀘스트를 환영해요. 의존성이 없는 프로젝트라 `npm test`로 테스트를, `npm run demo`로 데모를 실행할 수 있어요. 처음 기여하기 좋은 주제: 리포트 언어 추가, 페르소나 추가, 다른 AI 코딩 도구의 로컬 로그 지원.

## 라이선스

[MIT](LICENSE)
