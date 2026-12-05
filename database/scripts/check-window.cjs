/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 6장 윈도 함수와 재귀 쿼리: 본문의 SQL 예제와 결과표, 본문 숫자, 그림 6-1~6-3, 장 안의 계산 함수(프레임·순위·재귀 단계·직접 해보기 판정)를 다시 확인한다.
   node database/scripts/check-window.cjs --figs   그림 SVG 안쪽을 JSON으로 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");

const fresh = () => DB.sample();
const q = (sql, db) => { const r = DB.sql(sql, db || fresh()); if (!r.ok) throw new Error(sql + " → " + r.error); return r; };
const one = (sql, db) => q(sql, db).rows[0][0];
const col = (sql, i = 0) => q(sql).rows.map((r) => r[i]);
const MARCH = "WITH march AS (SELECT o.order_id, o.ordered_at, EXTRACT(DAY FROM o.ordered_at) AS d, SUM(oi.qty * oi.unit_price) AS amount FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.order_id WHERE o.ordered_at BETWEEN '2025-03-01' AND '2025-03-31' GROUP BY o.order_id, o.ordered_at) ";
const MONTHLY = "WITH monthly AS (SELECT TO_CHAR(o.ordered_at, 'YYYY-MM') AS ym, SUM(oi.qty * oi.unit_price) AS revenue FROM orders AS o JOIN order_items AS oi ON oi.order_id = o.order_id WHERE o.status <> 'cancelled' GROUP BY ym) ";

