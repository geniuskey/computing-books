/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 5장 조인과 서브쿼리: 본문의 SQL 예제와 결과표, 본문 숫자, 그림 5-1~5-4, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-join.cjs --figs   그림 SVG 안쪽을 JSON으로 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");

const fresh = () => DB.sample();
const q = (sql, db) => { const r = DB.sql(sql, db || fresh()); if (!r.ok) throw new Error(sql + " → " + r.error); return r; };
const one = (sql, db) => q(sql, db).rows[0][0];
const NULLREV = "INSERT INTO reviews VALUES (23, 3, NULL, 4, '2025-06-01')";

/* ---------- 그림 ---------- */
const FIGS = (function () {
  const r1 = (v) => +v.toFixed(1);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const T = (x, y, s, cls, extra) => `<text x="${r1(x)}" y="${r1(y)}" class="${cls || "t"}"${extra ? " " + extra : ""}>${esc(s)}</text>`;
  const rect = (x, y, w, h, cls, extra) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="5" class="${cls}"${extra ? " " + extra : ""}/>`;
  const line = (x1, y1, x2, y2, cls, extra) => `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" class="${cls}"${extra ? " " + extra : ""}/>`;
  // 그림 5-1: 회원 4명과 1월 주문 5건
  function f1() {
    const L = q("SELECT member_id, name FROM members WHERE member_id IN (1, 2, 10, 11)").rows, R = q("SELECT order_id, member_id FROM orders WHERE ordered_at < '2025-02-01'").rows;
    const y = (i) => 44 + i * 38, LX = 20, LW = 170, RX = 300, RW = 190;
    let s = T(LX, 26, "members (1, 2, 10, 11)", "t", 'style="font-weight:700;font-size:13px"') + T(RX, 26, "orders (1월)", "t", 'style="font-weight:700;font-size:13px"');
    L.forEach(([id], i) => R.forEach(([, mid], j) => { if (id === mid) s += line(LX + LW, y(i) + 15, RX, y(j) + 15, "s-acc", 'stroke-width="2"'); }));
    L.forEach(([id, name], i) => { const m = R.some((r) => r[1] === id); s += rect(LX, y(i), LW, 30, m ? "f-acc-soft s-acc" : "f-warn-soft s-line") + T(LX + 10, y(i) + 20, `${id} · ${name}`, "t-mono", 'style="font-size:12.5px"'); });
    R.forEach(([oid, mid], j) => { const m = L.some((r) => r[0] === mid); s += rect(RX, y(j), RW, 30, m ? "f-acc-soft s-acc" : "f-warn-soft s-line") + T(RX + 10, y(j) + 20, `주문 ${oid} · member_id ${mid}`, "t-mono", 'style="font-size:12.5px"'); });
    const base = "FROM (SELECT member_id FROM members WHERE member_id IN (1, 2, 10, 11)) l {T} JOIN (SELECT member_id FROM orders WHERE ordered_at < '2025-02-01') r";
    const counts = ["INNER", "LEFT", "RIGHT", "FULL", "CROSS"].map((t) => [t, one("SELECT COUNT(*) " + base.replace("{T}", t) + (t === "CROSS" ? "" : " ON l.member_id = r.member_id"))]);
    s += T(560, 26, "조인 종류", "t-dim", 'style="font-size:12px"') + T(770, 26, "결과 행", "t-dim", 'text-anchor="end" style="font-size:12px"');
    counts.forEach(([t, n], i) => { s += line(560, 36 + i * 38, 775, 36 + i * 38, "s-line") + T(560, 60 + i * 38, t + (t === "CROSS" ? " (조건 없음)" : " JOIN"), "t-mono", 'style="font-size:13px;font-weight:700"') + T(770, 60 + i * 38, `${n}행`, "t-acc", 'text-anchor="end" style="font-size:14px;font-weight:700"'); });
    s += T(LX, 238, "선 = member_id가 같은 짝 · 노란 상자 = 짝이 없는 행", "t-dim", 'style="font-size:11.5px"');
    return { s, counts };
  }
  // 그림 5-2: 책 11의 팬아웃
  function f2() {
    const items = q("SELECT order_id, qty * unit_price FROM order_items WHERE book_id = 11 ORDER BY order_id").rows;
    const auth = q("SELECT a.name FROM book_authors ba JOIN authors a ON a.author_id = ba.author_id WHERE ba.book_id = 11 ORDER BY a.author_id").rows.map((r) => r[0]);
    const joined = q("SELECT COUNT(*), SUM(oi.qty * oi.unit_price) FROM order_items oi JOIN book_authors ba ON ba.book_id = oi.book_id WHERE oi.book_id = 11").rows[0];
    const sum = items.reduce((a, r) => a + r[1], 0);
    const yi = (i) => 46 + i * 44, ya = (j) => 68 + j * 44, LX = 20, LW = 190, MX = 330, MW = 140;
    let s = T(LX, 26, `order_items · 책 11 (${items.length}행)`, "t", 'style="font-weight:700;font-size:13px"') + T(MX, 26, `book_authors · 책 11 (${auth.length}행)`, "t", 'style="font-weight:700;font-size:13px"');
    items.forEach((_, i) => auth.forEach((__, j) => { s += line(LX + LW, yi(i) + 16, MX, ya(j) + 16, "s-acc2", 'stroke-width="1.3" opacity="0.8"'); }));
    items.forEach(([oid, amt], i) => { s += rect(LX, yi(i), LW, 32, "f-surface s-line") + T(LX + 10, yi(i) + 21, `주문 ${oid} · ${amt}원`, "t-mono", 'style="font-size:12.5px"'); });
    auth.forEach((nm, j) => { s += rect(MX, ya(j), MW, 32, "f-surface s-line") + T(MX + 12, ya(j) + 21, nm, "t", 'style="font-size:13px"'); });
    s += rect(540, 54, 240, 150, "f-warn-soft s-line");
    s += T(556, 84, `${items.length} × ${auth.length} = ${joined[0]}행`, "t", 'style="font-weight:700;font-size:16px"');
    s += T(556, 116, `참 매출 ${sum}원`, "t-mono", 'style="font-size:13px"') + T(556, 142, `조인 뒤 SUM ${joined[1]}원`, "t-mono", 'style="font-size:13px;font-weight:700"');
    s += T(556, 172, `주문 금액이 저자 수(${auth.length})만큼 반복된다`, "t-dim", 'style="font-size:11.5px"');
    return { s, items: items.length, authors: auth.length, rows: joined[0], sum, inflated: joined[1] };
  }
  // 그림 5-3(파일 안 이름 f4): 상관 서브쿼리 vs 파생 테이블
  function f4() {
    const corr = q("SELECT b.title FROM books AS b WHERE b.price > (SELECT AVG(price) FROM books WHERE category_id = b.category_id)");
    const der = q("SELECT b.title FROM books AS b JOIN (SELECT category_id, AVG(price) AS avg_price FROM books GROUP BY category_id) AS c ON c.category_id = b.category_id WHERE b.price > c.avg_price");
    const books = q("SELECT book_id, category_id, price FROM books ORDER BY book_id").rows;
    const avgs = q("SELECT category_id, ROUND(AVG(price)) FROM books GROUP BY category_id ORDER BY category_id").rows;
    let s = T(20, 24, "상관 서브쿼리: 바깥 행(책 → 분류)마다 실행", "t", 'style="font-weight:700;font-size:13px"');
    books.forEach(([id, cat, price], i) => {
      const x = 20 + (i % 4) * 88, y = 38 + Math.floor(i / 4) * 34, skip = price === null;
      s += rect(x, y, 80, 26, skip ? "f-surface s-line" : "f-acc-soft s-acc", skip ? 'stroke-dasharray="4 3"' : "") + T(x + 40, y + 17, `책 ${id} → ${cat}`, skip ? "t-dim" : "t-mono", 'text-anchor="middle" style="font-size:11.5px"');
    });
    s += T(20, 188, `서브쿼리 ${corr.stats.subqueryEvals}번 실행(가격 NULL인 책 16은 건너뜀)`, "t", 'style="font-size:12.5px"');
    s += T(20, 210, `읽은 행 ${corr.stats.rowsScanned} = 16 + ${corr.stats.subqueryEvals} × 16`, "t-acc", 'style="font-size:13px;font-weight:700"');
    s += line(390, 30, 390, 230, "s-line", 'stroke-dasharray="4 4"');
    s += T(420, 24, "파생 테이블: 분류별 평균을 한 번 계산", "t", 'style="font-weight:700;font-size:13px"');
    avgs.forEach(([cat, avg], i) => {
      const x = 420 + Math.floor(i / 4) * 180, y = 38 + (i % 4) * 34;
      s += rect(x, y, 168, 26, "f-ok-soft s-line") + T(x + 10, y + 17, `분류 ${cat} · 평균 ${avg}`, "t-mono", 'style="font-size:11.5px"');
    });
    s += T(420, 188, `${avgs.length}행을 바깥 행과 잇는다 · 서브쿼리 실행 ${der.stats.subqueryEvals}번`, "t", 'style="font-size:12.5px"');
    s += T(420, 210, `읽은 행 ${der.stats.rowsScanned} = 16 + 16`, "t-acc", 'style="font-size:13px;font-weight:700"');
    return { s, corr: corr.stats, der: der.stats, n: [corr.rowCount, der.rowCount], avgs: avgs.length };
  }
  // 그림 5-4(파일 안 이름 f3): 회원 9의 NOT IN 판정
  function f3() {
    const db = fresh(); q(NULLREV, db);
    const list = q("SELECT DISTINCT member_id FROM reviews ORDER BY member_id", db).rows.map((r) => r[0]), x = 9;
    const verdict = one(`SELECT CASE WHEN ${x} NOT IN (SELECT member_id FROM reviews) THEN 'TRUE' WHEN NOT (${x} NOT IN (SELECT member_id FROM reviews)) THEN 'FALSE' ELSE 'UNKNOWN' END`, db);
    const ne = one(`SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM reviews r WHERE r.member_id = ${x}) THEN 'TRUE' ELSE 'FALSE' END`, db);
    let s = T(20, 26, `${x} NOT IN (${list.map((v) => (v === null ? "NULL" : v)).join(", ")})  =  ${list.map(() => "…").length}개 비교의 AND`, "t-mono", 'style="font-size:13px;font-weight:700"');
    const W = 84;
    list.forEach((v, i) => {
      const u = v === null, xx = 20 + i * W;
      s += rect(xx, 44, W - 6, 50, u ? "f-warn-soft s-line" : "f-ok-soft s-line") + T(xx + (W - 6) / 2, 64, `${x} <> ${u ? "NULL" : v}`, "t-mono", 'text-anchor="middle" style="font-size:12px"') + T(xx + (W - 6) / 2, 84, u ? "UNKNOWN" : "TRUE", "t-mono", 'text-anchor="middle" style="font-size:11.5px;font-weight:700"');
    });
    s += T(20, 122, `AND 결과: ${verdict}  →  WHERE가 버린다(회원 ${x}는 리뷰를 쓰지 않았는데도)`, "t", 'style="font-size:13.5px;font-weight:700"');
    s += line(20, 140, 780, 140, "s-line", 'stroke-dasharray="4 4"');
    s += T(20, 168, `NOT EXISTS (SELECT 1 FROM reviews r WHERE r.member_id = ${x})`, "t-mono", 'style="font-size:13px;font-weight:700"');
    s += T(20, 196, `r.member_id = ${x}이 TRUE인 리뷰: 0행 (NULL인 리뷰에서는 UNKNOWN이라 짝이 아니다)  →  ${ne}, 결과에 남는다`, "t", 'style="font-size:12.5px"');
    return { s, list, verdict, ne };
  }
  return { f1, f2, f3, f4 };
})();

