/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 10장 B+트리 인덱스: 본문 숫자, 그림 10-1~10-3, 장 안의 계산 함수(직접 해보기 판정 포함)를 DB.bptree와 맞춰 다시 확인한다.
   node database/scripts/check-btree.cjs --print   그림 SVG 안쪽을 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("btree");
const fn = (n, d) => c.fn(n, d);
const F = {
  childIndex: fn("childIndex"), childLabel: fn("childLabel"), judgeChild: fn("judgeChild", ["childIndex"]), classifyInsert: fn("classifyInsert"),
  touchedPages: fn("touchedPages"), treeStats: fn("treeStats"), layoutTree: fn("layoutTree"), binSearchPages: fn("binSearchPages"),
  sparseLevels: fn("sparseLevels"), buildCompare: fn("buildCompare", ["touchedPages", "treeStats"]), josa: fn("josa"),
};
// 그림 생성기(장 HTML의 SVG와 글자 단위로 같아야 한다)
function makeFigs(F, DB) {
  const r1 = (v) => +v.toFixed(1);
  const FIG_KEYS = [12, 25, 37, 41, 5, 18, 30, 45, 8, 22, 50, 33, 15, 28, 47];
  const SEQ = [10, 20, 30, 40, 50, 60, 70, 80, 90];
  const build = (keys, m) => { const t = DB.bptree({ maxKeys: m, leafMax: m }); keys.forEach((k) => t.insert(k)); return t; };
  // 트리 하나를 SVG로: hl(id, key) → 'acc' | 'acc2' | null
  function svgTree(snap, ox, oy, o) {
    const L = F.layoutTree(snap, { kw: o.kw, gap: o.gap, levelH: o.lh }), bh = 26;
    const X = (x) => r1(ox + x), Y = (y) => r1(oy + y);
    let s = "";
    L.edges.forEach((e) => { s += `<path d="M${X(e.x1)} ${Y(e.y1 + bh)} L${X(e.x2)} ${Y(e.y2)}" class="s-line" fill="none" stroke-width="1.3"/>`; });
    L.leaves.forEach((a, i) => { const b = L.leaves[i + 1]; if (b) s += `<path d="M${X(a.x + a.w + 1)} ${Y(a.y + bh / 2)} L${X(b.x - 2)} ${Y(b.y + bh / 2)}" class="s-acc2" fill="none" stroke-width="1.3" stroke-dasharray="3 3"/>`; });
    L.nodes.forEach((n) => {
      s += `<rect x="${X(n.x)}" y="${Y(n.y)}" width="${n.w}" height="${bh}" rx="4" class="${n.leaf ? "f-surface" : "f-elev"} s-line"/>`;
      n.keys.forEach((k, i) => {
        const h = o.hl ? o.hl(n, k) : null, cx = X(n.x + i * o.kw + o.kw / 2);
        if (i) s += `<path d="M${X(n.x + i * o.kw)} ${Y(n.y)} V${Y(n.y + bh)}" class="s-line" stroke-width="0.8"/>`;
        if (h) s += `<rect x="${X(n.x + i * o.kw + 2)}" y="${Y(n.y + 2)}" width="${o.kw - 4}" height="${bh - 4}" rx="3" class="${h === "acc" ? "f-acc-soft" : "f-acc2-soft"}"/>`;
        s += `<text x="${cx}" y="${Y(n.y + 17.5)}" text-anchor="middle" class="t-mono${h ? " t-acc" : ""}" style="font-size:12px${h ? ";font-weight:700" : ""}">${k}</text>`;
      });
    });
    return { s, L };
  }
  // 그림 10-1: 정렬된 파일 위의 다단계 인덱스
  function fig1() {
    const lv = F.sparseLevels(300000, 512), rows = [["데이터 파일(정렬됨)", 300000], ["1단 인덱스", lv[0]], ["2단 인덱스", lv[1]], ["루트", lv[2]]];
    let s = "";
    rows.forEach(([name, n], i) => {
      const y = 200 - i * 58, w = r1(Math.max(90, 560 * Math.log10(n + 1) / Math.log10(300001))), x = r1(400 - w / 2);
      s += `<rect x="${x}" y="${y}" width="${w}" height="34" rx="5" class="${i === 0 ? "f-acc2-soft" : i === 3 ? "f-acc-soft" : "f-elev"} s-line"/>`;
      s += `<text x="${400}" y="${y + 22}" text-anchor="middle" class="t-mono" style="font-size:12px;font-weight:700">${n.toLocaleString("en-US")}페이지</text>`;
      s += `<text x="${x - 10}" y="${y + 22}" text-anchor="end" class="t" style="font-size:12px">${name}</text>`;
      if (i) s += `<path d="M400 ${y + 34} L400 ${y + 56}" class="s-acc" fill="none" stroke-width="1.6"/><polygon points="400,${y + 58} 396,${y + 50} 404,${y + 50}" class="f-acc"/>`;
    });
    s += `<text x="700" y="40" text-anchor="end" class="t-dim" style="font-size:11px">항목 하나 = (그 페이지의 첫 키, 페이지 번호) 16바이트</text><text x="700" y="58" text-anchor="end" class="t-dim" style="font-size:11px">8 KB 페이지 하나에 항목 512개</text>`;
    return { s, lv };
  }
  // 그림 10-2: 예제 B+트리(maxKeys 3)
  function fig2() {
    const t = build(FIG_KEYS, 3), path = t.search(28).path;
    const { s, L } = svgTree(t.snapshot(), 20, 20, { kw: 26, gap: 14, lh: 72, hl: (n, k) => (path.includes(n.id) && (n.leaf ? k === 28 : false) ? "acc" : null) });
    let extra = "";
    L.nodes.filter((n) => path.includes(n.id)).forEach((n) => { extra += `<rect x="${r1(20 + n.x - 3)}" y="${r1(20 + n.y - 3)}" width="${n.w + 6}" height="32" rx="6" fill="none" class="s-acc" stroke-width="2.2"/>`; });
    return { s: s + extra, t, L, path };
  }
  // 그림 10-3: 100을 넣기 전과 후(리프 분할의 복사, 내부 분할의 올리기)
  function fig3() {
    const t = build(SEQ, 3), before = t.snapshot(), ev = t.insert(100).events, after = t.snapshot();
    const leafSplit = ev.find((e) => e.type === "split" && e.mode === "copyUp"), inSplit = ev.find((e) => e.type === "split" && e.mode === "pushUp");
    const A = svgTree(before, 20, 40, { kw: 26, gap: 12, lh: 64, hl: (n, k) => (n.leaf && n.keys.length === 3 && k === 90 ? "acc2" : null) });
    const B = svgTree(after, 400, 40, { kw: 26, gap: 12, lh: 64, hl: (n, k) => (k === leafSplit.sepKey ? "acc2" : k === inSplit.sepKey && !n.leaf ? "acc" : null) });
    let s = `<text x="20" y="22" class="t" style="font-size:13px;font-weight:700">넣기 전 (높이 ${F.treeStats(before, 3).height})</text><text x="400" y="22" class="t" style="font-size:13px;font-weight:700">100을 넣은 뒤 (높이 ${F.treeStats(after, 3).height})</text>`;
    s += A.s + B.s + `<path d="M${r1(20 + A.L.width + 14)} 110 L382 110" class="s-acc" fill="none" stroke-width="2"/><polygon points="388,110 378,105 378,115" class="f-acc"/>`;
    s += `<text x="400" y="250" class="t-dim" style="font-size:12px">리프 분할: ${F.josa(leafSplit.sepKey, "을를")} 부모에 복사(리프에도 남는다)</text><text x="400" y="270" class="t-dim" style="font-size:12px">내부 분할: ${F.josa(inSplit.sepKey, "을를")} 위로 올림(아래에는 남지 않는다)</text>`;
    return { s, ev, before, after, leafSplit, inSplit };
  }
  return { fig1, fig2, fig3, FIG_KEYS, SEQ, build };
}
const FIGS = makeFigs(F, DB);
if (process.argv[2] === "--print") { console.log(FIGS.fig1().s + "\n\n" + FIGS.fig2().s + "\n\n" + FIGS.fig3().s); process.exit(0); }
const build = FIGS.build, r1 = (x) => Math.round(x * 10) / 10;
const leafOf = (snap, x) => (snap.leaf ? snap : leafOf(snap.children[F.childIndex(snap.keys, x)], x));
const findNode = (snap, keys) => { if (snap.keys.join() === keys.join()) return snap; for (const ch of snap.children || []) { const r = findNode(ch, keys); if (r) return r; } return null; };

