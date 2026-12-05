/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 14장 쿼리 최적화: 본문 숫자, 그림 14-1~14-4, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-optimizer.cjs --print   그림 SVG 안쪽을 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");
const f = DB.big;
const r1 = (v) => +v.toFixed(1);

const c = check("optimizer");
const fn = (n, d) => c.fn(n, d);
const pushSizes = fn("pushSizes"), qError = fn("qError"), histMAE = fn("histMAE"), corrRows = fn("corrRows"), corrDB = fn("corrDB");
const selinger = fn("selinger"), orderCost = fn("orderCost"), orderProblem = fn("orderProblem"), judgeOrder = fn("judgeOrder", ["orderCost"]), staleModel = fn("staleModel");
const BIG = DB.sample("big");
const q = (s) => { const r = DB.sql(s, BIG); if (!r.ok) throw new Error(r.error); return r.rows; };
const REL5 = [{ name: "m", rows: 200 }, { name: "o", rows: 5000 }, { name: "oi", rows: 10071 }, { name: "b", rows: 125 }, { name: "p", rows: 30 }];
const PRED5 = [{ a: "m", b: "o", sel: 1 / 2000 }, { a: "o", b: "oi", sel: 1 / 5000 }, { a: "oi", b: "b", sel: 1 / 1000 }, { a: "b", b: "p", sel: 1 / 30 }];
c.ok(c.html.includes(`const REL5 = [{ name: "m", rows: 200 }, { name: "o", rows: 5000 }, { name: "oi", rows: 10071 }, { name: "b", rows: 125 }, { name: "p", rows: 30 }];`), "REL5가 검사와 같다");
c.ok(c.html.includes(`const PRED5 = [{ a: "m", b: "o", sel: 1 / 2000 }, { a: "o", b: "oi", sel: 1 / 5000 }, { a: "oi", b: "b", sel: 1 / 1000 }, { a: "b", b: "p", sel: 1 / 30 }];`), "PRED5가 검사와 같다");
const MID = q("SELECT member_id FROM orders").map((r) => r[0]), BOOK = q("SELECT book_id FROM order_items").map((r) => r[0]);

