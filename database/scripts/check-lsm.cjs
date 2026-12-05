/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 12장 LSM 트리: 본문 숫자, 그림 12-3·12-4, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-lsm.cjs --print   그림 SVG 안쪽과 주요 숫자를 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("lsm");
const fn = (n, d) => c.fn(n, d);
const B = ["hash32", "bloomPositions", "bloomBuild", "bloomMaybe"];
const ENG = B.concat(["lsmNew", "lsmTable", "lsmMerge", "lsmSize", "lsmPush", "lsmCompactOnce", "lsmFlush", "lsmWrite", "lsmGet", "lsmStats", "lsmSnap", "randomOps"]);
const bloomPositions = fn("bloomPositions", ["hash32"]), bloomBuild = fn("bloomBuild", ["hash32", "bloomPositions"]), bloomMaybe = fn("bloomMaybe", ["hash32", "bloomPositions"]);
const bloomTheory = fn("bloomTheory"), bloomExperiment = fn("bloomExperiment", B);
const lsmNew = fn("lsmNew", ENG), lsmWrite = fn("lsmWrite", ENG), lsmGet = fn("lsmGet", ENG), lsmStats = fn("lsmStats", ENG), lsmSnap = fn("lsmSnap", ENG);
const compactSim = fn("compactSim", ENG), parseOps = fn("parseOps"), lsmTrace = fn("lsmTrace", ENG), randomOps = fn("randomOps");
const guessProblem = fn("guessProblem", ENG), judgeGuess = fn("judgeGuess");
const has = (s, l) => c.has(s, l);
const CP = (strategy, T, U) => compactSim({ strategy, T, U, N: 10000, memCap: 100, l0Trigger: 4, fileCap: 100 });

/* 그림 12-4: T = 4, 삽입만 */
function fig3() {
  const a = CP("leveled", 4, 0), b = CP("tiered", 4, 0), max = Math.max(...a.levels.map((l) => l.size), ...b.S.levels[0].map((t) => t.ents.length)), W = 300, fmt = (x) => x.toLocaleString("en-US");
  let s = `<text x="20" y="24" class="t" style="font-weight:700">단계 계층(leveled)</text><text x="420" y="24" class="t" style="font-weight:700">크기 계층(size-tiered)</text>`;
  a.levels.forEach((l, i) => { const y = 40 + i * 38, w = Math.max(2, Math.round((l.size / max) * W)); s += `<text x="20" y="${y + 18}" class="t-mono" style="font-size:12px">L${i}</text><rect x="52" y="${y + 4}" width="${w}" height="20" rx="3" class="f-acc-soft s-acc"/><text x="${w > 220 ? 60 : 52 + w + 6}" y="${y + 18}" class="t-dim t-mono" style="font-size:11px">${fmt(l.size)} · 파일 ${l.files}</text>`; });
  b.S.levels[0].forEach((t, i) => { const y = 40 + i * 38, w = Math.max(2, Math.round((t.ents.length / max) * W)); s += `<text x="420" y="${y + 18}" class="t-mono" style="font-size:12px">런 ${i + 1}</text><rect x="470" y="${y + 4}" width="${w}" height="20" rx="3" class="f-acc2-soft s-line"/><text x="${w > 220 ? 478 : 470 + w + 6}" y="${y + 18}" class="t-dim t-mono" style="font-size:11px">${fmt(t.ents.length)} · 계층 ${t.tier}</text>`; });
  return { s, a, b };
}
/* 그림 12-3: 16비트, 해시 2개, 키 12·31·47, 질의 15·20 */
function fig4() {
  const m = 16, k = 2, keys = [12, 31, 47], f = bloomBuild(keys, m, k), x0 = 80, cw = 40, y = 100;
  let s = "";
  for (let i = 0; i < m; i++) s += `<rect x="${x0 + i * cw}" y="${y}" width="${cw - 4}" height="34" rx="4" class="${f.bits[i] ? "f-acc-soft s-acc" : "f-surface s-line"}"/><text x="${x0 + i * cw + (cw - 4) / 2}" y="${y + 23}" text-anchor="middle" class="t-mono" style="font-size:14px;font-weight:700">${f.bits[i]}</text><text x="${x0 + i * cw + (cw - 4) / 2}" y="${y + 50}" text-anchor="middle" class="t-dim t-mono" style="font-size:10px">${i}</text>`;
  const cx = (p) => x0 + p * cw + (cw - 4) / 2;
  keys.forEach((key, j) => { const kx = 150 + j * 230; s += `<text x="${kx}" y="30" text-anchor="middle" class="t-mono" style="font-size:13px;font-weight:700">키 ${key}</text>`; bloomPositions(key, m, k).forEach((p) => { s += `<line x1="${kx}" y1="38" x2="${cx(p)}" y2="${y - 2}" class="s-line"/>`; }); });
  [[15, 220], [20, 560]].forEach(([q, qx]) => {
    const pos = bloomPositions(q, m, k), fp = pos.every((p) => f.bits[p]);
    pos.forEach((p) => { s += `<line x1="${qx}" y1="192" x2="${cx(p)}" y2="${y + 36}" class="${fp ? "s-acc2" : "s-line"}" stroke-dasharray="4 3"/>`; });
    s += `<text x="${qx}" y="208" text-anchor="middle" class="t-mono" style="font-size:13px;font-weight:700">질의 ${q}: 비트 ${pos.join(", ")}</text><text x="${qx}" y="224" text-anchor="middle" class="${fp ? "t-acc" : "t-dim"}" style="font-size:12px">${fp ? "모두 1 → 거짓 양성" : "0이 있다 → 확실히 없다"}</text>`;
  });
  return { s, f, keys };
}
const F3 = fig3(), F4 = fig4();
if (process.argv[2] === "--print") { console.log("FIG3\n" + F3.s + "\nFIG4\n" + F4.s); process.exit(0); }
c.ok(c.html.includes(F3.s), "그림 12-4(컴팩션) SVG가 계산과 같다"); c.ok(c.html.includes(F4.s), "그림 12-3(블룸) SVG가 계산과 같다"); has("그림 12-3. m = 16", "그림 번호"); has("그림 12-4. 서로 다른", "그림 번호");

