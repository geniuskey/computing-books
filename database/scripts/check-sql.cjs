/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 4장 SQL로 묻기: 본문의 SQL 예제와 결과표, 본문 숫자, 그림 4-1~4-4, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-sql.cjs --figs   그림 SVG 안쪽을 JSON으로 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");

const fresh = () => DB.sample();
const q = (sql) => { const r = DB.sql(sql, fresh()); if (!r.ok) throw new Error(sql + " → " + r.error); return r; };
const one = (sql) => q(sql).rows[0][0];
const E1 = "SELECT category_id, COUNT(*) AS n, ROUND(AVG(price)) AS avg_price FROM books WHERE pub_date >= '2022-01-01' GROUP BY category_id HAVING COUNT(*) >= 2 ORDER BY n DESC, category_id LIMIT 3";

/* ---------- 그림 ---------- */
const FIGS = (function () {
  const r1 = (v) => +v.toFixed(1);
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const T = (x, y, s, cls, extra) => `<text x="${r1(x)}" y="${r1(y)}" class="${cls || "t"}"${extra ? " " + extra : ""}>${esc(s)}</text>`;
  function arrow(a, b, cls) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, s = 8, w = 4;
    const p = (side) => `${r1(b[0] - ux * s - uy * w * side)},${r1(b[1] - uy * s + ux * w * side)}`;
    return `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0] - ux * s)}" y2="${r1(b[1] - uy * s)}" class="${cls || "s-acc"}" stroke-width="1.6"/><polygon points="${r1(b[0])},${r1(b[1])} ${p(1)} ${p(-1)}" class="f-acc"/>`;
  }
  // 그림 4-1: 네 테이블
  function f1() {
    const db = fresh(), W = 185, H0 = 30, RH = 21, X = { members: 10, orders: 222, order_items: 425, books: 625 };
    const rowY = (t, col) => 6 + H0 + db.tables[t].columns.findIndex((c) => c.name === col) * RH + RH / 2;
    let s = "";
    Object.keys(X).forEach((t) => {
      const tb = db.tables[t], x = X[t], h = H0 + tb.columns.length * RH + 6, fkCols = new Set(tb.fks.flatMap((f) => f.cols));
      s += `<rect x="${x}" y="6" width="${W}" height="${h}" rx="6" class="f-surface s-line"/><rect x="${x}" y="6" width="${W}" height="${H0}" rx="6" class="f-acc-soft"/>`;
      s += T(x + 10, 26, `${t} · ${tb.rows.length}행`, "t", 'style="font-weight:700;font-size:14px"');
      tb.columns.forEach((c, i) => {
        const y = 6 + H0 + i * RH + 15, tag = [tb.pk.includes(c.name) ? "PK" : "", fkCols.has(c.name) ? "FK" : ""].filter(Boolean).join(" ");
        s += T(x + 10, y, c.name, "t-mono", 'style="font-size:12.5px"') + (tag ? T(x + W - 10, y, tag, "t-acc", 'text-anchor="end" style="font-size:11px;font-weight:700"') : "");
      });
    });
    s += arrow([X.orders, rowY("orders", "member_id")], [X.members + W, rowY("members", "member_id")]);
    s += arrow([X.order_items, rowY("order_items", "order_id")], [X.orders + W, rowY("orders", "order_id")]);
    s += arrow([X.order_items + W, rowY("order_items", "book_id")], [X.books, rowY("books", "book_id")]);
    return s;
  }
  // 그림 4-2: phone <> '010-0000-0001'의 행별 판정
  function f2() {
    const r = q("SELECT member_id, name, phone, CASE WHEN phone <> '010-0000-0001' THEN 'TRUE' WHEN NOT (phone <> '010-0000-0001') THEN 'FALSE' ELSE 'UNKNOWN' END FROM members");
    const cnt = { TRUE: 0, FALSE: 0, UNKNOWN: 0 }, cls = { TRUE: "f-ok-soft", FALSE: "f-bad-soft", UNKNOWN: "f-warn-soft" };
    let s = T(24, 22, "member_id", "t-dim", 'style="font-size:12px"') + T(110, 22, "name", "t-dim", 'style="font-size:12px"') + T(190, 22, "phone", "t-dim", 'style="font-size:12px"') + T(330, 22, "판정", "t-dim", 'style="font-size:12px"');
    r.rows.forEach(([id, name, phone, v], i) => {
      const y = 30 + i * 21; cnt[v]++;
      s += `<rect x="16" y="${y}" width="410" height="19" rx="3" class="${cls[v]}"/>`;
      s += T(30, y + 14, id, "t-mono", 'style="font-size:12px"') + T(110, y + 14, name, "t", 'style="font-size:12.5px"') + T(190, y + 14, phone === null ? "NULL" : phone, phone === null ? "t-dim t-mono" : "t-mono", 'style="font-size:12px"') + T(330, y + 14, v, "t-mono", 'style="font-size:12px;font-weight:700"');
    });
    const box = (y, c, title, sub) => `<rect x="480" y="${y}" width="260" height="62" rx="8" class="${c} s-line"/>` + T(500, y + 26, title, "t", 'style="font-weight:700;font-size:15px"') + T(500, y + 48, sub, "t-dim", 'style="font-size:12.5px"');
    s += box(34, "f-ok-soft", `TRUE ${cnt.TRUE}행 → 결과에 남는다`, "WHERE는 TRUE인 행만 통과시킨다");
    s += box(116, "f-bad-soft", `FALSE ${cnt.FALSE}행 → 버린다`, "김하늘 본인의 번호");
    s += box(198, "f-warn-soft", `UNKNOWN ${cnt.UNKNOWN}행 → 버린다`, "NULL과의 비교는 참도 거짓도 아니다");
    s += arrow([432, 65], [474, 65], "s-acc");
    return { s, cnt };
  }
  // 그림 4-3: 쓰는 순서와 처리 순서
  function f3() {
    const r = DB.sql(E1, fresh(), { trace: true }), st = Object.fromEntries(r.stages.map((x) => [x.step, x]));
    const top = ["SELECT", "FROM", "WHERE", "GROUP BY", "HAVING", "ORDER BY", "LIMIT"], bot = ["FROM", "WHERE", "GROUP BY", "HAVING", "SELECT", "ORDER BY", "LIMIT"];
    const cnt = (k) => (k === "GROUP BY" ? `${st[k].groups.length}개 그룹` : k === "HAVING" ? `${st[k].rowCount}개 그룹` : `${st[k].rowCount}행`);
    const X = (i) => 96 + i * 100, BW = 88;
    let s = T(8, 56, "쓰는 순서", "t", 'style="font-weight:700;font-size:13px"') + T(8, 178, "처리 순서", "t", 'style="font-weight:700;font-size:13px"');
    top.forEach((k, i) => {
      const j = bot.indexOf(k);
      s += `<line x1="${X(i) + BW / 2}" y1="74" x2="${X(j) + BW / 2}" y2="146" class="${i === j ? "s-line" : "s-acc2"}" stroke-width="${i === j ? 1.2 : 2}" stroke-dasharray="${i === j ? "4 4" : "none"}"/>`;
    });
    top.forEach((k, i) => { s += `<rect x="${X(i)}" y="36" width="${BW}" height="38" rx="6" class="f-elev s-line"/>` + T(X(i) + BW / 2, 60, k, "t-mono", 'text-anchor="middle" style="font-size:13px;font-weight:700"'); });
    bot.forEach((k, i) => {
      s += `<rect x="${X(i)}" y="146" width="${BW}" height="56" rx="6" class="${k === "SELECT" ? "f-acc-soft s-acc" : "f-surface s-line"}"/>` + T(X(i) + BW / 2, 168, k, "t-mono", 'text-anchor="middle" style="font-size:13px;font-weight:700"') + T(X(i) + BW / 2, 190, cnt(k), "t-acc", 'text-anchor="middle" style="font-size:12.5px;font-weight:700"');
      if (i) s += arrow([X(i) - 11, 174], [X(i) - 1, 174]);
    });
    s += T(X(0), 224, `${top.length}개 절 · DISTINCT 단계는 이 질의에 없어 뺐다`, "t-dim", 'style="font-size:11.5px"');
    return { s, counts: bot.map(cnt) };
  }
  // 그림 4-4: GROUP BY와 HAVING
  function f4() {
    const r = DB.sql(E1, fresh(), { trace: true }), g = r.stages.find((x) => x.step === "GROUP BY"), h = r.stages.find((x) => x.step === "HAVING");
    const bi = g.columns.indexOf("book_id"), pi = g.columns.indexOf("price");
    const groups = g.groups.map((gr, k) => ({ key: gr.key[0], rows: g.rows.filter((_, i) => g.groupOf[i] === k) })).sort((a, b) => a.key - b.key);
    const kept = new Set(h.rows.map((x) => x[0]));
    let s = T(15, 22, `WHERE를 통과한 ${g.rowCount}행을 category_id로 묶으면 ${groups.length}개 그룹`, "t", 'style="font-weight:700;font-size:13.5px"');
    const info = [];
    groups.forEach((gr, i) => {
      const x = 15 + i * 130, W = 120, prices = gr.rows.map((row) => row[pi]).filter((p) => p !== null);
      const avg = prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null, ok = kept.has(gr.key);
      info.push({ key: gr.key, n: gr.rows.length, avg, ok });
      s += `<rect x="${x}" y="36" width="${W}" height="172" rx="8" class="${ok ? "f-ok-soft" : "f-bad-soft"} s-line"${ok ? "" : ' stroke-dasharray="5 4"'}/>`;
      s += T(x + W / 2, 56, `category_id = ${gr.key}`, "t-mono", 'text-anchor="middle" style="font-size:12px;font-weight:700"');
      gr.rows.forEach((row, j) => { s += T(x + 10, 78 + j * 18, `책 ${row[bi]} · ${row[pi] === null ? "NULL" : row[pi]}`, row[pi] === null ? "t-dim t-mono" : "t-mono", 'style="font-size:11.5px"'); });
      s += `<line x1="${x + 8}" y1="152" x2="${x + W - 8}" y2="152" class="s-line"/>`;
      s += T(x + 10, 170, `COUNT(*) = ${gr.rows.length}`, "t-mono", 'style="font-size:11.5px;font-weight:700"') + T(x + 10, 190, `AVG = ${avg === null ? "NULL" : avg}`, "t-mono", 'style="font-size:11.5px"');
      s += T(x + W / 2, 230, ok ? "HAVING 통과" : "HAVING에서 버림", ok ? "t-acc" : "t-dim", 'text-anchor="middle" style="font-size:12px;font-weight:700"');
    });
    const fin = r.rows.map((x) => `(${x.join(", ")})`).join(" ");
    s += T(15, 258, `ORDER BY n DESC, category_id → LIMIT ${r.rows.length}: ${fin}`, "t-mono", 'style="font-size:12px"');
    return { s, info, fin };
  }
  return { f1, f2, f3, f4 };
})();

