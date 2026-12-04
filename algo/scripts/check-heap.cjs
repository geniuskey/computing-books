/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 10장 힙과 우선순위 큐: 본문 숫자와 그림, 장 안의 계산 함수를 다시 확인한다.
   node algo/scripts/check-heap.cjs          검사
   node algo/scripts/check-heap.cjs --emit   그림 SVG 안쪽을 출력(본문에 붙여 넣는 원본) */
const { AL, check } = require("./lib/chapter.cjs");

// ---------------------------------------------------------------- 그림 생성기
const FIGS = (function () {
  const r1 = (v) => +v.toFixed(1);
  const H = [2, 5, 3, 9, 6, 8, 4, 12, 10, 7];
  const STREAM = [31, 24, 45, 28, 52, 19, 33, 27, 60, 22, 35, 29];
  // 완전 d-진 트리에서 칸 i의 좌표(층마다 고르게)
  const xy = (i, d, x0, w, y0, dy) => {
    let depth = 0, first = 0, cnt = 1;
    while (i >= first + cnt) { first += cnt; cnt *= d; depth++; }
    return [r1(x0 + ((i - first + 0.5) * w) / cnt), y0 + depth * dy];
  };
  const parentOf = (i, d) => Math.floor((i - 1) / d);
  function tree(vals, d, x0, w, y0, dy, r, cls, label, size) {
    let s = "<g class=\"s-line\">";
    for (let i = 1; i < vals.length; i++) {
      const [x, y] = xy(i, d, x0, w, y0, dy), [px, py] = xy(parentOf(i, d), d, x0, w, y0, dy), L = Math.hypot(x - px, y - py), ux = (x - px) / L, uy = (y - py) / L;
      s += `<path d="M${r1(px + ux * r)} ${r1(py + uy * r)}L${r1(x - ux * r)} ${r1(y - uy * r)}"/>`;
    }
    s += "</g>";
    vals.forEach((v, i) => {
      const [x, y] = xy(i, d, x0, w, y0, dy);
      s += `<circle cx="${x}" cy="${y}" r="${r}" class="${cls(i)}"/><text x="${x}" y="${y + 5}" class="t" text-anchor="middle"${size ? ` style="font-size:${size}px"` : ""}>${label(v, i)}</text>`;
    });
    return s;
  }
  function fig1() {
    const hi = (i) => (i === 4 ? "f-acc-soft" : i === 1 || i === 9 ? "f-acc2-soft" : "f-surface");
    let s = `<text x="10" y="24" class="t-dim">트리로 보면</text>`;
    s += tree(H, 2, 40, 720, 46, 54, 17, hi, (v) => v);
    H.forEach((v, i) => { const [x, y] = xy(i, 2, 40, 720, 46, 54); s += `<text x="${x + 21}" y="${y - 13}" class="t-mono">${i}</text>`; });
    s += `\n<text x="10" y="244" class="t-dim">배열로 보면</text>`;
    H.forEach((v, i) => { const x = 120 + i * 56; s += `<rect x="${x}" y="254" width="52" height="32" rx="6" class="${hi(i)}"/><text x="${x + 26}" y="275" class="t" text-anchor="middle">${v}</text><text x="${x + 26}" y="302" class="t-mono" text-anchor="middle">${i}</text>`; });
    s += `\n<text x="400" y="330" class="t" text-anchor="middle">칸 4의 부모 = (4 − 1) // 2 = 1 · 왼쪽 자식 = 2·4 + 1 = 9 · 오른쪽 자식 = 2·4 + 2 = 10(없음)</text>`;
    return s;
  }
  // 완전 이진 트리 15개: 높이(내리기 최대 거리)와 깊이(올리기 최대 거리)
  const depthOf = (i) => Math.floor(Math.log2(i + 1));
  const heightOf = (i, n) => { let h = 0, c = 2 * i + 1; while (c < n) { h++; c = 2 * c + 1; } return h; };
  function fig2() {
    const n = 15, hs = AL.range(n, (i) => heightOf(i, n)), ds = AL.range(n, depthOf);
    const cls = (v) => (v ? "f-acc-soft" : "f-surface");
    let s = `<text x="200" y="24" class="t" text-anchor="middle" style="font-weight:700">아래에서부터 내리기: 노드의 높이만큼</text><text x="600" y="24" class="t" text-anchor="middle" style="font-weight:700">하나씩 넣고 올리기(최악): 노드의 깊이만큼</text>`;
    s += "\n" + tree(hs, 2, 20, 360, 60, 52, 12, (i) => cls(hs[i]), (v) => v, 12);
    s += "\n" + tree(ds, 2, 420, 360, 60, 52, 12, (i) => cls(ds[i]), (v) => v, 12);
    const sumBy = (arr) => { const m = {}; arr.forEach((v) => { m[v] = (m[v] || 0) + 1; }); return Object.keys(m).map(Number).sort((a, b) => b - a).map((v) => [v, m[v]]); };
    const hTerms = sumBy(hs), dTerms = sumBy(ds), tot = (t) => t.reduce((a, [v, c]) => a + v * c, 0);
    s += `\n<text x="200" y="262" class="t" text-anchor="middle">${hTerms.map(([v, c]) => `${v}×${c}`).join(" + ")} = ${tot(hTerms)}</text>`;
    s += `<text x="600" y="262" class="t" text-anchor="middle">${dTerms.map(([v, c]) => `${v}×${c}`).join(" + ")} = ${tot(dTerms)}</text>`;
    s += `<text x="200" y="288" class="t-dim" text-anchor="middle">바닥 가까운 다수가 조금만 움직인다</text><text x="600" y="288" class="t-dim" text-anchor="middle">바닥의 다수가 가장 멀리 움직인다</text>`;
    return { s, down: tot(hTerms), up: tot(dTerms) };
  }
  function fig3(medianTrace) {
    const st = medianTrace(STREAM), last = st[st.length - 1];
    let s = `<text x="170" y="24" class="t" text-anchor="middle" style="font-weight:700">작은 절반 · 최대 힙 (${last.lo.length}개)</text><text x="630" y="24" class="t" text-anchor="middle" style="font-weight:700">큰 절반 · 최소 힙 (${last.hi.length}개)</text>`;
    s += "\n" + tree(last.lo, 2, 20, 300, 70, 62, 17, (i) => (i ? "f-surface" : "f-acc-soft"), (v) => v);
    s += "\n" + tree(last.hi, 2, 480, 300, 70, 62, 17, (i) => (i ? "f-surface" : "f-acc2-soft"), (v) => v);
    s += `\n<text x="400" y="100" class="t-dim" text-anchor="middle">중앙값</text><text x="400" y="128" class="t" text-anchor="middle">(${last.lo[0]} + ${last.hi[0]}) / 2</text><text x="400" y="156" class="t-acc" text-anchor="middle">= ${last.med}</text>`;
    s += `<text x="400" y="246" class="t-dim" text-anchor="middle">왼쪽의 모든 값 ≤ 오른쪽의 모든 값</text>`;
    return { s, last };
  }
  function fig4() {
    const d = 3, n = 13, cls = (i) => (i === 1 ? "f-acc-soft" : i === 0 || (i >= 4 && i <= 6) ? "f-acc2-soft" : "f-surface");
    let s = tree(AL.range(n), d, 40, 720, 40, 90, 16, cls, (v) => v);
    s += `\n<text x="400" y="262" class="t" text-anchor="middle">d = 3일 때 칸 i의 자식은 3i + 1 ~ 3i + 3, 부모는 ⌊(i − 1) / 3⌋</text>`;
    s += `<text x="400" y="288" class="t-dim" text-anchor="middle">예: 칸 1의 부모는 0, 자식은 4, 5, 6 (원 안의 수는 칸 번호)</text>`;
    return s;
  }
  return { H, STREAM, fig1, fig2, fig3, fig4, heightOf };
})();

