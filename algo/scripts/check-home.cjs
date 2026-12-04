/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 책 홈 ‘직감과 어긋나는 숫자들’과 시뮬레이터·직접 해보기·그림 개수, 용어집·종합 퀴즈 개수를 확인한다.
   홈의 숫자는 각 장 본문에 같은 글자로 나오고, 본문의 숫자는 그 장의 check-<slug>.cjs가 다시 계산한다.
   그래서 여기서는 홈의 숫자(→로 나뉜 각 부분)가 링크한 장의 본문에 있는지 확인한다. */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { check } = require("./lib/chapter.cjs");
const root = path.resolve(__dirname, "..");
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const has = (s, label) => assert(home.includes(s), `홈에 "${s}"가 없다 (${label})`);

// 직감과 어긋나는 숫자들
const nums = [...home.matchAll(/<div><b>([^<]+)<\/b><span>[\s\S]*?<a href="chapters\/(\w+)\.html">\d+장<\/a><\/span><\/div>/g)];
assert(nums.length >= 6, `홈의 숫자는 6개 이상이어야 한다(지금 ${nums.length}개)`);
nums.forEach(([, big, slug]) => {
  const c = check(slug), plain = big.replace(/&nbsp;/g, " ").replace(/&times;/g, "×");
  plain.split(/\s*(?:→|vs)\s*/).forEach((part) => assert(c.text.includes(part.trim()), `홈의 "${big}" 중 "${part}"가 ${slug} 본문에 없다`));
});

// 배지: 장·시뮬레이터·직접 해보기·그림 개수
let sims = 0, prac = 0, figs = 0;
const files = fs.readdirSync(path.join(root, "chapters")).filter((f) => f.endsWith(".html"));
files.forEach((f) => { const h = fs.readFileSync(path.join(root, "chapters", f), "utf8"); sims += h.split('class="sim"').length - 1; prac += h.split('class="sim-tag practice"').length - 1; figs += h.split('<figure class="diagram"').length - 1; });
has(`<span>${files.length}개 챕터</span>`, "장 수"); has(`<span>${sims}개 시뮬레이터</span>`, "시뮬레이터 수"); has(`<span>직접 해보기 ${prac}개</span>`, "직접 해보기 수"); has(`<span>개념 그림 ${figs}개</span>`, "그림 수");

// 용어집 쪽의 설명에 적은 개수와 종합 퀴즈 자료
const win = {}; new Function("window", fs.readFileSync(path.join(root, "js/terms.js"), "utf8") + fs.readFileSync(path.join(root, "js/quiz.js"), "utf8"))(win);
const gl = fs.readFileSync(path.join(root, "chapters/glossary.html"), "utf8"), slugs = new Set(files.map((f) => f.replace(".html", "")));
assert(gl.includes(`핵심 용어 ${win.BOOK_GLOSSARY.terms.length}개`), "용어 수가 다르다"); assert(gl.includes(`종합 퀴즈 ${win.ALGO_QUIZ.length}문항`), "퀴즈 수가 다르다");
win.ALGO_QUIZ.forEach(([ch, q, opts, ans, exp]) => { assert(slugs.has(ch) && ch !== "glossary", `${q}: 장 ${ch}`); assert(opts.length === 4 && new Set(opts).size === 4 && Number.isInteger(ans) && ans >= 0 && ans < 4 && exp.length > 15, q); });
const per = {}; win.ALGO_QUIZ.forEach(([ch]) => (per[ch] = (per[ch] || 0) + 1));
slugs.forEach((s) => s === "glossary" || assert(per[s] >= 3, `종합 퀴즈에 ${s} 문항이 ${per[s] || 0}개뿐이다`));
const pos = win.ALGO_QUIZ.map((q) => q[3]); [0, 1, 2, 3].forEach((k) => assert(pos.filter((p) => p === k).length >= pos.length / 8, `종합 퀴즈 정답이 ${k}번에 너무 적다`));
console.log(`home: ${nums.length} numbers, counts and final quiz checked`);