if (process.argv[2] === "--figs") {
  const o = {}; Object.keys(FIGS).forEach((k) => { const v = FIGS[k](); o[k] = typeof v === "string" ? v : v.s; });
  process.stdout.write(JSON.stringify(o));
  process.exit(0);
}

const c = check("sql");

/* ---------- 본문의 SQL 상자와 결과표 ---------- */
const dec = (s) => s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
function sqlBlocks() {
  const re = /<pre class="codebox" data-sql(?:="(\w+)")?(?: data-max="(\d+)")?>([\s\S]*?)<\/pre>(\s*(?:<div class="table-wrap result-wrap">[\s\S]*?<\/table><\/div><div class="result-foot">[^<]*<\/div>|<div class="sql-(?:error|msg)">[^<]*<\/div>))?/g;
  let n = 0;
  for (const m of c.html.matchAll(re)) {
    const [, mode, max, body, res] = m, sql = dec(body).trim(), r = DB.sql(sql, fresh()), tag = sql.replace(/\s+/g, " ").slice(0, 60);
    n++;
    if (mode === "err") c.ok(!r.ok, `오류 예제가 실제로 오류를 낸다: ${tag}`); else c.ok(r.ok, `SQL 예제 실행: ${tag} ${r.error || ""}`);
    if (mode === "run") continue;
    c.ok(!!res && res.trim() === DB.renderResult(r, { maxRows: max ? +max : 50 }), `결과표가 DB.sql 결과와 같다: ${tag}`);
  }
  return n;
}
const nBlocks = sqlBlocks();
c.ok(nBlocks >= 20, `SQL 예제 ${nBlocks}개`);