/* 그림 */
const G1 = FIGS.fig1(), G2 = FIGS.fig2(), G3 = FIGS.fig3();
[G1, G2, G3].forEach((g, i) => c.ok(c.html.includes(g.s), `그림 10-${i + 1} SVG가 계산과 같다`));
// HTML의 FIG_KEYS·SEQ_KEYS가 그림과 같은 키
c.ok(c.html.includes(`const FIG_KEYS = [${FIGS.FIG_KEYS.join(", ")}];`) && c.html.includes(`const SEQ_KEYS = [${FIGS.SEQ.join(", ")}];`), "시뮬레이터 처음 트리 = 그림 키");
c.has(`키 ${FIGS.FIG_KEYS.join(", ")}을 차례로 넣은 결과`, "그림 10-2 설명");

/* 1. 정렬된 파일과 다단계 인덱스 */
{
  c.eq(F.binSearchPages(300000), 19, "이분 탐색 19"); c.eq(Math.floor(Math.log2(300000)) + 1, 19, "식");
  c.has("⌊log₂ 300,000⌋ + 1 = 19페이지", "본문"); c.near(19 * 100e-6 * 1e3, 1.9, 1e-9, "SSD 1.9 ms"); c.near(19 * 10e-3 * 1e3, 190, 1e-9, "HDD 190 ms"); c.has("SSD에서 1.9 ms, HDD에서 190 ms", "본문");
  c.eq(300000 * 80, 24e6, "페이지당 80행"); c.near(300000 * 8192 / 1e9, 2.46, 0.005, "SSD 순차 2.46초"); c.has("SSD에서 순차로 읽어도 2.46초", "도입");
  c.eq(300000 / 2, 150000, "평균 절반"); c.has("평균 150,000페이지", "본문");
  c.eq(DB.fanout({ keyBytes: 8, ptrBytes: 8 }), 512, "항목 16바이트 512개"); c.eq(Math.floor(8192 / 16), 512, "8 KB / 16 B");
  c.eq(F.sparseLevels(300000, 512), [586, 2, 1], "586 → 2 → 1"); c.eq(G1.lv, [586, 2, 1], "그림 10-1");
  c.has("300,000개 항목은 586페이지다", "본문"); c.has("586페이지의 첫 키를 모으면 2페이지, 그 2페이지의 첫 키를 모으면 1페이지다", "본문"); c.has("인덱스 3페이지와 데이터 1페이지로 모두 4페이지", "본문");
  // whatif 10⁹
  const lv9 = F.sparseLevels(1e9, 512);
  c.eq(lv9, [1953125, 3815, 8, 1], "10⁹ 층"); c.eq(lv9.length + 1, 5, "5페이지"); c.eq(F.binSearchPages(1e9), 30, "이분 탐색 30");
  c.has("1,953,125 → 3,815 → 8 → 1로 인덱스가 4층", "whatif 해설"); c.near(Math.pow(512, 4) / 1e10, 6.9, 0.05, "512⁴ ≈ 6.9 × 10¹⁰"); c.has("512⁴ ≈ 6.9 × 10¹⁰", "whatif 해설");
  c.has("19페이지에서 30페이지로, 다단계 인덱스는 4페이지에서 5페이지로", "whatif 해설"); c.eq(1e9 * 8192 / 1e12, 8.192, "8 TB");
  // 시뮬레이터: 항목 16개면 층이 늘지만 이분 탐색보다는 낮다, 1,000배에 1~2페이지
  [1000, 1e4, 1e5, 300000, 1e6, 1e7, 1e8, 1e9].forEach((P) => {
    [16, 32, 64, 128, 512, 1024].forEach((f) => c.ok(F.sparseLevels(P, f).length + 1 <= F.binSearchPages(P), "다단계 ≤ 이분 탐색"));
    if (P <= 1e6) { const d = F.sparseLevels(P * 1000, 512).length - F.sparseLevels(P, 512).length; c.ok(d >= 1 && d <= 2, "1,000배에 1~2페이지"); const b = F.binSearchPages(P * 1000) - F.binSearchPages(P); c.ok(b >= 9 && b <= 11, "이분 탐색은 10페이지 남짓"); }
  });
  c.ok(F.sparseLevels(300000, 16).length > 3, "항목 16이면 층이 는다");
  // binSearchPages = 실제 이분 탐색의 최악 읽기 횟수(작은 P 전수)
  for (let P = 1; P <= 600; P++) { let worst = 0; const probe = (lo, hi, d) => { if (lo > hi) { worst = Math.max(worst, d); return; } const m = (lo + hi) >> 1; worst = Math.max(worst, d + 1); probe(lo, m - 1, d + 1); probe(m + 1, hi, d + 1); }; probe(0, P - 1, 0); c.eq(F.binSearchPages(P), worst, "이분 탐색 최악 " + P); }
}

