/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("alloc");
const K = 1024, n = (v) => v.toLocaleString("en-US");

// 베이스와 한계
const bb = c.fn("bbTranslate");
c.ok(bb(1000, 32 * K, 16 * K).pa === 33768, "33,768"); c.has(`32,768 + 1,000 = 33,768`, "본문 계산");
c.ok(!bb(20000, 32 * K, 16 * K).ok && !bb(16384, 32 * K, 16 * K).ok && bb(16383, 32 * K, 16 * K).ok, "한계 경계");
c.ok(!bb(5000, 20 * K, 4 * K).ok && 20480 + 5000 === 25480, "퀴즈 1"); c.has("물리 주소 25,480", "퀴즈 1 보기");

// 세그먼테이션
const segs = c.fn("segTable")(3 * K), tr = c.fn("segTranslate");
c.ok(segs[0].base === 32 * K && segs[1].base === 34 * K && segs[3].base === 28 * K, "세그먼트 표");
c.ok(OS.bin(4200, 14, 4).replace(/ /g, "") === "01000001101000", "4,200의 2진수"); c.has("01 0000 0110 1000", "2진수 표기");
c.ok(tr(4200, segs).pa === 34920 && tr(4200, segs).off === 104, "힙 34,920"); c.has("34,816 + 104 = 34,920", "힙 계산"); c.has("4,200 − 4,096 = 104", "오프셋");
{ const r = tr(8000, segs); c.ok(r.seg === 1 && r.off === 3904 && !r.ok, "8,000 폴트"); c.has("오프셋이 3,904로", "8,000"); c.ok(tr(8000, c.fn("segTable")(4 * K)).ok, "힙 4 KiB면 통과"); }
{ const r = tr(15360, segs); c.ok(r.seg === 3 && r.off === 3072 && r.neg === -1024 && r.pa === 27648, "스택 27,648"); c.has("28,672 − 1,024 = 27,648", "스택 계산"); c.has("음수 오프셋 −1,024", "음수 오프셋"); }
c.ok(!tr(9000, segs).ok && tr(9000, segs).why === "none", "9,000은 세그먼트 없음");
c.ok(tr(4096 * 3 + 2048, segs).ok && !tr(4096 * 3 + 2047, segs).ok, "스택 아래 경계 오프셋 2,048");
c.ok(tr(100, segs).pa === 32868, "코드 100");
{ // 정의대로: 모든 주소에서 물리 주소가 세그먼트의 물리 범위 안에 있다
  for (let a = 0; a < 16384; a++) { const r = tr(a, segs); if (!r.ok) continue; const g = segs[r.seg], lo = g.down ? g.base - g.size : g.base, hi = g.down ? g.base : g.base + g.size; c.ok(r.pa >= lo && r.pa < hi, `주소 ${a}`); }
}