/* ---------- 그림 ---------- */
const FIGS = (function () {
  const r1 = (v) => +v.toFixed(1);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const T = (x, y, s, cls, extra) => `<text x="${r1(x)}" y="${r1(y)}" class="${cls || "t"}"${extra ? " " + extra : ""}>${esc(s)}</text>`;
  const rect = (x, y, w, h, cls, extra) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="5" class="${cls}"${extra ? " " + extra : ""}/>`;
  const line = (x1, y1, x2, y2, cls, extra) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${cls}"${extra ? " " + extra : ""}/>`;
  const B = 'style="font-weight:700;font-size:13px"';
  // 그림 6-1: GROUP BY vs 윈도
  function f1() {
    const rows = q("SELECT book_id, category_id, price, ROUND(AVG(price) OVER (PARTITION BY category_id)) FROM books WHERE category_id IN (5, 7) ORDER BY category_id, book_id").rows;
    const grp = q("SELECT category_id, ROUND(AVG(price)) FROM books WHERE category_id IN (5, 7) GROUP BY category_id ORDER BY category_id").rows;
    const y = (i) => 44 + i * 34;
    let s = T(20, 26, `원래 행 (${rows.length}행)`, "t", B) + T(300, 26, `GROUP BY category_id (${grp.length}행)`, "t", B) + T(540, 26, `AVG(price) OVER (PARTITION BY …) (${rows.length}행)`, "t", B);
    rows.forEach(([id, cat, p, a], i) => {
      const cls = cat === 5 ? "f-acc-soft s-acc" : "f-warn-soft s-line";
      s += rect(20, y(i), 200, 28, cls) + T(30, y(i) + 19, `책 ${id} · 분류 ${cat} · ${p}`, "t-mono", 'style="font-size:12px"');
      s += rect(540, y(i), 240, 28, cls) + T(550, y(i) + 19, `책 ${id} · ${p}`, "t-mono", 'style="font-size:12px"') + T(770, y(i) + 19, `평균 ${a}`, "t-acc", 'text-anchor="end" style="font-size:12px;font-weight:700"');
    });
    grp.forEach(([cat, a], g) => {
      const idx = rows.map((r, i) => (r[1] === cat ? i : -1)).filter((i) => i >= 0), top = y(idx[0]), bot = y(idx[idx.length - 1]) + 28, mid = (top + bot) / 2;
      s += rect(300, mid - 16, 180, 32, cat === 5 ? "f-acc-soft s-acc" : "f-warn-soft s-line") + T(310, mid + 5, `분류 ${cat} · 평균 ${a}`, "t-mono", 'style="font-size:12.5px;font-weight:700"');
      idx.forEach((i) => { s += line(220, y(i) + 14, 300, mid, "s-line", 'stroke-dasharray="3 3"'); });
    });
    s += T(300, y(rows.length) + 14, "묶어서 한 행으로 줄인다", "t-dim", 'style="font-size:11.5px"') + T(540, y(rows.length) + 14, "행은 그대로, 옆에 집계를 붙인다", "t-dim", 'style="font-size:11.5px"');
    return { s, rows, grp };
  }
  // 그림 6-2: RANGE vs ROWS, 현재 행 = 주문 113
  function f2() {
    const r = q(MARCH + "SELECT order_id, ordered_at, amount, SUM(amount) OVER (ORDER BY ordered_at), SUM(amount) OVER (ORDER BY ordered_at ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) FROM march ORDER BY ordered_at, order_id").rows;
    const cur = r.findIndex((x) => x[0] === 113), y = (i) => 52 + i * 30;
    let s = T(20, 24, "3월 주문(날짜 순)", "t", B) + T(390, 24, "RANGE(기본)", "t", B) + T(600, 24, "ROWS", "t", B);
    s += T(390, 40, "CURRENT ROW = 같은 날짜 전부", "t-dim", 'style="font-size:11px"') + T(600, 40, "CURRENT ROW = 이 행까지", "t-dim", 'style="font-size:11px"');
    const rangeHi = r.reduce((h, x, i) => (x[1] === r[cur][1] ? i : h), cur);
    r.forEach(([id, dt, amt, rs, ws], i) => {
      const isCur = i === cur;
      s += rect(20, y(i), 330, 24, isCur ? "f-acc-soft s-acc" : "f-surface s-line") + T(30, y(i) + 16.5, `주문 ${id} · ${dt}`, "t-mono", 'style="font-size:12px"') + T(340, y(i) + 16.5, `${amt}`, "t-mono", 'text-anchor="end" style="font-size:12px"');
      s += T(560, y(i) + 16.5, `${rs}`, isCur ? "t-acc" : "t-mono", `text-anchor="end" style="font-size:12px${isCur ? ";font-weight:700" : ""}"`) + T(770, y(i) + 16.5, `${ws}`, isCur ? "t-acc" : "t-mono", `text-anchor="end" style="font-size:12px${isCur ? ";font-weight:700" : ""}"`);
    });
    // 프레임 괄호
    const br = (x, a, b, cls) => line(x, y(a) + 2, x, y(b) + 22, cls, 'stroke-width="4" stroke-linecap="round"');
    s += br(380, 0, rangeHi, "s-acc") + br(590, 0, cur, "s-acc2");
    s += T(20, y(r.length) + 18, `주문 ${r[cur][0]}의 프레임: RANGE는 1~${rangeHi + 1}행 합 ${r[cur][3]}원, ROWS는 1~${cur + 1}행 합 ${r[cur][4]}원`, "t", 'style="font-size:12.5px;font-weight:700"');
    return { s, rows: r, cur, rangeHi };
  }
  // 그림 6-3: 재귀 단계별 분류
  function f3() {
    const res = q("WITH RECURSIVE tree AS (SELECT category_id, name, parent_id FROM categories WHERE parent_id IS NULL UNION ALL SELECT c.category_id, c.name, c.parent_id FROM categories AS c JOIN tree AS t ON c.parent_id = t.category_id) SELECT * FROM tree");
    const steps = []; let k = 0; res.stats.recursion.forEach((n) => { steps.push(res.rows.slice(k, k + n)); k += n; });
    const X = (j) => 20 + j * 195, Y = (i) => 52 + i * 40, pos = {};
    let s = "";
    steps.concat([[]]).forEach((rows, j) => {
      s += T(X(j), 24, j === 0 ? "0단계: 비재귀 항" : `${j}단계: 재귀 항 ${j}번째`, "t", 'style="font-weight:700;font-size:12.5px"') + T(X(j), 40, `새 행 ${rows.length}개`, "t-dim", 'style="font-size:11px"');
      rows.forEach(([id, name], i) => { pos[id] = [X(j), Y(i)]; });
    });
    steps.forEach((rows, j) => rows.forEach(([id, name, parent], i) => {
      if (parent !== null) { const [px, py] = pos[parent]; s += line(px + 160, py + 15, X(j), Y(i) + 15, "s-line"); }
      s += rect(X(j), Y(i), 160, 30, j === 0 ? "f-acc-soft s-acc" : "f-ok-soft s-line") + T(X(j) + 10, Y(i) + 20, `${id} · ${name}`, "t-mono", 'style="font-size:12.5px"');
    }));
    const j = steps.length;
    s += rect(X(j), Y(0), 160, 70, "f-surface s-line", 'stroke-dasharray="4 3"') + T(X(j) + 80, Y(0) + 30, "새 행 0개", "t-dim", 'text-anchor="middle" style="font-size:12.5px"') + T(X(j) + 80, Y(0) + 50, "→ 반복 끝", "t-dim", 'text-anchor="middle" style="font-size:12.5px"');
    return { s, recursion: res.stats.recursion, total: res.rowCount };
  }
  return { f1, f2, f3 };
})();

if (process.argv[2] === "--figs") {
  const o = {}; Object.keys(FIGS).forEach((k) => { o[k] = FIGS[k]().s; });
  process.stdout.write(JSON.stringify(o));
  process.exit(0);
}

const c = check("window");