/* 1절: 어림 */
c.eq(1000 / (10 + 10), 50, "HDD 50건/초"); c.eq(1000 / (0.1 + 0.1), 5000, "SSD 5,000건/초"); has("HDD는 초당 50건, SSD는 초당 5,000건", "B+트리 본문");
c.near(8192 / 100, 82, 0.1, "82배"); has("약 82배", "82배 본문");
c.eq(100e6 / 100, 1e6, "덧붙이기 초당 100만"); has("초당 100만 건", "덧붙이기 본문");
c.eq(100e6 / (100 * 10), 100000, "LSM HDD"); c.eq(1e9 / (100 * 10), 1e6, "LSM SSD"); has("HDD에서 초당 100,000건, SSD에서 초당 1,000,000건", "LSM 본문"); has("기록 하나에 1,000바이트", "1,000바이트");
has("HDD에서 초당 50건 대 100,000건", "핵심 정리");

/* 쓰기 경로 기본 작업 */
{
  const txt = c.html.match(/<textarea class="sql-input" id="fl-ops"[^>]*>([^<]*)<\/textarea>/)[1], p = parseOps(txt);
  c.ok(p.ok, "기본 작업 읽기"); c.eq(p.ops.length, 30, "작업 30개"); c.eq([p.ops.filter((o) => o.op === "put").length, p.ops.filter((o) => o.op === "del").length], [27, 3], "put 27, del 3");
  const t = lsmTrace(p.ops, { memCap: 4, l0Trigger: 3, T: 3, fileCap: 4 }), last = t.steps[t.steps.length - 1].snap;
  c.eq([last.flushes, last.compactions], [7, 3], "플러시 7, 컴팩션 3"); has("플러시 7번으로 내려간다. 그사이 컴팩션은 3번", "whatif 해설"); has("4 × 7 = 28개", "28개"); c.eq(last.mem.length, 1, "멤테이블에 하나 남음");
  c.eq(30 - 28 - last.mem.length, 1, "같은 멤테이블 안의 다시 쓰기 1번");
  // 사건마다 쓴 항목을 따로 더해도 written과 같다
  c.eq(t.steps.reduce((a, s) => a + (s.ev && s.ev.written ? s.ev.written : 0), 0), last.written, "written = 사건 합");
  const ks = new Set(); t.steps.forEach((s) => { if (s.ev && s.ev.kind === "compact") { const all = s.snap.levels.slice(1).flat(); all.forEach((f) => ks.add(f.id)); } }); c.ok(ks.size > 0, "컴팩션이 L1 이하 파일을 만든다");
}
c.eq(parseOps("").ops.length, 0, "빈 작업"); c.ok(!parseOps("put x").ok, "잘못된 작업"); c.ok(parseOps("PUT 3; delete 4\nput 5").ok, "구분자·대소문자");

