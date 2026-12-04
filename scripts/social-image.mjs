// Render docs/social.png (1280x640): the link preview for the live demo
// and the image to upload as the GitHub repository's social preview.
//   node scripts/social-image.mjs   (run docs-images.mjs first: it uses docs/poster-en.jpg)
// Dev-only: not part of the published package.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const chrome = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const poster = pathToFileURL(join(root, 'docs', 'poster-en.jpg')).href
const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
:root { --paper:#eceff3; --blue:#2a46e8; --ink:#1b2a8f; --pink:#ff3d9a; --muted:#5b6492;
  --display:"Avenir Next Condensed","Arial Narrow",sans-serif; --text:"Avenir Next","Helvetica Neue",sans-serif }
html,body { margin:0; width:1280px; height:640px; overflow:hidden; background:var(--paper); }
body { position:relative; font-family:var(--text); color:var(--ink); }
.copy { position:absolute; left:84px; top:0; bottom:0; width:700px; display:flex; flex-direction:column; justify-content:center; align-items:flex-start; }
.name { font:700 30px var(--text); color:var(--muted); letter-spacing:.01em; }
h1 { margin:26px 0 0; font:800 86px/0.98 var(--display); font-stretch:condensed; white-space:nowrap; color:var(--blue);
  text-shadow: 6px 5px 0 var(--pink); }
p { margin:26px 0 0; font:500 30px/1.35 var(--text); max-width:600px; }
.cmd { margin-top:40px; padding:16px 34px; border-radius:40px; background:var(--blue);
  color:var(--paper); font:700 36px ui-monospace,Menlo,monospace; box-shadow: 8px 8px 0 var(--pink); }
.poster { position:absolute; right:86px; top:58px; width:420px; transform:rotate(3deg);
  box-shadow: 14px 14px 0 var(--blue); }
</style></head><body>
<div class="copy"><div class="name">code-rewind</div><h1>Your year in code,<br>rewound.</h1>
<p>Your git history as a year in review and a poster to share. Runs on your machine.</p>
<div class="cmd">npx code-rewind</div></div>
<img class="poster" src="${poster}">
</body></html>`
const work = mkdtempSync(join(tmpdir(), 'code-rewind-social-'))
const page = join(work, 'social.html')
writeFileSync(page, html)
execFileSync(chrome, ['--headless=new', '--hide-scrollbars', '--allow-file-access-from-files', '--virtual-time-budget=3000', '--window-size=1280,640',
  `--screenshot=${join(root, 'docs', 'social.png')}`, pathToFileURL(page).href], { stdio: 'ignore' })
console.log('wrote docs/social.png')