/* ---------------------------------------------------------------- 그림 */
const FIGS = (function () {
  const box = (x, y, w, h, cls, label, sub) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" class="${cls} s-line"/><text x="${x + w / 2}" y="${y + (sub ? h / 2 - 2 : h / 2 + 5)}" text-anchor="middle" class="t" style="font-weight:700;font-size:13px">${label}</text>` + (sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 14}" text-anchor="middle" class="t-dim t-mono" style="font-size:12px">${sub}</text>` : "");
  const ln = (x1, y1, x2, y2) => `<path d="M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}" class="s-line"/>`;
  // 그림 14-1: 선택을 위에서 vs 아래로
  function fig1() {
    const A = pushSizes(BIG, "제주", 5, false, false), Bp = pushSizes(BIG, "제주", 5, true, true);
    const tree = (x0, title, R, pushed) => {
      let s = `<text x="${x0 + 180}" y="20" text-anchor="middle" class="t" style="font-weight:700">${title}</text>`;
      const bw = 82, bh = 38, xs = [x0, x0 + 92, x0 + 184, x0 + 276], yb = 280, names = ["members", "orders", "order_items", "books"], scan = [2000, 5000, 10071, 1000];
      const tops = [yb, yb, yb, yb];
      names.forEach((nm, i) => { s += box(xs[i], yb, bw, bh, "f-surface", nm, f(scan[i]) + "행"); });
      if (pushed) [[0, "σ city", R.scans.m], [3, "σ category", R.scans.b]].forEach(([i, l, n]) => { const y = yb - 54; s += ln(xs[i] + bw / 2, yb, xs[i] + bw / 2, y + bh) + box(xs[i], y, bw, bh, "f-acc-soft", l, f(n) + "행"); tops[i] = y; });
      let px = xs[0], py = tops[0];
      R.joins.forEach((n, k) => {
        const x = (px + xs[k + 1]) / 2 + 6, y = Math.min(py, tops[k + 1]) - 58;
        s += ln(x + bw / 2, y + bh, px + bw / 2, py) + ln(x + bw / 2, y + bh, xs[k + 1] + bw / 2, tops[k + 1]) + box(x, y, bw, bh, "f-elev", "⋈", f(n) + "행");
        px = x; py = y;
      });
      if (!pushed) { const y = py - 54; s += ln(px + bw / 2, y + bh, px + bw / 2, py) + box(px + bw + 8, y + 4, bw + 16, bh, "f-acc-soft", "σ 두 조건", f(R.final) + "행") + ln(px + bw + 8, y + 4 + bh / 2, px + bw / 2, py); }
      s += `<text x="${x0 + 180}" y="${pushed ? 46 : 46}" text-anchor="middle" class="t-acc" style="font-weight:700">C_out = ${f(R.cout)}행</text>`;
      return s;
    };
    return { s: tree(20, "조건을 맨 위에서", A, false) + tree(420, "조건을 스캔 위로", Bp, true), A, Bp };
  }
  // 그림 14-2: 등폭 vs 등깊이(구간 10개)
  function fig2() {
    const W = DB.hist.equiWidth(MID, 10), D = DB.hist.equiDepth(MID, 10), mn = W.min, mx = W.max;
    const dens = (b) => b.count / Math.max(1, b.hi - b.lo);
    const top = Math.max(...W.buckets.map(dens), ...D.buckets.map(dens));
    const panel = (x0, title, H, cls) => {
      const pw = 340, ph = 190, y0 = 40, X = (v) => x0 + ((v - mn) / (mx - mn)) * pw, Y = (d) => y0 + ph - (d / top) * ph;
      let s = `<text x="${x0 + pw / 2}" y="22" text-anchor="middle" class="t" style="font-weight:700">${title}</text>`;
      H.buckets.forEach((b) => { const x = X(b.lo), w = Math.max(1, X(b.hi) - X(b.lo)), y = Y(dens(b)); s += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(y0 + ph - y)}" class="${cls} s-line"/>`; });
      s += `<path d="M${x0} ${y0 + ph}H${x0 + pw}" class="s-axis"/><text x="${x0}" y="${y0 + ph + 16}" class="t-dim t-mono" style="font-size:11px">${mn}</text><text x="${x0 + pw}" y="${y0 + ph + 16}" text-anchor="end" class="t-dim t-mono" style="font-size:11px">${f(mx)}</text><text x="${x0 + pw / 2}" y="${y0 + ph + 30}" text-anchor="middle" class="t-dim" style="font-size:12px">member_id</text>`;
      const b0 = H.buckets[0];
      s += `<text x="${r1(X(b0.lo) + 4)}" y="${r1(Y(dens(b0)) - 6)}" class="t-mono" style="font-size:12px">첫 구간 ${f(b0.count)}행</text>`;
      return s;
    };
    return { s: panel(30, "등폭: 폭이 같은 구간 10개", W, "f-acc-soft") + panel(430, "등깊이: 행 수가 같은 구간 10개", D, "f-acc2-soft"), W, D };
  }
  // 그림 14-3: 왼쪽 깊은 트리 vs 덤불 트리
  function fig3() {
    const leaf = (x, y, l) => `<circle cx="${x}" cy="${y}" r="17" class="f-surface s-line"/><text x="${x}" y="${y + 5}" text-anchor="middle" class="t" style="font-weight:700;font-size:13px">${l}</text>`;
    const join = (x, y) => `<circle cx="${x}" cy="${y}" r="15" class="f-acc-soft s-acc"/><text x="${x}" y="${y + 5}" text-anchor="middle" class="t" style="font-size:14px">⋈</text>`;
    let s = `<text x="200" y="22" text-anchor="middle" class="t" style="font-weight:700">왼쪽 깊은 트리 (((m ⋈ o) ⋈ oi) ⋈ b)</text><text x="600" y="22" text-anchor="middle" class="t" style="font-weight:700">덤불 트리 ((m ⋈ o) ⋈ (oi ⋈ b))</text>`;
    s += ln(250, 62, 200, 112) + ln(250, 62, 300, 112) + ln(200, 112, 150, 162) + ln(200, 112, 250, 162) + ln(150, 162, 100, 212) + ln(150, 162, 200, 212);
    s += join(250, 62) + join(200, 112) + join(150, 162) + leaf(100, 212, "m") + leaf(200, 212, "o") + leaf(250, 162, "oi") + leaf(300, 112, "b");
    s += ln(600, 70, 520, 130) + ln(600, 70, 680, 130) + ln(520, 130, 480, 190) + ln(520, 130, 560, 190) + ln(680, 130, 640, 190) + ln(680, 130, 720, 190);
    s += join(600, 70) + join(520, 130) + join(680, 130) + leaf(480, 190, "m") + leaf(560, 190, "o") + leaf(640, 190, "oi") + leaf(720, 190, "b");
    s += `<text x="200" y="244" text-anchor="middle" class="t-acc" style="font-weight:700">n = 4: ${DB.countJoinTrees(4)}가지</text><text x="600" y="244" text-anchor="middle" class="t-acc" style="font-weight:700">n = 4: ${DB.countJoinTrees(4, "bushy")}가지</text>`;
    return { s };
  }
  // 그림 14-4: 테이블 4개의 동적 계획법 표
  function fig4() {
    const rels = REL5.slice(0, 4), S = selinger(rels, PRED5), best = S.best.order, onPath = (set) => set.length === new Set(best.slice(0, set.length)).size && set.every((x) => best.slice(0, set.length).includes(x));
    const rows = [rels.map((r) => ({ set: [r.name], cost: 0, rows: r.rows }))];
    [2, 3, 4].forEach((k) => rows.push(S.table.filter((t) => t.set.length === k)));
    let s = "";
    rows.forEach((row, li) => {
      const y = 230 - li * 66, n = row.length, bw = 112, gap = (780 - n * bw) / (n + 1);
      s += `<text x="8" y="${y + 24}" class="t-dim" style="font-size:12px">크기 ${li + 1}</text>`;
      row.forEach((t, i) => {
        const x = 60 + gap * (i + 1) + i * bw - 40, hot = onPath(t.set);
        s += `<rect x="${r1(x)}" y="${y}" width="${bw}" height="44" rx="6" class="${hot ? "f-ok-soft s-acc" : "f-surface s-line"}"${hot ? ' stroke-width="2.5"' : ""}/><text x="${r1(x + bw / 2)}" y="${y + 18}" text-anchor="middle" class="t t-mono" style="font-size:12px;font-weight:700">{${t.set.join(",")}}</text><text x="${r1(x + bw / 2)}" y="${y + 35}" text-anchor="middle" class="t-dim t-mono" style="font-size:11.5px">${li ? "C_out " + f(t.cost) : "0"}</text>`;
      });
    });
    return { s, S };
  }
  return { fig1, fig2, fig3, fig4 };
})();