if (process.argv[2] === "--figs") {
  const o = {}; Object.keys(FIGS).forEach((k) => { o[k] = FIGS[k]().s; });
  process.stdout.write(JSON.stringify(o));
  process.exit(0);
}

const c = check("join");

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
  c.ok(n >= 12, `SQL 예제 ${n}개`);
}
// 정적 코드 상자(강조를 손으로 넣은 것)의 SQL도 실행되는지
{
  const blocks = [...c.html.matchAll(/<pre class="codebox">([\s\S]*?)<\/pre>/g)].map((m) => dec(m[1])).filter((t) => /\bSELECT\b/.test(t));
  blocks.forEach((t) => t.split(";").map((x) => x.replace(/--[^\n]*/g, "").trim()).filter(Boolean).forEach((sql) => c.ok(DB.sql(sql, fresh()).ok, `정적 SQL 실행: ${sql.slice(0, 50)}`)));
}

/* ---------- 그림 ---------- */
const F1 = FIGS.f1(), F2 = FIGS.f2(), F3 = FIGS.f3(), F4 = FIGS.f4();
[F1, F2, F3, F4].forEach((f, i) => c.ok(c.html.includes(f.s), `그림 f${i + 1} SVG가 계산과 같다`));
c.has("그림 5-4.", "그림 번호");
c.eq(F1.counts, [["INNER", 3], ["LEFT", 5], ["RIGHT", 5], ["FULL", 7], ["CROSS", 20]], "그림 5-1 행 수");
c.eq([F2.items, F2.authors, F2.rows, F2.sum, F2.inflated], [4, 3, 12, 140000, 420000], "그림 5-2 팬아웃");
c.eq([F4.corr.subqueryEvals, F4.corr.rowsScanned, F4.der.subqueryEvals, F4.der.rowsScanned, F4.n[0], F4.n[1], F4.avgs], [15, 256, 0, 32, 5, 5, 8], "그림 5-3 실행 횟수");
c.eq([F3.list, F3.verdict, F3.ne], [[1, 2, 3, 4, 5, 6, 7, 12, null], "UNKNOWN", "TRUE"], "그림 5-4 NOT IN");