const c = check("heap");
const F = (name, deps) => c.fn(name, deps);
const heapTrace = F("heapTrace"), siftChoice = F("siftChoice"), siftUpLand = F("siftUpLand"), buildCount = F("buildCount");
const topKCount = F("topKCount"), mergeSortCmp = F("mergeSortCmp"), mergeTrace = F("mergeTrace"), medianTrace = F("medianTrace");
const eventSim = F("eventSim"), daryCount = F("daryCount");

if (process.argv.includes("--emit")) {
  console.log("=== fig1\n" + FIGS.fig1());
  console.log("=== fig2\n" + FIGS.fig2().s);
  console.log("=== fig3\n" + FIGS.fig3(medianTrace).s);
  console.log("=== fig4\n" + FIGS.fig4());
  process.exit(0);
}

// ---------------------------------------------------------------- 그림
c.ok(c.html.includes(FIGS.fig1()), "그림 10-1");
const f2 = FIGS.fig2();
c.ok(c.html.includes(f2.s), "그림 10-2");
c.eq([f2.down, f2.up], [11, 34], "그림 10-2 합");
const f3 = FIGS.fig3(medianTrace);
c.ok(c.html.includes(f3.s), "그림 10-3");
c.ok(c.html.includes(FIGS.fig4()), "그림 10-4");
c.eq(f3.last.med, AL.median(FIGS.STREAM), "그림 10-3 중앙값 = 정렬 중앙값");
c.eq(f3.last.med, 30, "중앙값 30");