if (process.argv[2] === "--print") {
  ["fig1", "fig2", "fig3", "fig4"].forEach((k) => console.log(`\n==== ${k}\n${FIGS[k]().s}`));
  process.exit(0);
}
const F1 = FIGS.fig1(), F2 = FIGS.fig2(), F3 = FIGS.fig3(), F4 = FIGS.fig4();
[F1, F2, F3, F4].forEach((g, i) => c.ok(c.html.includes(g.s), `그림 14-${i + 1} SVG가 계산과 같다`));
c.has("그림 14-4.", "그림 번호");

/* ---------------------------------------------------------------- 예제 데이터 */
c.eq(q("SELECT COUNT(*) FROM members")[0][0], 2000, "회원 2,000"); c.eq(q("SELECT COUNT(*) FROM books")[0][0], 1000, "도서 1,000");
c.eq(q("SELECT COUNT(*) FROM orders")[0][0], 5000, "주문 5,000"); c.eq(q("SELECT COUNT(*) FROM order_items")[0][0], 10071, "주문 상품 10,071");
c.has("회원 2,000명, 도서 1,000종, 주문 5,000건, 주문 상품 10,071행", "예제 크기");

/* ---------------------------------------------------------------- 1절: 밀어 내리기 */
const A = F1.A, Bp = F1.Bp;
c.eq(A.joins, [5000, 10071, 10071], "위에서 거를 때 조인 결과"); c.eq(Bp.joins, [61, 127, 16], "밀었을 때 조인 결과");
c.eq([A.cout, Bp.cout, A.final, Bp.final], [25142, 204, 16, 16], "C_out과 최종");
c.has("5,000 → 10,071 → 10,071행", "그림 설명"); c.has("61 → 127 → 16행", "그림 설명"); c.has("25,142행 대 204행", "C_out"); c.has("최종 결과는 둘 다 16행", "최종");
c.has("25,142행에서 204행으로", "핵심 정리");
c.eq(Bp.scans.m, 41, "제주 회원 41"); c.has("제주 회원은 41명", "예측"); c.has("61건", "예측 해설");
// pushSizes를 손으로 짠 조인과 비교
{
  const T = (n) => BIG.tables[n].rows, mem = T("members"), ord = T("orders"), oi = T("order_items"), bk = T("books");
  for (const [city, cat] of [["제주", 5], ["서울", 5], ["부산", 8], ["제주", 8]]) for (const p1 of [false, true]) for (const p2 of [false, true]) {
    const ms = mem.filter((r) => !p1 || r[4] === city), mo = []; const om = new Map(); ms.forEach((m) => om.set(m[0], m));
    ord.forEach((o) => { if (om.has(o[1])) mo.push([om.get(o[1]), o]); });
    const byOrder = new Map(); oi.forEach((x) => { if (!byOrder.has(x[0])) byOrder.set(x[0], []); byOrder.get(x[0]).push(x); });
    const moi = []; mo.forEach(([m, o]) => (byOrder.get(o[0]) || []).forEach((x) => moi.push([m, o, x])));
    const bmap = new Map(bk.map((b) => [b[0], b])), all = moi.filter(([, , x]) => bmap.has(x[1]) && (!p2 || bmap.get(x[1])[3] === cat));
    const fin = moi.filter(([m, , x]) => m[4] === city && bmap.get(x[1])[3] === cat).length;
    const R = pushSizes(BIG, city, cat, p1, p2);
    c.eq(R.joins, [mo.length, moi.length, all.length], `pushSizes ${city} ${cat} ${p1} ${p2}`); c.eq(R.final, fin, "최종 행 수");
  }
}
c.eq(q("SELECT COUNT(*) FROM members WHERE city = '서울'")[0][0], 747, "서울 747"); c.has("서울 회원 747명", "시뮬레이터 설명");

