/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("greedy");
const NAMES = ["intervalRule", "maxCompatible", "randIntervals", "greedyCoins", "coinCompare", "parseCoins", "fracKnap", "greedyKnap01", "lateness", "jobOrder", "charFreq", "huffSteps", "huffCodes", "fixedBits", "packRows", "latestStart", "exchangeTrace", "exchangeInstance", "judgePick", "huffJudge", "invByDeadline", "fixOneInversion"];
const F = {}; NAMES.forEach((n) => { F[n] = c.fn(n, NAMES.filter((m) => m !== n)); });
const html = c.html;
// ---------------------------------------------------------------- 그림(본문 SVG를 계산으로 다시 만들어 글자 그대로 비교)
const r1 = (v) => +v.toFixed(1);
const PRE = {
  start: [[0, 10], [1, 3], [4, 6], [7, 9]],
  short: [[0, 4], [5, 9], [3, 6]],
  conflict: [[0, 4], [5, 9], [10, 14], [15, 19], [3, 6], [3, 6], [3, 6], [8, 11], [13, 16], [13, 16], [13, 16]],
};
const IV = (k) => PRE[k].map(([s, f]) => ({ s, f }));
function coin(x, y, v) { return `<circle cx="${x}" cy="${y}" r="22" class="f-acc-soft s-acc"/><text x="${x}" y="${y + 5}" text-anchor="middle" class="t" style="font-weight:700">${v}</text>`; }
function fig1() {
  const C = [1, 3, 4], X = 6, g = F.greedyCoins(C, X), b = AL.coinChange(C, X).used.slice().sort((p, q) => q - p);
  let s = `<text x="20" y="60" class="t" style="font-weight:700">탐욕</text><text x="20" y="80" class="t-dim">큰 동전부터</text>`;
  s += g.map((v, i) => coin(200 + i * 60, 66, v)).join("") + `<text x="${200 + g.length * 60 + 10}" y="71" class="t">= ${X}원, ${g.length}개</text>`;
  s += `\n<text x="20" y="160" class="t" style="font-weight:700">최적</text><text x="20" y="180" class="t-dim">모든 조합 중 최소</text>`;
  s += b.map((v, i) => coin(200 + i * 60, 166, v)).join("") + `<text x="${200 + b.length * 60 + 10}" y="171" class="t">= ${X}원, ${b.length}개</text>`;
  return s;
}
function panel(key, top, name) {
  const iv = IV(key), T = Math.max(...iv.map((x) => x.f)), X = (t) => r1(190 + (t * 580) / T), pk = F.packRows(iv), pick = F.intervalRule(iv, key), opt = F.maxCompatible(iv).chosen;
  let s = `<text x="16" y="${top + 18}" class="t" style="font-weight:700">${name}</text><text x="16" y="${top + 38}" class="t-dim">규칙 ${pick.length}개 · 최적 ${opt.length}개</text>`;
  iv.forEach((x, i) => {
    const y = top + pk.row[i] * 26, on = pick.includes(i), best = opt.includes(i);
    s += `<rect x="${X(x.s)}" y="${y}" width="${r1(X(x.f) - X(x.s) - 2)}" height="20" rx="4" class="${on ? "f-acc" : "f-surface s-line"}"${best ? ' style="stroke:var(--ok);stroke-width:3"' : ""}/>`;
  });
  return s;
}
function fig2() {
  return panel("start", 20, "빨리 시작하는 것") + "\n" + panel("short", 110, "짧은 것") + "\n" + panel("conflict", 190, "충돌이 적은 것");
}
function fig4() {
  const h = AL.huffman(F.charFreq("ABRACADABRA")), L = AL.layoutBinary(h.tree, { left: "l", right: "r" }), X = (x) => r1(130 + x * 70), Y = (d) => 40 + d * 70;
  let s = "";
  L.forEach((p) => { if (p.parent >= 0) { const q = L[p.parent], bit = q.node.l === p.node ? 0 : 1; s += `<path d="M${X(q.x)} ${Y(q.y)}L${X(p.x)} ${Y(p.y)}" class="s-line"/><text x="${r1((X(q.x) + X(p.x)) / 2 + (bit ? 9 : -9))}" y="${r1((Y(q.y) + Y(p.y)) / 2)}" text-anchor="middle" class="t-acc t-mono">${bit}</text>`; } });
  L.forEach((p) => {
    const leaf = p.node.ch != null;
    s += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="17" class="${leaf ? "f-acc-soft s-acc" : "f-surface s-line"}"/><text x="${X(p.x)}" y="${Y(p.y) + 5}" text-anchor="middle" class="t-mono">${p.node.w}</text>`;
    if (leaf) s += `<text x="${X(p.x)}" y="${Y(p.y) + 38}" text-anchor="middle" class="t" style="font-weight:700">${p.node.ch}</text><text x="${X(p.x)}" y="${Y(p.y) + 56}" text-anchor="middle" class="t-mono t-dim">${h.codes[p.node.ch]}</text>`;
  });
  return { s, h, L };
}
c.ok(html.includes(fig1()), "그림 17-1");
c.ok(html.includes(fig2()), "그림 17-2");
const f4 = fig4();
c.ok(html.includes(f4.s), "그림 17-4");
c.eq(f4.h.codes, { A: "0", C: "100", D: "101", B: "110", R: "111" }, "ABRACADABRA 부호");
// ---------------------------------------------------------------- 무차별 대입 도우미
const bestSubset = (iv) => { let best = 0; const n = iv.length; for (let m = 0; m < 1 << n; m++) { const s = []; for (let i = 0; i < n; i++) if (m >> i & 1) s.push(i); let ok = true; for (let a = 0; a < s.length && ok; a++) for (let b = a + 1; b < s.length; b++) if (iv[s[a]].s < iv[s[b]].f && iv[s[b]].s < iv[s[a]].f) { ok = false; break; } if (ok) best = Math.max(best, s.length); } return best; };
const perms = (n) => { if (n === 0) return [[]]; const out = []; perms(n - 1).forEach((p) => { for (let i = 0; i <= p.length; i++) out.push(p.slice(0, i).concat([n - 1], p.slice(i))); }); return out; };
const isPrefix = (codes) => codes.every((a, i) => codes.every((b, j) => i === j || !b.startsWith(a)));
// ---------------------------------------------------------------- 1절: 거스름돈 도입
c.eq(F.greedyCoins([10, 50, 100, 500], 760), [500, 100, 100, 50, 10], "760원 탐욕"); c.ok(AL.coinChange([10, 50, 100, 500], 760).min === 5, "760원 최소 5개");
c.has("동전은 다섯 개다"); c.has("네 개 이하로");
c.ok(F.greedyCoins([1, 3, 4], 6).length === 3 && AL.coinChange([1, 3, 4], 6).min === 2, "{1,3,4} 6원"); c.has("{1, 3, 4}의 6원은 탐욕 3개, 최적 2개다");
// ---------------------------------------------------------------- 회의실
const IVk = (a) => a.map(([w, v]) => ({ w, v }));
const IVp = (a) => a.map(([s, f]) => ({ s, f }));
{ const iv = IV("start"); c.ok(F.intervalRule(iv, "start").length === 1 && F.maxCompatible(iv).count === 3, "반례 1"); }
{ const iv = IV("short"); c.ok(F.intervalRule(iv, "short").length === 1 && F.maxCompatible(iv).count === 2, "반례 2"); }
{ const iv = IV("conflict"); c.ok(iv.length === 11 && F.intervalRule(iv, "conflict").length === 3 && F.maxCompatible(iv).count === 4, "반례 3: 11개, 3 vs 4"); c.has("셋째 반례는 회의 11개가 필요하다"); }
{ // 무작위 시험 2,000번
  const cnt = { start: 0, short: 0, conflict: 0, finish: 0 };
  for (let s = 1; s <= 2000; s++) { const iv = F.randIntervals(8, s), b = F.maxCompatible(iv).count; for (const r in cnt) if (F.intervalRule(iv, r).length < b) cnt[r]++; }
  c.eq(cnt, { start: 316, short: 67, conflict: 0, finish: 0 }, "규칙별 실패 횟수");
  c.has("빨리 시작 규칙은 316번, 짧은 것 규칙은 67번"); c.has("입력 2,000개(시드 1~2,000)");
  let first = null; for (let s = 1; s < 5000 && !first; s++) { const iv = F.randIntervals(16, s, 30, 6); if (F.intervalRule(iv, "conflict").length < F.maxCompatible(iv).count) first = s; }
  c.ok(first === 557, `충돌 적은 것 첫 반례 시드 ${first}`); c.has("시드 557에서 처음 반례가 나온다");
}
{ // maxCompatible = 부분집합 전수, 빨리 끝나는 규칙 = 최적
  const g = AL.rng(5);
  for (let t = 0; t < 400; t++) { const iv = F.randIntervals(2 + g.int(9), 1000 + t, 6 + g.int(14), 1 + g.int(6)), b = bestSubset(iv); c.ok(F.maxCompatible(iv).count === b && F.intervalRule(iv, "finish").length === b && F.latestStart(iv).length === b, "최적 = 전수 탐색"); }
}
{ const iv = IVp([[1, 4], [3, 5], [0, 6], [5, 7], [3, 9], [5, 9], [6, 10], [8, 11], [8, 12], [2, 14], [12, 16]]); const G = F.intervalRule(iv, "finish"); c.ok(G.length === 4 && G.map((i) => iv[i].s + "-" + iv[i].f).join() === "1-4,5-7,8-11,12-16" && bestSubset(iv) === 4, "퀴즈 1: 4개"); }
// 직접 해보기 판정
{ const iv = IVp([[0, 2], [1, 3], [2, 4], [3, 5]]); c.ok(F.judgePick(iv, [0, 2]).ok === true, "판정: 최대"); c.ok(F.judgePick(iv, [0]).ok === false && F.judgePick(iv, [0]).best === 2, "판정: 부족"); c.eq(F.judgePick(iv, [0, 1]).conflict, [0, 1], "판정: 겹침"); c.ok(F.judgePick(iv, [0, 2]).valid && !F.judgePick(iv, [1, 2]).valid, "반열린 구간"); }
// 교환 논증 기록
{
  for (let s = 1; s <= 200; s++) {
    const e = F.exchangeInstance(s), iv = e.iv, t = e.t;
    c.ok(t.swaps >= 2 && t.G.length === t.O0.length, "교환: 두 군데 이상, 크기 같음");
    const last = t.ev[t.ev.length - 1].O; c.eq(last, t.G, "교환 끝에 O = G");
    t.ev.forEach((ev) => { const O = ev.O; for (let k = 0; k + 1 < O.length; k++) c.ok(iv[O[k]].f <= iv[O[k + 1]].s, "바꾼 O도 겹치지 않음"); if (ev.type === "cmp") c.ok(iv[ev.g].f <= iv[ev.o].f, "f(g) ≤ f(o)"); });
    s = e.seed;
  }
}
// ---------------------------------------------------------------- 거스름돈
c.ok(4 * 100 + 50 + 4 * 10 === 490, "490"); c.has("4 × 100 + 50 + 4 × 10 = 490원");
{ const r = F.coinCompare([1, 3, 4], 200); c.ok(r.bad.length === 49 && r.bad.slice(0, 3).join() === "6,10,14", "{1,3,4} 반례 49개"); c.has("6, 10, 14, …로 49개"); }
c.ok(F.coinCompare([1, 7, 10], 100).first === 14 && F.greedyCoins([1, 7, 10], 14).length === 5 && AL.coinChange([1, 7, 10], 17).min === 2, "{1,7,10} 첫 반례 14");
c.ok(F.coinCompare([1, 6, 10], 100).first === 12, "퀴즈 {1,6,10} 12");
["10,50,100,500", "1,2,5,10,20,50", "1,5,10,25"].forEach((s) => c.ok(F.coinCompare(F.parseCoins(s), 1000).first === null, s + " 표준"));
c.ok(F.coinCompare([1, 5, 12], 100).first === 15, "{1,5,12} 15");
{ // Kozen·Zaks: 1이 있으면 가장 작은 반례 < c_n + c_{n-1} (작은 체계 전수 확인)
  let n = 0;
  for (let a = 2; a <= 20; a++) for (let b = a + 1; b <= 25; b++) for (let d = b + 1; d <= 30; d++) { const C = [1, a, b, d], r = F.coinCompare(C, 3 * (b + d)); c.ok(r.first === null || r.first < b + d, `KZ ${C}`); n++; }
  c.ok(n > 1000, "KZ 체계 수");
  c.has("Kozen·Zaks, 1994");
}
c.eq(F.parseCoins("4, 3 x1 3 0 900"), [1, 3, 4], "parseCoins"); c.eq(F.parseCoins("1 2 3 4 5 6 7 8"), [1, 2, 3, 4, 5, 6], "6개까지");
c.ok(F.greedyCoins([3, 5], 9) === null && AL.coinChange([3, 5], 9).min === 3, "1이 없으면 탐욕이 못 만듦");
// ---------------------------------------------------------------- 배낭
{
  const items = IVk([[10, 60], [20, 100], [30, 120]]);
  c.ok(F.fracKnap(items, 50).value === 240 && F.greedyKnap01(items, 50).value === 160 && AL.knapsack(items, 50).best === 220, "240 / 160 / 220");
  c.has("모두 240이다"); c.has("가치 160에서 멈춘다"); c.has("가치 220이다");
  c.ok(F.greedyKnap01(items, 60).value === AL.knapsack(items, 60).best, "용량 60이면 탐욕도 최적");
  const trap = IVk([[1, 2], [50, 50]]); c.ok(F.greedyKnap01(trap, 50).value === 2 && AL.knapsack(trap, 50).best === 50 && Math.round(200 / 50) === 4, "함정 4%");
  const q = IVk([[6, 30], [3, 24], [4, 20]]); c.ok(F.fracKnap(q, 8).value === 49 && AL.knapsack(q, 8).best === 44, "퀴즈 49 / 44");
  const g = AL.rng(9);
  for (let t = 0; t < 500; t++) { const it = AL.range(1 + g.int(7), () => ({ w: 1 + g.int(30), v: 1 + g.int(60) })), W = 1 + g.int(80), o = AL.knapsack(it, W).best, fr = F.fracKnap(it, W).value, gr = F.greedyKnap01(it, W).value, one = Math.max(0, ...it.filter((x) => x.w <= W).map((x) => x.v));
    c.ok(fr >= o - 1e-9 && gr <= o && Math.max(gr, one) >= o / 2 - 1e-9, "분할 ≥ 0/1 최적, 탐욕과 최대 물건 중 큰 쪽 ≥ 절반");
    // 분할 가능 탐욕 = 작은 단위로 쪼갠 0/1 DP(가치를 단위 무게로 나눌 수 없으니 상한만): 밀도 정렬 정의대로 다시 계산
    const ord = it.map((x, i) => i).sort((a, b) => it[b].v * it[a].w - it[a].v * it[b].w); let cap = W, val = 0; ord.forEach((i) => { const tk = Math.min(cap, it[i].w); val += it[i].v * tk / it[i].w; cap -= tk; }); c.near(fr, val, 1e-9, "fracKnap 정의");
  }
}
// ---------------------------------------------------------------- 마감
{
  const J = (a) => a.map(([t, d]) => ({ t, d }));
  const book = J([[3, 6], [2, 8], [1, 9], [4, 9], [3, 14], [2, 15]]);
  c.ok(F.lateness(book, F.jobOrder(book, "edf")).max === 1 && F.lateness(book, F.jobOrder(book, "spt")).max === 6, "EDF 1, SPT 6");
  c.has("짧은 것부터 조리하면 최대 지연이 6분이다"); c.has("최대 지연은 1분이다");
  const spt = J([[1, 12], [10, 10]]); c.ok(F.lateness(spt, F.jobOrder(spt, "spt")).max === 1 && F.lateness(spt, F.jobOrder(spt, "edf")).max === 0, "짧은 것 반례");
  const sl = J([[1, 2], [10, 10]]); c.ok(F.lateness(sl, F.jobOrder(sl, "slack")).max === 9 && F.lateness(sl, F.jobOrder(sl, "edf")).max === 1, "여유 반례"); c.has("9분 늦게"); c.has("마감 순이면 최대 지연이 1분이다");
  const q = J([[2, 3], [4, 5], [1, 4]]); c.ok(F.lateness(q, F.jobOrder(q, "edf")).max === 2 && F.jobOrder(q, "edf").join() === "0,2,1", "퀴즈 EDF 2");
  const g = AL.rng(11);
  for (let t = 0; t < 300; t++) {
    const jobs = AL.range(1 + g.int(6), () => { const tt = 1 + g.int(6); return { t: tt, d: tt + g.int(15) }; });
    const best = Math.min(...perms(jobs.length).map((p) => F.lateness(jobs, p).max));
    c.ok(F.lateness(jobs, F.jobOrder(jobs, "edf")).max === best, "EDF = 전수 최적");
    let o = g.shuffle(jobs.map((_, i) => i)), inv = F.invByDeadline(jobs, o);
    for (;;) { const before = F.lateness(jobs, o).max, f = F.fixOneInversion(jobs, o); if (f.at < 0) break; c.ok(F.lateness(jobs, f.order).max <= before && F.invByDeadline(jobs, f.order) === inv - 1, "바로잡기: 최대 지연 안 늘고 역순쌍 −1"); o = f.order; inv--; }
    c.ok(inv === 0 && F.lateness(jobs, o).max === best, "역순쌍 0이면 최적");
  }
}
// ---------------------------------------------------------------- 허프만
{
  const ab = F.charFreq("ABRACADABRA"), h = AL.huffman(ab);
  c.ok(h.bits === 23 && F.fixedBits(5, 11) === 33, "ABRACADABRA 33 → 23"); c.has("ABRACADABRA(11글자)는 33비트가 된다"); c.has("5 × 1 + (2 + 2 + 1 + 1) × 3 = 23"); c.has("33비트에서 23비트로");
  const s = "간장 공장 공장장은 강 공장장이고 된장 공장 공장장은 장 공장장이다", fr = F.charFreq(s), hs = AL.huffman(fr), n = [...s].length, k = Object.keys(fr).length;
  c.ok(n === 37 && k === 10 && F.fixedBits(k, n) === 148 && hs.bits === 99, "37자 10종류 148 → 99");
  c.ok(fr["장"] === 13 && fr[" "] === 9 && fr["공"] === 6 && hs.codes["장"].length === 2 && hs.codes[" "].length === 2 && hs.codes["공"].length === 2, "2비트 셋");
  c.ok(Math.round((1 - 99 / 148) * 100) === 33, "33% 절약"); c.ok(Buffer.byteLength(s, "utf8") * 8 === 744, "UTF-8 744비트");
  c.has("37글자, 10종류다"); c.has("148비트가 든다"); c.has("99비트다"); c.has("약 33% 줄었다");
  c.ok(AL.huffman(F.charFreq("ABCDEFGH")).bits === 24, "고른 빈도 24비트"); c.has("같은 24비트다");
  const fib = F.charFreq("ABCCDDDEEEEEFFFFFFFFGGGGGGGGGGGGG"); c.eq(Object.values(fib), [1, 1, 2, 3, 5, 8, 13], "피보나치 빈도");
  c.ok(AL.huffman({ a: 4, b: 2, c: 1, d: 1 }).bits === 14 && F.fixedBits(4, 8) === 16, "퀴즈 14비트");
  c.ok(isPrefix(["0", "10", "110", "111"]) && !isPrefix(["0", "01", "11"]) && !isPrefix(["1", "10", "100"]) && !isPrefix(["00", "01", "0"]), "퀴즈 접두사 부호");
  const g = AL.rng(13);
  for (let t = 0; t < 300; t++) {
    const fq = {}; AL.range(1 + g.int(12), (i) => { fq[String.fromCharCode(97 + i)] = 1 + g.int(30); });
    const hh = AL.huffman(fq), st = F.huffSteps(fq), ks = Object.keys(fq);
    if (ks.length > 1) { c.eq(F.huffCodes(st.steps[st.steps.length - 1].node), hh.codes, "huffSteps = AL.huffman"); c.ok(AL.sum(st.steps.map((x) => x.node.w)) === hh.bits, "합친 무게의 합 = 비트 수"); }
    c.ok(isPrefix(Object.values(hh.codes)) && hh.bits <= F.fixedBits(ks.length, AL.sum(Object.values(fq))), "접두사 부호, 고정 길이 이하");
    // 작은 경우: 크라프트 등식을 만족하는 모든 길이 배정 중 최소와 비교(전수)
    if (ks.length <= 5) { const w = ks.map((x) => fq[x]); let best = Infinity; const rec = (i, L) => { if (i === w.length) { if (Math.abs(AL.sum(L.map((l) => Math.pow(2, -l))) - 1) < 1e-12 || (w.length === 1)) best = Math.min(best, AL.sum(L.map((l, j) => l * w[j]))); return; } for (let l = 1; l <= 5; l++) rec(i + 1, L.concat([l])); }; rec(0, []); c.ok(hh.bits === best, "허프만 = 전수 최적"); }
  }
  // 판정
  const R = [{ w: 3 }, { w: 1 }, { w: 2 }, { w: 1 }];
  c.ok(F.huffJudge(R, 1, 3) && F.huffJudge(R, 3, 1) && !F.huffJudge(R, 1, 2) && !F.huffJudge(R, 0, 1) && !F.huffJudge(R, 1, 1), "huffJudge");
  const R2 = [{ w: 1 }, { w: 2 }, { w: 2 }]; c.ok(F.huffJudge(R2, 0, 1) && F.huffJudge(R2, 0, 2) && !F.huffJudge(R2, 1, 2), "동점은 아무거나");
  c.eq(F.huffCodes({ w: 3, ch: "a" }), { a: "0" }, "글자 하나"); c.eq(F.huffSteps({}).steps, [], "빈 글");
}
c.ok(F.packRows(IV("conflict")).rows === 4, "packRows");
c.done();
