// All words the terminal summary and the HTML report show, in English and Chinese.
// The report embeds this whole table, so a reader can switch language in place.
// Placeholders look like {name}.

export const STRINGS = {
  en: {
    locale: 'en-US',
    title: '{year}, rewound',
    titleFor: "{who}'s {year}, rewound",
    team: 'The team',
    play: 'Play',
    skip: 'Skip to summary',
    next: 'Next',
    prev: 'Back',
    close: 'Close',
    tapHint: 'Tap or press → to continue',
    intro: 'Every commit you made this year, played back. Counted on your machine; nothing leaves it.',
    demoIntro: 'Ada is made up, and so is her year. Run npx code-rewind in a terminal to see yours.',
    demoFoot: 'This page shows made-up data. For your own year, run',
    switchLang: '中文',

    commitsLead: 'This year you made',
    commitsLeadTeam: 'This year the team made',
    commitsUnit: '{n|commit|commits}',
    commitsAcross: 'across {repos} repositories, on {days} of {total} days.',
    commitsAcrossOne: 'in one repository, on {days} of {total} days.',

    linesLead: 'You changed',
    linesUnit: 'lines of code',
    linesAdded: 'added',
    linesDeleted: 'deleted',
    linesNet: 'Net change: {net} lines.',
    linesCleaner: 'You deleted more than you wrote. That takes discipline.',
    linesGrower: 'For every line you removed, you wrote {ratio} new ones.',
    linesFiles: '{files} files touched along the way.',

    calendarLead: 'Your year, one dot per day',
    calendarBusiest: 'Your busiest day was {date}, with {n} {n|commit|commits}.',
    calendarLegendLess: 'less',
    calendarLegendMore: 'more',

    streakLead: 'Your longest streak',
    streakUnit: '{n|day|days} in a row',
    streakRange: '{start} to {end}',
    breakLine: 'Your longest break lasted {n} {n|day|days}, {start} to {end}. Hopefully somewhere nice.',
    noBreak: 'You never took more than a day off between commits.',

    clockLead: 'Your peak hour',
    clockLine: 'Most of your commits landed around {hour}.',
    chrono_night: 'You do your best work after dark.',
    chrono_morning: 'You do your best work in the morning.',
    chrono_afternoon: 'You do your best work in the afternoon.',
    chrono_evening: 'You do your best work in the evening.',
    latestNight: 'Latest night: {time} on {date}, when you committed',

    weekLead: 'Your favourite day to commit',
    weekendLine: '{share} of your commits happened on weekends.',
    weekdays: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    weekdaysShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],

    langLead: 'You mostly wrote',
    langLine: '{share} of the lines you changed. {n} languages in total.',
    langOther: 'Other',

    repoLead: 'Your main project',
    repoLine: '{n} {n|commit|commits}, {share} of your year.',
    fileLine: 'The file you could not leave alone: {file}, changed in {n} commits.',

    msgLead: 'How you describe your work',
    msgTypes: { feat: 'features', fix: 'fixes', refactor: 'refactors', docs: 'docs', test: 'tests', perf: 'performance', style: 'style', chore: 'chores', other: 'other' },
    msgAvg: 'Your messages averaged {n} characters.',
    msgShortest: 'Shortest message of the year:',
    msgWords: 'Words you used most',

    aiLead: 'Your AI pair programmers',
    aiCoauthored: '{n} commits co-authored by AI',
    aiUnit: '{n|commit|commits} with an AI co-author',
    aiShare: '{share} of your commits credit an AI co-author.',
    aiClaude: 'Claude Code',
    aiCodex: 'Codex',
    aiSessions: '{n} sessions',
    aiPrompts: '{n} prompts',
    aiTokens: '{n} tokens',
    aiDays: 'on {n} days',
    aiModel: 'mostly {model}',
    aiNone: 'No AI co-authors found in your commits this year.',

    personaLead: 'Your coding persona',
    badgesLead: 'Also earned',

    posterLead: 'Your year on one card',
    download: 'Download image',
    copy: 'Copy summary',
    copied: 'Copied',
    seeAll: 'See every number',
    replay: 'Watch again',
    shareText: 'My {year} in code: {commits} commits, {lines} lines changed, a {streak}-day streak. I am "{persona}". Made with code-rewind',

    overviewTitle: 'Every number',
    ovCommits: 'Commits',
    ovLines: 'Lines changed',
    ovActive: 'Active days',
    ovStreak: 'Longest streak',
    ovRepos: 'Repositories',
    ovFiles: 'Files touched',
    ovHours: 'Commits by hour',
    ovWeek: 'Commits by weekday',
    ovMonths: 'Commits by month',
    ovLangs: 'Languages',
    ovRepoList: 'Projects',
    ovFilesList: 'Most edited files',
    ovMessages: 'Commit messages',
    ovMoments: 'Moments',
    ovFirst: 'First commit',
    ovLast: 'Last commit',
    ovBiggest: 'Biggest commit',
    ovLatest: 'Latest night',
    ovAi: 'AI',
    footer: 'Generated on your machine by code-rewind {version}. Nothing was uploaded.',
    daysUnit: '{n|day|days}',
    linesShort: 'lines',
    commitsShort: '{n|commit|commits}',

    // Terminal
    tScanning: 'Looking for git repositories…',
    tReading: 'Reading history',
    tNoRepos: 'No git repositories found under {paths}.',
    tNoReposHint: 'Run code-rewind inside a repository, or point it at a folder that contains some: code-rewind ~/code',
    tNoIdentity: 'Could not tell which commits are yours: git has no user.email configured here.',
    tNoIdentityHint: 'Pick one with --author, or use --everyone for all authors. Most active authors here:',
    tNoCommits: 'No commits by {who} in {year} in {repos} {repos|repository|repositories}.',
    tNoCommitsAll: 'No commits in {year} in {repos} {repos|repository|repositories}.',
    tNoCommitsHint: 'Try another year with --year, more folders, or --author with another name or email.',
    tReport: 'Report',
    tOpened: 'opened in your browser',
    tSaved: 'saved',
    tPersona: 'Persona',
    tPeak: 'Peak hour',
    tTopLang: 'Top language',
    tBusiest: 'Busiest day',
    tAiCommits: 'AI co-authored commits',

    personas: {
      nightOwl: ['The Night Owl', 'Your best ideas showed up after dark.'],
      earlyBird: ['The Early Bird', 'You shipped before most people had coffee.'],
      weekendWarrior: ['The Weekend Warrior', 'Saturdays were for shipping.'],
      marathoner: ['The Marathoner', 'You kept up a streak most people only plan.'],
      dailyDriver: ['The Daily Driver', 'Code was part of almost every day.'],
      cleaner: ['The Cleaner', 'You deleted more than you wrote. The codebase thanks you.'],
      firefighter: ['The Firefighter', 'When something broke, you were there.'],
      polyglot: ['The Polyglot', 'No single language could hold you.'],
      architect: ['The Architect', 'Big commits for big ideas.'],
      sniper: ['The Sniper', 'Small, precise commits, one after another.'],
      aiPilot: ['The AI Pilot', 'You and your AI pair shipped this year together.'],
      novelist: ['The Novelist', 'Your commit messages tell whole stories.'],
      emojiArtist: ['The Emoji Artist', 'Why write words when ✨ will do?'],
      builder: ['The Steady Builder', 'Commit by commit, you built something.'],
    },
  },

  zh: {
    locale: 'zh-CN',
    title: '{year} 代码回放',
    titleFor: '{who} 的 {year} 代码回放',
    team: '团队',
    play: '开始播放',
    skip: '直接看总结',
    next: '下一页',
    prev: '上一页',
    close: '关闭',
    tapHint: '点击或按 → 继续',
    intro: '把你今年的每一次提交重新播放一遍。全部在你的电脑上统计，不上传任何数据。',
    demoIntro: 'Ada 和她的这一年都是虚构的。在终端运行 npx code-rewind，看看你自己的。',
    demoFoot: '本页是虚构数据。想看你自己的一年，请运行',
    switchLang: 'English',

    commitsLead: '今年你一共提交了',
    commitsLeadTeam: '今年团队一共提交了',
    commitsUnit: '次',
    commitsAcross: '分布在 {repos} 个仓库，{total} 天里有 {days} 天在写代码。',
    commitsAcrossOne: '集中在 1 个仓库，{total} 天里有 {days} 天在写代码。',

    linesLead: '你改动了',
    linesUnit: '行代码',
    linesAdded: '新增',
    linesDeleted: '删除',
    linesNet: '净变化 {net} 行。',
    linesCleaner: '删的比写的还多，这需要自律。',
    linesGrower: '每删掉 1 行，你就写下 {ratio} 行新代码。',
    linesFiles: '一路上动过 {files} 个文件。',

    calendarLead: '你的一年，一天一个点',
    calendarBusiest: '最忙的一天是 {date}，提交了 {n} 次。',
    calendarLegendLess: '少',
    calendarLegendMore: '多',

    streakLead: '最长连续提交',
    streakUnit: '天',
    streakRange: '{start} 至 {end}',
    breakLine: '最长一次休息了 {n} 天（{start} 至 {end}），希望你去了个好地方。',
    noBreak: '两次提交之间，你从没休息超过一天。',

    clockLead: '你的高峰时段',
    clockLine: '大部分提交都发生在 {hour} 前后。',
    chrono_night: '你是深夜效率型选手。',
    chrono_morning: '你是上午效率型选手。',
    chrono_afternoon: '你是下午效率型选手。',
    chrono_evening: '你是傍晚效率型选手。',
    latestNight: '最晚的一次：{date} {time}，你提交了',

    weekLead: '你最常提交的日子',
    weekendLine: '{share} 的提交发生在周末。',
    weekdays: ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'],
    weekdaysShort: ['日', '一', '二', '三', '四', '五', '六'],
    months: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],

    langLead: '你写得最多的是',
    langLine: '占你改动行数的 {share}，全年共用了 {n} 种语言。',
    langOther: '其他',

    repoLead: '你的主力项目',
    repoLine: '{n} 次提交，占全年的 {share}。',
    fileLine: '你最放不下的文件：{file}，改了 {n} 次。',

    msgLead: '你怎么描述自己的工作',
    msgTypes: { feat: '新功能', fix: '修复', refactor: '重构', docs: '文档', test: '测试', perf: '性能', style: '格式', chore: '杂项', other: '其他' },
    msgAvg: '提交信息平均 {n} 个字符。',
    msgShortest: '全年最短的一条提交信息：',
    msgWords: '你最常用的词',

    aiLead: '你的 AI 搭档',
    aiCoauthored: '{n} 次提交有 AI 共同署名',
    aiUnit: '次提交有 AI 合著',
    aiShare: '{share} 的提交署上了 AI 合著者。',
    aiClaude: 'Claude Code',
    aiCodex: 'Codex',
    aiSessions: '{n} 个会话',
    aiPrompts: '{n} 条指令',
    aiTokens: '{n} tokens',
    aiDays: '共 {n} 天',
    aiModel: '主要用 {model}',
    aiNone: '今年的提交里没有发现 AI 合著者。',

    personaLead: '你的编程人格',
    badgesLead: '你还获得了',

    posterLead: '一张卡片看完你的一年',
    download: '下载图片',
    copy: '复制总结',
    copied: '已复制',
    seeAll: '查看全部数据',
    replay: '再看一遍',
    shareText: '我的 {year} 代码年报：{commits} 次提交，改动 {lines} 行，最长连续 {streak} 天。我是「{persona}」。由 code-rewind 生成',

    overviewTitle: '全部数据',
    ovCommits: '提交',
    ovLines: '改动行数',
    ovActive: '活跃天数',
    ovStreak: '最长连续',
    ovRepos: '仓库',
    ovFiles: '改动文件',
    ovHours: '按小时分布',
    ovWeek: '按星期分布',
    ovMonths: '按月份分布',
    ovLangs: '语言',
    ovRepoList: '项目',
    ovFilesList: '改得最多的文件',
    ovMessages: '提交信息',
    ovMoments: '时刻',
    ovFirst: '第一次提交',
    ovLast: '最后一次提交',
    ovBiggest: '最大的一次提交',
    ovLatest: '最晚的一次',
    ovAi: 'AI',
    footer: '由 code-rewind {version} 在你的电脑上生成，没有上传任何数据。',
    daysUnit: '天',
    linesShort: '行',
    commitsShort: '次提交',

    tScanning: '正在查找 git 仓库…',
    tReading: '正在读取提交历史',
    tNoRepos: '在 {paths} 下没有找到 git 仓库。',
    tNoReposHint: '请在仓库里运行 code-rewind，或者指定一个包含仓库的文件夹：code-rewind ~/code',
    tNoIdentity: '无法判断哪些提交是你的：这里的 git 没有配置 user.email。',
    tNoIdentityHint: '用 --author 指定作者，或用 --everyone 统计所有人。这里最活跃的作者：',
    tNoCommits: '{year} 年在 {repos} 个仓库里没有找到 {who} 的提交。',
    tNoCommitsAll: '{year} 年在 {repos} 个仓库里没有找到任何提交。',
    tNoCommitsHint: '可以用 --year 换一年、加更多文件夹，或用 --author 换个名字或邮箱。',
    tReport: '报告',
    tOpened: '已在浏览器中打开',
    tSaved: '已保存',
    tPersona: '编程人格',
    tPeak: '高峰时段',
    tTopLang: '主力语言',
    tBusiest: '最忙的一天',
    tAiCommits: 'AI 合著提交',

    personas: {
      nightOwl: ['夜猫子', '灵感总在天黑以后到来。'],
      earlyBird: ['早起的鸟儿', '别人还没喝上咖啡，你已经提交了代码。'],
      weekendWarrior: ['周末战士', '周末也没闲着。'],
      marathoner: ['马拉松选手', '别人只是计划连续打卡，你真的做到了。'],
      dailyDriver: ['日更选手', '写代码几乎是你每天的日常。'],
      cleaner: ['代码清洁工', '删的比写的多，代码库感谢你。'],
      firefighter: ['救火队员', '哪里出问题，哪里就有你。'],
      polyglot: ['多语言玩家', '一种语言可装不下你。'],
      architect: ['建筑师', '大提交，装着大想法。'],
      sniper: ['狙击手', '小而精准的提交，一个接一个。'],
      aiPilot: ['AI 驾驶员', '今年的代码，有你也有你的 AI 搭档。'],
      novelist: ['小说家', '你的提交信息能写成小说。'],
      emojiArtist: ['表情包艺术家', '能用 ✨ 表达的，何必写字。'],
      builder: ['稳健建造者', '一次次提交，你搭起了自己的东西。'],
    },
  },
}

/** @typedef {keyof typeof STRINGS} Lang */

/**
 * Pick a language from the environment (LANG, LC_ALL) when none is given.
 * @param {string | undefined} wanted
 * @returns {Lang}
 */
export function resolveLang(wanted) {
  if (wanted === 'zh' || wanted === 'en') return wanted
  if (wanted?.toLowerCase().startsWith('zh')) return 'zh'
  const env = process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || Intl.DateTimeFormat().resolvedOptions().locale || ''
  return env.toLowerCase().startsWith('zh') ? 'zh' : 'en'
}

/**
 * @param {string} template
 * @param {Record<string, string | number>} vars
 */
export function fill(template, vars) {
  return template
    .replace(/\{(\w+)\|([^|}]*)\|([^}]*)\}/g, (m, k, one, other) => (k in vars ? (isOne(vars[k]) ? one : other) : m))
    .replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))
}

/** "1", 1 and "1" with grouping all count as one. @param {string | number} v */
function isOne(v) {
  return Number(String(v).replace(/[^\d.]/g, '')) === 1
}
