// Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.
// 1200×630 공유 이미지 og.png를 만든다. 히스토그램은 js/stats.js로 실제 계산한 표본평균 2,000개다.
// 사용: node stat/tools/og.mjs   (Playwright 필요: 이 저장소 또는 ../book 에 설치된 것을 쓴다)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let playwright;
for (const name of [process.env.PW_PATH, 'playwright', join(root, '../../book/node_modules/playwright')].filter(Boolean)) { try { playwright = require(name); break; } catch (e) {} }
if (!playwright) throw new Error('playwright not found');
const S = require('../scripts/lib/stats.cjs');

// 지수분포(평균 1)에서 30개씩 뽑은 평균
const r = S.rng(30), means = S.range(2000, () => S.mean(S.range(30, () => r.exp(1))));
const W = 520, H = 350, X = (v) => ((v - 0.35) / 1.4) * W, hist = S.histogram(means, { min: 0.35, max: 1.75, bins: 28 }), top = 2.45, Y = (d) => H - (d / top) * H;
const bars = hist.map((b) => `<rect x="${(X(b.x0) + 1.5).toFixed(1)}" y="${Y(b.density).toFixed(1)}" width="${(X(b.x1) - X(b.x0) - 3).toFixed(1)}" height="${(H - Y(b.density)).toFixed(1)}" rx="3" fill="#c05fdc" opacity=".85"/>`).join('');
const curve = S.linspace(0.35, 1.75, 120).map((v, i) => `${i ? 'L' : 'M'}${X(v).toFixed(1)},${Y(S.norm.pdf(v, 1, 1 / Math.sqrt(30))).toFixed(1)}`).join('');

const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
  @import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
  html,body{margin:0;width:1200px;height:630px;overflow:hidden}
  body{position:relative;color:#f1e9f7;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo",sans-serif;word-break:keep-all;background:radial-gradient(ellipse 70% 90% at 80% 45%,#3b1a49 0%,transparent 70%),linear-gradient(160deg,#1b1025,#0f0b15)}
  .l{position:absolute;left:64px;top:66px;width:500px}.b{display:flex;align-items:center;gap:16px;font-size:31px;font-weight:800}.b svg{width:52px;height:52px}
  .e{margin-top:54px;color:#e08bf7;font:600 14px ui-monospace,Menlo,monospace;letter-spacing:.18em}h1{margin:16px 0 0;font-size:56px;line-height:1.22;letter-spacing:-.04em}h1 span{color:#4fd1ab}
  p{margin:24px 0 0;color:#c3b5d0;font-size:21px;line-height:1.6}.u{position:absolute;left:64px;bottom:56px;color:#e08bf7;font:600 17px ui-monospace,Menlo,monospace}
  .r{position:absolute;right:64px;top:112px;width:${W}px}.r svg{display:block;overflow:visible}.c{margin-top:16px;text-align:center;color:#c3b5d0;font-size:17px}
</style></head><body>
  <div class="l"><div class="b">${readFileSync(join(root, 'favicon.svg'), 'utf8')}<span>StatBook</span></div>
    <div class="e">INTERACTIVE STATISTICS</div><h1>평균의 함정부터<br><span>A/B 테스트까지</span></h1>
    <p>표본을 다시 뽑고, 점을 끌고, 실험을 엿보며<br>배우는 통계와 데이터 분석</p></div>
  <div class="u">computing.euiyun.com/stat</div>
  <div class="r"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${bars}<path d="${curve}" fill="none" stroke="#4fd1ab" stroke-width="4"/><path d="M0 ${H}H${W}" stroke="#8d7d9b" stroke-width="2"/></svg>
    <div class="c">치우친 모집단에서 30개씩 뽑은 평균 2,000개</div></div>
</body></html>`;
const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(root, 'og.png') });
await browser.close();
console.log('stat/og.png');