/* ---------------------------------------------------------------- 2절: 통계와 균등 가정 */
const st = q("SELECT COUNT(*), COUNT(DISTINCT city), MIN(city), MAX(city), COUNT(DISTINCT email), COUNT(email) FROM members")[0];
c.eq(st, [2000, 10, "경기", "제주", 1835, 1835], "members 통계");
c.near((2000 - 1835) / 2000 * 100, 8.25, 1e-9, "email NULL 비율"); c.has("8.25%", "NULL 비율");
c.eq(q("SELECT COUNT(DISTINCT member_id), MIN(member_id), MAX(member_id) FROM orders")[0], [1444, 1, 1963], "orders.member_id 통계");
c.eq(q("SELECT COUNT(DISTINCT status), MIN(status), MAX(status) FROM orders")[0], [3, "cancelled", "shipped"], "status 통계");
c.eq(q("SELECT COUNT(DISTINCT category_id), MIN(category_id), MAX(category_id) FROM books")[0], [8, 3, 10], "category 통계");
["1,444", "1,963", "1,835"].forEach((x) => c.has(x, "통계 표"));
c.eq(q("SELECT COUNT(*) FROM members WHERE city = '제주'")[0][0], 41, "제주 41"); c.eq(q("SELECT COUNT(*) FROM orders WHERE status = 'cancelled'")[0][0], 225, "취소 225");
c.near(5000 / 3, 1667, 0.5, "1/3 추정"); c.has("5,000 × 1/3 ≈ 1,667행", "status 추정"); c.has("실제로는 225행", "취소 실제");
c.eq(q("SELECT COUNT(*) FROM orders WHERE member_id < 100")[0][0], 978, "member_id < 100");
c.near(5000 * 99 / 1962, 252, 0.5, "균등 추정 252"); c.has("5,000 × 99/1,962 ≈ 252행", "균등 추정");
c.eq(Math.round(DB.est.lt(100, 1, 1963) * 5000), 252, "DB.est.lt와 같다");
c.eq(Math.round(2000 / 10), 200, "city 추정 200"); c.has("2,000 × 1/10 = 200행", "city 추정");