/* ---------- 본문의 SQL 상자와 결과표 ---------- */
const dec = (s) => s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
{
  const re = /<pre class="codebox" data-sql(?:="(\w+)")?(?: data-max="(\d+)")?>([\s\S]*?)<\/pre>(\s*(?:<div class="table-wrap result-wrap">[\s\S]*?<\/table><\/div><div class="result-foot">[^<]*<\/div>|<div class="sql-(?:error|msg)">[^<]*<\/div>))?/g;
  let n = 0;
  for (const m of c.html.matchAll(re)) {
    const [, mode, max, body, res] = m, sql = dec(body).trim(), r = DB.sql(sql, fresh()), tag = sql.replace(/\s+/g, " ").slice(0, 60);
    n++;
    if (mode === "err") c.ok(!r.ok, `오류 예제: ${tag}`); else c.ok(r.ok, `SQL 예제 실행: ${tag} ${r.error || ""}`);
    if (mode === "run") continue;
    c.ok(!!res && res.trim() === DB.renderResult(r, { maxRows: max ? +max : 50 }), `결과표가 DB.sql 결과와 같다: ${tag}`);
  }
  c.ok(n >= 7, `SQL 예제 ${n}개`);
}
// 본문 안의 인라인 질의(code)도 실행되는지
[
  "WITH RECURSIVE d AS (SELECT DATE '2025-03-01' AS day UNION ALL SELECT day + 1 FROM d WHERE day < DATE '2025-03-07') SELECT * FROM d",
].forEach((sql) => { c.has(sql, "인라인 SQL이 본문에 있다"); c.eq(q(sql).rowCount, 7, "날짜 7행"); });

/* ---------- 그림 ---------- */
const F1 = FIGS.f1(), F2 = FIGS.f2(), F3 = FIGS.f3();
[F1, F2, F3].forEach((f, i) => c.ok(c.html.includes(f.s), `그림 f${i + 1} SVG가 계산과 같다`));
c.has("그림 6-3.", "그림 번호");
c.eq([F1.rows.length, F1.grp], [5, [[5, 28000], [7, 23000]]], "그림 6-1");
c.eq([F2.rows[F2.cur][3], F2.rows[F2.cur][4], F2.rangeHi, F2.cur], [185500, 131500, 3, 2], "그림 6-2");
c.has("RANGE(기본)의 CURRENT ROW는 같은 날짜의 114까지 포함해 185500원, ROWS는 113까지만 포함해 131500원", "그림 6-2 캡션");
c.ok(F2.rows.every((x, i) => i === F2.cur || i === F2.rangeHi || x[3] === x[4]), "동점이 없는 행에서는 두 프레임의 값이 같다");
c.eq([F3.recursion, F3.total], [[2, 4, 4], 10], "그림 6-3");