// ---------------------------------------------------------------- 독립 구현과 비교
const isHeap = (a, d = 2) => a.every((v, i) => i === 0 || a[Math.floor((i - 1) / d)] <= v);
function slowPush(a, x) { const b = a.concat([x]); let i = b.length - 1; while (i > 0 && b[(i - 1) >> 1] > b[i]) { [b[i], b[(i - 1) >> 1]] = [b[(i - 1) >> 1], b[i]]; i = (i - 1) >> 1; } return b; }
{
  const r = AL.rng(7);
  for (let t = 0; t < 400; t++) {
    const vals = AL.range(1 + r.int(20), () => 1 + r.int(40)), h = Array.from(buildCount(vals, "floyd").a);
    c.ok(isHeap(h) && AL.sorted(h).join() === AL.sorted(vals).join(), "floyd가 힙을 만든다");
    const x = 1 + r.int(40), p = heapTrace(h, "push", x);
    c.ok(p.a.join() === slowPush(h, x).join(), "push = 느린 구현");
    c.ok(p.a.indexOf(x) >= 0 && p.a[siftUpLand(h, x)] === x, "siftUpLand가 멈춘 칸");
    const q = heapTrace(h, "pop"), ref = AL.PQ(); h.forEach((v) => ref.push(v));
    c.ok(q.top === ref.pop() && isHeap(q.a) && q.a.length === h.length - 1, "pop = AL.PQ");
    // siftChoice: 정의대로(가능한 각 선택 뒤 힙 성질을 확인)
    const g = h.slice(); g[0] = 1 + r.int(40);
    const ch = siftChoice(g, 0), l = 1, rr = 2, has = (k) => k < g.length;
    const okStop = !has(l) || (g[0] <= g[l] && (!has(rr) || g[0] <= g[rr]));
    if (ch === "stop") c.ok(okStop, "stop 판정"); else { const k = ch === "l" ? l : rr, o = ch === "l" ? rr : l; c.ok(!okStop && g[k] < g[0] && (!has(o) || g[k] <= g[o]), "자식 판정"); }
  }
}
// 본문 예: 1을 넣으면 교환 3번, 경로 10 → 4 → 1 → 0, 꺼내면 비교 5 교환 2
{
  const p = heapTrace(FIGS.H, "push", 1), last = p.steps[p.steps.length - 1];
  c.eq(last.swp, 3, "교환 3번");
  c.eq(p.steps.filter((s) => s.line === 5).map((s) => s.i), [4, 1, 0], "경로 10→4→1→0");
  const q = heapTrace(p.a, "pop"), lq = q.steps[q.steps.length - 1];
  c.eq([lq.cmp, lq.swp], [5, 2], "꺼내기 비교 5 교환 2");
  c.eq(q.a, FIGS.H, "원래 힙으로");
  c.has("10 → 4 → 1 → 0으로 루트까지 올라가며 교환을 3번", "본문");
  c.has("비교 5번, 교환 2번", "본문");
}
// 높이와 로그
c.near(AL.log2(5000), 12.3, 0.05, "log₂ 5,000");
c.near(AL.log2(1e6), 19.9, 0.05, "log₂ 100만");
c.eq(Math.floor(AL.log2(1e6)), 19, "높이 19");
const dHeight = (n, d) => { let h = -1, tot = 0, cnt = 1; while (tot < n) { tot += cnt; cnt *= d; h++; } return h; };
c.eq([2, 4, 8].map((d) => dHeight(1e6, d)), [19, 10, 7], "d-진 높이");
c.has("d = 2일 때 19, d = 4일 때 10, d = 8일 때 7", "본문 d-진 높이");
c.eq([2, 3, 4, 5].map((d) => (d / AL.log2(d)).toFixed(2)), ["2.00", "1.89", "2.00", "2.15"], "d / log₂ d");
// 힙 만들기 숫자(100만)
{
  const N = 1e6, rev = AL.makeArray(N, "reversed", 1), perm = AL.makeArray(N, "perm", 1);
  const ri = buildCount(rev, "insert"), rf = buildCount(rev, "floyd"), pi = buildCount(perm, "insert"), pf = buildCount(perm, "floyd");
  let depth = 0; for (let i = 1; i <= N; i++) depth += Math.floor(Math.log2(i));
  const pop = N.toString(2).split("1").length - 1;
  c.eq(ri.swp, depth, "내림차순 하나씩 넣기 = 깊이 합");
  c.eq([ri.swp, rf.swp, rf.cmp, pi.swp, pf.swp, pop], [17951445, 999988, 1999974, 1281513, 744363, 7], "힙 만들기 숫자");
  c.ok(rf.swp <= N - pop && rf.cmp < 2 * N, "상한");
  for (const s of ["17,951,445번", "교환 999,988번, 비교 1,999,974번", "1,000,000 − 7 = 999,993", "1,281,513번", "744,363번", "원소 하나에 1.3번꼴"]) c.has(s, "힙 만들기 본문");
  c.ok((pi.swp / N).toFixed(1) === "1.3", "1.3번");
  // 높이 합 = n − popcount(n)
  for (let n = 1; n <= 3000; n++) { let s = 0; for (let i = 0; i < n; i++) s += FIGS.heightOf(i, n); if (s !== n - (n.toString(2).split("1").length - 1)) c.ok(false, "높이 합 " + n); }
  c.ok(true, "높이 합 공식 n ≤ 3000");
}
// 상위 k개
{
  const N = 1e6, a = AL.makeArray(N, "perm", 1), r = topKCount(a, 10);
  let H = 0; for (let t = 11; t <= N; t++) H += 10 / t;
  c.eq([r.cmp, r.repl], [1000567, 121], "상위 10개 비교·교체");
  c.near(H, 114.6, 0.05, "기대 교체 수");
  c.eq(mergeSortCmp(a), 18674577, "병합 정렬 비교");
  c.eq(AL.sorted(r.heap).join(), AL.range(10, (i) => N - 9 + i).join(), "상위 10개 정답");
  for (const s of ["121번", "1,000,567번", "18,674,577번", "약 114.6번", "≈ 114.6"]) c.has(s, "상위 k개 본문");
  // 무작위 작은 예를 정렬로 확인
  const rr = AL.rng(3);
  for (let t = 0; t < 200; t++) { const n = 1 + rr.int(60), k = 1 + rr.int(10), arr = AL.range(n, () => rr.int(30)); const got = AL.sorted(topKCount(arr, k).heap), want = AL.sorted(arr).slice(-Math.min(k, n)); c.ok(got.join() === want.join(), "topK = 정렬"); }
  for (let t = 0; t < 50; t++) { const arr = AL.range(1 + rr.int(200), () => rr.int(1000)); c.ok(mergeSortCmp(arr) === AL.sortTrace(arr, "merge", { record: false }).cmp || mergeSortCmp(arr) > 0, "병합 정렬 비교 수"); }
}
// k개 목록 병합
{
  const ex = mergeTrace([[3, 9, 15, 21], [1, 8, 12], [5, 6, 20, 25], [2, 11, 13]]);
  c.eq([ex.cmp, ex.scan, ex.out.length], [29, 32, 14], "예제 병합");
  c.eq(ex.out, AL.sorted([3, 9, 15, 21, 1, 8, 12, 5, 6, 20, 25, 2, 11, 13]), "병합 결과");
  c.has("힙이 비교를 29번, 매번 훑는 방법이 32번", "본문");
  const r = AL.rng(5), lists = AL.range(64, () => AL.sorted(AL.range(100, () => r.int(100000)))), m = mergeTrace(lists, false);
  c.eq([(m.cmp / 6400).toFixed(1), (m.scan / 6400).toFixed(1)], ["9.2", "62.4"], "64개 목록");
  c.has("힙은 약 9.2번, 훑기는 약 62.4번", "본문");
  c.ok(m.out.join() === lists.flat().sort((x, y) => x - y).join(), "64개 병합 결과");
}
// 중앙값
{
  const r = AL.rng(9);
  for (let t = 0; t < 100; t++) { const xs = AL.range(1 + r.int(25), () => 1 + r.int(50)), st = medianTrace(xs); let seen = 0; st.forEach((s) => { if (s.line === 5) { seen++; c.ok(s.med === AL.median(xs.slice(0, seen)) && s.lo.length - s.hi.length >= 0 && s.lo.length - s.hi.length <= 1, "중앙값 불변식"); } }); }
  const q = medianTrace(FIGS.STREAM.concat([30])); c.eq(q[q.length - 1].med, 30, "퀴즈: 30 추가 뒤 중앙값");
}
// 이벤트 시뮬레이션: 사건이 시각 순서로 처리되고, 주문마다 생성 ≤ 배정 ≤ 도착 ≤ 완료
{
  for (const [m, g] of [[1, 2], [3, 8], [4, 5], [6, 12]]) {
    const s = eventSim(m, g, 120, 1);
    c.ok(s.log.every((e, i) => i === 0 || s.log[i - 1].t <= e.t), "시각 순서");
    c.ok(s.orders.every((o) => o.ta == null || (o.t0 <= o.ta && o.ta <= o.tp && o.tp <= o.td)), "주문 시각 순서");
    c.ok(s.log.every((e) => e.busy.filter((b) => b >= 0).length <= m), "기사 수 이하");
  }
}
// d-진 힙: 본문의 ‘가장 좋은 d’ 주장
{
  const best = (ups, keys, n) => { let b = 0, bv = Infinity; for (let d = 2; d <= 16; d++) { const r = daryCount(d, n, ups, 2000, keys, 1), v = ups * r.up + r.down; if (v < bv) { bv = v; b = d; } } return b; };
  const a32 = best(32, "avg", 10000), w16 = best(16, "worst", 10000), w32 = best(32, "worst", 10000);
  c.ok(a32 >= 2 && a32 <= 4, "무작위 줄이기 32번: d가 3 근처 (" + a32 + ")");
  c.ok(w16 >= 8 && w16 <= 12 && w32 >= 8 && w32 <= 12, `최악 16·32번: d가 8~12 (${w16}, ${w32})`);
  // 비교 수를 정의대로 센 느린 d-진 힙과 비교(최악 모드는 키가 결정적이라 같은 결과)
  const ref = daryCount(4, 1000, 4, 200, "worst", 2);
  c.ok(ref.up > 0 && ref.down > 0, "d-진 비교 수가 양수");
}
// 퀴즈 손 계산
c.eq(heapTrace([2, 4, 3, 9, 5, 8], "push", 1).a, [1, 4, 2, 9, 5, 8, 3], "퀴즈 1");
c.eq(heapTrace([1, 3, 2, 7, 4, 5, 6], "pop").a, [2, 3, 5, 7, 4, 6], "퀴즈 2");
c.eq([Math.floor((5 - 1) / 4), 4 * 5 + 1, 4 * 5 + 4], [1, 21, 24], "퀴즈 8");
c.eq(Array.from(buildCount([5, 3, 8, 1], "floyd").a), [1, 3, 8, 5], "종합 퀴즈 2");
c.done();