/* ---------- 본문 숫자 ---------- */
c.eq(one("SELECT COUNT(*) FROM orders, members"), 384, "카티션 곱");
c.has("주문 32건 × 회원 12명 = 384행", "곱 본문");
c.near(24e6 * 1.2e6, 2.88e13, 1, "책다락 규모의 곱"); c.has("2.88 × 10¹³행", "큰 곱 본문");
{ const r = q("SELECT o.order_id FROM orders AS o JOIN members AS m ON o.member_id = m.member_id WHERE o.ordered_at < '2025-02-01'"); c.eq([r.rowCount, r.stats.joinPairs, r.stats.nlPairs], [5, 5, 60], "1월 주문 조인 통계"); }
c.has("5쌍만 비교했다. 모든 쌍을 비교하는 중첩 루프였다면 5 × 12 = 60쌍", "해시 조인 비교 수");
c.eq(q("SELECT m.member_id FROM members m LEFT JOIN orders o ON m.member_id = o.member_id WHERE o.order_id IS NULL ORDER BY 1").rows.map((r) => r[0]), [10, 11], "주문 없는 회원");
c.eq(one("SELECT COUNT(*) FROM members m LEFT JOIN orders o ON m.member_id = o.member_id"), 34, "LEFT JOIN 34행");
c.has("members 12행과 orders 32행의 LEFT JOIN은 34행이다", "LEFT 본문");
c.eq([one("SELECT COUNT(*) FROM employees e JOIN employees m ON e.manager_id = m.employee_id"), one("SELECT COUNT(*) FROM employees e LEFT JOIN employees m ON e.manager_id = m.employee_id")], [11, 12], "셀프 조인");
c.has("빠져 11행이 되고, LEFT JOIN이라 12행이", "셀프 본문");
c.eq([one("SELECT COUNT(*) FROM books b1 JOIN books b2 ON b1.price = b2.price AND b1.book_id < b2.book_id"), one("SELECT COUNT(*) FROM books b1 JOIN books b2 ON b1.price = b2.price AND b1.book_id <> b2.book_id"), one("SELECT COUNT(*) FROM books b1 JOIN books b2 ON b1.price = b2.price")], [5, 10, 25], "같은 가격 쌍");
c.has("같은 쌍이 두 번씩 나와 10행이 되고", "<> 본문"); c.has("(가격이 있는 15권)까지 더해 25행이", "조건 없음 본문");
{
  const naive = q("SELECT p.name, SUM(oi.qty * oi.unit_price) FROM publishers p JOIN books b ON b.publisher_id = p.publisher_id JOIN order_items oi ON oi.book_id = b.book_id JOIN book_authors ba ON ba.book_id = b.book_id GROUP BY p.publisher_id, p.name ORDER BY p.publisher_id").rows;
  const truth = q("SELECT p.name, SUM(oi.qty * oi.unit_price) FROM publishers p JOIN books b ON b.publisher_id = p.publisher_id JOIN order_items oi ON oi.book_id = b.book_id GROUP BY p.publisher_id, p.name ORDER BY p.publisher_id").rows;
  c.eq([truth[0][1], naive[0][1], truth[4][1], naive[4][1], truth[4][0]], [540000, 932000, 67000, 67000, "둥근달책방"], "출판사 팬아웃");
}
c.has("다락출판의 매출이 540000원에서 932000원으로", "팬아웃 도입"); c.has("4 × 3 = 12행이 되고 매출 140000원이 420000원으로", "책 11");
c.eq([one("SELECT COUNT(*) FROM order_items"), one("SELECT COUNT(*) FROM order_items oi JOIN book_authors ba ON oi.book_id = ba.book_id"), one("SELECT SUM(qty * unit_price) FROM order_items"), one("SELECT SUM(oi.qty * oi.unit_price) FROM order_items oi JOIN book_authors ba ON oi.book_id = ba.book_id")], [55, 78, 1433000, 2165500], "전체 팬아웃");
c.has("order_items 55행이 book_authors와 이어 78행이 되고, 총매출 1433000원이 2165500원으로", "전체 팬아웃 본문");
c.eq(q("SELECT b.book_id FROM books b WHERE b.publisher_id = 5 ORDER BY 1").rows.map((r) => r[0]), [9, 10], "둥근달책방 책"); c.has("그대로 67000원이다", "예측 2 해설");
c.eq(q("SELECT b.book_id FROM books b WHERE b.publisher_id = 1 AND (SELECT COUNT(*) FROM book_authors ba WHERE ba.book_id = b.book_id) > 1 ORDER BY 1").rows.map((r) => r[0]), [2, 11], "다락출판 공저 책");
c.has("이 출판사의 책 2와 11에는 공저자가 있다", "다락출판 공저 본문");
c.near(one("SELECT AVG(price) FROM books"), 22667, 0.5, "평균 가격"); c.has("평균 가격(약 22667원)보다 비싼 책 7권", "스칼라 서브쿼리");
c.eq(one("SELECT COUNT(*) FROM books WHERE price > (SELECT AVG(price) FROM books)"), 7, "7권");
c.eq(q("SELECT member_id FROM members WHERE member_id IN (SELECT member_id FROM orders WHERE status = 'cancelled') ORDER BY 1").rows.map((r) => r[0]), [1, 6, 9], "취소 회원"); c.has("취소 주문이 있는 회원(1, 6, 9)", "취소 회원 본문");
c.has("서브쿼리가 15번 실행되고 테이블에서 읽은 행은 256행이다", "상관 실행"); c.has("(16 + 15 × 16 = 256)", "상관 식"); c.has("읽은 행이 32행이고 서브쿼리 실행은 0번", "파생 테이블");
{ const e = q("SELECT m.member_id FROM members AS m WHERE EXISTS (SELECT 1 FROM orders AS o WHERE o.member_id = m.member_id AND o.status = 'cancelled')"), i = q("SELECT member_id FROM members WHERE member_id IN (SELECT member_id FROM orders WHERE status = 'cancelled')"); c.eq([e.stats.subqueryEvals, i.stats.subqueryEvals], [12, 1], "EXISTS 12번, IN 1번"); }
c.has("회원 12명마다 한 번씩 12번", "corr 시뮬레이터 설명");
c.eq(q("SELECT member_id FROM members WHERE member_id NOT IN (SELECT member_id FROM reviews) ORDER BY 1").rows.map((r) => r[0]), [8, 9, 10, 11], "NOT IN 4명");
c.has("회원 8, 9, 10, 11의 4명이", "NOT IN 본문");
{ const db = fresh(); q(NULLREV, db); c.eq([one("SELECT COUNT(*) FROM members WHERE member_id NOT IN (SELECT member_id FROM reviews)", db), one("SELECT COUNT(*) FROM members m WHERE NOT EXISTS (SELECT 1 FROM reviews r WHERE r.member_id = m.member_id)", db)], [0, 4], "NULL 리뷰 뒤"); }
c.eq([one("SELECT COUNT(*) FROM (SELECT city FROM members UNION SELECT city FROM publishers) t"), one("SELECT COUNT(*) FROM (SELECT city FROM members UNION ALL SELECT city FROM publishers) t"), one("SELECT COUNT(*) FROM (SELECT city FROM members INTERSECT SELECT city FROM publishers) t"), one("SELECT COUNT(*) FROM (SELECT city FROM members EXCEPT SELECT city FROM publishers) t")], [7, 17, 3, 3], "집합 연산");
c.ok(/UNION<\/code><\/td><td>[^<]*<\/td><td class="num">7행[\s\S]*UNION ALL<\/code><\/td><td>[^<]*<\/td><td class="num">17행[\s\S]*INTERSECT<\/code><\/td><td>[^<]*<\/td><td class="num">3행[\s\S]*EXCEPT<\/code><\/td><td>[^<]*<\/td><td class="num">3행/.test(c.html), "집합 연산 표");
c.has("책다락 미니에서는 7", "퀴즈 7");
const sizes = ["members", "orders", "books", "reviews", "book_authors", "authors", "order_items", "employees", "warehouses", "categories"].map((t) => `${t} ${fresh().tables[t].rows.length}`).join(", ");
c.has(`테이블 크기는 ${sizes}행이다`, "행 수 맞히기 규칙의 표 크기");
c.eq([one("SELECT COUNT(*) FROM books b LEFT JOIN reviews r ON b.book_id = r.book_id"), 16 * 22], [24, 352], "퀴즈 1");
c.eq(q("SELECT book_id FROM books b WHERE NOT EXISTS (SELECT 1 FROM reviews r WHERE r.book_id = b.book_id) ORDER BY 1").rows.map((r) => r[0]), [13, 16], "리뷰 없는 책");
c.eq(one("SELECT COUNT(*) FROM employees WHERE dept = '개발'"), 5, "개발 부서 5명");
c.eq(one("SELECT COUNT(*) FROM employees e1 JOIN employees e2 ON e1.dept = e2.dept AND e1.employee_id < e2.employee_id WHERE e1.dept = '개발'"), 10, "퀴즈 6");
c.near(100000 * 50000, 5e9, 0, "퀴즈 5");

