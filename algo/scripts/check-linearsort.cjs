/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 7장 숫자 검사. `node check-linearsort.cjs --figs`는 그림 조각을 출력만 한다. */
const { AL, check } = require("./lib/chapter.cjs");
const L = "ABCDE";
// 그림 생성기: 본문의 SVG 조각을 다시 만들어 글자 그대로 비교한다
const FIGS = (function () {
  function tree3(decisionTree) {
    const t = decisionTree(3, "insertion"), lay = AL.layoutBinary(t.root, { left: "lt", right: "gt" });
    const X = (x) => 70 + x * 66, Y = (d) => 44 + d * 88;
    let e = "", nodes = "";
    lay.forEach((s) => {
      if (s.parent >= 0) {
        const p = lay[s.parent], left = p.node.lt === s.node, mx = (X(p.x) + X(s.x)) / 2, my = (Y(p.y) + Y(s.y)) / 2;
        e += `<path d="M${X(p.x)} ${Y(p.y) + 16}L${X(s.x)} ${Y(s.y) - 16}" class="s-line"/><text x="${mx + (left ? -12 : 12)}" y="${my}" class="t-dim" text-anchor="middle">${left ? "예" : "아니오"}</text>`;
      }
      if (s.node.q) nodes += `<rect x="${X(s.x) - 34}" y="${Y(s.y) - 16}" width="68" height="32" rx="8" class="f-surface s-line"/><text x="${X(s.x)}" y="${Y(s.y) + 5}" class="t-mono" text-anchor="middle">${L[s.node.q[0]]} &lt; ${L[s.node.q[1]]}?</text>`;
      else nodes += `<rect x="${X(s.x) - 34}" y="${Y(s.y) - 16}" width="68" height="32" rx="8" class="f-ok-soft"/><text x="${X(s.x)}" y="${Y(s.y) + 5}" class="t-mono" text-anchor="middle">${s.node.order.map((i) => L[i]).join("&lt;")}</text>`;
    });
    return { s: e + nodes, t };
  }
  const CA = [2, 5, 3, 0, 2, 3, 0, 3];
  const tags = (arr) => { const seen = {}; return arr.map((v) => { seen[v] = (seen[v] || 0) + 1; return arr.filter((x) => x === v).length > 1 ? "abc"[seen[v] - 1] : ""; }); };
  function counting(countingTrace, countingReplay) {
    const k = 6, ev = countingTrace(CA, k, true), tg = tags(CA);
    const cnt = countingReplay(CA, k, ev, CA.length).C, pre = countingReplay(CA, k, ev, CA.length + k - 1).C, B = countingReplay(CA, k, ev, ev.length).B;
    const cell = (x, y, txt, tag, cls) => `<rect x="${x}" y="${y}" width="52" height="34" rx="6" class="${cls}"/><text x="${x + 26}" y="${y + 23}" class="t-mono" text-anchor="middle">${txt}${tag ? `<tspan class="t-dim" style="font-size:11px">${tag}</tspan>` : ""}</text>`;
    let s = "";
    const row = (y, label, vals, tgs, hot) => { s += `<text x="20" y="${y + 23}" class="t" style="font-weight:700">${label}</text>`; vals.forEach((v, i) => { s += `<text x="${196 + i * 60}" y="${y - 6}" class="t-dim" text-anchor="middle" style="font-size:11px">${i}</text>` + cell(170 + i * 60, y, v, tgs ? tgs[i] : "", hot && hot(i) ? "f-acc2-soft" : "f-surface"); }); };
    row(40, "A 입력", CA, tg, (i) => CA[i] === 3);
    row(122, "C 센 뒤", cnt);
    row(204, "C 누적합", pre);
    row(286, "B 출력", B.map((i) => CA[i]), B.map((i) => tg[i]), (p) => CA[B[p]] === 3);
    return { s, cnt, pre, out: B.map((i) => CA[i]), tg: B.map((i) => tg[i]) };
  }
  const RA = [170, 45, 75, 90, 802, 24, 2, 66];
  function radix(radixReplay, radixTrace) {
    const { ev } = radixTrace(RA, 10), cols = [RA];
    ev.forEach((e, t) => { if (e[0] === "join") cols.push(radixReplay(RA, 10, ev, t + 1).a); });
    const head = ["입력", "1의 자리로", "10의 자리로", "100의 자리로"];
    let s = "";
    cols.forEach((col, c) => {
      const x = 110 + c * 190;
      s += `<text x="${x}" y="28" class="t" text-anchor="middle" style="font-weight:700">${head[c]}</text>`;
      col.forEach((v, r) => {
        const str = String(v).padStart(3, "0"), hi = c ? 3 - c : -1;
        s += `<text x="${x}" y="${62 + r * 30}" class="t-mono" text-anchor="middle" style="font-size:16px">` + str.split("").map((ch, i) => (i === hi ? `<tspan class="t-acc" style="font-weight:700">${ch}</tspan>` : i < 3 - String(v).length ? `<tspan class="t-dim">${ch}</tspan>` : ch)).join("") + `</text>`;
      });
      if (c) s += `<path d="M${x - 120} 150h40m-8 -6l8 6l-8 6" class="s-acc" fill="none"/>`;
    });
    return { s, cols };
  }
  function mom() {
    const a = AL.makeArray(35, "perm", 5), groups = [];
    for (let i = 0; i < 35; i += 5) groups.push(a.slice(i, i + 5).sort((x, y) => x - y));
    groups.sort((g, h) => g[2] - h[2]);
    const piv = groups[3][2];
    let s = "";
    groups.forEach((g, c) => g.forEach((v, r) => {
      const x = 60 + c * 58, y = 222 - r * 38;
      const low = (c < 3 && r <= 2) || (c === 3 && r < 2), high = (c > 3 && r >= 2) || (c === 3 && r > 2), isP = c === 3 && r === 2;
      const cls = isP ? "f-acc" : low ? "f-acc2-soft" : high ? "f-acc-soft" : "f-surface";
      s += `<rect x="${x}" y="${y}" width="46" height="32" rx="6" class="${cls} s-line"/><text x="${x + 23}" y="${y + 21}" class="t-mono" text-anchor="middle"${isP ? ' style="fill:var(--on-accent);font-weight:700"' : ""}>${v}</text>`;
    }));
    const smaller = a.filter((v) => v < piv).length, larger = a.filter((v) => v > piv).length;
    return { s, a, groups, piv, smaller, larger };
  }
  return { tree3, counting, radix, mom, CA, RA };
})();