// 단편화 예제
const BASE = [["a", "A", 30], ["a", "B", 10], ["a", "C", 15], ["a", "D", 10], ["a", "E", 40], ["a", "F", 15], ["f", "A"], ["f", "C"], ["f", "E"]];
{
  const r = OS.allocSim(120, BASE, "first");
  c.ok(r.free === 85 && r.largest === 40, "빈 공간 85, 가장 큰 블록 40"); c.has("30 + 15 + 40 = 85 KiB", "본문"); c.has(`외부 단편화 지표 ${(r.extFrag * 100).toFixed(1)}%`, "그림 11-3 지표");
  c.ok(OS.allocSim(120, BASE.concat([["a", "X", 45]]), "first").fails === 1, "45 KiB 실패");
  // 그림 11-3의 사각형: x = 40 + 6 × 주소, 폭 = 6 × 크기
  r.blocks.forEach((b) => c.ok(c.html.includes(`<rect x="${40 + 6 * b.start}" y="50" width="${6 * b.size}" height="50"`), `그림 11-3 블록 ${b.start}`));
  c.ok(85 / 120 > 0.7, "힙의 70%가 넘는다");
}
// 적합 정책의 선택
{
  const ops = BASE.concat([["a", "G", 12], ["a", "H", 35]]), res = {};
  for (const p of ["first", "best", "worst", "next"]) res[p] = OS.allocSim(120, ops, p);
  const g = (p) => res[p].steps[9], h = (p) => res[p].steps[10];
  c.ok(g("first").start === 0 && g("best").start === 40 && g("worst").start === 65 && g("next").start === 0, "12 KiB의 자리");
  c.ok(30 - 12 === 18 && 15 - 12 === 3 && 40 - 12 === 28, "남는 조각 18, 3, 28");
  c.ok(h("first").ok && h("best").ok && h("next").ok && !h("worst").ok, "35 KiB는 최악 적합만 실패");
  c.ok(h("first").start === 65 && h("best").start === 65, "35 KiB를 주소 65에");
  const w = OS.allocSim(120, ops.slice(0, 10), "worst"); c.ok(w.free === 73 && w.largest === 30, "최악 적합 후 빈 공간 73, 가장 큰 30"); c.has("빈 공간이 73 KiB나", "whatif 해설");
}
// 긴 작업 묶음: 본문의 주장을 시드 20개로 확인
{
  const wl = c.fn("fitWorkload"), POLS = ["first", "best", "worst", "next"];
  const run = (mx, tg) => { const tot = { first: 0, best: 0, worst: 0, next: 0 }; let allocs = 0, worstTop = 0, bestLow = 0; for (let s = 1; s <= 20; s++) { const ops = wl(s, 1600, 1024, mx, tg); allocs += ops.filter((o) => o[0] === "a").length; const f = {}; POLS.forEach((p) => { f[p] = OS.allocSim(1024, ops, p).fails; tot[p] += f[p]; }); if (f.worst >= Math.max(f.first, f.best, f.next)) worstTop++; if (Math.min(f.first, f.best) <= Math.min(f.worst, f.next)) bestLow++; } return { rate: Object.fromEntries(POLS.map((p) => [p, tot[p] / allocs])), worstTop, bestLow }; };
  const d = run(64, 0.85); c.ok(d.worstTop >= 17 && d.bestLow >= 17, `기본 설정: 최악이 가장 많이 실패(${d.worstTop}/20), 최초·최적이 가장 적게(${d.bestLow}/20)`);
  const l = run(64, 0.7); c.ok(l.rate.first < 0.005 && l.rate.best < 0.005 && l.rate.worst > 0.02, "목표 70%: 최초·최적은 거의 0, 최악은 여전히 실패");
  { const ops = wl(3, 1600, 1024, 64, 0.85); c.ok(ops.length === 1600 && ops.every((o) => o[0] === "f" || (o[2] >= 1 && o[2] <= 64)), "요청 크기 1~64"); }
  const ef = c.fn("extFrag"); c.ok(ef([{ size: 30, id: null }, { size: 10, id: "B" }, { size: 15, id: null }, { size: 10, id: "D" }, { size: 40, id: null }]) === 1 - 40 / 85 && ef([{ size: 5, id: "x" }]) === 0, "extFrag");
}