/* ---------------------------------------------------------------- 3절: 히스토그램 */
const W10 = F2.W, D10 = F2.D;
c.eq(W10.buckets[0].count, 1637, "등폭 첫 구간"); c.has("첫 구간 하나에 1,637행", "그림 설명");
c.eq(Math.round(DB.hist.estimate(W10, "<", 100)), 826, "등폭 <100"); c.eq(Math.round(DB.hist.estimate(D10, "<", 100)), 982, "등깊이 <100");
c.eq(DB.hist.count(MID, "<", 50), 544, "실제 <50"); c.eq(Math.round(DB.hist.estimate(W10, "<", 50)), 409, "등폭 <50"); c.eq(Math.round(DB.hist.estimate(D10, "<", 50)), 544, "등깊이 <50");
c.eq(Math.round(5000 * DB.est.lt(50, 1, 1963)), 125, "균등 <50");
c.has("등폭은 826행, 등깊이는 982행", "히스토그램 추정"); c.has("등폭 409행, 등깊이 544행", "히스토그램 추정"); c.has("균등 가정의 125행", "균등 <50");
c.eq(DB.hist.count(BOOK, "=", 41), 1258, "인기 책 1,258"); c.ok(DB.hist.count(BOOK, "=", 41) === Math.max(...[...new Set(BOOK)].map((b) => DB.hist.count(BOOK, "=", b))), "41번이 가장 많이 팔림");
c.has("10,071행 중 1,258행", "인기 책");
const maeW = histMAE(MID, 10, "width", 1, 400), maeD = histMAE(MID, 10, "depth", 1, 400);
c.eq([Math.round(maeW), Math.round(maeD)], [45, 21], "평균 절대 오차"); c.has("등폭 약 45행, 등깊이 약 21행", "예측 해설");
// histMAE를 정의대로 다시 계산
for (const b of [1, 3, 10, 25]) for (const kind of ["width", "depth"]) {
  const h = kind === "depth" ? DB.hist.equiDepth(MID, b) : DB.hist.equiWidth(MID, b), r = DB.rng(7);
  let s = 0; for (let i = 0; i < 50; i++) { const v = MID[r.int(MID.length)]; s += Math.abs(DB.hist.estimate(h, "<", v) - MID.filter((x) => x < v).length); }
  c.near(histMAE(MID, b, kind, 7, 50), s / 50, 1e-9, "histMAE = 정의");
}
c.eq(histMAE([], 5, "width", 1, 10), 0, "빈 입력");
c.ok(Math.abs(histMAE(MID, 1, "width", 1, 100) - histMAE(MID, 1, "depth", 1, 100)) < 1e-9, "구간 1개면 두 히스토그램이 같다");
c.eq(Math.round(10071 / 885), 11, "인기 책 1/고유값 추정 11"); c.has("11행이라 하지만 실제는 1,258행", "인기 책 설명");
c.eq(q("SELECT COUNT(DISTINCT book_id) FROM order_items")[0][0], 885, "book_id 고유값 885");
// q-오차
c.eq(qError(4, 40), 10, "q-오차"); c.eq(qError(0, 0), 1, "0행"); c.eq(qError(10, 1), 10, "대칭");