/* ---------- 본문 숫자 ---------- */
c.eq([q("SELECT title, AVG(price) OVER (PARTITION BY category_id) FROM books").rowCount, one("SELECT ROUND(AVG(price)) FROM books WHERE category_id = 3"), one("SELECT COUNT(price) FROM books WHERE category_id = 3")], [16, 31667, 3], "분류 평균");
c.has("16행이 그대로 16행이다. 분류 3의 평균 31667원은 가격이 NULL인 책 16을 빼고 세 권으로", "분류 평균 본문");
{
  const r = q("SELECT price, RANK() OVER (ORDER BY price DESC), DENSE_RANK() OVER (ORDER BY price DESC) FROM books WHERE price IS NOT NULL ORDER BY price DESC, book_id").rows;
  c.eq([r.length, r[r.length - 1][1], r[r.length - 1][2]], [15, 15, 10], "마지막 순위");
  c.eq([r[1][0], r[1][1], r[1][2], r[2][1], r[3][0], r[3][1], r[3][2]], [32000, 2, 2, 2, 30000, 4, 3], "32000 동점, 30000 4위·3위");
  const nosql = r.findIndex((x) => x[0] === 25000);
  c.eq([r.slice(0, 7).map((x) => x[0]), r[nosql][1], r[nosql][2]], [[35000, 32000, 32000, 30000, 28000, 28000, 25000], 7, 5], "예측 1");
}
c.has("RANK의 마지막 값은 15, DENSE_RANK의 마지막 값은 서로 다른 가격의 수인 10", "마지막 값 본문");
c.has("RANK로 4위(앞선 책이 세 권), DENSE_RANK로 3위", "30000 본문");
// 그룹별 1위
{
  const T = (fn, n, tb) => q(`SELECT category_id FROM (SELECT category_id, ${fn}() OVER (PARTITION BY category_id ORDER BY price DESC${tb ? ", book_id" : ""}) AS r FROM books WHERE price IS NOT NULL) t WHERE r <= ${n}`).rowCount;
  c.eq([one("SELECT COUNT(DISTINCT category_id) FROM books"), T("ROW_NUMBER", 1), T("RANK", 1), T("DENSE_RANK", 1)], [8, 8, 10, 10], "분류별 1위 행 수");
  c.eq([T("ROW_NUMBER", 4), T("RANK", 4), T("DENSE_RANK", 4), one("SELECT COUNT(price) FROM books")], [15, 15, 15, 15], "n = 4면 15권");
  ["ROW_NUMBER", "RANK", "DENSE_RANK"].forEach((fn) => [1, 2, 3, 4].forEach((n) => c.eq(T(fn, n, true), T("ROW_NUMBER", n), `동점 깨기 ${fn} ${n}`)));
  c.eq(q("SELECT category_id, price FROM books WHERE category_id IN (8, 10) ORDER BY category_id").rows, [[8, 13500], [8, 13500], [10, 15000], [10, 15000]], "분류 8·10 동점");
}
c.has("분류는 8개인데 결과는 10행이다", "1위 본문"); c.has("n = 1에서 ROW_NUMBER는 8행, RANK는 10행", "topn 노트");
{
  const r = q("SELECT title, price, NTILE(4) OVER (ORDER BY price DESC, book_id) FROM books WHERE price IS NOT NULL").rows, cnt = [1, 2, 3, 4].map((k) => r.filter((x) => x[2] === k).length);
  c.eq(cnt, [4, 4, 4, 3], "NTILE 묶음 크기");
  const e = q("SELECT title, NTILE(4) OVER (ORDER BY price DESC) FROM books WHERE price = 22000 OR price IS NOT NULL").rows.filter((x) => x[0] === "처음 만나는 SQL" || x[0] === "알고리즘 산책").map((x) => x[1]).sort();
  c.eq(e, [2, 3], "22000원 두 권이 2번과 3번 묶음");
}
c.has("4, 4, 4, 3권씩", "NTILE 본문"); c.has("22000원인 두 권(처음 만나는 SQL, 알고리즘 산책)이 2번과 3번 묶음으로 갈린다", "NTILE 갈림 본문");
{
  const m = q(MONTHLY + "SELECT ym, revenue, revenue - LAG(revenue) OVER (ORDER BY ym) FROM monthly ORDER BY ym").rows;
  c.eq(m.map((x) => x[2]), [null, -106500, 143000, -81000, 7000, 59500], "전월 대비");
  c.has("2월은 1월보다 106500원 줄었고 3월은 143000원 늘었다", "LAG 본문");
  const ma = q(MONTHLY + "SELECT AVG(revenue) OVER (ORDER BY ym ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) FROM monthly ORDER BY ym").rows.map((x) => x[0]);
  c.near(ma[1], (m[0][1] + m[1][1]) / 2, 1e-9, "퀴즈 5: 2월 이동 평균은 두 달 평균");
  c.near(ma[2], (m[0][1] + m[1][1] + m[2][1]) / 3, 1e-9, "3월부터 세 달");
  const all6 = q(MONTHLY + "SELECT AVG(revenue) OVER (ORDER BY ym ROWS BETWEEN 5 PRECEDING AND CURRENT ROW) FROM monthly ORDER BY ym").rows.pop()[0];
  c.near(all6, one(MONTHLY + "SELECT AVG(revenue) FROM monthly"), 1e-9, "m = 6이면 6월 값이 전체 평균");
}
{
  const r = q(MARCH + "SELECT order_id, d, amount, SUM(amount) OVER (ORDER BY d RANGE BETWEEN 7 PRECEDING AND CURRENT ROW) FROM march ORDER BY d, order_id").rows;
  c.eq(r.filter((x) => x[1] === 15).map((x) => x[3]), [157000, 157000], "3월 15일 최근 7일");
  c.eq(r.filter((x) => x[1] >= 8 && x[1] <= 15).map((x) => x[2]), [85000, 18000, 54000], "8~15일 주문");
  c.eq(q(MARCH + "SELECT order_id FROM march WHERE d = 15 ORDER BY order_id").rows.map((x) => x[0]), [113, 114], "같은 날 113·114");
}
c.has("8일의 85000원과 15일의 두 주문을 더한 157000원", "최근 7일 본문");
c.has("두 주문 113과 114의 누적 합이 똑같이 185500원이다. 113까지의 누적이라면 131500원", "프레임 도입");
{
  const v = "(VALUES (1, 11000), (2, 13500), (3, 13500), (4, 15000)) AS t(i, p)";
  c.eq(col(`SELECT COUNT(*) OVER (ORDER BY p) FROM ${v} ORDER BY i`), [1, 3, 3, 4], "예측 2: 기본 프레임 COUNT");
  c.eq(col(`SELECT COUNT(*) OVER (ORDER BY p, i ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) FROM ${v} ORDER BY i`), [1, 2, 3, 4], "ROWS면 2와 3");
  c.eq(col("SELECT DENSE_RANK() OVER (ORDER BY s DESC) FROM (VALUES (1, 90), (2, 85), (3, 85), (4, 85), (5, 80)) AS t(i, s) ORDER BY i"), [1, 2, 2, 2, 3], "퀴즈 2 DENSE_RANK");
  c.eq(col("SELECT RANK() OVER (ORDER BY s DESC) FROM (VALUES (1, 90), (2, 85), (3, 85), (4, 85), (5, 80)) AS t(i, s) ORDER BY i"), [1, 2, 2, 2, 5], "퀴즈 2 RANK");
  const lv = q("SELECT price, LAST_VALUE(title) OVER (ORDER BY price DESC) FROM books WHERE price = 32000 OR price = 35000").rows;
  c.ok(lv.filter((x) => x[0] === 32000).every((x) => x[1] === "분산 시스템 입문") && lv.find((x) => x[0] === 35000)[1] === "트랜잭션의 모든 것", "LAST_VALUE는 동점 무리의 마지막");
}
c.ok(!DB.sql("SELECT title, RANK() OVER (ORDER BY price DESC) AS r FROM books WHERE r <= 3", fresh()).ok, "퀴즈 3 오류");
c.ok(!DB.sql("SELECT title FROM books WHERE RANK() OVER (ORDER BY price DESC) <= 3", fresh()).ok, "윈도 함수는 WHERE에 못 쓴다");
{
  const r = q("WITH book_sales AS (SELECT book_id, SUM(qty) AS sold FROM order_items GROUP BY book_id), ranked AS (SELECT b.title, s.sold, RANK() OVER (ORDER BY s.sold DESC) AS r FROM book_sales AS s JOIN books AS b ON b.book_id = s.book_id) SELECT title, sold, r FROM ranked WHERE r <= 3 ORDER BY r, title").rows;
  c.eq([r.length, r.filter((x) => x[2] === 3).length, r[2][1]], [4, 2, 5], "CTE 3위까지");
}
c.has("판매 수량 5권으로 공동 3위인 책이 둘이라 결과는 4행이다", "CTE 본문");
{
  const org = q("WITH RECURSIVE org AS (SELECT employee_id, 1 AS lvl FROM employees WHERE manager_id IS NULL UNION ALL SELECT e.employee_id, o.lvl + 1 FROM employees AS e JOIN org AS o ON e.manager_id = o.employee_id) SELECT * FROM org");
  c.eq([org.stats.recursion, org.rowCount], [[1, 3, 6, 2], 12], "조직도 단계");
  const chain = q("WITH RECURSIVE chain AS (SELECT employee_id, name, manager_id FROM employees WHERE employee_id = 8 UNION ALL SELECT e.employee_id, e.name, e.manager_id FROM employees AS e JOIN chain AS c ON e.employee_id = c.manager_id) SELECT name FROM chain").rows.map((x) => x[0]).reverse();
  c.eq(chain, ["문태성", "송지아", "허준서", "안다인"], "가장 깊은 사슬");
  c.has("문태성 → 송지아 → 허준서 → 안다인", "사슬 본문");
  c.has("대표 1명을 만들고, 재귀 항이 팀장 3명, 그 아래 6명, 그 아래 2명", "예측 3 해설");
  c.eq(q("SELECT title FROM employees WHERE manager_id = 1").rowCount, 3, "대표 직속 3명");
}
c.has("0단계(비재귀 항)는 최상위 분류 2개(컴퓨터, 문학), 1단계는 그 자식 4개, 2단계는 손자 4개", "분류 단계 본문");
c.eq(col("SELECT name FROM categories WHERE parent_id IS NULL ORDER BY category_id"), ["컴퓨터", "문학"], "최상위 분류");
c.eq(one("SELECT COUNT(*) FROM categories"), 10, "분류 10개"); c.has("결과는 10행으로 categories 전체와 같다", "10행 본문");
{
  const r = DB.sql("WITH RECURSIVE reach(n) AS (SELECT 1 UNION ALL SELECT e.dst FROM (VALUES (1, 2), (2, 3), (3, 1)) AS e(src, dst) JOIN reach AS r ON e.src = r.n) SELECT * FROM reach", fresh());
  c.ok(!r.ok && /1000단계/.test(r.error), "사이클 + UNION ALL은 1000단계에서 멈춘다");
  c.has("1000단계에서 멈추고 오류를 낸다", "1000단계 본문");
  const u = q("WITH RECURSIVE reach(n) AS (SELECT 1 UNION SELECT e.dst FROM (VALUES (1, 2), (2, 3), (3, 1)) AS e(src, dst) JOIN reach AS r ON e.src = r.n) SELECT * FROM reach");
  c.eq([u.stats.recursion, u.rowCount], [[1, 1, 1], 3], "UNION은 3단계에 끝난다"); c.has("3단계 만에 끝나고", "UNION 노트");
  const dl = DB.sql("WITH RECURSIVE reach(n, depth) AS (SELECT 1, 0 UNION SELECT e.dst, r.depth + 1 FROM (VALUES (1, 2), (2, 3), (3, 1)) AS e(src, dst) JOIN reach AS r ON e.src = r.n) SELECT * FROM reach", fresh());
  c.ok(!dl.ok, "depth 열이 있으면 UNION도 끝나지 않는다(퀴즈 7)");
}
c.eq(q("SELECT d.day FROM generate_series(DATE '2025-03-01', DATE '2025-03-07') AS d(day)").rowCount, 7, "generate_series 7일");

