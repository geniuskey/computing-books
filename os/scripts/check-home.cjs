/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 책 홈 ‘직감과 어긋나는 숫자들’과 시뮬레이터·그림 개수, 용어집·종합 퀴즈 개수를 확인한다.
   숫자는 js/os.js와 각 장의 함수로 다시 계산한다. */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { OS, check } = require("./lib/chapter.cjs");
const root = path.resolve(__dirname, "..");
const home = fs.readFileSync(path.join(root, "index.html"), "utf8");
const has = (s, label) => assert(home.includes(s), `홈에 "${s}"가 없다 (${label})`);

// 1장: 지연 쓰기에서 정전 때 사라지는 평균 장수 = λ(E + W/2)
has(`<b>약 ${Math.round(2 * (30 + 5 / 2))}장</b>`, "지연 쓰기");
// 5장: FCFS와 SRTF의 장치 이용률
{ const ov = check("scheduling").fn("overlapSim"), pct = (v) => (v * 100).toFixed(1) + "%";
  has(`<b>${pct(ov("fcfs", 0, 2000).dev)} → ${pct(ov("srtf", 0, 2000).dev)}</b>`, "CPU·I/O 겹치기"); }
// 7장: count++ 두 번의 실행 순서
{ const e = check("race").fn("enumInc")(1); has(`<b>${OS.sum(e)}가지 중 ${e[2]}가지</b>`, "경쟁 상태"); }
// 13장: 폴트 1,000번에 한 번
has(`<b>${Math.round(OS.faultEat(0.001, 100, 8e6) / 100)}배</b>`, "폴트 비용");
// 17장: RAID 5 재구축 중 URE 없음, 3 × 4 TB = 9.6×10¹³비트
has(`<b>${(Math.exp(9.6e13 * Math.log1p(-1e-14)) * 100).toFixed(1)}%</b>`, "RAID 5 재구축");
// 20장: 페이지 캐시 12 GiB → 2 GiB의 p99
{ const c = check("perf"), sd = c.fn("stackDistances"), hr = c.fn("hitRate"), refs = c.fn("cacheRefs", ["zipfCdf", "zipfDraw"]), inc = c.fn("incidentSim");
  const dist = sd(refs(50000, 1, 60000, 7), 20000), H = (g) => hr(dist, g * 1024);
  const run = (g) => inc({ lambda: 2000, cpuMs: 3, cores: 8, threads: 64, readMs: 1.4, dur: 20000, warm: 2000, seed: 1, miss: 1 - H(g) });
  const N = run(12), X = run(2);
  has(`<b>${N.p99.toFixed(0)} → ${X.p99.toFixed(0)} ms</b>`, "사고 p99");
  has(`${(H(12) * 100).toFixed(1)}%에서 ${(H(2) * 100).toFixed(1)}%로`, "적중률"); assert(X.cpu < N.cpu, "CPU 이용률은 오히려 줄었다"); }

// 배지: 장·시뮬레이터·그림 개수
let sims = 0, figs = 0;
const files = fs.readdirSync(path.join(root, "chapters")).filter((f) => f.endsWith(".html"));
files.forEach((f) => { const h = fs.readFileSync(path.join(root, "chapters", f), "utf8"); sims += h.split('class="sim"').length - 1; figs += h.split('<figure class="diagram"').length - 1; });
has(`<span>${files.length}개 챕터</span>`, "장 수"); has(`<span>${sims}개 시뮬레이터</span>`, "시뮬레이터 수"); has(`<span>개념 그림 ${figs}개</span>`, "그림 수");

// 용어집 쪽의 설명에 적은 개수와 종합 퀴즈 자료
const win = {}; new Function("window", fs.readFileSync(path.join(root, "js/terms.js"), "utf8") + fs.readFileSync(path.join(root, "js/quiz.js"), "utf8"))(win);
const gl = fs.readFileSync(path.join(root, "chapters/glossary.html"), "utf8"), slugs = new Set(files.map((f) => f.replace(".html", "")));
assert(gl.includes(`핵심 용어 ${win.BOOK_GLOSSARY.terms.length}개`), "용어 수가 다르다"); assert(gl.includes(`종합 퀴즈 ${win.OS_QUIZ.length}문항`), "퀴즈 수가 다르다");
win.OS_QUIZ.forEach(([ch, q, opts, ans, exp]) => { assert(slugs.has(ch) && ch !== "glossary", `${q}: 장 ${ch}`); assert(opts.length === 4 && new Set(opts).size === 4 && Number.isInteger(ans) && ans >= 0 && ans < 4 && exp.length > 15, q); });
const per = {}; win.OS_QUIZ.forEach(([ch]) => (per[ch] = (per[ch] || 0) + 1));
slugs.forEach((s) => s === "glossary" || assert(per[s] >= 3, `종합 퀴즈에 ${s} 문항이 ${per[s] || 0}개뿐이다`));
console.log("home: numbers, counts and final quiz checked");