/* ---------------------------------------------------------------- 4절: 상관과 조인 크기 */
for (const rho of [0, 0.3, 0.7, 1]) for (const seed of [1, 2, 3]) {
  const rows = corrRows(1000, rho, seed), db = corrDB(rows);
  for (const p of [8, 20]) {
    const e = DB.explain(`SELECT * FROM books WHERE category_id = 3 AND publisher_id = ${p}`, db), sc = e.children[0];
    const nc = new Set(rows.map((r) => r[1])).size, np = new Set(rows.map((r) => r[2])).size;
    c.eq(sc.estRows, Math.round(1000 / nc / np), "explain 추정 = n/(ndv·ndv)");
    c.eq(sc.actualRows, rows.filter((r) => r[1] === 3 && r[2] === p).length, "explain 실제 = 직접 센 값");
  }
  if (rho === 1) c.ok(rows.every((r) => r[2] >= (r[1] - 1) * 3 + 1 && r[2] <= (r[1] - 1) * 3 + 3), "ρ = 1이면 전문 출판사만");
}
c.eq(Math.round(1000 / 8 / 30), 4, "독립 추정 4행"); c.has("1,000 × 1/8 × 1/30 ≈ 4행", "독립 추정");
{ const e1 = []; for (let s = 1; s <= 20; s++) { const rows = corrRows(1000, 1, s); e1.push(rows.filter((r) => r[1] === 3 && r[2] === 8).length); } const m = DB.mean(e1); c.ok(m > 35 && m < 47, `ρ = 1 실제 평균 40 안팎(${m})`); }
c.has("실제는 40행 안팎", "상관 실제"); c.has("실제는 0행인데 추정은 여전히 4행", "관계없는 출판사");
// 조인 크기
c.eq(DB.est.joinSize(5000, 2000, 1444, 2000), 5000, "FK 조인 추정"); c.eq(q("SELECT COUNT(*) FROM orders o JOIN members m ON m.member_id = o.member_id")[0][0], 5000, "FK 조인 실제");
c.has("5,000 × 2,000 / max(1,444, 2,000) = 5,000행", "조인 크기");
c.eq(Math.round(DB.est.joinSize(200, 5000 / 3, 2000, 1444)), 167, "조건 붙은 조인 추정"); c.has("200 × 1,667 / 2,000 ≈ 167행", "조인 추정");
c.eq(q("SELECT COUNT(*) FROM members m JOIN orders o ON m.member_id = o.member_id WHERE m.city = '제주' AND o.status = 'cancelled'")[0][0], 2, "실제 2행");
const ex1 = DB.explain("SELECT m.name, o.order_id FROM members m JOIN orders o ON m.member_id = o.member_id WHERE m.city = '제주' AND o.status = 'cancelled'", BIG);
const exJ = ex1.children[0];
c.eq([exJ.estRows, exJ.actualRows, exJ.children[0].estRows, exJ.children[0].actualRows, exJ.children[1].estRows, exJ.children[1].actualRows], [167, 2, 200, 41, 1667, 225], "EXPLAIN 예");
c.has("members 스캔은 예상 200행·실제 41행, orders 스캔은 예상 1,667행·실제 225행, 조인은 예상 167행·실제 2행", "EXPLAIN 설명");
const ex2 = DB.explain("SELECT b.title, COUNT(*) FROM order_items oi JOIN books b ON b.book_id = oi.book_id WHERE oi.book_id = 41 GROUP BY b.title", BIG);
c.ok(DB.planText(ex2).includes("예상 11행, 실제 1258행"), "인기 책 EXPLAIN");