/* LSM 엔진 = Map 모형 */
for (const strategy of ["leveled", "tiered"]) for (let seed = 1; seed <= 30; seed++) {
  const o = { memCap: 2 + (seed % 4), l0Trigger: 2 + (seed % 3), T: 2 + (seed % 3), fileCap: 2 + (seed % 3), strategy, bitsPerKey: seed % 2 ? 3 : 10, bloomK: 2 };
  const S = lsmNew(o), M = new Map();
  randomOps(seed, 160, 35, 0.25).forEach((op) => { const v = op.op === "del" ? null : "v" + (S.seq + 1); lsmWrite(S, op.k, v); if (v === null) M.delete(op.k); else M.set(op.k, v); });
  for (let k = 0; k <= 36; k++) for (const bl of [false, true]) { const g = lsmGet(S, k, bl); c.eq(g.found ? g.value : null, M.has(k) ? M.get(k) : null, `get = Map ${strategy} seed ${seed} k ${k}`); }
  // 단계 계층 불변식: L1부터 겹치지 않고 정렬
  if (strategy === "leveled") S.levels.slice(1).forEach((l) => l.forEach((t, i) => { c.ok(t.ents.every((e, j) => j === 0 || t.ents[j - 1][0] < e[0]), "파일 안 정렬"); if (i) c.ok(l[i - 1].max < t.min, "단계 안 겹침 없음"); }));
  else c.ok(S.levels[0].every((t, i) => i === 0 || S.levels[0][i - 1].tier <= t.tier), "크기 계층: 최근 런일수록 낮은 계층");
  // lsmStats를 정의대로 다시 센다
  const st = lsmStats(S), disk = S.levels.flat().reduce((a, t) => a + t.ents.length, 0);
  c.eq(st.disk, disk, "디스크 항목"); c.eq(st.live, M.size, "살아 있는 키 = Map 크기"); c.near(st.wa, S.written / S.user, 1e-12, "쓰기 증폭 정의");
}
// 묘비를 일찍 버리면 되살아남이 생긴다
{ let res = 0; for (let seed = 1; seed <= 20; seed++) { const S = lsmNew({ memCap: 3, l0Trigger: 3, T: 3, fileCap: 3, dropEarly: true }), M = new Map(); randomOps(seed, 150, 30, 0.3).forEach((op) => { const v = op.op === "del" ? null : "v" + (S.seq + 1); lsmWrite(S, op.k, v); if (v === null) M.delete(op.k); else M.set(op.k, v); }); for (let k = 1; k <= 30; k++) { const g = lsmGet(S, k, false); if (g.found && !M.has(k)) res++; } } c.ok(res > 0, "일찍 버리면 되살아남"); }

