// Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.
// 1200×630 공유 이미지 og.png를 만든다. 오른쪽 트리는 js/db.js의 DB.bptree에 키 1~30을 무작위 순서로 실제로 넣은 결과이고,
// 아래 숫자는 13장의 예(주문 1,000쪽·회원 500쪽, 버퍼 102쪽)를 DB.cost.join으로 계산한 페이지 I/O다.
// 사용: node database/tools/og.mjs   (Playwright 필요: 이 저장소 또는 ../book 에 설치된 것을 쓴다)
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
let playwright;
for (const name of [process.env.PW_PATH, 'playwright', join(root, '../../book/node_modules/playwright')].filter(Boolean)) { try { playwright = require(name); break; } catch (e) {} }
if (!playwright) throw new Error('playwright not found');
const DB = require('../scripts/lib/db.cjs');

const t = DB.bptree({ maxKeys: 3 }), keys = DB.rng(7).shuffle(DB.range(30, (i) => i + 1));
keys.forEach((k) => t.insert(k, k));
const snap = t.snapshot(), last = keys[keys.length - 1];
const levels = []; const walk = (n, d) => { (levels[d] = levels[d] || []).push(n); (n.children || []).forEach((c) => walk(c, d + 1)); }; walk(snap, 0);
const W = 560, H = 250, kw = 15, pos = new Map(), leaves = levels[levels.length - 1], lw = W / leaves.length, gap = H / Math.max(1, levels.length - 1) - 8;
const bwOf = (n) => n.keys.length * kw + 6, tot = leaves.reduce((a, n) => a + bwOf(n), 0) + 6 * (leaves.length - 1);
let cx = (W - tot) / 2; leaves.forEach((n) => { pos.set(n.id, { x: cx + bwOf(n) / 2, y: 14 + gap * (levels.length - 1) }); cx += bwOf(n) + 6; });
for (let d = levels.length - 2; d >= 0; d--) levels[d].forEach((n) => { const xs = n.children.map((c) => pos.get(c.id).x); pos.set(n.id, { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: 14 + gap * d }); });
let svg = '';
levels.forEach((lv) => lv.forEach((n) => (n.children || []).forEach((c) => { const a = pos.get(n.id), b = pos.get(c.id); svg += `<path d="M${a.x} ${a.y + 11}L${b.x} ${b.y - 11}" stroke="rgba(255,255,255,.28)"/>`; })));
levels.forEach((lv) => lv.forEach((n) => {
  const p = pos.get(n.id), bw = n.keys.length * kw + 6, hot = n.leaf && n.keys.includes(last);
  svg += `<rect x="${p.x - bw / 2}" y="${p.y - 11}" width="${bw}" height="22" rx="5" fill="${hot ? '#3bc9db' : n.leaf ? 'rgba(255,255,255,.08)' : 'rgba(177,151,252,.22)'}" stroke="${hot ? '#3bc9db' : 'rgba(255,255,255,.3)'}"/>`;
  n.keys.forEach((k, i) => { svg += `<text x="${p.x - bw / 2 + 3 + kw * (i + 0.5)}" y="${p.y + 4.5}" text-anchor="middle" font-size="11" font-family="ui-monospace,Menlo,monospace" fill="${hot ? '#04252b' : '#eef0fa'}">${k}</text>`; });
}));
const P = { M: 1000, N: 500, pR: 100, pS: 80, B: 102 };
const rows = [['단순 중첩 루프', DB.cost.join('snl', P).io], ['블록 중첩 루프', DB.cost.join('bnl', P).io], ['해시 조인', DB.cost.join('hash', P).io]];
const stat = rows.map(([k, v]) => `<div><span>${k}</span><b>${v.toLocaleString('ko-KR')}</b></div>`).join('');

const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
  @import url("https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css");
  html,body{margin:0;width:1200px;height:630px;overflow:hidden}
  body{position:relative;color:#eef0fa;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo",sans-serif;word-break:keep-all;background:radial-gradient(ellipse 70% 90% at 80% 45%,#0b3a44 0%,transparent 70%),linear-gradient(160deg,#141827,#0b0e17)}
  .l{position:absolute;left:64px;top:66px;width:500px}.b{display:flex;align-items:center;gap:16px;font-size:31px;font-weight:800}.b svg{width:52px;height:52px}
  .e{margin-top:54px;color:#3bc9db;font:600 14px ui-monospace,Menlo,monospace;letter-spacing:.18em}h1{margin:16px 0 0;font-size:56px;line-height:1.22;letter-spacing:-.04em}h1 span{color:#b197fc}
  p{margin:24px 0 0;color:#c3c8dc;font-size:21px;line-height:1.6}.u{position:absolute;left:64px;bottom:56px;color:#3bc9db;font:600 17px ui-monospace,Menlo,monospace}
  .r{position:absolute;right:56px;top:84px;width:${W}px}.r svg{display:block;overflow:visible}.c{margin-top:14px;text-align:center;color:#c3c8dc;font-size:16px}
  .s{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:22px}.s div{border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:10px 14px;background:rgba(255,255,255,.04)}
  .s span{display:block;color:#aab0c8;font-size:15px}.s b{font:700 22px ui-monospace,Menlo,monospace;color:#fff}
</style></head><body>
  <div class="l"><div class="b">${readFileSync(join(root, 'favicon.svg'), 'utf8')}<span>DatabaseBook</span></div>
    <div class="e">INTERACTIVE DATABASES</div><h1>외우지 말고<br><span>직접 돌리고 엇갈려 보는</span><br>데이터베이스</h1>
    <p>SQL과 인덱스, 쿼리 최적화, 트랜잭션과 회복을<br>브라우저에서 돌려 보며 배우는 데이터베이스</p></div>
  <div class="u">computing.euiyun.com/database</div>
  <div class="r"><svg width="${W}" height="${H + 20}" viewBox="0 0 ${W} ${H + 20}">${svg}</svg><div class="c">키 30개를 넣은 B+트리(노드당 키 최대 3개, 높이 ${t.height()})</div>
    <div class="s">${stat}</div><div class="c">주문 1,000쪽과 회원 500쪽을 잇는 페이지 I/O(버퍼 102쪽)</div></div>
</body></html>`;
const browser = await playwright.chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(root, 'og.png') });
await browser.close();
console.log('database/og.png');