/* 2. 구조와 탐색: 그림 10-2 */
{
  const t = G2.t, s = t.snapshot(), st = F.treeStats(s, 3);
  c.eq([st.height, st.nodes, t.height(), t.nodeCount()], [3, 11, 3, 11], "높이 3, 노드 11개"); c.has("(높이 3, 노드 11개)", "그림 설명");
  c.eq(s.keys, [25, 37], "루트 25 37"); c.eq(F.childIndex(s.keys, 28), 1, "가운데 자식"); const mid = s.children[1];
  c.eq(mid.keys, [30], "가운데 자식 (30)"); c.eq(F.childIndex(mid.keys, 28), 0, "왼쪽"); c.eq(mid.children[0].keys, [25, 28], "리프 [25 28]");
  c.eq(t.search(28).pagesRead, 3, "3페이지"); c.has("25 ≤ 28 < 37이므로 가운데 자식, 거기서 28 < 30이므로 왼쪽 자식으로 가서 리프에 닿는다", "그림 설명"); c.has("굵은 테두리가 읽은 3페이지", "그림 설명");
  c.eq(t.check(), [], "그림 10-2 불변식");
  // 불변식 최소 개수 문구(m = L = 3: 리프 2, 내부 1)
  c.eq([Math.ceil(3 / 2), Math.floor(3 / 2)], [2, 1], "최소는 리프 2개, 내부 1개"); c.has("(최소는 리프 2개, 내부 1개)", "삭제 절");
  // childIndex/judgeChild = DB.bptree의 탐색 경로(직접 해보기와 같은 트리)
  for (let seed = 1; seed <= 200; seed++) {
    const r = DB.rng(seed), keys = r.sample(DB.range(99, (i) => i + 1), 30), tt = build(keys, 4), snap = tt.snapshot();
    c.eq(tt.check(), [], "연습 트리 불변식");
    for (let x = 0; x <= 100; x++) {
      let n = snap; const path = [n.id];
      while (!n.leaf) {
        const want = F.childIndex(n.keys, x);
        for (let p = 0; p <= n.keys.length; p++) { const j = F.judgeChild(n.keys, x, p); c.eq(j.ok, p === want, "판정"); c.eq(j.want, want, "정답 자식"); if (!j.ok) c.ok(j.why.length > 10, "이유"); }
        // 고른 자식 아래의 키는 라벨 범위 안
        const lab = F.childLabel(n.keys, want), lo = want ? n.keys[want - 1] : -Infinity, hi = want < n.keys.length ? n.keys[want] : Infinity;
        c.ok(lo <= x && x < hi && lab.includes("x"), "kᵢ ≤ x < kᵢ₊₁");
        n = n.children[want]; path.push(n.id);
      }
      const sr = tt.search(x);
      c.eq(path, sr.path, "경로 = DB.bptree 경로"); c.eq(path.length, sr.pagesRead, "읽은 페이지"); c.eq(n.keys.includes(x), sr.found, "찾음");
    }
  }
  c.eq(F.childLabel([33, 59], 0), "x < 33", "라벨"); c.eq(F.childLabel([33, 59], 1), "33 ≤ x < 59", "라벨"); c.eq(F.childLabel([33, 59], 2), "59 ≤ x", "라벨");
  // 퀴즈: (20 40 60)에서 40 → 3번째
  c.eq(F.childIndex([20, 40, 60], 40) + 1, 3, "퀴즈 3번째 자식");
  // 찾는 키의 절반쯤은 트리에 있다(r() < 0.5) — 표본 확인
  let inTree = 0; for (let seed = 1; seed <= 400; seed++) { const r = DB.rng(seed), keys = r.sample(DB.range(99, (i) => i + 1), 30); build(keys, 4); const tg = r() < 0.5 ? keys[r.int(keys.length)] : 1 + r.int(99); if (keys.includes(tg)) inTree++; }
  c.ok(inTree / 400 > 0.5 && inTree / 400 < 0.75, "절반쯤 + 우연히 맞는 키");
}