const c = check("linearsort");
const f = (n, d) => c.fn(n, d);
const perms = f("perms"), oracleSort = f("oracleSort"), decisionTree = f("decisionTree", ["perms", "oracleSort"]);
const countingTrace = f("countingTrace"), countingReplay = f("countingReplay"), radixTrace = f("radixTrace"), radixReplay = f("radixReplay");
if (process.argv.includes("--figs")) {
  console.log("=== tree\n" + FIGS.tree3(decisionTree).s);
  console.log("=== counting\n" + FIGS.counting(countingTrace, countingReplay).s);
  console.log("=== radix\n" + FIGS.radix(radixReplay, radixTrace).s);
  const m = FIGS.mom(); console.log("=== mom\n" + m.s, "\n", m.piv, m.smaller, m.larger, m.groups.map((g) => g[2]));
  process.exit(0);
}
// 그림
const t3 = FIGS.tree3(decisionTree);
c.ok(c.html.includes(t3.s), "그림 7-1 결정 트리");
const cf = FIGS.counting(countingTrace, countingReplay);
c.ok(c.html.includes(cf.s), "그림 7-2 계수 정렬");
c.eq(cf.cnt, [2, 0, 2, 3, 0, 1], "센 값"); c.eq(cf.pre, [2, 2, 4, 7, 7, 8], "누적합"); c.eq(cf.out, AL.sorted(FIGS.CA), "출력");
c.eq(cf.tg.slice(4, 7), ["a", "b", "c"], "3의 순서 유지");
c.has("C = [2, 0, 2, 3, 0, 1]", "센 값 본문"); c.has("[2, 2, 4, 7, 7, 8]", "누적합 본문");
const rf = FIGS.radix(radixReplay, radixTrace);
c.ok(c.html.includes(rf.s), "그림 7-3 기수 정렬");
c.eq(rf.cols[1], [170, 90, 802, 2, 24, 45, 75, 66], "1의 자리 패스"); c.eq(rf.cols[3], AL.sorted(FIGS.RA), "기수 정렬 결과");
c.has("170 90 802 2 24 45 75 66", "1의 자리 패스 본문"); c.has("802 2 24 45 66 170 75 90", "10의 자리 패스 본문");
c.eq(rf.cols[2], [802, 2, 24, 45, 66, 170, 75, 90], "10의 자리");
const mf = FIGS.mom();
c.ok(c.html.includes(mf.s), "그림 7-4 중앙값의 중앙값");
c.ok(mf.smaller >= 11 && mf.larger >= 11, "보장된 11개");
c.has(`피벗은 ${mf.piv}`, "피벗 값"); c.has(`실제로는 ${mf.smaller}개`, "실제로 작은 수"); c.has("많아야 23개", "다음 단계 크기");