/* 블룸 필터 */
{
  c.near(bloomTheory(10, 1, 7) * 100, 0.82, 0.005, "0.82%"); has("p ≈ 0.82%", "0.82 본문");
  c.near(bloomTheory(10, 1, 1) * 100, 9.5, 0.05, "9.5%"); has("k = 1이면 9.5%", "9.5 본문");
  c.near(-Math.log(0.01) / Math.LN2 ** 2, 9.6, 0.05, "9.6비트"); has("≈ 9.6비트, 곧 1.2바이트", "9.6 본문"); c.near(9.585 / 8, 1.2, 0.01, "1.2바이트");
  c.eq(1e9 * 10 / 8, 1.25e9, "1.25 GB"); has("약 1.25 GB", "1.25 GB");
  c.near(5 * bloomTheory(10, 1, 7), 0.041, 0.0005, "5 × 0.0082"); has("5 × 0.0082 ≈ 0.041번", "0.041");
  c.near(7 * bloomTheory(10, 1, 7), 0.06, 0.003, "퀴즈 7 × 0.0082"); has("7 × 0.0082 ≈ 0.06번", "퀴즈 0.06");
  c.near(10 * Math.LN2, 6.9, 0.05, "k* 6.9"); has("10 × ln 2 ≈ 6.9", "k* 본문"); c.near(Math.pow(0.5, Math.LN2), 0.6185, 0.0001, "0.6185");
  c.ok(bloomTheory(10, 1, 12) > 0.01, "k = 12면 1% 넘음"); has("k = 12면 다시 1%를 넘는다", "본문");
  [6, 7, 8].forEach((k) => c.ok(bloomTheory(10, 1, 7) <= bloomTheory(10, 1, k), "정수 최적 k = 7"));
  // 근사식 vs 정확식, 실험
  for (const [b, k] of [[4, 2], [8, 5], [10, 7], [10, 3], [16, 11], [2, 1]]) {
    const n = 1000, m = b * n, exact = Math.pow(1 - Math.pow(1 - 1 / m, k * n), k);
    c.near(bloomTheory(m, n, k), exact, exact * 0.01 + 1e-6, "근사 ≈ 정확");
    const e = bloomExperiment(n, b, k, 20000, 11 * b + k), sd = Math.sqrt(exact * (1 - exact) / 20000);
    c.ok(Math.abs(e.fpr - exact) < 5 * sd + exact * 0.25 + 3e-4, `실험 ≈ 이론 b=${b} k=${k} (${e.fpr} vs ${exact})`);
    c.ok(Math.abs(e.fill - (1 - Math.exp(-k / b))) < 0.03, "1인 비트 비율");
  }
  // 거짓 음성 없음
  for (let s = 1; s <= 10; s++) { const r = DB.rng(s), keys = Array.from({ length: 200 }, () => Math.floor(r() * 1e6)), f = bloomBuild(keys, 300 + s * 50, 1 + (s % 6)); c.ok(keys.every((x) => bloomMaybe(f, x)), "거짓 음성 없음"); }
  // 그림 12-3
  c.ok(!bloomPositions(15, 16, 2).every((p) => F4.f.bits[p]), "15는 0이 있다"); c.ok(bloomPositions(20, 16, 2).every((p) => F4.f.bits[p]), "20은 거짓 양성"); c.ok(!F4.keys.includes(20) && !F4.keys.includes(15), "넣지 않은 키");
}

/* 컴팩션 숫자 */
{
  const a4 = CP("leveled", 4, 0), b4 = CP("tiered", 4, 0), a10 = CP("leveled", 10, 2000), b10 = CP("tiered", 10, 2000), f2 = (x) => x.toFixed(2);
  has(`T = 4면 단계 계층의 쓰기 증폭은 ${f2(a4.wa)}, 크기 계층은 ${f2(b4.wa)}`, "쓰기 증폭 본문"); c.ok(a4.wa > b4.wa, "단계 > 크기");
  has(`단계 계층의 공간 증폭은 ${f2(a10.sa)}, 크기 계층은 ${f2(b10.sa)}`, "공간 증폭 본문"); has(`정렬된 런이 ${b10.runs}개`, "런 수 본문"); c.ok(a10.sa < b10.sa && a10.runs < b10.runs, "단계가 공간·읽기에 낫다");
  c.eq(F3.a.S.levels.slice(1).every((l) => l.every((t, i) => i === 0 || l[i - 1].max < t.min)), true, "그림 12-4 단계 겹침 없음");
  // T를 키우면 크기 계층의 쓰기는 줄고 런은 는다(삽입만)
  const ts = [2, 4, 10].map((T) => CP("tiered", T, 0)); c.ok(ts[0].wa > ts[1].wa && ts[1].wa > ts[2].wa, "크기 계층 T↑ 쓰기↓"); c.ok(ts[0].maxRuns < ts[2].maxRuns, "크기 계층 T↑ 런↑");
  for (let T = 2; T <= 10; T++) { const l = CP("leveled", T, 0), t = CP("tiered", T, 0); c.ok(l.wa >= t.wa, `T=${T} 단계 쓰기 ≥ 크기`); c.ok([l.wa, t.wa, l.sa, t.sa, l.maxRuns, t.maxRuns].every(Number.isFinite), "유한"); }
  c.eq(4 * 100 * Math.pow(4, 2), 6400, "L3 한도"); has("한도(6,400)", "L3 한도 본문"); c.eq(F3.a.levels.length, 5, "L0~L4"); c.ok(F3.a.levels[4].size < F3.a.levels[3].size, "L4가 아직 작다");
  { const runs = [], ts = [];
    for (const U of [0, 2000]) for (let T = 2; T <= 10; T++) { const l = CP("leveled", T, U), t = CP("tiered", T, U); runs.push(l.maxRuns); if (U === 0 || T > 2) c.ok(l.wa > t.wa, `T=${T} U=${U} 단계 쓰기 > 크기`); if (T > 2) c.ok(t.maxRuns > l.maxRuns, "크기 계층 런이 더 많다"); ts.push([U, T, t.wa, t.maxRuns]); }
    c.eq([Math.min(...runs), Math.max(...runs)], [5, 8], "단계 계층 런 5~8개"); has("런 수가 5~8개", "rum 본문");
    const a2 = CP("leveled", 2, 2000), b2 = CP("tiered", 2, 2000); c.ok(Math.abs(a2.wa - b2.wa) < 0.5, "T=2 갱신 많음 비슷");
    [0, 2000].forEach((U) => { const x = ts.filter((r) => r[0] === U); c.ok(x[0][2] > x[8][2] && x[0][3] < x[8][3], "대체로 쓰기↓ 런↑"); }); }
  c.eq(864000 / 86400, 10, "gc_grace 10일"); has("기본 864,000초, 10일", "gc_grace");
}

