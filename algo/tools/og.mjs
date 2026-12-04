// Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.
// 1200×630 공유 이미지 og.png를 만든다. 막대는 js/algo.js의 AL.sortTrace로 퀵 정렬을 실제로 실행하다 멈춘 상태이고,
// 아래 숫자는 같은 무작위 순열 1,000개를 세 정렬로 정렬할 때 센 비교 횟수다.
// 사용: node algo/tools/og.mjs   (Playwright 필요: 이 저장소 또는 ../book 에 설치된 것을 쓴다)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let playwright;
for (const name of [process.env.PW_PATH, 'playwright', join(root, '../../book/node_modules/playwright')].filter(Boolean)) { try { playwright = require(name); break; } catch (e) {} }
if (!playwright) throw new Error('playwright not found');
const AL = require('../scripts/lib/algo.cjs');

const N = 40, a = AL.makeArray(N, 'perm', 7), t = AL.sortTrace(a, 'quick', { pivot: 'median3' });
const st = AL.replay(a, t.ops, Math.round(t.ops.length * 0.55)), hot = st.last && st.last[0] !== 'd' ? [st.last[1], st.last[2]] : [];
const W = 540, bw = W / N, H = 250;
const bars = st.a.map((v, i) => {
  const h = (v / N) * H, fill = st.sorted.has(i) ? '#a5b4fc' : hot.includes(i) ? '#ffd08a' : i === st.pivot ? '#fb7185' : 'rgba(255,255,255,.34)';
  return `<rect x="${(i * bw + 1.5).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw - 3).toFixed(1)}" height="${h.toFixed(1)}" rx="2.5" fill="${fill}"/>`;
}).join('');
const big = AL.makeArray(1000, 'perm', 1), cmp = (algo, o) => AL.sortTrace(big, algo, Object.assign({ record: false }, o)).cmp;
const rows = [['삽입 정렬', cmp('insertion')], ['병합 정렬', cmp('merge')], ['퀵 정렬', cmp('quick', { pivot: 'median3' })]];
const stat = rows.map(([k, v]) => `<div><span>${k}</span><b>${v.toLocaleString('ko-KR')}</b></div>`).join('');

const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
  @import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
  html,body{margin:0;width:1200px;height:630px;overflow:hidden}
  body{position:relative;color:#eef0fa;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo",sans-serif;word-break:keep-all;background:radial-gradient(ellipse 70% 90% at 80% 45%,#3a1430 0%,transparent 70%),linear-gradient(160deg,#141827,#0b0e17)}
  .l{position:absolute;left:64px;top:66px;width:500px}.b{display:flex;align-items:center;gap:16px;font-size:31px;font-weight:800}.b svg{width:52px;height:52px}
  .e{margin-top:54px;color:#fb7185;font:600 14px ui-monospace,Menlo,monospace;letter-spacing:.18em}h1{margin:16px 0 0;font-size:56px;line-height:1.22;letter-spacing:-.04em}h1 span{color:#a5b4fc}
  p{margin:24px 0 0;color:#c3c8dc;font-size:21px;line-height:1.6}.u{position:absolute;left:64px;bottom:56px;color:#fb7185;font:600 17px ui-monospace,Menlo,monospace}
  .r{position:absolute;right:64px;top:96px;width:${W}px}.r svg{display:block;overflow:visible}.c{margin-top:14px;text-align:center;color:#c3c8dc;font-size:16px}
  .s{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:22px}.s div{border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:10px 14px;background:rgba(255,255,255,.04)}
  .s span{display:block;color:#aab0c8;font-size:15px}.s b{font:700 24px ui-monospace,Menlo,monospace;color:#fff}
</style></head><body>
  <div class="l"><div class="b">${readFileSync(join(root, 'favicon.svg'), 'utf8')}<span>AlgoBook</span></div>
    <div class="e">INTERACTIVE ALGORITHMS</div><h1>외우지 말고<br><span>한 단계씩 돌려 보는</span><br>알고리즘</h1>
    <p>정렬과 해시, 그래프와 최단 경로, 동적 계획법을<br>직접 돌리고 풀어 보며 배우는 알고리즘</p></div>
  <div class="u">computing.euiyun.com/algo</div>
  <div class="r"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${bars}</svg><div class="c">퀵 정렬이 배열을 나누는 도중의 모습</div>
    <div class="s">${stat}</div><div class="c">무작위 순열 1,000개를 정렬할 때 센 비교 횟수</div></div>
</body></html>`;
const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(root, 'og.png') });
await browser.close();
console.log('algo/og.png');