/* ---------------------------------------------------------------- 5절: 조인 순서 */
[[4, 24, 120], [5, 120, 1680], [8, 40320, 17297280], [10, 3628800, 17643225600], [12, 479001600, 28158588057600]].forEach(([n, l, b]) => {
  c.eq([DB.countJoinTrees(n), DB.countJoinTrees(n, "bushy")], [l, b], `n=${n} 트리 수`);
  c.ok(c.html.includes(`<td class="num">${n}</td><td class="num">${l.toLocaleString("en-US")}</td><td class="num">${b.toLocaleString("en-US")}</td>`), `표 n=${n}`);
});
// 덤불 트리 수 = 이진 트리 모양(카탈란) × n!
const catalan = (k) => { let r = 1; for (let i = 0; i < k; i++) r = (r * 2 * (2 * i + 1)) / (i + 2); return r; };
for (let n = 1; n <= 10; n++) c.near(DB.countJoinTrees(n, "bushy"), catalan(n - 1) * DB.countJoinTrees(n), 1e-6 * DB.countJoinTrees(n, "bushy"), "덤불 = 카탈란 × n!");
c.has("10 × 2¹⁰ ≈ 10,000번", "DP 일의 양"); c.eq(10 * 1024, 10240, "10·2^10");
const S5 = selinger(REL5, PRED5), J5 = DB.joinOrder(REL5, PRED5);
c.eq(S5.best.order, ["m", "o", "oi", "b", "p"], "최선 순서"); c.near(S5.best.cost, J5.best.cost, 1e-9, "selinger = DB.joinOrder");
c.near(S5.best.cost, 1758.875, 1e-9, "최선 C_out"); c.has("m → o → oi → b → p이고 C_out은 약 1,759행", "최선");
c.near(orderCost(REL5, PRED5, ["p", "b", "oi", "o", "m"]).cost, 2768.6375, 1e-6, "역순"); c.has("약 2,769행", "역순");
const cr = orderCost(REL5, PRED5, ["oi", "m", "o", "b", "p"]);
c.eq(cr.steps[0].rows, 2014200, "곱집합 첫 단계"); c.ok(cr.cross, "곱집합 표시"); c.near(cr.cost, 2015458.875, 1e-6, "곱집합 순서 C_out");
c.has("2,014,200행이 생기고 C_out은 2,015,459행", "곱집합");
c.eq(J5.countPlans, 75, "비교한 후보 75"); c.eq(S5.table.reduce((a, t) => a + t.cands.length, 0), 75, "selinger 후보 75"); c.has("비교한 후보 수(75)", "DP 후보 수");
c.eq(S5.table.length, 26, "크기 2 이상 집합 26"); c.has("부분집합 26개", "예측 해설");
// selinger의 집합마다 = DB.joinOrder의 표, 그리고 무차별 대입
const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [x].concat(p))));
for (let seed = 1; seed <= 60; seed++) {
  const r = DB.rng(seed), n = 2 + r.int(4), rels = DB.range(n, (i) => ({ name: "R" + i, rows: 1 + r.int(5000) })), preds = [];
  for (let i = 1; i < n; i++) preds.push({ a: "R" + r.int(i), b: "R" + i, sel: 1 / (1 + r.int(3000)) });
  if (r() < 0.4 && n > 2) preds.push({ a: "R0", b: "R" + (n - 1), sel: 0.01 });
  const s = selinger(rels, preds), j = DB.joinOrder(rels, preds);
  c.near(s.best.cost, j.best.cost, 1e-9 * Math.max(1, j.best.cost), "selinger 최선 = DB.joinOrder");
  s.table.forEach((t) => { const jt = j.table.find((x) => x.set.join() === t.set.join()); c.near(t.cost, jt.cost, 1e-9 * Math.max(1, jt.cost), "집합별 최선"); c.near(t.rows, jt.rows, 1e-9 * Math.max(1, jt.rows), "집합 크기"); });
  const bf = Math.min(...perms(rels.map((x) => x.name)).map((o) => orderCost(rels, preds, o).cost));
  c.near(j.best.cost, bf, 1e-9 * Math.max(1, bf), "DP = 순서 전수 탐색");
  c.near(orderCost(rels, preds, s.best.order).cost, s.best.cost, 1e-9 * Math.max(1, bf), "최선 순서의 orderCost = 최선 비용");
}
// 그림 14-4
c.eq(F4.S.best.order, ["m", "o", "oi", "b"], "4개 최선 순서"); c.near(F4.S.best.cost, 1633.0, 0.05, "4개 최선 비용");
// 직접 해보기
let hits = 0;
for (let seed = 1; seed <= 150; seed++) {
  const pb = orderProblem(seed), names = pb.rels.map((x) => x.name), best = DB.joinOrder(pb.rels, pb.preds).best;
  c.ok(judgeOrder(pb, best.order).ok, "DP 순서는 정답");
  const all = perms(names), costs = all.map((o) => orderCost(pb.rels, pb.preds, o).cost), mn = Math.min(...costs);
  c.near(best.cost, mn, 1e-9 * mn, "문제의 최적 = 전수 탐색");
  all.forEach((o, i) => { if (i % 7 === seed % 7) { const j = judgeOrder(pb, o); c.eq(j.ok, costs[i] <= mn * (1 + 1e-9) + 1e-9, "judgeOrder 판정"); if (!j.ok) c.ok(j.why.length > 10, "틀린 이유"); } });
  c.ok(!judgeOrder(pb, names.slice(0, 4)).ok, "다 고르지 않으면 틀림");
  if (best.order[0] !== "m") hits++;
}
c.ok(hits > 20 && hits < 130, "최적 순서의 시작이 문제마다 다르다");
c.eq(DB.countJoinTrees(5), 120, "5! = 120"); c.has("5! = 120가지", "예측");
c.eq(DB.countJoinTrees(6), 720, "6! = 720"); c.eq(2 ** 6 - 1, 63, "부분집합 63");