/* 3. 점 탐색과 범위 검색 */
{
  const t = G2.t, r = t.range(15, 30);
  c.eq(r.keys, [15, 18, 22, 25, 28, 30], "15~30의 키"); c.eq([r.pagesRead, r.leavesRead], [6, 4], "6페이지 = 2 + 4");
  c.has("내부 노드 2개와 리프 4개, 모두 6페이지를 읽어 키 15, 18, 22, 25, 28, 30의 6개", "본문"); c.has("28을 찾을 때 3페이지", "본문");
  // 시뮬레이터 전 범위: 길이 0이면 높이, 내부 읽기는 h − 1, 리프 수는 걸친 리프 수
  [3, 4, 6].forEach((m) => {
    for (let n = 10; n <= 120; n += 10) {
      const tt = build(DB.rng(7).shuffle(DB.range(n, (i) => i + 1)), m), h = tt.height(), snap = tt.snapshot(), L = F.layoutTree(snap, { kw: 26, gap: 12, levelH: 60 });
      for (let lo = 1; lo <= 120; lo += 7) {
        { const lf = leafOf(snap, lo), extra = lf.keys[lf.keys.length - 1] === lo && lf.next != null ? 1 : 0; c.eq(tt.range(lo, lo).pagesRead, h + extra, "길이 0 = 높이(마지막 키면 + 1)"); }
        for (const len of [0, 5, 15, 40, 60]) {
          const rr = tt.range(lo, lo + len);
          c.eq(rr.pagesRead - rr.leavesRead, h - 1, "(h − 1) + 리프"); c.eq(rr.keys, DB.range(n, (i) => i + 1).filter((k) => k >= lo && k <= lo + len), "결과 키");
          // 시뮬레이터가 칠하는 리프 = 시작 리프부터 leavesRead개, 범위 키는 그 안에 있다
          const ids = L.leaves.map((x) => x.id), sp = tt.search(lo).path, st = ids.indexOf(sp[sp.length - 1]), got = L.leaves.slice(st, st + rr.leavesRead).flatMap((x) => x.keys);
          c.ok(st >= 0 && rr.keys.every((k) => got.includes(k)), "칠한 리프가 결과를 덮는다");
        }
      }
    }
  });
  c.ok([3, 4, 6].every((m, i, a) => !i || (F.treeStats(build(DB.rng(7).shuffle(DB.range(60, (k) => k + 1)), m).snapshot(), m).leaves < F.treeStats(build(DB.rng(7).shuffle(DB.range(60, (k) => k + 1)), a[i - 1]).snapshot(), a[i - 1]).leaves)), "m이 크면 리프가 준다");
  const h3 = build(DB.rng(7).shuffle(DB.range(60, (k) => k + 1)), 3).height(), h6 = build(DB.rng(7).shuffle(DB.range(60, (k) => k + 1)), 6).height(); c.ok(h6 < h3, "높이도 준다");
  // 퀴즈: 높이 3, 리프 5개 → 7, 다시 내려가면 15
  c.eq(3 - 1 + 5, 7, "퀴즈 7"); c.eq(3 * 5, 15, "퀴즈 15");
}

