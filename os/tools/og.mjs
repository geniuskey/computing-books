// Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.
// 1200×630 공유 이미지 og.png를 만든다. 간트 차트는 js/os.js의 OS.schedule로 실제 계산한 결과다.
// 사용: node os/tools/og.mjs   (Playwright 필요: 이 저장소 또는 ../book 에 설치된 것을 쓴다)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let playwright;
for (const name of [process.env.PW_PATH, 'playwright', join(root, '../../book/node_modules/playwright')].filter(Boolean)) { try { playwright = require(name); break; } catch (e) {} }
if (!playwright) throw new Error('playwright not found');
const OS = require('../scripts/lib/os.cjs');

// 같은 네 작업을 선착순(FCFS)과 라운드 로빈(타임 슬라이스 2)으로 배치한다
const jobs = [{ id: 'A', arrive: 0, burst: 9 }, { id: 'B', arrive: 1, burst: 3 }, { id: 'C', arrive: 2, burst: 5 }, { id: 'D', arrive: 3, burst: 2 }];
const color = { A: '#e2692a', B: '#4a86ee', C: '#1f9c7c', D: '#c05fdc' };
const W = 540, unit = W / 19, rows = [['FCFS', OS.schedule(jobs, 'fcfs')], ['RR · q=2', OS.schedule(jobs, 'rr', { quantum: 2 })]];
const gantt = rows.map(([label, res], r) => {
  const y = 40 + r * 150;
  const bars = res.timeline.filter((s) => s.id).map((s) => `<rect x="${(s.start * unit + 1).toFixed(1)}" y="${y}" width="${((s.end - s.start) * unit - 2).toFixed(1)}" height="64" rx="6" fill="${color[s.id]}"/><text x="${((s.start + s.end) / 2 * unit).toFixed(1)}" y="${y + 41}" text-anchor="middle" font-size="22" font-weight="800" fill="#fff">${s.end - s.start >= 1 ? s.id : ''}</text>`).join('');
  return `<text x="0" y="${y - 12}" font-size="19" font-weight="700" fill="#f3ebe4">${label}</text><text x="${W}" y="${y - 12}" text-anchor="end" font-size="17" fill="#c9b8a8">평균 응답 ${res.avg.response.toFixed(2)} · 평균 반환 ${res.avg.turnaround.toFixed(2)}</text>${bars}`;
}).join('');
const ticks = [0, 5, 10, 15, 19].map((t) => `<text x="${(t * unit).toFixed(1)}" y="296" text-anchor="middle" font-size="15" fill="#a8968a" font-family="ui-monospace,Menlo,monospace">${t}</text>`).join('');

const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
  @import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
  html,body{margin:0;width:1200px;height:630px;overflow:hidden}
  body{position:relative;color:#f6eee7;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo",sans-serif;word-break:keep-all;background:radial-gradient(ellipse 70% 90% at 80% 45%,#4a2412 0%,transparent 70%),linear-gradient(160deg,#1f140d,#110d0a)}
  .l{position:absolute;left:64px;top:66px;width:500px}.b{display:flex;align-items:center;gap:16px;font-size:31px;font-weight:800}.b svg{width:52px;height:52px}
  .e{margin-top:54px;color:#fb923c;font:600 14px ui-monospace,Menlo,monospace;letter-spacing:.18em}h1{margin:16px 0 0;font-size:56px;line-height:1.22;letter-spacing:-.04em}h1 span{color:#22d3ee}
  p{margin:24px 0 0;color:#cbbcae;font-size:21px;line-height:1.6}.u{position:absolute;left:64px;bottom:56px;color:#fb923c;font:600 17px ui-monospace,Menlo,monospace}
  .r{position:absolute;right:64px;top:140px;width:${W}px}.r svg{display:block;overflow:visible;font-family:inherit}.c{margin-top:18px;text-align:center;color:#cbbcae;font-size:17px}
</style></head><body>
  <div class="l"><div class="b">${readFileSync(join(root, 'favicon.svg'), 'utf8')}<span>OSBook</span></div>
    <div class="e">INTERACTIVE OPERATING SYSTEMS</div><h1>프로그램 여럿이<br><span>컴퓨터 한 대를</span><br>나눠 쓰는 법</h1>
    <p>스케줄러와 락, 페이지 교체와 저널링을<br>한 단계씩 돌려 보며 배우는 운영체제</p></div>
  <div class="u">computing.euiyun.com/os</div>
  <div class="r"><svg width="${W}" height="300" viewBox="0 0 ${W} 300">${gantt}<path d="M0 272H${W}" stroke="#7d6a5d" stroke-width="2"/>${ticks}</svg>
    <div class="c">같은 네 작업을 두 스케줄러로 배치한 간트 차트</div></div>
</body></html>`;
const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(root, 'og.png') });
await browser.close();
console.log('os/og.png');
