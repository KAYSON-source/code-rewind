import {computeStats} from './stats.js'
import {demoCommits,demoAi} from './demo.js'
import {commitFromSearch,displayNames} from './github.js'
import {STRINGS} from './i18n.js'
import './video.js'
const $=id=>document.getElementById(id)
const labels={
 zh:['首页','回放你的 GitHub 这一年','GitHub 用户名','年份','生成回放','查看演示','仅统计公开仓库默认分支的提交。无需登录。','正在读取公开提交','请检查 GitHub 用户名。','这一年没有找到公开提交，请换个年份。','GitHub 请求额度已用完，请稍后重试。','暂时无法连接 GitHub，请重试。','公开提交回放。网页版不含文件、行数和本地 AI 日志。','这是 Ada 的虚构年报。回到首页，输入 GitHub 用户名就能生成你的回放。','仅获取到部分提交，以下为不完整统计。'],
 en:["Home", "Your year on GitHub", "GitHub username", "Year", "See my year", "View demo", "Only public commits on default branches count. No sign-in needed.", "Loading commits", "Check your GitHub username.", "No public commits found. Try a different year.", "Too many requests to GitHub. Try again in a few minutes.", "Couldn’t reach GitHub. Try again.", "This report uses public commits only. It excludes file counts, line counts, and local AI logs.", "Ada’s stats are fictional. Enter your GitHub username on the home page to see yours.", "Some commits are missing."],
 ko:["홈", "GitHub에서 보낸 나의 한 해", "GitHub 사용자 이름", "연도", "내 기록 보기", "예시 보기", "기본 브랜치의 공개 커밋만 집계해요. 로그인은 필요 없어요.", "커밋을 불러오는 중", "GitHub 사용자 이름을 확인해 주세요.", "공개 커밋이 없어요. 다른 연도를 선택해 보세요.", "GitHub 요청 한도를 초과했어요. 잠시 후 다시 시도해 주세요.", "GitHub에 연결할 수 없어요. 다시 시도해 주세요.", "공개 커밋만 집계했어요. 변경한 파일 수와 줄 수, 로컬 AI 사용 기록은 제외했어요.", "Ada의 기록은 예시예요. 내 기록이 궁금하다면 홈에서 GitHub 사용자 이름을 입력해 보세요.", "일부 커밋이 빠져 있어요."],
}
let lang=navigator.language.slice(0,2), L, busy=false
try {
 const saved=sessionStorage.getItem('rewindLang')
 if(Object.hasOwn(labels,saved))lang=saved
}catch{}
if(!labels[lang])lang='en'
for(let y=new Date().getFullYear();y>=2008;y--)$('year').add(new Option(y,y))
for(let i=0;i<19*11;i++){
 const x=i%19,y=Math.floor(i/19),dot=document.createElement('i')
 dot.className=x===9||8-x%10> (5-Math.abs(y-5))*1.7?'off':x>9?'pink':''
 $('mark').append(dot)
}
function translate(key){
 try{sessionStorage.setItem('rewindLang',key)}catch{}
 $('login').required=key==='zh'
 lang=key;L=labels[key];document.documentElement.lang=key
 $('subtitle').textContent=L[1]
 $('login').placeholder=L[2];$('login').ariaLabel=L[2];$('year').ariaLabel=L[3]
 $('go').textContent=L[4];$('demo').textContent=L[5];$('status').textContent=L[6]
 const nav=document.querySelector('#start nav');nav.replaceChildren()
 for(const k of Object.keys(labels))if(k!==key){
  const b=document.createElement('button'); b.className='link';b.textContent=STRINGS[k].langName;b.onclick=()=>translate(k);nav.append(b)
 }
}
translate(lang)
async function collect(who,year){
 const unique=new Map()
 let total=0,seen=0,partial=false
 const q=encodeURIComponent('author:'+who+' author-date:'+year+'-01-01..'+year+'-12-31 is:public')
 for(let page=1;page<=10;page++){
  $('status').textContent=L[7]+' … '+(seen?seen+' / '+total:'')
  try{
   const response=await fetch('https://api.github.com/search/commits?q='+q+'&sort=author-date&order=asc&per_page=100&page='+page,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)})
   if(!response.ok)throw [403,429].includes(response.status)?10:response.status===422?8:11
   const data=await response.json()
   total=data.total_count;seen+=data.items.length;partial ||= data.incomplete_results
   for(const item of data.items){
    if(!item.repository?.full_name||item.repository.private||item.parents?.length>1)continue
    const c=commitFromSearch(item,item.repository.full_name)
    if(c&&c.day.startsWith(year+'-'))unique.set(c.hash,c)
   }
   if(seen>=total||!data.items.length)break
  }catch(err){if(!unique.size)throw err;partial=true;break}
 }
 if(!unique.size)throw partial?11:9
 const commits=[...unique.values()].sort((a,b)=>a.ts-b.ts)
 const names=displayNames([...new Set(commits.map(c=>c.repo))])
 for(const c of commits)c.repo=names.get(c.repo)
 return {commits,partial:partial||seen<total}
}
async function run(demo){
 if(busy)return
 const who=demo?'Ada':$('login').value.trim().replace(/^@/,'')
 if(!/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(who)){ $('status').textContent=L[8];return }
 busy=true
 const year=Number($('year').value)
 const lock=value=>document.querySelectorAll('#start button,input,select').forEach(el=>el.disabled=value)
 lock(true)
 try{
  const {commits,partial}=demo?{commits:demoCommits(year)}:await collect(who,year)
  const stats=computeStats(commits,{year,who,mode:'me',repoCount:new Set(commits.map(c=>c.repo)).size,ai:demo?demoAi():undefined})
  stats.web=!demo
  for(const [k,l] of Object.entries(labels)){
   const t=STRINGS[k]
   t.home=l[0];t.demoIntro=l[13];t.intro=(partial?l[14]+' ':'')+l[12];t.footer='code-rewind {version}'
   if(!demo){
    const summary={
     en:'My {year} on GitHub\n{commits} {commits|commit|commits} · Longest streak: {streak} {streak|day|days}\n{persona} · code-rewind',
     ko:'나의 {year}년 GitHub 결산\n커밋 {commits}개 · 최장 {streak}일 연속 커밋\n{persona} · code-rewind',
     zh:t.shareText.replace('改动 {lines} 行，','')
    }
    t.shareText=(partial?l[14]+' ':'')+summary[k]
   }
  }
  document.querySelector('.home').textContent=L[0]
  window.REWIND={stats,strings:STRINGS,lang,version:'0.4.0',demo}
  await import('./report.js')
  $('start').hidden=true
 }catch(e){console.error(e);$('status').textContent=L[e]||L[11];busy=false;lock(false)}
}
$('demo').onclick=()=>run(true)
document.querySelector('form').onsubmit=e=>{e.preventDefault();run(false)}