/* 4. 삽입: 그림 10-3, whatif 55, 퀴즈 */
{
  const g = G3, ls = g.leafSplit, is = g.inSplit;
  c.eq([ls.sepKey, is.sepKey], [90, 70], "90 복사, 70 올림"); c.eq(F.classifyInsert(g.ev), 3, "루트까지");
  c.eq(F.treeStats(g.before, 3).height, 2, "전 높이 2"); c.eq(F.treeStats(g.after, 3).height, 3, "후 높이 3");
  c.eq(g.before.keys, [30, 50, 70], "전 루트"); c.eq(g.after.keys, [70], "새 루트 70"); c.eq(g.after.children.map((x) => x.keys), [[30, 50], [90]], "내부 [30 50], [90]");
  c.eq(F.treeStats(g.after, 3).perLevel, [1, 2, 5], "층별 노드"); const leaves = []; (function go(n) { if (n.leaf) leaves.push(n.keys); else n.children.forEach(go); })(g.after);
  c.eq(leaves, [[10, 20], [30, 40], [50, 60], [70, 80], [90, 100]], "리프");
  c.has("꽉 찬 리프 [70 80 90]이 [70 80]과 [90 100]으로 나뉘며 90을 부모에 복사한다", "그림 설명"); c.has("키 4개(30 50 70 90)로 넘쳐 [30 50]과 [90]으로 나뉘고 가운데 70을 새 루트로 올린다", "그림 설명");
  c.has("90은 리프와 내부 노드에 두 번, 70은 루트에 한 번 나타난다", "그림 설명");
  // 분할 규칙: 왼쪽 ⌈(L+1)/2⌉, 내부 왼쪽 ⌈m/2⌉, 오른쪽 ⌊m/2⌋
  [3, 4, 5, 6].forEach((m) => {
    const t = DB.bptree({ maxKeys: m, leafMax: m }); const r = DB.rng(m);
    r.shuffle(DB.range(300, (i) => i + 1)).forEach((k) => t.insert(k).events.filter((e) => e.type === "split").forEach((e) => {
      if (e.mode === "copyUp") c.eq([e.left, e.right], [Math.ceil((m + 1) / 2), m + 1 - Math.ceil((m + 1) / 2)], "리프 분할 크기");
      else c.eq([e.left, e.right], [Math.ceil(m / 2), Math.floor(m / 2)], "내부 분할 크기");
    }));
  });
  // whatif 55
  const t55 = build(FIGS.SEQ, 3), e55 = t55.insert(55).events; c.eq(F.classifyInsert(e55), 0, "55는 분할 없음"); c.eq(leafOf(t55.snapshot(), 55).keys, [50, 55, 60], "[50 55 60]");
  c.has("리프 [50 60]에 들어가 [50 55 60]이 될 뿐 분할은 없다", "whatif"); c.has("50 ≤ 55 < 70이므로 세 번째 리프 [50 60]", "whatif 해설");
  // 퀴즈: [10 20 30]에 25
  const tq = build([10, 20, 30], 3); tq.insert(25); const sq = tq.snapshot();
  c.eq([sq.keys, sq.children.map((x) => x.keys)], [[25], [[10, 20], [25, 30]]], "퀴즈 [10 20] [25 30] 루트 25"); c.eq(Math.ceil(4 / 2), 2, "⌈4/2⌉ = 2");
  // classifyInsert, touchedPages를 사건 목록과 독립 계산으로 맞춘다
  for (let seed = 1; seed <= 150; seed++) {
    const r = DB.rng(seed), m = 3 + (seed % 3), t = DB.bptree({ maxKeys: m, leafMax: m });
    r.shuffle(DB.range(80, (i) => i + 1)).concat([5, 17]).forEach((k) => {
      const h0 = t.height(), n0 = t.nodeCount(), ev = t.insert(k).events, cl = F.classifyInsert(ev), splits = ev.filter((e) => e.type === "split").length;
      if (cl === -1) c.eq(t.nodeCount(), n0, "중복");
      else { c.eq(t.height() - h0, cl === 3 ? 1 : 0, "루트 분할 ⇔ 높이 +1"); c.eq(t.nodeCount() - n0, splits + (cl === 3 ? 1 : 0), "새 노드 수"); c.eq(cl === 0, splits === 0, "분할 없음"); if (cl === 1) c.eq(splits, 1, "리프만"); if (cl === 2) c.ok(splits >= 2, "내부 분할"); }
      const tp = F.touchedPages(ev); c.eq(tp.read, h0, "읽은 페이지 = 높이");
      if (cl === 0) c.eq(tp.wrote, 1, "리프 하나 쓰기"); if (cl > 0) c.eq(tp.wrote, 2 * splits + 1 + (cl === 3 ? 0 : 0), "분할마다 2페이지 + 부모");
    });
    c.eq(t.check(), [], "불변식");
  }
  // 분할 예측 연습: 네 경우가 모두 나온다, 후보는 키에 없는 수
  const seen = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const r = DB.rng(seed), n = 10 + r.int(7), keys = r.sample(DB.range(90, (i) => i + 1), n), have = new Set(keys), cands = [[], [], [], []];
    c.ok(n >= 10 && n <= 16, "키 10~16개");
    for (let k = 1; k <= 99; k++) if (!have.has(k)) { const cl = F.classifyInsert(build(keys, 3).insert(k).events); c.ok(cl >= 0, "후보는 중복이 아니다"); cands[cl].push(k); }
    const avail = [0, 1, 2, 3].filter((x) => cands[x].length); c.ok(avail.length >= 1, "고를 경우가 있다");
    const cc = avail[(seed + r.int(4)) % avail.length], key = cands[cc][r.int(cands[cc].length)]; seen.add(cc);
    c.eq(F.classifyInsert(build(keys, 3).insert(key).events), cc, "문제의 정답");
  }
  c.eq([...seen].sort(), [0, 1, 2, 3], "네 경우가 모두 나온다");
}