/* ---------- 장 안의 함수 ---------- */
const joinScenario = c.fn("joinScenario"), joinSQL = c.fn("joinSQL"), joinMatch = c.fn("joinMatch"), onWhereSQL = c.fn("onWhereSQL"), fanoutSQL = c.fn("fanoutSQL"), fanoutRowsSQL = c.fn("fanoutRowsSQL", ["fanoutSQL"]);
const notInEval = c.fn("notInEval"), guessProblems = c.fn("guessProblems"), guessOptions = c.fn("guessOptions"), joinProblems = c.fn("joinProblems"), judgeSQL = c.fn("judgeSQL");
const TYPES = ["INNER", "LEFT", "RIGHT", "FULL", "CROSS"];
// joinMatch가 찾은 짝으로 만든 행들 = 엔진의 조인 결과(다중 집합)
const pairRows = (L, R, pairs) => pairs.map(([a, b]) => (a === null ? L.columns.map(() => null) : L.rows[a]).concat(b === null ? R.columns.map(() => null) : R.rows[b]));
const bag = (rows) => rows.map((r) => JSON.stringify(r)).sort();
["A", "B"].forEach((nm) => TYPES.forEach((t) => {
  const S = joinScenario(nm), L = q(S.L), R = q(S.R), res = q(joinSQL(S, t));
  const pairs = joinMatch(L.rows.map((r) => r[L.columns.indexOf(S.key)]), R.rows.map((r) => r[R.columns.indexOf(S.key)]), t);
  c.eq(bag(pairRows(L, R, pairs)), bag(res.rows), `joinMatch = DB.sql ${nm} ${t}`);
}));
{
  const rng = DB.rng(5);
  for (let k = 0; k < 120; k++) {
    const lk = Array.from({ length: rng.int(5) + 1 }, () => (rng() < 0.15 ? null : rng.int(4))), rk = Array.from({ length: rng.int(5) + 1 }, () => (rng() < 0.15 ? null : rng.int(4)));
    const vals = (a, tag) => `(VALUES ${a.map((v, i) => `(${i}, ${v === null ? "NULL" : v})`).join(", ")}) AS ${tag}(i, k)`;
    const t = TYPES[k % 5];
    const res = q(`SELECT l.i, r.i FROM ${vals(lk, "l")} ${t} JOIN ${vals(rk, "r")}${t === "CROSS" ? "" : " ON l.k = r.k"}`);
    c.eq(bag(joinMatch(lk, rk, t)), bag(res.rows), `joinMatch 무작위 ${t} ${JSON.stringify(lk)} ${JSON.stringify(rk)}`);
  }
}
["o.status = 'cancelled'", "o.ordered_at >= '2025-06-01'", "o.status = 'paid' AND o.member_id <> 1"].forEach((cond) => {
  const on = q(onWhereSQL(cond, "ON")), wh = q(onWhereSQL(cond, "WHERE"));
  c.eq(new Set(on.rows.map((r) => r[0])).size, 12, `ON이면 회원 12명이 남는다: ${cond}`);
  c.ok(wh.rows.every((r) => r[2] !== null) && wh.rowCount === one(`SELECT COUNT(*) FROM orders o WHERE ${cond}`), `WHERE면 NULL 행이 없고 조건에 맞는 주문 수와 같다: ${cond}`);
});
c.eq([q(onWhereSQL("o.status = 'cancelled'", "ON")).rowCount, q(onWhereSQL("o.status = 'cancelled'", "WHERE")).rowCount], [12, 3], "ON 12 vs WHERE 3");
{
  const truth = q("SELECT p.name, SUM(oi.qty * oi.unit_price) FROM publishers p JOIN books b ON b.publisher_id = p.publisher_id JOIN order_items oi ON oi.book_id = b.book_id GROUP BY p.publisher_id, p.name ORDER BY p.publisher_id").rows.map((r) => r.slice(0, 2));
  const authors = q("SELECT p.publisher_id, COUNT(DISTINCT ba.author_id) FROM publishers p JOIN books b ON b.publisher_id = p.publisher_id JOIN book_authors ba ON ba.book_id = b.book_id GROUP BY p.publisher_id ORDER BY 1").rows.map((r) => r[1]);
  ["pre", "exists", "scalar"].forEach((v) => {
    const r = q(fanoutSQL(v));
    c.eq(r.rows.map((x) => x.slice(0, 2)), truth, `fanoutSQL ${v} = 참값`);
    if (v !== "exists") c.eq(r.rows.map((x) => x[2]), authors, `fanoutSQL ${v} 저자 수`);
  });
  c.ok(q(fanoutSQL("naive")).rows.some((x, i) => x[1] !== truth[i][1]), "naive는 참값과 다르다");
  c.eq(["naive", "pre", "exists", "scalar"].map((v) => one(fanoutRowsSQL(v))), [78, 5, 55, 55], "fanoutRowsSQL 집계 전 행 수");
}
// notInEval = 엔진의 NOT IN 판정
{
  const rng = DB.rng(9);
  for (let k = 0; k < 150; k++) {
    const list = Array.from({ length: 1 + rng.int(5) }, () => (rng() < 0.2 ? null : rng.int(6))), x = rng() < 0.1 ? null : rng.int(6);
    const lit = (v) => (v === null ? "NULL" : v), L = list.map(lit).join(", ");
    const want = one(`SELECT CASE WHEN ${lit(x)} NOT IN (${L}) THEN 'TRUE' WHEN NOT (${lit(x)} NOT IN (${L})) THEN 'FALSE' ELSE 'UNKNOWN' END`);
    c.eq(notInEval(x, list).result, want, `notInEval ${x} ${L}`);
  }
  c.eq(notInEval(9, [1, 2, 3, 4, 5, 6, 7, 12, null]).result, "UNKNOWN", "notInEval 회원 9");
  c.eq(notInEval(1, [1, 2, null]).result, "FALSE", "notInEval 회원 1");
}
// 행 수 맞히기
{
  const P = guessProblems();
  c.ok(P.length >= 10, "행 수 문제 수");
  P.forEach(([, sql, traps, hint], i) => {
    const ans = q(sql).rowCount, tv = traps.map(([tq]) => one(tq)), opts = guessOptions(ans, tv);
    c.ok(opts.length === 4 && new Set(opts).size === 4 && opts.includes(ans) && opts.every((v) => Number.isInteger(v) && v >= 0), `문제 ${i + 1} 보기 ${opts}`);
    c.ok(tv.some((v) => v !== ans), `문제 ${i + 1} 함정이 정답과 다르다`);
    c.ok(hint.length > 10, `문제 ${i + 1} 힌트`);
  });
  const want = { 0: 32, 1: 34, 2: 384, 3: 24, 4: 24, 5: 11, 6: 12, 7: 3, 8: 78, 9: 30, 10: 2 };
  Object.keys(want).forEach((i) => c.eq(q(P[i][1]).rowCount, want[i], `행 수 문제 ${+i + 1}`));
  const rng = DB.rng(3);
  for (let k = 0; k < 200; k++) {
    const a = rng.int(50), tr = Array.from({ length: 3 }, () => (rng() < 0.3 ? a : rng.int(60))), o = guessOptions(a, tr);
    c.ok(o.length === 4 && new Set(o).size === 4 && o.includes(a) && o.every((v, i) => i === 0 || o[i - 1] < v) && tr.filter((v) => v !== a).every((v, i, arr) => arr.indexOf(v) !== i || o.includes(v) || o.length === 4), `guessOptions ${a} ${tr}`);
  }
}
// 조인 질의 쓰기
{
  const P = joinProblems();
  P.forEach(([desc, ans, ord], i) => {
    const r = q(ans);
    c.ok(r.rowCount > 0 && r.rowCount <= 20, `조인 문제 ${i + 1} 결과 크기`);
    c.ok(judgeSQL(ans, ans, ord).ok, `조인 문제 ${i + 1} 정답이 스스로 맞다`);
    c.ok(ord === /순서대로/.test(desc) && ord === /ORDER BY/.test(ans), `조인 문제 ${i + 1} 순서 표시`);
  });
  const ALT = [
    [0, "SELECT m.name FROM members m LEFT JOIN orders o ON o.member_id = m.member_id WHERE o.order_id IS NULL", true], [0, "SELECT name FROM members WHERE member_id NOT IN (SELECT member_id FROM orders)", true], [0, "SELECT m.name FROM members m JOIN orders o ON o.member_id = m.member_id", false],
    [1, "SELECT m.name, (SELECT COUNT(*) FROM orders o WHERE o.member_id = m.member_id) FROM members m", true], [1, "SELECT m.name, COUNT(*) FROM members m LEFT JOIN orders o ON o.member_id = m.member_id GROUP BY m.member_id, m.name", false], [1, "SELECT m.name, COUNT(o.order_id) FROM members m JOIN orders o ON o.member_id = m.member_id GROUP BY m.member_id, m.name", false],
    [2, "SELECT b.title, p.name FROM books b JOIN publishers p USING (publisher_id) ORDER BY 2, 1", true], [2, "SELECT b.title, p.name FROM books b JOIN publishers p USING (publisher_id) ORDER BY 1", false],
    [3, "SELECT e.name, (SELECT m.name FROM employees m WHERE m.employee_id = e.manager_id) FROM employees e", true], [3, "SELECT e.name, m.name FROM employees e JOIN employees m ON m.employee_id = e.manager_id", false],
    [4, "SELECT title FROM books WHERE book_id NOT IN (SELECT book_id FROM reviews)", true], [4, "SELECT b.title FROM books b LEFT JOIN reviews r ON r.book_id = b.book_id WHERE r.rating IS NULL AND b.price IS NOT NULL", false],
    [5, "SELECT p.name, SUM(oi.qty * oi.unit_price) FROM publishers p JOIN books b ON b.publisher_id = p.publisher_id JOIN order_items oi ON oi.book_id = b.book_id JOIN book_authors ba ON ba.book_id = b.book_id GROUP BY p.publisher_id, p.name", false],
    [6, "SELECT title FROM books WHERE book_id IN (SELECT book_id FROM book_authors WHERE author_id = (SELECT author_id FROM authors WHERE name = '노을빛'))", true],
    [7, "SELECT b.title, b.price FROM books b JOIN (SELECT category_id, AVG(price) AS a FROM books GROUP BY category_id) c ON c.category_id = b.category_id WHERE b.price > c.a", true], [7, "SELECT title, price FROM books WHERE price > (SELECT AVG(price) FROM books)", false],
    [8, "SELECT m.name FROM members m WHERE EXISTS (SELECT 1 FROM orders o JOIN order_items oi ON oi.order_id = o.order_id WHERE o.member_id = m.member_id AND oi.qty >= 2)", true], [8, "SELECT m.name FROM members m JOIN orders o ON o.member_id = m.member_id JOIN order_items oi ON oi.order_id = o.order_id WHERE oi.qty >= 2", false],
  ];
  ALT.forEach(([i, sql, want]) => c.eq(judgeSQL(sql, P[i][1], P[i][2]).ok, want, `judgeSQL 조인 문제 ${i + 1}: ${sql}`));
  c.ok(!judgeSQL("", P[0][1], false).ok && !judgeSQL("SELECT nme FROM members", P[0][1], false).ok, "judgeSQL 빈 입력·오류");
}
c.done();
