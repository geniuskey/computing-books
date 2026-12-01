/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 책 홈 ‘직감과 어긋나는 숫자들’과 시뮬레이터·그림 개수를 확인한다. */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const S = require("./lib/stats.cjs");
const root = path.resolve(__dirname, "..");
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const has = (s, label) => assert(home.includes(s), `홈에 "${s}"가 없다 (${label})`);
has(`<b>${(S.norm.cdf(Math.sqrt(2 * Math.log(28 / 22)) / 2) * 100).toFixed(1)}%</b>`, "평균보다 작은 주문");
has(`<b>${((0.001 * 0.99 / (0.001 * 0.99 + 0.999 * 0.01)) * 100).toFixed(1)}%</b>`, "양성예측도");
has(`<b>±${(S.norm.inv(0.975) * Math.sqrt(0.25 / 1000) * 100).toFixed(1)}%p</b>`, "오차한계");
has(`<b>${((1 - 0.95 ** 20) * 100).toFixed(0)}%</b>`, "다중 비교");
has(`<b>${S.nProps(0.04, 0.044).toLocaleString("en-US")}명</b>`, "표본 크기");
{
  // 같은 간격으로 14번 확인: 정규 확률보행으로 모사
  const r = S.rng(14), z = S.norm.inv(0.975), B = 60000; let hit = 0;
  for (let b = 0; b < B; b++) { let s = 0; for (let k = 1; k <= 14; k++) { s += r.n(); if (Math.abs(s) > z * Math.sqrt(k)) { hit++; break; } } }
  has(`<b>약 ${Math.round((hit / B) * 100)}%</b>`, "엿보기");
}
let sims = 0, figs = 0;
fs.readdirSync(path.join(root, "chapters")).forEach((f) => { const h = fs.readFileSync(path.join(root, "chapters", f), "utf8"); sims += h.split('class="sim"').length - 1; figs += h.split('<figure class="diagram"').length - 1; });
has(`<span>${sims}개 시뮬레이터</span>`, "시뮬레이터 수"); has(`<span>개념 그림 ${figs}개</span>`, "그림 수");
// 용어집 쪽의 설명에 적은 개수와 종합 퀴즈 자료
const win = {}; new Function("window", fs.readFileSync(path.join(root, "js/terms.js"), "utf8") + fs.readFileSync(path.join(root, "js/quiz.js"), "utf8"))(win);
const gl = fs.readFileSync(path.join(root, "chapters/glossary.html"), "utf8"), slugs = new Set(fs.readdirSync(path.join(root, "chapters")).map((f) => f.replace(".html", "")));
assert(gl.includes(`핵심 용어 ${win.BOOK_GLOSSARY.terms.length}개`), "용어 수가 다르다"); assert(gl.includes(`종합 퀴즈 ${win.ST_QUIZ.length}문항`), "퀴즈 수가 다르다");
win.ST_QUIZ.forEach(([ch, q, opts, ans, exp]) => { assert(slugs.has(ch), `${q}: 장 ${ch}`); assert(opts.length === 4 && new Set(opts).size === 4 && Number.isInteger(ans) && ans >= 0 && ans < 4 && exp.length > 15, q); });
console.log("home: numbers, counts and final quiz checked");