/* 5. 삭제: 그림 10-2 트리에서 */
{
  const del = (k) => { const t = build(FIGS.FIG_KEYS, 3), ev = t.delete(k).events; c.eq(t.check(), [], "삭제 뒤 불변식"); return { t, ev, s: t.snapshot(), ty: ev.map((e) => e.type) }; };
  const a = del(47); c.ok(!a.ty.includes("underflow"), "47 그냥 지움"); c.ok(findNode(a.s, [45, 50]), "[45 50]");
  const b = del(41), bb = b.ev.find((e) => e.type === "borrow"); c.eq([bb.side, bb.key, bb.sepKey], ["right", 45, 47], "41: 오른쪽에서 45를 빌림, 구분 키 47"); c.ok(findNode(b.s, [37, 45]) && findNode(b.s, [47, 50]), "[37 45] [47 50]");
  c.has("오른쪽 형제 [45 47 50]에서 45를 빌려 [37 45]와 [47 50]이 되고 부모의 구분 키가 47로 바뀐다", "본문");
  const d = del(5), dm = d.ev.find((e) => e.type === "merge"); c.ok(!d.ty.includes("borrow"), "5: 빌리지 않음"); c.eq(dm.sepKey, 12, "부모에서 12가 빠짐"); c.ok(findNode(d.s, [8, 12, 15]), "[8 12 15]");
  c.has("합쳐 [8 12 15]가 되고, 부모에서 12가 빠진다", "본문");
  const e = del(33), em = e.ev.find((x) => x.type === "merge"), eb = e.ev.find((x) => x.type === "borrow");
  c.ok(em && eb && e.ev.indexOf(em) < e.ev.indexOf(eb), "33: 합친 뒤 빌림"); c.eq(eb.side, "left", "왼쪽 형제에게서"); c.ok(findNode(e.s, [25, 28, 30]), "[25 28 30]");
  c.ok(e.s.keys.includes(18) && !e.s.keys.includes(25), "18이 루트로, 25가 내려옴"); c.has("왼쪽 형제 (12 18)에게서 회전으로 하나를 빌려, 18은 루트로 오르고 루트의 25가 내려온다", "본문");
  c.ok(findNode(build(FIGS.FIG_KEYS, 3).snapshot(), [12, 18]), "(12 18)");
  // 41을 지운 뒤에도 구분 키 사본을 둔다는 말: 지워도 다른 구분 키는 남는다
  const inner = (n) => (n.leaf ? [] : n.keys.concat(...n.children.map(inner)));
  { const t3 = build(FIGS.FIG_KEYS, 3), ev = t3.delete(45).events; c.ok(!ev.some((e) => e.type === "underflow"), "45 그냥 지움"); c.ok(findNode(t3.snapshot(), [47, 50]) && inner(t3.snapshot()).includes(45), "구분 키 45가 남는다"); c.has("리프 [45 47 50]이 [47 50]이 되지만 부모의 구분 키 45는 남는다", "본문"); }
  c.ok(FIGS.FIG_KEYS.some((k) => { const t2 = build(FIGS.FIG_KEYS, 3); t2.delete(k); return inner(t2.snapshot()).includes(k) && !t2.search(k).found; }), "지운 키가 구분 키로 남을 수 있다");
  // 무작위 삽입·삭제: 불변식과 높이 감소(shrink-root ⇔ 높이 −1)
  for (let seed = 1; seed <= 120; seed++) {
    const r = DB.rng(seed), m = 3 + (seed % 4), t = DB.bptree({ maxKeys: m, leafMax: m }), ks = r.shuffle(DB.range(120, (i) => i + 1));
    ks.forEach((k) => t.insert(k));
    r.shuffle(ks.slice()).forEach((k) => { const h0 = t.height(), ev = t.delete(k).events; c.eq(h0 - t.height(), ev.some((x) => x.type === "shrink-root") ? 1 : 0, "루트가 비면 높이 −1"); });
    c.eq(t.check(), [], "다 지운 뒤"); c.eq(t.height(), 1, "높이 1");
  }
}