// 결정 트리
for (const n of [3, 4, 5]) for (const a of ["insertion", "merge"]) {
  const t = decisionTree(n, a);
  c.ok(t.leaves === AL.factorial(n), "잎 = n!");
  // 모든 순열에서 정렬이 맞다
  perms(n).forEach((p) => { const o = oracleSort(n, a, (x, y) => p[x] < p[y]); c.ok(o.every((v, i) => p[v] === i), "oracleSort 정확"); });
}
const H = (n, a) => decisionTree(n, a).height;
c.ok(H(3, "insertion") === 3 && H(4, "insertion") === 6 && H(4, "merge") === 5 && H(5, "insertion") === 10 && H(5, "merge") === 8, "트리 높이");
c.near(decisionTree(3, "insertion").avg, 2.67, 0.005, "n=3 평균 깊이"); c.near(AL.log2(6), 2.585, 5e-4, "log₂ 6");
c.has("평균 깊이는 16/6 ≈ 2.67", "평균 깊이"); c.has("log₂ 6 ≈ 2.585", "log₂ 6");
// 병합 정렬 최악 공식 = AL 병합 정렬의 전수 최댓값
const mergeWorst = f("mergeWorst"), log2fact = f("log2fact"), lowerBound = f("lowerBound", ["log2fact"]);
for (let n = 1; n <= 8; n++) { const mx = Math.max(...perms(n).map((p) => AL.sortTrace(p, "merge", { record: false }).cmp)); c.ok(mx === mergeWorst(n), `병합 최악 n=${n}`); }
{ const W = (n) => (n < 2 ? 0 : W(Math.floor(n / 2)) + W(Math.ceil(n / 2)) + n - 1); for (let n = 1; n < 3000; n += 7) c.ok(W(n) === mergeWorst(n), "병합 점화식"); }
for (let n = 2; n <= 18; n++) { let h = 0; while (2 ** h < AL.factorial(n)) h++; c.ok(lowerBound(n) === h, "하한 정수"); }
for (const n of [2001, 5000, 123457, 1e6]) { let s = 0; for (let i = 2; i <= n; i++) s += Math.log2(i); c.near(log2fact(n), s, 1e-4 * Math.max(1, s / 1e6), "스털링 급수"); }
// 표
const tbl = [[3, 3, 3, 3], [4, 5, 6, 5], [5, 7, 10, 8], [10, 22, 45, 25], [1000, 8530, 499500, 8977], [1e6, 18488885, null, 18951425]];
tbl.forEach(([n, lb, ins, mw]) => { c.ok(lowerBound(n) === lb && mergeWorst(n) === mw && (ins == null || ins === n * (n - 1) / 2), `표 n=${n}`); });
c.has("3,628,800", "10!"); c.near(log2fact(1000) * Math.log10(2), 2567.605, 1e-3, "1000! 자릿수"); c.has("4.0 × 10²⁵⁶⁷", "1000!");
c.has("18,488,885", "100만 하한"); c.has("18,951,425", "100만 병합"); c.near((18951425 / 18488885 - 1) * 100, 2.5, 0.05, "2.5%"); c.has("2.5%", "2.5% 본문");
c.near(log2fact(10), 21.79, 0.005, "log₂ 10!"); c.has("log₂ 10! ≈ 21.79", "본문");
c.near(1e3 * Math.log2(1e3) - 1e3 / Math.LN2, 8523.1, 0.05, "근사 1000"); c.has("8,523.1", "근사"); c.near(log2fact(1000), 8529.4, 0.05, "정확 1000"); c.has("8,529.4", "정확");
c.near(1 / Math.LN2, 1.4427, 1e-4, "log₂ e");
// 적대적 상대
const splitCount = f("splitCount"), adversary = f("adversary", ["splitCount"]), judgeCompare = f("judgeCompare", ["splitCount"]);
{ // 최적 최악 비교 수(전수 미니맥스)와 하한이 같다
  const opt = (n) => { const P = perms(n), memo = new Map();
    const go = (ids) => { if (ids.length <= 1) return 0; const key = ids.join(","); if (memo.has(key)) return memo.get(key); let best = Infinity;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = ids.filter((t) => P[t][i] < P[t][j]), b = ids.filter((t) => P[t][i] > P[t][j]); if (!a.length || !b.length) continue; best = Math.min(best, 1 + Math.max(go(a), go(b))); if (best <= Math.ceil(Math.log2(ids.length))) break; }
      memo.set(key, best); return best; };
    return go(P.map((_, t) => t)); };
  c.ok(opt(4) === 5 && opt(5) === 7, "최적 = 5, 7");
  // 가장 고르게 나누는 비교만 고르면 어떤 동점 처리의 상대에게도 하한에 닿는다
  for (const n of [4, 5]) for (let seed = 1; seed <= 40; seed++) { const r = AL.rng(seed); let cands = perms(n), used = 0;
    while (cands.length > 1) { const b = judgeCompare(cands, n, 0, 1).best, lt = adversary(cands, b.i, b.j, r() < 0.5); cands = cands.filter((p) => (p[b.i] < p[b.j]) === lt); used++; }
    c.ok(used === lowerBound(n), `탐욕 전략 n=${n}`); }
  const P4 = perms(4); c.eq(judgeCompare(P4, 4, 0, 1).kind, "best", "첫 비교는 모두 12:12"); c.eq(judgeCompare(P4, 4, 0, 1).w, 12, "12");
  const after = P4.filter((p) => p[0] < p[1]); c.eq(judgeCompare(after, 4, 0, 1).kind, "redundant", "같은 비교 반복");
  c.eq(judgeCompare(after, 4, 0, 2).w, 8, "A:C는 8:4"); c.eq(judgeCompare(after, 4, 2, 3).kind, "best", "C:D는 6:6"); c.eq(judgeCompare(after, 4, 0, 2).kind, "weak", "A:C는 약하다");
  c.has("12개를 8:4", "본문 예");
  c.ok(adversary(P4, 0, 1, false) === true && adversary(P4, 0, 1, true) === false, "동점 처리");
}
// 계수 정렬: 무작위 입력에서 AL과 같고, 안정성
{ const g = AL.rng(3); for (let t = 0; t < 300; t++) { const n = g.int(13), k = 1 + g.int(10), a = AL.range(n, () => g.int(k));
  for (const st of [true, false]) { const ev = countingTrace(a, k, st), R = countingReplay(a, k, ev, ev.length); c.eq(R.B.map((i) => a[i]), AL.sorted(a), "계수 정렬 결과");
    const stable = R.B.every((idx, p) => p === 0 || a[R.B[p - 1]] !== a[idx] || R.B[p - 1] < idx); if (st) c.ok(stable, "안정"); else c.ok(stable === a.every((v, i) => a.indexOf(v) === i), "앞에서부터는 같은 값이 있으면 불안정"); }
  c.ok(countingTrace(a, k, true).length === 2 * n + k - 1, "사건 수 2n + k − 1"); } }