// 버디 할당자
{
  const init = c.fn("buddyInit"), alloc = c.fn("buddyAlloc"), free = c.fn("buddyFree");
  let b = alloc(init(256), 33, "a1", 8); const a1 = b.find((x) => x.id === "a1");
  c.ok(a1.addr === 0 && a1.size === 64, "33 KiB → 64 KiB 블록"); c.has("31 KiB는 64 KiB의 약 48.4%", "whatif"); c.near(31 / 64, 0.484, 5e-4, "48.4%");
  b = alloc(b, 20, "a2", 8); const a2 = b.find((x) => x.id === "a2");
  c.ok(a2.addr === 64 && a2.size === 32, "20 KiB → 주소 64의 32 KiB");
  c.eq(b.filter((x) => x.id == null).map((x) => [x.addr, x.size]), [[96, 32], [128, 128]], "그림 11-4의 빈 블록");
  c.ok((96 ^ 32) === 64 && (64 ^ 32) === 96 && (192 ^ 64) === 128, "버디 주소"); c.has("96 ⊕ 32 = 64", "식 설명"); c.has("64 ⊕ 32 = 96", "그림"); c.has("192 ⊕ 64 = 128", "퀴즈");
  c.ok(alloc(init(256), 65, "x", 8).find((x) => x.id === "x").size === 128, "65 KiB → 128 KiB");
  // 33 KiB 블록만 해제하면 합쳐지지 않고, 이어서 20 KiB를 해제하면 256 KiB로 돌아간다
  let f = free(b, 0); c.ok(f.filter((x) => x.id == null).length === 3 && f.some((x) => x.addr === 0 && x.size === 64 && x.id == null), "버디가 쪼개져 있으면 합치지 않음");
  f = free(f, 64); c.eq(f, [{ addr: 0, size: 256, id: null }], "연쇄 병합");
  // 그림 11-4: 2.8125 px/KiB
  c.ok(c.html.includes(`width="${+(33 * 720 / 256).toFixed(1)}"`) && c.html.includes(`width="${20 * 720 / 256}"`), "그림 11-4의 요청 막대");
  // 무작위 할당·해제에서 불변식: 빈틈없이 덮고, 정렬되어 있고, 합칠 수 있는 버디가 남지 않는다
  const r = OS.rng(21);
  for (let t = 0; t < 400; t++) {
    let s = init(256); const live = [];
    for (let i = 0; i < 30; i++) {
      if (live.length && r.bern(0.45)) { const a = live.splice(r.int(live.length), 1)[0]; s = free(s, a); }
      else { const nb = alloc(s, 1 + r.int(100), "x" + i, 8); if (nb) { s = nb; live.push(nb.find((x) => x.id === "x" + i).addr); } }
      let at = 0;
      s.forEach((x) => { c.ok(x.addr === at && x.addr % x.size === 0 && (x.size & (x.size - 1)) === 0 && x.size >= 8, "타일·정렬"); at += x.size; if (x.id != null) c.ok(x.req <= x.size && (x.size === 8 || x.req > x.size / 2), "가장 작은 거듭제곱"); });
      c.ok(at === 256, "합 256");
      s.forEach((x) => { if (x.id == null && x.size < 256) c.ok(!s.some((y) => y.id == null && y.size === x.size && y.addr === (x.addr ^ x.size)), "합칠 수 있는 버디가 남지 않음"); });
    }
  }
}

// 크기 등급
{
  const sc = c.fn("sizeClass"), cw = c.fn("classWaste", ["sizeClass"]), U = OS.range(1024, (i) => i + 1);
  c.ok(sc(1, 1) === 16 && sc(17, 1) === 32 && sc(33, 1) === 64 && sc(1024, 1) === 1024 && sc(17, 4) === 20 && sc(100, 4) === 112 && sc(129, 4) === 160, "등급 계산");
  for (let k of [1, 2, 4, 8]) for (let s = 1; s <= 1024; s++) { const v = sc(s, k); c.ok(v >= s && v >= 16 && (s <= 16 || v - s < (2 ** Math.floor(Math.log2(s - 1))) / k), `등급 k=${k} n=${s}`); }
  const w1 = cw(U, 1).ratio, w4 = cw(U, 4).ratio;
  c.has(`1~1,024바이트 전체로 계산하면 ${(w1 * 100).toFixed(1)}%`, "2의 거듭제곱 낭비"); c.has(`${(w4 * 100).toFixed(1)}%로 줄어든다`, "네 등급 낭비");
  const cnt = (k) => new Set(U.map((s) => sc(s, k))).size; c.ok(cnt(1) === 7 && cnt(8) === 49, "등급 수"); c.has("7개에서 49개로", "본문");
  c.near(w1, 0.25, 0.01, "약 25%");
}
c.done();