/* 6. 팬아웃과 높이 */
{
  c.eq(Math.floor((8192 + 8) / (8 + 8)), 512, "8200/16"); c.eq(DB.fanout({ keyBytes: 8, ptrBytes: 8 }), 512, "DB.fanout"); c.ok(c.html.includes("\\left\\lfloor \\frac{8200}{16} \\right\\rfloor = 512"), "공식");
  c.eq(Math.ceil(24e6 / 512), 46875, "리프 46,875"); c.eq(Math.ceil(46875 / 512), 92, "92"); c.eq(DB.btreeHeight(24e6, 512), 3, "높이 3");
  c.has("⌈24,000,000 / 512⌉ = 46,875페이지, 그 위층은 ⌈46,875 / 512⌉ = 92페이지", "본문");
  c.eq(Math.pow(512, 3), 134217728, "512³"); c.has("512³ = 134,217,728개", "본문"); c.ok(134217728 / 24e6 > 5, "다섯 배로 늘어도");
  c.eq(Math.floor(512 * 0.7), 358, "70% 팬아웃 358"); c.ok(Math.pow(358, 3) > 45e6, "4,500만이 넘어"); c.eq(DB.btreeHeight(24e6, 358), 3, "70%도 3층");
  c.eq(Math.ceil(Math.log2(24e6 + 1)), 25, "이진 트리 25층");
  c.eq(93 * 8192, 761856, "93페이지"); c.has("93페이지(약 762 KB)", "본문"); c.eq(46875 * 8192, 384e6, "약 384 MB"); c.has("46,875페이지(약 384 MB)", "본문");
  c.near(2 * 100e-6 * 1e3, 0.2, 1e-12, "0.2 ms"); c.has("SSD 가정에서 0.2 ms", "본문");
  c.eq(Math.floor((8192 + 32) / (32 + 8)), 205, "32바이트 205"); c.eq(DB.fanout({ keyBytes: 32, ptrBytes: 8 }), 205, "DB.fanout 32"); c.eq(DB.btreeHeight(24e6, 205), 4, "4층"); c.has("f = ⌊8,224 / 40⌋ = 205", "본문");
  // whatif 1억
  c.eq(Math.ceil(1e8 / 512), 195313, "195,313"); c.eq(Math.ceil(195313 / 512), 382, "382"); c.eq(DB.btreeHeight(1e8, 512), 3, "3층"); c.eq(512 * 512, 262144, "512²"); c.eq(Math.ceil(Math.log2(1e8 + 1)), 27, "27");
  c.has("195,313페이지 → 382페이지 → 1페이지로 3층", "whatif 해설"); c.has("512² = 262,144개", "whatif 해설"); c.near(Math.pow(512, 3) / 1e8, 1.34, 0.005, "1.34억");
  // 퀴즈 1: 팬아웃 100
  c.eq(DB.btreeHeight(1e6, 100), 3, "퀴즈 3"); c.eq(Math.ceil(Math.log2(1e6 + 1)), 20, "퀴즈 20");
  // 시뮬레이터: 층별 1 → 92 → 46,875
  const lv = []; let x = Math.ceil(24e6 / 512); lv.push(x); while (x > 1) { x = Math.ceil(x / 512); lv.push(x); } c.eq(lv.reverse(), [1, 92, 46875], "층별 페이지"); c.has("1 → 92 → 46,875", "시뮬레이터 설명");
  c.eq(F.sparseLevels(46875, 512), [92, 1], "sparseLevels로도 같다");
  // DB.btreeHeight = 층을 직접 세기
  [2, 3, 7, 100, 205, 358, 512].forEach((f) => [1, 2, f, f + 1, f * f, f * f + 1, 24e6, 1e8].forEach((n) => { let h = 1, c0 = Math.ceil(n / f); while (c0 > 1) { c0 = Math.ceil(c0 / f); h++; } c.eq(DB.btreeHeight(n, f), h, `btreeHeight(${n}, ${f})`); }));
}