/* ---------- 장 안의 함수 ---------- */
const rankTriple = c.fn("rankTriple"), rankSQL = c.fn("rankSQL"), topnSQL = c.fn("topnSQL"), lagSQL = c.fn("lagSQL"), movingAvg = c.fn("movingAvg");
const frameDef = c.fn("frameDef"), frameBounds = c.fn("frameBounds"), frameSQL = c.fn("frameSQL"), recursionSlices = c.fn("recursionSlices"), recExamples = c.fn("recExamples");
const rankPickProblem = c.fn("rankPickProblem", ["rankTriple"]), windowProblems = c.fn("windowProblems"), judgeSQL = c.fn("judgeSQL");
// rankTriple = 엔진(무작위 값)
{
  const rng = DB.rng(11);
  for (let k = 0; k < 150; k++) {
    const vals = Array.from({ length: 1 + rng.int(9) }, () => rng.int(5));
    const r = q(`SELECT ROW_NUMBER() OVER (ORDER BY v, i), RANK() OVER (ORDER BY v), DENSE_RANK() OVER (ORDER BY v) FROM (VALUES ${vals.map((v, i) => `(${i}, ${v})`).join(", ")}) AS t(i, v) ORDER BY v, i`).rows;
    const t = rankTriple(vals.slice().sort((a, b) => a - b));
    c.eq(r, t.rn.map((_, j) => [t.rn[j], t.rank[j], t.dense[j]]), `rankTriple ${vals}`);
  }
}
// 순위 시뮬레이터가 만드는 모든 질의: 파티션마다 rankTriple과 엔진이 같다
["", "category_id", "publisher_id"].forEach((part) => ["price DESC", "price ASC", "pub_date DESC"].forEach((order) => [false, true].forEach((wn) => {
  const r = q(rankSQL(part, order, wn)), kc = r.columns.indexOf(order.split(" ")[0]), pc = part ? r.columns.indexOf(part) : -1, g = new Map();
  r.rows.forEach((row, i) => { const k = pc < 0 ? "" : row[pc]; if (!g.has(k)) g.set(k, []); g.get(k).push(i); });
  let ok = true;
  g.forEach((idx) => { const t = rankTriple(idx.map((i) => JSON.stringify(r.rows[i][kc]))); idx.forEach((i, j) => { const x = r.rows[i], n = x.length; if (x[n - 3] !== t.rn[j] || x[n - 2] !== t.rank[j] || x[n - 1] !== t.dense[j]) ok = false; }); });
  c.ok(ok && r.rowCount === (wn ? 16 : 15), `rankSQL ${part || "-"} ${order} ${wn}`);
})));
c.eq(q(rankSQL("", "price DESC", true)).rows[0][0], 16, "NULL이 price DESC에서 1위");
["ROW_NUMBER", "RANK", "DENSE_RANK"].forEach((fn) => [1, 2, 3, 4].forEach((n) => [false, true].forEach((tb) => {
  const r = q(topnSQL(fn, n, tb)); c.ok(r.rows.every((x) => x[3] <= n), `topnSQL ${fn} ${n} ${tb}`);
})));
// lagSQL과 movingAvg
{
  const rev = q(MONTHLY + "SELECT revenue FROM monthly ORDER BY ym").rows.map((x) => x[0]);
  ["LAG", "LEAD"].forEach((fn) => [1, 2, 3].forEach((k) => [1, 2, 3, 4, 5, 6].forEach((m) => {
    const r = q(lagSQL(fn, k, m)).rows, ma = movingAvg(rev, m);
    c.eq(r.map((x) => x[2]), rev.map((_, i) => { const j = fn === "LAG" ? i - k : i + k; return j >= 0 && j < rev.length ? rev[j] : null; }), `lagSQL ${fn} ${k}`);
    c.eq(r.map((x) => x[3]), ma.map((v) => Math.round(v)), `movingAvg ${m}`);
    c.eq(r.filter((x) => x[2] === null).length, k, `NULL 행 ${fn} ${k}`);
  })));
}
// 프레임: 장 안의 경계로 더한 합 = 엔진의 frame_sum (모든 모드·n·데이터)
{
  let cnt = 0;
  ["march", "price"].forEach((data) => ["default", "rowsCum", "rowsBack", "rowsMid", "rangeBack", "all"].forEach((mode) => [1, 2, 3, 5, 7].forEach((n) => {
    const spec = frameDef(mode, mode === "rangeBack" && data === "price" ? n * 1000 : n), r = q(frameSQL(data, spec.sql)), sc = data === "march" ? 3 : 2;
    const keys = r.rows.map((x) => x[2]);
    r.rows.forEach((x, i) => { const [lo, hi] = frameBounds(keys, i, spec), mine = lo <= hi ? r.rows.slice(lo, hi + 1).reduce((a, y) => a + y[sc], 0) : null; c.eq(mine, x[x.length - 1], `frame ${data} ${mode} ${n} 행 ${i + 1}`); cnt++; });
  })));
  c.ok(cnt > 300, `프레임 비교 ${cnt}행`);
  // 무작위 키에서도
  const rng = DB.rng(21);
  for (let k = 0; k < 80; k++) {
    const keys = Array.from({ length: 2 + rng.int(8) }, () => rng.int(10)).sort((a, b) => a - b), mode = ["default", "rowsCum", "rowsBack", "rowsMid", "rangeBack", "all"][k % 6], n = 1 + rng.int(3), spec = frameDef(mode, n);
    const r = q(`SELECT k, COUNT(*) OVER (ORDER BY k${spec.sql ? " " + spec.sql : ""}) FROM (VALUES ${keys.map((v, i) => `(${i}, ${v})`).join(", ")}) AS t(i, k) ORDER BY k, i`).rows;
    c.eq(r.map((_, i) => { const [lo, hi] = frameBounds(keys, i, spec); return Math.max(0, hi - lo + 1); }), r.map((x) => x[1]), `frameBounds 무작위 ${mode} ${n} ${keys}`);
  }
}
// 재귀 단계
{
  const EX = recExamples();
  c.eq(EX.length, 7, "재귀 예 7개");
  const want = [[2, 4, 4], [1, 3, 6, 2], [1, 1, 1, 1], [1, 1, 1, 1, 1, 1, 1], null, [1, 1, 1], [1, 1, 1, 1, 1, 1, 1, 1]];
  EX.forEach((sql, i) => {
    const r = DB.sql(sql, fresh());
    if (want[i] === null) { c.ok(!r.ok, `재귀 예 ${i + 1}은 오류`); return; }
    const sl = recursionSlices(r.stats.recursion);
    c.eq(r.stats.recursion, want[i], `재귀 예 ${i + 1} 단계`);
    c.eq(sl[sl.length - 1][1], r.rowCount, `재귀 예 ${i + 1} 단계 합 = 결과 행`);
  });
  c.eq(recursionSlices([2, 4, 4]), [[0, 2], [2, 6], [6, 10]], "recursionSlices");
  // 단계로 자른 행이 실제로 그 깊이다(분류 예: depth 열)
  const t = q(EX[0]), sl = recursionSlices(t.stats.recursion);
  sl.forEach(([a, b], k) => c.ok(t.rows.slice(a, b).every((x) => x[3] === k + 1), `분류 ${k}단계 행의 depth = ${k + 1}`));
  const o = q(EX[1]), so = recursionSlices(o.stats.recursion);
  so.forEach(([a, b], k) => c.ok(o.rows.slice(a, b).every((x) => x[3] === k + 1), `조직도 ${k}단계 행의 lvl = ${k + 1}`));
}
// 순위 맞히기: 장 안의 정답 = 엔진의 순위
{
  const seen = { RANK: 0, DENSE_RANK: 0, ROW_NUMBER: 0 };
  for (let seed = 1; seed <= 300; seed++) {
    const p = rankPickProblem(seed);
    seen[p.fn]++;
    const vals = p.rows.map((b, i) => `(${i}, ${b[0]}, ${b[2]})`).join(", ");
    const r = q(`SELECT i, ${p.fn}() OVER (ORDER BY price DESC${p.fn === "ROW_NUMBER" ? ", bid" : ""}) FROM (VALUES ${vals}) AS t(i, bid, price) ORDER BY i`).rows;
    c.eq(p.answer, r[p.target][1], `순위 맞히기 시드 ${seed}`);
    c.ok(p.rows.length === 8 && p.target > 0 && p.rows.every((b, i) => i === 0 || p.rows[i - 1][2] >= b[2]), `순위 맞히기 시드 ${seed} 모양`);
    c.eq([p.ahead, p.distinctAhead], [p.rows.filter((b) => b[2] > p.rows[p.target][2]).length, new Set(p.rows.filter((b) => b[2] > p.rows[p.target][2]).map((b) => b[2])).size], `순위 맞히기 시드 ${seed} 힌트`);
    if (p.fn === "ROW_NUMBER") c.ok(p.rows.filter((b) => b[2] === p.rows[p.target][2]).length === 1, `ROW_NUMBER는 동점이 아닌 행 ${seed}`);
  }
  c.ok(Object.values(seen).every((v) => v > 50), `세 함수가 고루 나온다 ${JSON.stringify(seen)}`);
  // 같은 시드는 같은 문제
  c.eq(rankPickProblem(7), rankPickProblem(7), "시드 재현");
}
// 윈도 질의 쓰기
{
  const P = windowProblems();
  c.eq(P.length, 8, "문제 8개");
  P.forEach(([desc, ans, ord], i) => {
    const r = q(ans);
    c.ok(r.rowCount > 0 && r.rowCount <= 20, `윈도 문제 ${i + 1} 결과 크기 ${r.rowCount}`);
    c.ok(judgeSQL(ans, ans, ord).ok, `윈도 문제 ${i + 1} 정답이 스스로 맞다`);
    c.ok(ord === /순서대로/.test(desc) && ord === /ORDER BY ym$/.test(ans), `윈도 문제 ${i + 1} 순서 표시`);
  });
  const M = MONTHLY;
  const ALT = [
    [0, "SELECT title, price, (SELECT COUNT(*) FROM books b2 WHERE b2.price > b.price) + 1 FROM books b WHERE price IS NOT NULL", true],
    [0, "SELECT title, price, DENSE_RANK() OVER (ORDER BY price DESC) FROM books WHERE price IS NOT NULL", false],
    [0, "SELECT title, price, ROW_NUMBER() OVER (ORDER BY price DESC) FROM books WHERE price IS NOT NULL", false],
    [1, "SELECT b.category_id, b.title FROM books b WHERE b.price = (SELECT MAX(price) FROM books WHERE category_id = b.category_id)", true],
    [1, "SELECT category_id, title FROM (SELECT category_id, title, ROW_NUMBER() OVER (PARTITION BY category_id ORDER BY price DESC) AS r FROM books WHERE price IS NOT NULL) t WHERE r = 1", false],
    [2, M + "SELECT ym, revenue, LAG(revenue) OVER (ORDER BY ym) FROM monthly", true],
    [2, M + "SELECT ym, revenue, LEAD(revenue) OVER (ORDER BY ym) FROM monthly ORDER BY ym", false],
    [2, M + "SELECT ym, revenue, LAG(revenue) OVER (ORDER BY ym) FROM monthly ORDER BY ym DESC", false],
    [3, M + "SELECT ym, revenue, SUM(revenue) OVER (ORDER BY ym) FROM monthly ORDER BY ym", true],
    [3, M + "SELECT ym, revenue, SUM(revenue) OVER () FROM monthly ORDER BY ym", false],
    [4, "SELECT e.name, e.dept, e.salary, d.a FROM employees e JOIN (SELECT dept, AVG(salary) AS a FROM employees GROUP BY dept) d ON d.dept = e.dept", true],
    [4, "SELECT name, dept, salary, AVG(salary) OVER () FROM employees", false],
    [5, "SELECT member_id, MIN(ordered_at), COUNT(*) FROM orders GROUP BY member_id", true],
    [5, "SELECT member_id, MIN(ordered_at) OVER (PARTITION BY member_id), COUNT(*) OVER (PARTITION BY member_id) FROM orders", false],
    [6, "WITH RECURSIVE org AS (SELECT employee_id, name, 0 AS lvl FROM employees WHERE manager_id IS NULL UNION ALL SELECT e.employee_id, e.name, o.lvl + 1 FROM employees e JOIN org o ON e.manager_id = o.employee_id) SELECT name, lvl FROM org", false],
    [7, "SELECT name FROM categories WHERE category_id IN (3, 5, 6)", true],
    [7, "SELECT name FROM categories WHERE parent_id = 3", false],
  ];
  ALT.forEach(([i, sql, want]) => c.eq(judgeSQL(sql, P[i][1], P[i][2]).ok, want, `judgeSQL 윈도 문제 ${i + 1}: ${sql.slice(-90)}`));
  c.ok(!judgeSQL("", P[0][1], false).ok && !judgeSQL("SELECT ttle FROM books", P[0][1], false).ok, "judgeSQL 빈 입력·오류");
  c.eq(q(P[2][1]).rows.map((x) => x[1]), [248000, 141500, 284500, 203500, 210500, 270000], "월별 매출");
}
c.has("가격이 있는 15권", "15권");
c.done();