// 기수 정렬 = AL
{ const g = AL.rng(4); for (let t = 0; t < 200; t++) { const a = AL.range(g.int(11), () => g.int(10000)); for (const b of [4, 10, 16]) { const R = radixTrace(a, b); c.eq(R.out, AL.sorted(a), "기수 결과"); c.eq(R.out, AL.sortTrace(a, "radix", { base: b }).out, "AL radix"); c.eq(radixReplay(a, b, R.ev, R.ev.length).a, R.out, "재생"); } } }
// 기수 표
[[1, 32, 32000064], [4, 8, 8000128], [8, 4, 4001024], [11, 3, 3006144], [16, 2, 2131072]].forEach(([r, p, w]) => { c.ok(Math.ceil(32 / r) === p && p * (1e6 + 2 ** r) === w, `기수 표 ${r}`); c.has(w.toLocaleString("en-US"), "표 값"); });
c.has("19,931,569", "n log₂ n 100만"); c.ok(Math.round(1e6 * Math.log2(1e6)) === 19931569, "n log n");
// 골목지도 주문
c.ok(lowerBound(200000) === 3233400, "20만 하한"); c.has("약 323만 번", "본문"); c.has("201,440", "n + k");
// 버킷
const bucketData = f("bucketData"), bucketSort = f("bucketSort");
{ const sims = AL.range(200, (s) => bucketSort(bucketData(1000, "uniform", s + 1), 1000).sumSq); c.near(AL.mean(sims), 1999, 15, "E[Σn²] = 2n − 1"); c.has("2n − 1", "본문");
  const d = bucketData(1000, "uniform", 1), b = bucketSort(d, 1000); c.eq(b.out, AL.sorted(d), "버킷 정렬 결과"); c.ok(b.sumSq === 2032 && b.cmp === 463, "균등 예"); c.has("2,032", "균등 Σ"); 
  const sk = bucketSort(bucketData(1000, "skew", 1), 1000), cl = bucketSort(bucketData(1000, "cluster", 1), 1000);
  c.ok(sk.sumSq === 33854 && Math.max(...sk.sizes) === 168 && cl.sumSq === 55644, "치우친 예"); c.has("33,854", "치우침"); c.has("168개", "가장 큰 버킷"); c.has("55,644", "몰림");
  c.eq(bucketSort(bucketData(1000, "skew", 1), 1000).out, AL.sorted(bucketData(1000, "skew", 1)), "치우친 정렬"); }