/* ---------- 그림 ---------- */
const F1 = FIGS.f1(), F2 = FIGS.f2(), F3 = FIGS.f3(), F4 = FIGS.f4();
[F1, F2.s, F3.s, F4.s].forEach((s, i) => c.ok(c.html.includes(s), `그림 4-${i + 1} SVG가 계산과 같다`));
c.has("그림 4-4.", "그림 번호");
c.eq(F2.cnt, { TRUE: 7, FALSE: 1, UNKNOWN: 4 }, "그림 4-2 판정 수");
c.eq(F3.counts, ["16행", "13행", "6개 그룹", "4개 그룹", "4행", "4행", "3행"], "그림 4-3 단계별 행 수");
c.eq(F4.info.map((g) => [g.key, g.n, g.ok]), [[3, 4, true], [5, 3, true], [6, 1, false], [7, 2, true], [8, 1, false], [10, 2, true]], "그림 4-4 그룹");
c.eq(F4.info.find((g) => g.key === 3).avg, 31667, "그룹 3의 평균(NULL 제외)");

/* ---------- 본문 숫자 ---------- */
const db0 = fresh(), N = (t) => db0.tables[t].rows.length;
c.has(`회원 ${N("members")}명, 책 ${N("books")}권, 주문 ${N("orders")}건, 주문 상품 ${N("order_items")}행`, "책다락 미니 크기");
c.has(`${N("books")}권 중 조건을 만족하는 ${one("SELECT COUNT(*) FROM books WHERE price >= 30000")}권만`, "3만 원 이상");
c.has(`서로 다른 도시 ${one("SELECT COUNT(DISTINCT city) FROM members")}곳`, "도시 수");
c.has(`서울 회원 ${one("SELECT COUNT(*) FROM members WHERE city = '서울'")}명을`, "서울 회원");
c.has(`결과는 ${one("SELECT COUNT(*) FROM members WHERE city = '서울' OR city = '부산' AND grade = '골드'")}행이다`, "우선순위 함정");
c.eq(q("SELECT name FROM members WHERE (city = '서울' OR city = '부산') AND grade = '골드' ORDER BY member_id").rows.map((x) => x[0]), ["김하늘", "오세진"], "괄호 쓴 결과");
c.has("의도한 2행(김하늘, 오세진)", "괄호 결과 본문");
c.eq(q("SELECT title FROM books WHERE title LIKE '%SQL%' ORDER BY book_id").rows.map((x) => x[0]), ["처음 만나는 SQL", "NoSQL 첫걸음"], "LIKE");
c.has("책 2권(‘처음 만나는 SQL’, ‘NoSQL 첫걸음’)", "LIKE 본문");
c.eq(q("SELECT member_id FROM members WHERE phone IS NULL ORDER BY member_id").rows.map((x) => x[0]), [2, 6, 8, 12], "전화 NULL");
c.has("전화번호가 NULL인 4명(2, 6, 8, 12)", "전화 NULL 본문");
c.eq(one("SELECT COUNT(*) FROM members WHERE phone <> '010-0000-0001'"), 7, "phone <> 7명");
c.has("12명 중 7명만 남는다", "그림 4-2 설명");
c.eq(one("SELECT COUNT(*) FROM books WHERE price >= 20000 OR price < 20000"), 15, "항상 참처럼 보이는 조건");
c.has("16권이 아니라 15권을", "항상 참 본문");
c.eq([one("SELECT COUNT(*) FROM books WHERE price > 20000"), one("SELECT COUNT(*) FROM books WHERE NOT (price > 20000)")], [9, 6], "예측 1");
c.has("WHERE는 9권, WHERE NOT은 6권을 고르고 합은 15권", "예측 1 해설");
c.eq(one("SELECT COUNT(*) FROM books WHERE price = 32000"), 2, "32000원 두 권");
c.has("32000원인 책이 두 권(‘인덱스 설계 실전’, ‘분산 시스템 입문’)", "동점 본문");
c.eq(q("SELECT price FROM books ORDER BY price LIMIT 6").rows.map((x) => x[0]), [11000, 13500, 13500, 15000, 15000, 18000], "가격 오름차순");
c.has("가격은 11000, 13500, 13500, 15000, 15000, 18000, … 순이다", "예측 2");
c.eq(q("SELECT COUNT(*), COUNT(email), COUNT(DISTINCT city) FROM members").rows[0], [12, 10, 6], "COUNT 변형");
c.has("COUNT(*)는 행의 수 12, COUNT(email)은 email이 NULL이 아닌 행의 수 10, COUNT(DISTINCT city)는 서로 다른 도시의 수 6", "COUNT 본문");
c.eq(q("SELECT SUM(price), COUNT(price), SUM(price) / COUNT(*) FROM books").rows[0], [340000, 15, 21250], "평균 계산");
c.has("15권의 합 340000원을 15로", "AVG 본문"); c.has("16으로 나눠 21250원", "COALESCE 평균");
c.has("340000 / 15", "퀴즈 4");
c.eq(q("SELECT status, COUNT(*) FROM orders GROUP BY status ORDER BY status").rows, [["cancelled", 3], ["paid", 6], ["shipped", 23]], "상태별");
c.has("shipped 23건, paid 6건, cancelled 3건", "상태별 본문");
c.eq([one("SELECT COUNT(*) FROM orders WHERE member_id = 1"), one("SELECT COUNT(*) FROM orders WHERE member_id = 1 AND status = 'cancelled'"), one("SELECT order_id FROM orders WHERE member_id = 1 AND status = 'cancelled'")], [6, 1, 104], "김하늘 주문");
c.has("주문이 6건이지만 그중 1건(104)이 취소라 5건으로", "김하늘 본문");
c.eq(q("SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'cancelled'), COUNT(*) FILTER (WHERE status = 'paid') FROM orders").rows[0], [32, 3, 6], "조건부 집계");
c.has("전체 주문 32건 중 취소 3건, 결제만 된 주문 6건", "조건부 집계 본문");
{ const d = fresh(); const r = DB.sql("UPDATE books SET price = 0", d); c.ok(r.ok && /16행/.test(r.message), "WHERE 빠진 UPDATE 16행"); }
c.has("16행 모두의 가격을 0으로", "UPDATE 본문");
{ const d = fresh(); DB.sql("DELETE FROM orders WHERE order_id = 101", d); c.eq([N("order_items"), d.tables.order_items.rows.length], [55, 53], "CASCADE"); }
c.has("order_items는 55행에서 53행이", "CASCADE 본문");
c.eq(q("SELECT COUNT(*), COUNT(manager_id), COUNT(DISTINCT manager_id) FROM employees").rows[0], [12, 11, 6], "예측 3");
c.has("서로 다른 상사 번호 1, 2, 3, 4, 5, 9의 6가지", "예측 3 해설");
c.eq(q("SELECT DISTINCT manager_id FROM employees WHERE manager_id IS NOT NULL ORDER BY manager_id").rows.map((x) => x[0]), [1, 2, 3, 4, 5, 9], "상사 번호");
// 퀴즈
c.eq(one("SELECT COUNT(*) FROM members WHERE email <> 'haneul@example.com'"), 9, "퀴즈 1");
c.has("12 − 1 − 2 = 9", "퀴즈 1 해설");
c.eq(one("SELECT price FROM books WHERE book_id = 11"), 35000, "책 11 가격");
c.eq(one("SELECT CASE WHEN price >= 20000 THEN 'A' WHEN price >= 30000 THEN 'B' ELSE 'C' END FROM books WHERE book_id = 11"), "A", "퀴즈 7");
c.eq(one("SELECT title FROM books ORDER BY price DESC LIMIT 1"), "데이터 모델링 워크북", "퀴즈 3 DESC 첫 행 NULL");
c.eq(one("SELECT 7 / 2"), 3, "정수 나눗셈");