/* 7. 대량 적재 */
{
  const R = F.buildCompare(5000, 64, 0.9, 1), P = (v) => r1(v * 100);
  c.eq([P(R.seq.leafFill), P(R.rnd.leafFill), P(R.bulk.leafFill)], [51.7, 68.5, 89.8], "리프 채움");
  c.eq([R.seq.writes, R.rnd.writes, R.bulk.writes], [5306, 5228, 90], "고친 페이지 수"); c.eq([R.seq.splits, R.rnd.splits], [153, 114], "분할");
  c.has("리프 채움이 51.7%, 68.5%, 89.8%이고 고친 페이지 수가 5,306번, 5,228번, 90번", "시뮬레이터 설명");
  c.eq(R.bulk.writes, R.bulk.nodes, "대량 적재는 노드마다 한 번");
  [R.seq, R.rnd, R.bulk].forEach((x) => c.eq(x.keys, 5000, "키 5,000개"));
  // m = 4에서는 정렬 순서의 채움이 더 높다(왼쪽 3/4 = 75%)
  const R4 = F.buildCompare(5000, 4, 0.9, 1); c.ok(R4.seq.leafFill > R4.rnd.leafFill, "m = 4: 정렬이 더 높다"); c.eq(Math.ceil(5 / 2) / 4, 0.75, "75%");
  c.ok(Math.abs(R4.seq.leafFill - 0.75) < 0.01, "정렬 순서 m = 4는 약 75%");
  // 큰 노드에서 정렬은 절반 남짓, 무작위는 70% 안팎(여러 시드)
  for (let seed = 1; seed <= 5; seed++) { const Rs = F.buildCompare(5000, 64, 1, seed); c.ok(Rs.seq.leafFill > 0.5 && Rs.seq.leafFill < 0.55, "절반 남짓"); c.ok(Rs.rnd.leafFill > 0.64 && Rs.rnd.leafFill < 0.75, "70% 안팎"); c.ok(Rs.bulk.leaves <= Math.min(Rs.seq.leaves, Rs.rnd.leaves), "100%면 리프가 가장 적다"); }
  c.has("무작위 순서면 리프가 평균 70% 안팎으로 차고", "본문");
  // 슬라이더 전 범위에서 불변식과 키 수
  [4, 16, 64].forEach((m) => [200, 1000, 5000].forEach((n) => [0.5, 0.75, 1].forEach((f) => { const Rx = F.buildCompare(n, m, f, 2); ["seq", "rnd", "bulk"].forEach((k) => c.eq(Rx[k].keys, n, "키 수")); c.ok(Rx.bulk.writes < Rx.rnd.writes, "대량 적재 쓰기가 적다"); })));
  // treeStats = DB.bptree의 집계
  const t = DB.bptree({ maxKeys: 5, leafMax: 5 }); DB.rng(3).shuffle(DB.range(200, (i) => i + 1)).forEach((k) => t.insert(k)); const st = F.treeStats(t.snapshot(), 5);
  c.eq([st.height, st.nodes, st.keys], [t.height(), t.nodeCount(), 200], "treeStats");
}

/* 8. layoutTree: 같은 층에서 겹치지 않고, 리프 순서 = 형제 사슬 순서, 부모는 자식 위 가운데 */
for (let seed = 1; seed <= 80; seed++) {
  const m = 3 + (seed % 4), t = build(DB.rng(seed).sample(DB.range(150, (i) => i + 1), 10 + seed), m), snap = t.snapshot(), L = F.layoutTree(snap, { kw: 20, gap: 7, levelH: 60 });
  c.eq(L.nodes.length, t.nodeCount(), "노드 수"); c.eq(L.depth, t.height(), "깊이");
  for (let d = 0; d < L.depth; d++) { const row = L.nodes.filter((n) => n.depth === d).sort((a, b) => a.x - b.x); row.forEach((n, i) => { if (i) c.ok(row[i - 1].x + row[i - 1].w <= n.x + 1e-9, "겹치지 않는다"); }); }
  c.ok(L.nodes.every((n) => n.x >= -1e-9 && n.x + n.w <= L.width + 1e-9), "폭 안");
  const flat = L.leaves.flatMap((n) => n.keys); c.eq(flat, flat.slice().sort((a, b) => a - b), "리프는 키 순서");
  let id = L.leaves[0].id; const chain = []; const byId = new Map(); (function go(n) { byId.set(n.id, n); (n.children || []).forEach(go); })(snap);
  while (id != null) { chain.push(id); id = byId.get(id).next; } c.eq(chain, L.leaves.map((n) => n.id), "형제 사슬");
  L.nodes.filter((n) => !n.leaf).forEach((n) => { const ks = L.nodes.filter((k) => n.kids.includes(k.id)); c.near(n.x + n.w / 2, (Math.min(...ks.map((k) => k.x)) + Math.max(...ks.map((k) => k.x + k.w))) / 2, 1e-9, "가운데"); });
  c.eq(L.edges.length, t.nodeCount() - 1, "간선 = 노드 − 1");
}
/* 9. 조사: 숫자를 읽은 소리의 받침 */
{
  const W = { 1: "일", 2: "이", 3: "삼", 4: "사", 5: "오", 6: "육", 7: "칠", 8: "팔", 9: "구" }, last = (n) => (n % 10 ? W[n % 10] : n === 0 ? "영" : n % 1e4 === 0 ? "만" : n % 1000 === 0 ? "천" : n % 100 === 0 ? "백" : "십");
  const hasB = (syl) => (syl.charCodeAt(0) - 0xac00) % 28 !== 0;
  for (let n = 0; n <= 20000; n++) { const b = hasB(last(n)); c.eq(F.josa(n, "을를"), n + (b ? "을" : "를"), "을/를 " + n); c.eq(F.josa(n, "이가"), n + (b ? "이" : "가"), "이/가"); }
  c.eq([F.josa(90, "을를"), F.josa(70, "을를"), F.josa(45, "은는"), F.josa(20, "은는")], ["90을", "70을", "45는", "20은"], "예");
  c.ok(G3.s.includes("90을 부모에 복사") && G3.s.includes("70을 위로 올림"), "그림 10-3 조사");
}
c.done();