/* ---------------------------------------------------------------- 6절: 오래된 통계 */
const m77 = staleModel(7, 7), m07 = staleModel(0, 7), m3030 = staleModel(30, 30), m01 = staleModel(0, 1);
c.eq([m07.est, m07.chosen, Math.round(m07.e.nl), Math.round(m07.e.hash)], [210000, "hash", 2530500, 974700], "최신 통계 7일");
c.has("210,000행으로 어림한다. 인덱스 중첩 루프는 2,530,500, 해시 조인은 974,700", "최신 통계 설명");
c.eq([m77.est, m77.chosen, m77.best], [1, "nl", "hash"], "7일 묵은 통계"); c.eq(+m77.slow.toFixed(1), 2.6, "2.6배"); c.has("해시 조인보다 2.6배 비싸다", "2.6배");
c.eq(+m3030.slow.toFixed(1), 10.6, "10.6배"); c.has("10.6배", "30일");
c.eq([m01.chosen, m01.best], ["nl", "nl"], "1일이면 NL이 맞다");
const be = (12 * 1 - 0.02) ; const kStar = (480000 + 480000) / (be * 30000); c.near(kStar, 2.67, 0.01, "손익분기 약 2.7일"); c.has("약 2.7일 치", "손익분기");
c.eq(staleModel(1, 2).chosen, "nl", "k=2는 NL"); c.eq(staleModel(0, 3).chosen, "hash", "k=3은 해시");
c.near(24e6 * 0.1 + 50, 2400050, 0, "자동 ANALYZE 기준"); c.has("약 2,400,050행", "기준"); c.near(2400050 / 30000, 80, 0.01, "80일"); c.has("약 80일 치", "80일");
c.eq(30000 * 800, 24e6, "주문 24,000,000 = 하루 30,000 × 800일");
// staleModel의 추정은 DB.est.gt와 같은 균등 규칙: D < k이면 (k − D)일 치
for (let D = 0; D <= 40; D += 3) for (let k = 1; k <= 30; k += 4) {
  const m = staleModel(D, k);
  c.eq(m.est, Math.max(1, 30000 * Math.max(0, k - D)), "오래된 통계 추정 = (k − D)일 치");
  c.eq(m.act, 30000 * k, "실제"); c.ok(m.slow >= 1 - 1e-12, "고른 계획은 최선보다 싸지 않다");
  if (D === 0) c.eq(m.chosen, m.best, "최신 통계면 최선을 고른다");
}

/* ---------------------------------------------------------------- 퀴즈 */
c.eq(10000 * DB.est.and(DB.est.eq(20), DB.est.eq(4)), 125, "퀴즈 125");
c.eq(8000 * DB.est.lt(250, 0, 1000), 2000, "퀴즈 2000");
c.eq(DB.est.joinSize(10000, 500, 400, 500), 10000, "퀴즈 10000");
c.eq(1e6 / 10 / 2, 50000, "퀴즈 50,000");

c.done();