/* ---------- 장 안의 함수 ---------- */
const classify3 = c.fn("classify3"), boundaryTie = c.fn("boundaryTie"), sortSQL = c.fn("sortSQL"), aggSQL = c.fn("aggSQL"), tableDiff = c.fn("tableDiff");
const practiceProblems = c.fn("practiceProblems"), judgeSQL = c.fn("judgeSQL"), stageView = c.fn("stageView");

// classify3: TRUE 수 = WHERE 결과, FALSE 수 = WHERE NOT 결과, 나머지 = UNKNOWN
const COND = [["members", "email = NULL"], ["members", "email IS NULL"], ["members", "phone <> '010-0000-0001'"], ["members", "city = '서울' OR phone IS NULL"], ["books", "price > 20000"], ["books", "NOT (price > 20000)"], ["books", "price > 20000 OR price <= 20000"], ["books", "price IN (22000, NULL)"], ["employees", "manager_id <> 1"], ["employees", "manager_id = manager_id"], ["employees", "salary > 5000 AND manager_id IS NOT NULL"]];
COND.forEach(([t, cond]) => {
  const r = classify3(fresh(), t, ["*"], cond), n = N(t);
  c.ok(r.ok, `classify3 실행 ${cond}`);
  c.eq([r.counts.T, r.counts.F, r.counts.U], [one(`SELECT COUNT(*) FROM ${t} WHERE ${cond}`), one(`SELECT COUNT(*) FROM ${t} WHERE NOT (${cond})`), n - one(`SELECT COUNT(*) FROM ${t} WHERE ${cond}`) - one(`SELECT COUNT(*) FROM ${t} WHERE NOT (${cond})`)], `classify3 ${t}: ${cond}`);
});
// 손으로 짠 3값 판정과 비교: phone <> '010-0000-0001'
{
  const r = classify3(fresh(), "members", ["member_id"], "phone <> '010-0000-0001'"), pi = db0.tables.members.columns.findIndex((x) => x.name === "phone");
  c.eq(r.labels, db0.tables.members.rows.map((row) => (row[pi] === null ? "UNKNOWN" : row[pi] !== "010-0000-0001" ? "TRUE" : "FALSE")), "classify3 = 손 계산");
  c.eq([r.counts.T, r.counts.F, r.counts.U], [7, 1, 4], "classify3 기본 조건");
  c.ok(!classify3(fresh(), "members", ["*"], "").ok && !classify3(fresh(), "members", ["*"], "nme = 1").ok, "classify3 빈 조건·틀린 조건");
}
// boundaryTie: 어떤 동점 묶음이 결과 창에 일부만 들어가면(나머지는 밖) 결과가 정해지지 않는다. 묶음마다 세어 비교한다.
{
  const rng = DB.rng(7);
  for (let t = 0; t < 400; t++) {
    const n = 1 + rng.int(12), keys = Array.from({ length: n }, () => rng.int(4)).sort((a, b) => a - b), off = rng.int(n + 2), lim = 1 + rng.int(n + 1);
    const partial = [...new Set(keys)].some((k) => { const idx = keys.map((x, i) => (x === k ? i : -1)).filter((i) => i >= 0), inn = idx.filter((i) => i >= off && i < off + lim).length; return inn > 0 && inn < idx.length; });
    const bt = boundaryTie(keys, off, lim);
    c.ok((bt.start || bt.end) === partial, `boundaryTie ${keys} off=${off} lim=${lim}`);
  }
  const keys = q(sortSQL("price", "ASC", "", false)).rows.map((x) => JSON.stringify(x[2]));
  c.eq(boundaryTie(keys, 0, 4), { start: false, end: true }, "예측 2: LIMIT 4 경계 동점");
  c.eq(boundaryTie(keys.map((k, i) => k + i), 0, 4), { start: false, end: false }, "유일한 열을 더하면 동점 없음");
}
["price", "pub_date", "category_id"].forEach((k) => ["ASC", "DESC"].forEach((d) => ["", "NULLS FIRST", "NULLS LAST"].forEach((nl) => [false, true].forEach((tb) => {
  const r = DB.sql(sortSQL(k, d, nl, tb), fresh()); c.ok(r.ok && r.rowCount === 16, `sortSQL ${k} ${d} ${nl} ${tb}`);
}))));
c.eq(q(sortSQL("price", "DESC", "", false)).rows[0][2], null, "DESC 기본은 NULL이 맨 앞");
// aggSQL: NULL 수와 평균을 원래 행으로 다시 센다
[["books", "price", true], ["members", "email", false], ["members", "phone", false], ["employees", "manager_id", true], ["reviews", "rating", true]].forEach(([t, col, isNum]) => {
  const tb = db0.tables[t], ci = tb.columns.findIndex((x) => x.name === col), vals = tb.rows.map((r) => r[ci]), nn = vals.filter((v) => v !== null);
  const r = q(aggSQL(t, col, isNum, "")).rows[0];
  c.eq([r[0], r[1], r[2]], [vals.length, nn.length, new Set(nn).size], `aggSQL COUNT ${t}.${col}`);
  if (isNum) c.near(r[4], nn.reduce((a, b) => a + b, 0) / nn.length, 1e-9, `aggSQL AVG ${t}.${col}`);
  const e = q(aggSQL(t, col, isNum, "1 = 0")).rows[0];
  c.eq(e, [0, 0, 0].concat(new Array(e.length - 3).fill(null)), `aggSQL 빈 집합 ${t}.${col}`);
});
// tableDiff: 무작위로 고친 표를 손으로 센 값과 비교
{
  const rng = DB.rng(11);
  for (let t = 0; t < 200; t++) {
    const before = Array.from({ length: 1 + rng.int(8) }, (_, i) => [i, rng.int(3)]);
    let after = before.map((r) => r.slice()), add = 0, del = 0, chg = 0;
    after = after.filter(() => { if (rng() < 0.2) { del++; return false; } return true; });
    after.forEach((r) => { if (rng() < 0.3) { r[1] += 10; chg++; } });
    for (let k = 0; k < rng.int(3); k++) { after.push([100 + k, 0]); add++; }
    c.eq(tableDiff(before, after, [0]), { added: add, removed: del, changed: chg }, "tableDiff");
  }
}
// 직접 해보기: 정답 질의는 스스로 맞고, 다른 모양의 정답도 맞고, 흔한 오답은 틀린다
const P = practiceProblems();
c.ok(P.length >= 8, "문제 수");
P.forEach(([desc, ans, ord], i) => {
  const r = q(ans);
  c.ok(r.rowCount > 0 && r.rowCount <= 20, `문제 ${i + 1} 결과가 비지 않고 20행 이하`);
  c.ok(judgeSQL(ans, ans, ord).ok, `문제 ${i + 1} 정답 질의가 스스로 맞다`);
  c.ok(ord === /ORDER BY/.test(ans), `문제 ${i + 1} 순서 표시`);
  c.ok(ord === /순서대로/.test(desc), `문제 ${i + 1} 설명의 순서 표시`);
});
const ALT = [
  [0, "SELECT name, grade FROM members WHERE city IN ('부산') ORDER BY name", true], [0, "SELECT name, grade, city FROM members WHERE city = '부산'", false],
  [1, "SELECT member_id, name FROM members WHERE email = NULL", false], [1, "SELECT member_id, name FROM members WHERE NOT (email IS NOT NULL)", true],
  [2, "SELECT title, price FROM books WHERE price >= 20000 AND price <= 30000 ORDER BY price DESC, title", true], [2, "SELECT title, price FROM books WHERE price > 20000 AND price < 30000 ORDER BY price DESC, title", false],
  [2, "SELECT title, price FROM books WHERE price BETWEEN 20000 AND 30000 ORDER BY price, title", false],
  [3, "SELECT status, COUNT(order_id) AS n FROM orders GROUP BY status ORDER BY n", true],
  [4, "SELECT member_id, COUNT(*) FROM orders GROUP BY member_id HAVING COUNT(*) >= 3", false], [4, "SELECT member_id, COUNT(*) FROM orders WHERE status IN ('paid', 'shipped') GROUP BY member_id HAVING COUNT(*) > 2", true],
  [5, "SELECT category_id, COUNT(price), MAX(price) FROM books GROUP BY category_id", false], [5, "SELECT category_id, COUNT(book_id), MAX(price) FROM books GROUP BY category_id", true],
  [6, "SELECT COUNT(*) FROM orders WHERE ordered_at >= '2025-03-01' AND ordered_at < '2025-04-01'", true], [6, "SELECT COUNT(*) FROM orders WHERE ordered_at >= '2025-03-01' AND ordered_at < '2025-03-30'", false],
  [7, "SELECT order_id, SUM(qty * unit_price) FROM order_items GROUP BY order_id ORDER BY 2 DESC, 1 LIMIT 3", true], [7, "SELECT order_id, SUM(qty * unit_price) FROM order_items GROUP BY order_id ORDER BY 2, 1 LIMIT 3", false],
  [8, "SELECT CASE WHEN price IS NULL THEN '미정' WHEN price < 20000 THEN '2만 원 미만' WHEN price < 30000 THEN '2만 원대' ELSE '3만 원 이상' END, COUNT(*) FROM books GROUP BY 1", true],
  [8, "SELECT CASE WHEN price < 20000 THEN '2만 원 미만' WHEN price < 30000 THEN '2만 원대' ELSE '3만 원 이상' END, COUNT(*) FROM books GROUP BY 1", false],
];
ALT.forEach(([i, sql, want]) => c.eq(judgeSQL(sql, P[i][1], P[i][2]).ok, want, `judgeSQL 문제 ${i + 1}: ${sql}`));
c.ok(!judgeSQL("", P[0][1], false).ok && !judgeSQL("SELEC name", P[0][1], false).ok && !judgeSQL("DELETE FROM members WHERE city = '부산'", P[0][1], false).ok, "judgeSQL 빈 입력·오류·DML");
c.ok(/행 수가 다르다/.test(judgeSQL("SELECT name, grade FROM members", P[0][1], false).reason), "judgeSQL 이유");
// stageView
{
  const r = DB.sql(E1, fresh(), { trace: true }), g = r.stages.find((x) => x.step === "GROUP BY"), v = stageView(g);
  c.eq(v.rows.map((x) => x[0]), g.groupOf.map((k) => k + 1), "stageView 그룹 번호");
  c.eq(v.columns.length, g.columns.length + 1, "stageView 열");
  c.eq(r.stages.map((s) => s.step), ["FROM", "WHERE", "GROUP BY", "HAVING", "SELECT", "DISTINCT", "ORDER BY", "LIMIT"], "단계 이름과 순서");
}
c.done();