/* 묘비 시나리오 */
{
  const OPS = "put 5, put 1, put 9, put 7, put 2, put 6, put 4, put 10, del 5, put 4, put 1, put 12, put 2, put 9, put 8, put 11", O = { memCap: 2, l0Trigger: 2, T: 2, fileCap: 2 };
  c.ok(c.html.includes(`const OPS = "${OPS}"`), "시나리오 작업");
  const ops = parseOps(OPS).ops; c.eq(ops.findIndex((o) => o.op === "del"), 8, "put 5 뒤 7개"); c.eq(ops.length - 9, 7, "del 뒤 7개");
  const run = (early) => { const S = lsmNew(Object.assign({ dropEarly: early }, O)), out = []; ops.forEach((op, i) => lsmWrite(S, op.k, op.op === "del" ? null : "v" + (S.seq + 1), (ev) => out.push({ i, ev, g: lsmGet(S, 5, false), snap: lsmSnap(S) }))); return out; };
  const good = run(false), bad = run(true), di = good.findIndex((x) => x.ev.kind === "del");
  c.ok(good.slice(di).every((x) => !x.g.found), "올바름: del 뒤 get(5)는 늘 없음");
  const lastG = good[good.length - 1].snap; c.ok(!lastG.levels.flat().some((t) => t.ents.some((e) => e[0] === 5)) && !lastG.mem.some((e) => e[0] === 5), "끝에는 묘비와 옛 값 모두 사라짐");
  const before = good[di - 1].snap; c.ok(before.levels.slice(2).flat().some((t) => t.ents.some((e) => e[0] === 5 && e[2] === "v1")), "del 전에 v1이 L2 이하");
  const r = bad.findIndex((x, i) => i >= di && x.g.found); c.ok(r > 0, "잘못됨: 되살아남"); c.eq(bad[r].g.value, "v1", "되살아난 값 v1"); c.eq([bad[r].ev.kind, bad[r].ev.level, bad[r].ev.outLevel, bad[r].ev.dropped], ["compact", 0, 1, true], "L0→L1에서 버려지는 순간");
}

/* 직접 해보기 */
for (let seed = 1; seed <= 60; seed++) {
  const p = guessProblem(seed); c.ok(!!p, "문제 생성 " + seed);
  c.ok(!p.S.mem.has(p.k), "멤테이블에 k 없음"); c.ok(p.expect.length >= 2, "읽을 파일 2개 이상");
  const g = lsmGet(p.S, p.k, false); c.eq(p.expect, g.path.filter((x) => x.read).map((x) => x.id), "정답 = lsmGet 경로");
  // 정의대로: 범위가 맞는 파일을 확인 순서대로, 찾을 때까지
  const order = p.S.levels.flatMap((l, i) => (i === 0 ? l : l.slice().sort((a, b) => a.min - b.min))), want = [];
  for (const t of order) { if (t.min <= p.k && p.k <= t.max) { want.push(t.id); if (t.ents.some((e) => e[0] === p.k)) break; } }
  c.eq(p.expect, want, "정답 = 정의대로 다시 찾기");
  const done = [], all = p.S.levels.flat().map((t) => t.id);
  p.expect.forEach((id, i) => {
    all.filter((x) => x !== id).forEach((x) => { const j = judgeGuess(p, done, x); c.ok(!j.ok && j.why.length > 8 && !/undefined|NaN/.test(j.why), "오답 이유"); });
    const j = judgeGuess(p, done, id); c.ok(j.ok, "정답 판정"); c.eq(j.last, i === p.expect.length - 1, "마지막 판정"); done.push(id);
  });
  c.ok(!judgeGuess(p, done, all[0]).ok, "끝난 뒤에는 정답 없음");
}
c.done();