// 퀵셀렉트
const quickselect = f("quickselect"), qselReplay = f("qselReplay"), momSelect = f("momSelect"), qselExpect = f("qselExpect");
{ const g = AL.rng(5); for (let t = 0; t < 400; t++) { const n = 1 + g.int(20), a = AL.range(n, () => g.int(30)), k = g.int(n);
  for (const rule of ["last", "random"]) { const q = quickselect(a, k, rule, t); c.ok(q.value === AL.sorted(a)[k], "퀵셀렉트 값"); const R = qselReplay(a, q.ev, q.ev.length); c.eq(R.a, q.a, "재생 배열"); c.ok(R.cmp === q.cmp && R.done, "재생 비교 수");
    c.ok(q.a.every((v, i) => (i < k ? v <= q.value : i > k ? v >= q.value : true)), "양쪽으로 나뉨"); }
  c.ok(momSelect(a, k).value === AL.sorted(a)[k], "MoM 값"); } }
{ // 정확한 기대값(점화식)과 시뮬레이션, 근사식
  const N = 120, E = AL.range(N + 1, () => []);
  for (let s = 1; s <= N; s++) for (let k = 0; k < s; k++) { let acc = 0; for (let p = 0; p < s; p++) { if (p > k) acc += E[p][k]; else if (p < k) acc += E[s - p - 1][k - p - 1]; } E[s][k] = s - 1 + acc / s; }
  const sim = (n, k, runs, seed) => AL.mean(AL.range(runs, (t) => quickselect(AL.makeArray(n, "perm", seed + t), k, "random", seed * 7 + t, false).cmp));
  c.near(sim(N, 59, 3000, 11) / E[N][59], 1, 0.02, "시뮬레이션 = 점화식");
  c.near(E[N][59] / qselExpect(N, 60), 1, 0.1, "근사식");
  c.near(qselExpect(1000, 500) / 1000, 3.386, 5e-4, "3.39n"); c.has("3.39n", "본문"); c.near(2 + 2 * Math.log(2), 3.386, 5e-4, "2 + 2 ln 2");
  c.near(sim(1000, 499, 600, 3) / 1000, 3.32, 0.05, "1000 중앙값 시뮬레이션 약 3.3n"); c.has("약 3,300번", "예측 답"); c.near(1000 * Math.log2(1000), 9966, 0.5, "9,966"); c.has("9,966", "본문");
  c.near(sim(1000, 0, 200, 3) / 1000, 2, 0.15, "최솟값 ≈ 2n");
  { let over = 0; for (let t = 0; t < 2000; t++) if (quickselect(AL.makeArray(1000, "perm", t + 1), 499, "random", t * 7 + 3, false).cmp / 1000 > 2 * qselExpect(1000, 500) / 1000) over++; c.ok(over / 2000 <= 0.005, "두 배 넘는 비율 " + over / 2000); c.has("2,000번 중 0.3%", "본문"); c.ok(over === 6, "0.3%"); } }
{ const m = AL.mean(AL.range(30, (t) => momSelect(AL.makeArray(1000, "perm", t + 1), 499).cmp)) / 1000; c.near(m, 9, 0.4, "MoM 약 9n"); c.has("약 9n", "본문"); }
c.ok(quickselect(AL.makeArray(1000, "sorted"), 499, "last", 1, false).cmp === 375249, "정렬된 입력 + 마지막 피벗"); c.has("375,249", "본문");
c.done();
