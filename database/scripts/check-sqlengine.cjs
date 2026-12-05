/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* js/sql.js 검사: 파서 결합 순서, 3값 논리, NULL 규칙, 조인을 정의대로의 느린 구현과 비교, 서브쿼리, 집합 연산, 윈도 함수(손 계산),
   재귀 CTE, 제약과 문장 원자성, 트랜잭션, 단계 기록, 관계 대수 = SQL, 예제 데이터의 무결성과 설계한 사례, 큰 데이터 속도. */
const assert = require("node:assert/strict");
const DB = require("./lib/db.cjs");
let n = 0;
const ok = (c, m) => { assert(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

const run = (sql, db, o) => { const r = DB.sql(sql, db, o); assert(r.ok, `실패: ${sql}\n  → ${r.error}`); n++; return r; };
const rows = (sql, db, o) => run(sql, db, o).rows;
const one = (sql, db) => rows(sql, db)[0][0];
const err = (sql, db, re, m) => { const r = DB.sql(sql, db); assert(!r.ok, `오류가 나야 한다: ${sql}`); assert(typeof r.error === "string" && re.test(r.error), `${m || sql}: 오류 메시지 "${r.error}"가 ${re}와 맞지 않는다`); assert(Number.isInteger(r.pos) && r.pos >= 0, "오류 위치"); n++; return r; };
const keyOf = (r) => JSON.stringify(r);
const bag = (rs) => rs.map(keyOf).sort();
const sameBag = (a, b, m) => eq(bag(a), bag(b), m);
const mini = () => DB.sample("mini");
const T = DB.sample("mini").tables;
const PRICE_SUM = T.books.rows.reduce((a, r) => a + (r[4] || 0), 0);

/* ------------------------------------------------------------ 파서와 결합 순서 */
{
  const db = DB.createDB();
  const v = (e) => one("SELECT " + e, db);
  eq(v("1 + 2 * 3"), 7, "곱셈 먼저"); eq(v("(1 + 2) * 3"), 9, "괄호"); eq(v("10 - 2 - 3"), 5, "왼쪽 결합"); eq(v("2 * 3 % 4"), 2, "* %는 같은 단계");
  eq(v("-2 * 3"), -6, "단항 마이너스"); eq(v("- (2 + 3) * 2"), -10, "단항 마이너스와 괄호");
  eq(v("'a' || 1 + 2"), "a3", "||는 +보다 약하다"); eq(v("2 + 3 || 'x'"), "5x", "+ 먼저 계산하고 잇는다");
  eq(v("NOT TRUE AND FALSE"), false, "NOT이 AND보다 강하다"); eq(v("TRUE OR FALSE AND FALSE"), true, "AND가 OR보다 강하다");
  eq(v("NOT 1 = 2"), true, "비교가 NOT보다 강하다"); eq(v("1 + 2 = 3 AND 2 > 1"), true, "산술 > 비교 > AND");
  eq(v("5 BETWEEN 1 AND 10 AND TRUE"), true, "BETWEEN의 AND와 논리 AND"); eq(v("3 IN (1, 2, 3) OR FALSE"), true, "IN");
  eq(v("'7'::integer + 1"), 8, ":: 형 변환"); eq(v("- '3'::integer"), -3, "::는 단항 마이너스보다 강하다");
  eq(v("7 / 2"), 3, "정수 나눗셈은 버림"); eq(v("-7 / 2"), -3, "0 쪽으로 버림(PostgreSQL)"); eq(v("7.0 / 2"), 3.5, "NUMERIC 나눗셈"); eq(v("7 % 3"), 1, "나머지"); eq(v("-7 % 3"), -1, "나머지 부호");
  eq(v("CAST(7 AS NUMERIC) / 2"), 3.5, "CAST NUMERIC"); eq(v("1 + NULL"), null, "NULL 전파"); eq(v("'a' || NULL"), null, "|| NULL 전파");
  eq(v("CASE WHEN 1 > 2 THEN 'x' WHEN 2 > 1 THEN 'y' ELSE 'z' END"), "y", "CASE"); eq(v("CASE 2 WHEN 1 THEN 'a' WHEN 2 THEN 'b' END"), "b", "단순 CASE");
  eq(v("CASE NULL WHEN NULL THEN 'same' ELSE 'diff' END"), "diff", "단순 CASE에서 NULL은 맞지 않는다"); eq(v("CASE WHEN FALSE THEN 1 END"), null, "ELSE 없으면 NULL");
  eq(v("/* 주석 */ 1 -- 줄 주석\n + 1"), 2, "주석"); eq(v("'It''s'"), "It's", "작은따옴표 이스케이프");
  eq(rows('SELECT 1 AS "Mixed Case", 2 AS lower_one', db).length, 1, "큰따옴표 별칭");
  eq(run('SELECT 1 AS "Mixed Case", 2 AS Lower_One', db).columns, ["Mixed Case", "lower_one"], "따옴표 없는 이름은 소문자로");
  const p = DB.sqlParse("SELECT a FROM t WHERE x = 1 OR y = 2 AND NOT z");
  ok(p.ok, "sqlParse");
  const w = p.statements[0].q.body.where;
  eq([w.op, w.r.op, w.r.r.k], ["or", "and", "not"], "파스 트리 모양: OR(…, AND(…, NOT …))");
  eq(DB.sqlUnparse(w), "x = 1 OR y = 2 AND NOT z", "되돌린 글자");
  err("SELECT 1 +", db, /1행 11열 근처: 식이 필요한데 문장이 끝났다/, "식이 끊김");
  err("SELECT name\nFROM members\nWHRE city = '서울'", mini(), /^3행 1열 근처: WHERE가 필요한데 'WHRE'가 왔다$/, "키워드 오타");
  err("SELECT name FORM members", mini(), /FROM이 필요한데 'FORM'이 왔다/, "FORM");
  err("SELECT 'abc", db, /작은따옴표 문자열이 닫히지 않았다/);
  err("SELECT * FROM membrs", mini(), /테이블 "membrs"가 없다. 혹시 "members"를/, "테이블 이름 제안");
  err("SELECT nmae FROM members", mini(), /열 "nmae"[이가] 없다. 혹시 "name"을/, "열 이름 제안");
  err("SELECT member_id FROM members m JOIN orders o ON o.member_id = m.member_id", mini(), /열 이름 "member_id"가 모호하다/, "모호한 열");
  err("SELECT x.name FROM members m", mini(), /FROM 절에 테이블 "x"가 없다/, "없는 별칭");
  err("SELECT m.nmae FROM members m", mini(), /열 m.nmae가 없다/, "별칭의 없는 열");
  err("SELECT * FROM members, members", mini(), /두 번 나온다/, "같은 별칭 두 번");
  err("SELECT 1 / 0", db, /0으로 나눌 수 없다/); err("SELECT 'a' + 1", db, /수로 바꿀 수 없는 값/); err("SELECT name + 1 FROM members", mini(), /text \+ integer 연산자가 없다/);
  err("SELECT price = 'abc' FROM books", mini(), /수로 바꿀 수 없는 값/); err("SELECT title = 3 FROM books", mini(), /text와 integer는 비교할 수 없다/);
  err("SELECT COUNT(*) FROM members WHERE COUNT(*) > 1", mini(), /집계 함수 COUNT는 WHERE에 쓸 수 없다/);
  err("SELECT name FROM members WHERE ROW_NUMBER() OVER () = 1", mini(), /윈도 함수 ROW_NUMBER는 WHERE에 쓸 수 없다/);
  err("SELECT ROW_NUMBER() FROM members", mini(), /OVER/);
  err("SELECT FOO(1)", db, /함수 FOO\(\)가 없다/);
  err("DELET FROM members", mini(), /모르는 문장/);
  // 어떤 입력에도 던지지 않는다
  const r0 = DB.rng(5), pieces = ["SELECT", "FROM", "members", "WHERE", "(", ")", ",", "'x'", "1", "NULL", "AND", "OR", "=", "*", "GROUP BY", "ORDER", "JOIN", "ON", "name", "m.", ";", "WITH", "UNION", "OVER (", "CASE", "END", "--", "/*", "\"q", "∪"];
  for (let i = 0; i < 400; i++) {
    const s = Array.from({ length: 1 + r0.int(10) }, () => pieces[r0.int(pieces.length)]).join(" ");
    let r; try { r = DB.sql(s, mini()); } catch (e) { assert.fail("던졌다: " + s + " " + e); }
    ok(typeof r.ok === "boolean" && (r.ok || (typeof r.error === "string" && !/내부 오류/.test(r.error))), "잡음 입력: " + s + " → " + r.error);
  }
  ok(!DB.sql("", db).ok && !DB.sql("   ", db).ok && !DB.sql("SELECT 1", null).ok, "빈 입력과 db 없음");
}

/* ------------------------------------------------------------ 3값 논리 */
{
  const db = DB.createDB();
  const V = { T: "TRUE", F: "FALSE", N: "NULL::boolean" }, val = { T: true, F: false, N: null };
  const and = (a, b) => (a === false || b === false ? false : a === null || b === null ? null : true);
  const or = (a, b) => (a === true || b === true ? true : a === null || b === null ? null : false);
  for (const a of "TFN") for (const b of "TFN") {
    eq(one(`SELECT ${V[a]} AND ${V[b]}`, db), and(val[a], val[b]), `${a} AND ${b}`);
    eq(one(`SELECT ${V[a]} OR ${V[b]}`, db), or(val[a], val[b]), `${a} OR ${b}`);
  }
  for (const a of "TFN") eq(one(`SELECT NOT ${V[a]}`, db), val[a] === null ? null : !val[a], `NOT ${a}`);
  for (const op of ["=", "<>", "<", ">", "<=", ">="]) { eq(one(`SELECT 1 ${op} NULL`, db), null, `1 ${op} NULL`); eq(one(`SELECT NULL ${op} NULL`, db), null, `NULL ${op} NULL`); }
  eq(rows("SELECT NULL IS NULL, NULL IS NOT NULL, (1 = NULL) IS UNKNOWN, TRUE IS TRUE, NULL::boolean IS NOT FALSE", db)[0], [true, false, true, true, true], "IS 꼴");
  eq(rows("SELECT NULL IS DISTINCT FROM NULL, 1 IS DISTINCT FROM NULL, 1 IS NOT DISTINCT FROM 1", db)[0], [false, true, true], "IS DISTINCT FROM");
  eq(rows("SELECT 1 IN (2, NULL), 2 IN (2, NULL), 1 NOT IN (2, NULL), NULL IN (1), 1 IN (2, 3)", db)[0], [null, true, null, null, false], "IN과 NULL");
  eq(rows("SELECT NULL BETWEEN 1 AND 2, 1 BETWEEN NULL AND 0, 1 BETWEEN NULL AND 2", db)[0], [null, false, null], "BETWEEN과 NULL");
  eq(rows("SELECT NULL LIKE 'a%', 'abc' LIKE NULL", db)[0], [null, null], "LIKE와 NULL");
  const m = mini();
  eq(one("SELECT COUNT(*) FROM members WHERE phone = NULL", m), 0, "= NULL은 어떤 행도 통과하지 못한다");
  eq(one("SELECT COUNT(*) FROM members WHERE NOT (phone = NULL)", m), 0, "NOT UNKNOWN도 UNKNOWN");
  eq(one("SELECT COUNT(*) FROM members WHERE phone IS NULL", m), 4, "IS NULL");
  eq(one("SELECT COUNT(*) FROM members WHERE phone <> '010-0000-0001'", m), 7, "<>도 NULL 행은 빠진다(12 − 1 − NULL 4)");
}

/* ------------------------------------------------------------ NULL 규칙 */
{
  const m = mini();
  eq(rows("SELECT name FROM members WHERE member_id NOT IN (SELECT member_id FROM reviews) ORDER BY member_id", m).map((r) => r[0]), ["윤태오", "장수아", "임재원", "한소율"], "리뷰를 안 쓴 회원(NULL 없을 때)");
  run("UPDATE reviews SET member_id = NULL WHERE review_id = 22", m);
  eq(rows("SELECT name FROM members WHERE member_id NOT IN (SELECT member_id FROM reviews)", m), [], "NULL이 하나라도 있으면 NOT IN은 빈 결과");
  eq(rows("SELECT name FROM members m WHERE NOT EXISTS (SELECT 1 FROM reviews r WHERE r.member_id = m.member_id) ORDER BY member_id", m).map((r) => r[0]), ["윤태오", "장수아", "임재원", "한소율"], "NOT EXISTS는 NULL에 흔들리지 않는다");
  const db = mini();
  eq(rows("SELECT COUNT(*), COUNT(price), COUNT(DISTINCT price), SUM(price), MIN(price), MAX(price) FROM books", db)[0], [16, 15, 10, PRICE_SUM, 11000, 35000], "COUNT(*) vs COUNT(열), DISTINCT");
  eq(one("SELECT AVG(price) FROM books", db), PRICE_SUM / 15, "AVG는 NULL을 뺀다");
  eq(rows("SELECT COUNT(*), COUNT(price), SUM(price), AVG(price), MAX(price) FROM books WHERE price > 1000000", db)[0], [0, 0, null, null, null], "빈 집합: COUNT 0, 나머지 NULL");
  eq(rows("SELECT book_id FROM books ORDER BY price, book_id", db).map((r) => r[0]).slice(-1), [16], "ASC에서 NULL은 마지막");
  eq(rows("SELECT book_id FROM books ORDER BY price DESC, book_id", db)[0][0], 16, "DESC에서 NULL은 처음");
  eq(rows("SELECT book_id FROM books ORDER BY price NULLS FIRST, book_id", db)[0][0], 16, "NULLS FIRST");
  eq(rows("SELECT book_id FROM books ORDER BY price DESC NULLS LAST, book_id", db).slice(-1)[0][0], 16, "NULLS LAST");
  eq(rows("SELECT phone IS NULL AS no_phone, COUNT(*) FROM members GROUP BY phone IS NULL ORDER BY 1", db), [[false, 8], [true, 4]], "식으로 GROUP BY");
  const g = rows("SELECT email, COUNT(*) FROM members WHERE email IS NULL OR member_id < 3 GROUP BY email ORDER BY email", db);
  eq(g, [["doyun@example.com", 1], ["haneul@example.com", 1], [null, 2]], "GROUP BY는 NULL을 한 그룹으로");
  eq(rows("SELECT DISTINCT email FROM members WHERE email IS NULL", db), [[null]], "DISTINCT는 NULL을 같게 본다");
  eq(rows("SELECT NULL UNION SELECT NULL", db), [[null]], "UNION은 NULL 행 중복도 없앤다");
  eq(rows("SELECT NULL UNION ALL SELECT NULL", db).length, 2, "UNION ALL은 남긴다");
  eq(rows("SELECT COALESCE(phone, email, '연락처 없음') FROM members WHERE member_id IN (2, 8) ORDER BY member_id", db), [["doyun@example.com"], ["연락처 없음"]], "COALESCE");
  eq(rows("SELECT NULLIF(1, 1), NULLIF(1, 2), GREATEST(1, NULL, 3), LEAST(NULL, 2)", db)[0], [null, 1, 3, 2], "NULLIF·GREATEST·LEAST");
}

/* ------------------------------------------------------------ 조인: 정의대로의 느린 구현과 비교 */
{
  const nl = (A, B, cond, kind) => {
    const out = [], usedB = new Set();
    for (const a of A) {
      let hit = false;
      B.forEach((b, j) => { if (cond(a, b) === true) { out.push(a.concat(b)); hit = true; usedB.add(j); } });
      if (!hit && (kind === "LEFT" || kind === "FULL")) out.push(a.concat(B[0] ? B[0].map(() => null) : [null, null, null]));
    }
    if (kind === "RIGHT" || kind === "FULL") B.forEach((b, j) => { if (!usedB.has(j)) out.push([null, null, null].concat(b)); });
    return out;
  };
  const eqk = (x, y) => (x === null || y === null ? null : x === y);
  for (let s = 1; s <= 40; s++) {
    const r = DB.rng(100 + s), db = DB.createDB();
    run("CREATE TABLE a (id INTEGER PRIMARY KEY, k INTEGER, v INTEGER); CREATE TABLE b (id INTEGER PRIMARY KEY, k INTEGER, w INTEGER)", db);
    const mk = (m) => Array.from({ length: m }, (_, i) => [i + 1, r() < 0.2 ? null : r.int(4), r.int(10)]);
    const A = mk(r.int(7)), B = mk(r.int(7));
    if (A.length) run("INSERT INTO a VALUES " + A.map((x) => "(" + x.map((v) => (v === null ? "NULL" : v)).join(", ") + ")").join(", "), db);
    if (B.length) run("INSERT INTO b VALUES " + B.map((x) => "(" + x.map((v) => (v === null ? "NULL" : v)).join(", ") + ")").join(", "), db);
    for (const kind of ["INNER", "LEFT", "RIGHT", "FULL"]) {
      sameBag(rows(`SELECT * FROM a ${kind} JOIN b ON a.k = b.k`, db), nl(A, B, (x, y) => eqk(x[1], y[1]), kind), `${kind} 등호 조인(해시) ${s}`);
      sameBag(rows(`SELECT * FROM a ${kind} JOIN b ON a.k = b.k AND a.v < b.w`, db), nl(A, B, (x, y) => (x[1] === null || y[1] === null ? null : x[1] === y[1] && x[2] < y[2]), kind), `${kind} 등호 + 나머지 조건 ${s}`);
      sameBag(rows(`SELECT * FROM a ${kind} JOIN b ON a.k < b.k`, db), nl(A, B, (x, y) => (x[1] === null || y[1] === null ? null : x[1] < y[1]), kind), `${kind} 부등호 조인(중첩 루프) ${s}`);
    }
    sameBag(rows("SELECT * FROM a CROSS JOIN b", db), nl(A, B, () => true, "INNER"), "CROSS JOIN " + s);
    sameBag(rows("SELECT * FROM a, b WHERE a.k = b.k AND a.v > 3", db), rows("SELECT * FROM a JOIN b ON a.k = b.k WHERE a.v > 3", db), "쉼표 조인 + WHERE = JOIN ON " + s);
    sameBag(rows("SELECT a.id, b.id FROM a LEFT JOIN b ON a.k = b.k WHERE b.id IS NULL", db), nl(A, B, (x, y) => eqk(x[1], y[1]), "LEFT").filter((x) => x[3] === null).map((x) => [x[0], null]), "LEFT JOIN … IS NULL(안티 조인) " + s);
    eq(run("SELECT * FROM a JOIN b ON a.k = b.k", db).stats.nlPairs, A.length * B.length, "nlPairs = |A|×|B| " + s);
    // 조건을 내려 보낸 실행과 단계 기록용 실행(내려 보내지 않음)의 결과가 같다
    for (const q of ["SELECT * FROM a, b WHERE a.k = b.k AND b.w > 2", "SELECT a.id FROM a LEFT JOIN b ON a.k = b.k WHERE a.v > 4 AND b.w IS NULL", "SELECT * FROM a RIGHT JOIN b ON a.k = b.k WHERE a.v > 4", "SELECT * FROM a FULL JOIN b ON a.k = b.k WHERE a.v > 1 OR b.w > 1"])
      sameBag(rows(q, db), rows(q, db, { trace: true }), "내려 보내기 전후 같은 결과: " + q);
  }
  const db = mini();
  sameBag(rows("SELECT * FROM orders JOIN members USING (member_id)", db).map((r) => r.slice(0, 4)), rows("SELECT o.member_id, o.order_id, o.ordered_at, o.status FROM orders o JOIN members m ON o.member_id = m.member_id", db), "USING은 열 하나로 합친다");
  eq(run("SELECT * FROM orders JOIN members USING (member_id)", db).columns.slice(0, 2), ["member_id", "order_id"], "USING 열이 앞에 한 번");
  sameBag(rows("SELECT * FROM book_authors NATURAL JOIN authors", db), rows("SELECT ba.author_id, ba.book_id, a.name, a.birth_year FROM book_authors ba JOIN authors a ON ba.author_id = a.author_id", db), "NATURAL JOIN");
  eq(rows("SELECT COUNT(*) FROM members m LEFT JOIN orders o ON o.member_id = m.member_id", db)[0][0], 34, "LEFT JOIN: 주문 32 + 주문 없는 회원 2");
  eq(one("SELECT COUNT(*) FROM members m LEFT JOIN orders o ON o.member_id = m.member_id AND o.status = 'cancelled'", db), 12, "ON에 둔 조건: 회원은 모두 남는다");
  eq(one("SELECT COUNT(*) FROM members m LEFT JOIN orders o ON o.member_id = m.member_id WHERE o.status = 'cancelled'", db), 3, "WHERE에 둔 조건: 외부 조인이 내부 조인처럼");
  eq(one("SELECT COUNT(*) FROM members, orders", db), 12 * 32, "조인 조건을 빠뜨린 카티션 곱");
  eq(rows("SELECT e.name, m.name FROM employees e LEFT JOIN employees m ON e.manager_id = m.employee_id WHERE e.employee_id = 8", db), [["안다인", "허준서"]], "셀프 조인");
  // 팬아웃: 다대다 조인 뒤 SUM이 부푼다
  const fan = one("SELECT SUM(oi.qty * oi.unit_price) FROM order_items oi JOIN book_authors ba ON ba.book_id = oi.book_id", db), real = one("SELECT SUM(qty * unit_price) FROM order_items", db);
  ok(fan > real, "팬아웃으로 합계가 부푼다");
  eq(real, T.order_items.rows.reduce((s, r) => s + r[2] * r[3], 0), "매출 합계");
}

/* ------------------------------------------------------------ 서브쿼리(상관 포함) */
{
  const db = mini();
  const byGroup = rows("SELECT m.member_id, COUNT(o.order_id) FROM members m LEFT JOIN orders o ON o.member_id = m.member_id GROUP BY m.member_id ORDER BY 1", db);
  const r = run("SELECT member_id, (SELECT COUNT(*) FROM orders o WHERE o.member_id = m.member_id) FROM members m ORDER BY 1", db);
  eq(r.rows, byGroup, "상관 스칼라 서브쿼리 = LEFT JOIN + GROUP BY");
  eq(r.stats.subqueryEvals, 12, "상관 서브쿼리는 바깥 행마다(12번) 실행");
  eq(r.stats.rowsScanned, 12 + 12 * 32, "그만큼 orders를 다시 읽는다(N+1)");
  const u = run("SELECT name FROM members WHERE member_id IN (SELECT member_id FROM orders WHERE status = 'cancelled')", db);
  eq(u.stats.subqueryEvals, 1, "상관 없는 서브쿼리는 한 번");
  sameBag(u.rows, rows("SELECT name FROM members m WHERE EXISTS (SELECT 1 FROM orders o WHERE o.member_id = m.member_id AND o.status = 'cancelled')", db), "IN = EXISTS");
  eq(rows("SELECT title FROM books WHERE price = (SELECT MAX(price) FROM books)", db), [["트랜잭션의 모든 것"]], "스칼라 서브쿼리");
  eq(rows("SELECT title FROM books b WHERE price > (SELECT AVG(price) FROM books b2 WHERE b2.category_id = b.category_id) ORDER BY book_id", db).map((x) => x[0]),
    T.books.rows.filter((b) => { const same = T.books.rows.filter((x) => x[3] === b[3] && x[4] !== null); const avg = same.reduce((s, x) => s + x[4], 0) / same.length; return b[4] !== null && b[4] > avg; }).map((b) => b[1]), "분류 평균보다 비싼 책(상관)");
  err("SELECT (SELECT member_id FROM orders) FROM members", db, /2행 이상|32행을 돌려주었다/, "스칼라 서브쿼리가 여러 행");
  err("SELECT name FROM members WHERE member_id IN (SELECT member_id, order_id FROM orders)", db, /열을 하나만/);
  eq(rows("SELECT city FROM members m GROUP BY city HAVING COUNT(*) > (SELECT COUNT(*) FROM members m2 WHERE m2.city = '부산') - 1 ORDER BY city", db), [["부산"], ["서울"]], "HAVING 안의 서브쿼리");
  eq(rows("SELECT m.city, (SELECT COUNT(*) FROM orders o JOIN members x ON x.member_id = o.member_id WHERE x.city = m.city) FROM members m GROUP BY m.city ORDER BY 1", db).find((x) => x[0] === "서울"), ["서울", 15], "GROUP BY 열을 쓰는 상관 서브쿼리");
  eq(rows("SELECT title FROM books WHERE price >= ALL (SELECT price FROM books WHERE price IS NOT NULL)", db), [["트랜잭션의 모든 것"]], ">= ALL");
  eq(one("SELECT COUNT(*) FROM books WHERE price > ANY (SELECT price FROM books WHERE book_id IN (1, 2))", db), T.books.rows.filter((b) => b[4] > 22000).length, "> ANY");
  eq(rows("SELECT * FROM (SELECT city, COUNT(*) AS n FROM members GROUP BY city) AS c WHERE n >= 3 ORDER BY n DESC", db), [["서울", 5], ["부산", 3]], "파생 테이블");
  run("CREATE VIEW city_counts AS SELECT city, COUNT(*) AS n FROM members GROUP BY city", db);
  eq(rows("SELECT n FROM city_counts WHERE city = '서울'", db), [[5]], "뷰는 쓸 때 펼친다");
  run("INSERT INTO members VALUES (13, '새회원', NULL, NULL, '서울', '2025-07-01', '일반')", db);
  eq(rows("SELECT n FROM city_counts WHERE city = '서울'", db), [[6]], "뷰는 저장된 질의라 새 행이 반영된다");
  err("INSERT INTO city_counts VALUES ('x', 1)", db, /뷰라 INSERT할 수 없다/);
}

/* ------------------------------------------------------------ 집합 연산 */
{
  const db = mini();
  eq(one("SELECT COUNT(*) FROM (SELECT city FROM members UNION SELECT city FROM publishers) x", db), new Set(T.members.rows.map((r) => r[4]).concat(T.publishers.rows.map((r) => r[2]))).size, "UNION은 중복 제거");
  eq(one("SELECT COUNT(*) FROM (SELECT city FROM members UNION ALL SELECT city FROM publishers) x", db), 17, "UNION ALL");
  eq(rows("SELECT city FROM members INTERSECT SELECT city FROM publishers ORDER BY 1", db), [["대전"], ["부산"], ["서울"]], "INTERSECT");
  eq(rows("SELECT city FROM publishers EXCEPT SELECT city FROM members", db), [["파주"]], "EXCEPT");
  eq(rows("SELECT 1 UNION ALL SELECT 1 UNION ALL SELECT 2 INTERSECT ALL SELECT 1", db).length, 2, "INTERSECT가 먼저 묶인다: 1, 1 ∪ (2 ∩ 1)");
  eq(bag(rows("(SELECT 1 UNION ALL SELECT 1 UNION ALL SELECT 2) INTERSECT ALL (SELECT 1 UNION ALL SELECT 1 UNION ALL SELECT 1)", db)), bag([[1], [1]]), "INTERSECT ALL은 최소 개수");
  eq(bag(rows("(SELECT 1 UNION ALL SELECT 1 UNION ALL SELECT 2) EXCEPT ALL SELECT 1", db)), bag([[1], [2]]), "EXCEPT ALL은 개수를 뺀다");
  eq(rows("SELECT name FROM members WHERE city = '서울' UNION SELECT name FROM authors ORDER BY name LIMIT 3", db), [["김하늘"], ["남궁별"], ["노을빛"]], "ORDER BY·LIMIT은 집합 연산 전체에");
  err("SELECT 1, 2 UNION SELECT 1", db, /열 수가 같아야 한다/);
  err("SELECT 1 UNION SELECT 'a'::text", db, /자료형이 맞지 않는다/);
  eq(rows("VALUES (1, 'a'), (2, 'b') EXCEPT VALUES (2, 'b')", db), [[1, "a"]], "VALUES");
  eq(rows("SELECT * FROM (VALUES (1, 'x'), (2, 'y')) AS v(n, s) WHERE n > 1", db), [[2, "y"]], "FROM의 VALUES");
}

/* ------------------------------------------------------------ 집계·GROUP BY·HAVING·ROLLUP */
{
  const db = mini();
  err("SELECT name, city FROM members GROUP BY city", db, /열 "members\.name"은 GROUP BY 절에 있거나 집계 함수 안에서 쓰여야 한다/, "GROUP BY 규칙");
  eq(rows("SELECT m.member_id, m.name, COUNT(*) FROM members m JOIN orders o ON o.member_id = m.member_id GROUP BY m.member_id ORDER BY 3 DESC, 1 LIMIT 1", db), [[1, "김하늘", 6]], "기본 키로 묶으면 그 테이블의 다른 열을 쓸 수 있다(함수 종속)");
  eq(rows("SELECT city, COUNT(*) AS n FROM members GROUP BY city HAVING COUNT(*) >= 2 ORDER BY n DESC", db), [["서울", 5], ["부산", 3]], "HAVING");
  eq(rows("SELECT SUBSTR(ordered_at, 1, 7) AS ym, COUNT(*) FROM orders GROUP BY ym ORDER BY ym", db).map((r) => r[1]), [5, 5, 6, 5, 5, 6], "달마다 주문 수(별칭으로 GROUP BY)");
  eq(rows("SELECT EXTRACT(MONTH FROM ordered_at) AS m, COUNT(*) FROM orders GROUP BY 1 ORDER BY 1", db).map((r) => r[0]), [1, 2, 3, 4, 5, 6], "EXTRACT와 위치 번호 GROUP BY");
  eq(rows("SELECT status, COUNT(*) FROM orders GROUP BY status ORDER BY status", db), [["cancelled", 3], ["paid", 6], ["shipped", 23]], "주문 상태");
  const ru = rows("SELECT city, grade, COUNT(*) FROM members WHERE city IN ('서울', '부산') GROUP BY ROLLUP (city, grade) ORDER BY city NULLS LAST, grade NULLS LAST", db);
  eq(ru.slice(-1)[0], [null, null, 8], "ROLLUP 총계"); eq(ru.filter((r) => r[1] === null && r[0] !== null).map((r) => r[2]).sort(), [3, 5], "ROLLUP 소계");
  const cu = rows("SELECT city, grade, COUNT(*), GROUPING(city, grade) FROM members WHERE city IN ('서울', '부산') GROUP BY CUBE (city, grade)", db);
  eq(cu.filter((r) => r[3] === 2).map((r) => r[2]).reduce((a, b) => a + b, 0), 8, "CUBE: grade만으로 묶은 행의 합"); eq(cu.filter((r) => r[3] === 3).length, 1, "GROUPING() = 3은 총계 한 행");
  eq(rows("SELECT COUNT(*) FROM members WHERE FALSE GROUP BY ROLLUP (city)", db), [[0]], "빈 입력의 ROLLUP도 총계 행 하나");
  eq(rows("SELECT city, COUNT(*) FROM members WHERE FALSE GROUP BY city", db), [], "빈 입력의 GROUP BY는 0행");
  eq(rows("SELECT STRING_AGG(name, ', ') FROM authors WHERE author_id <= 3", db), [["서지훈, 남궁별, 문채원"]], "STRING_AGG");
  eq(rows("SELECT COUNT(*) FILTER (WHERE status = 'paid'), BOOL_OR(status = 'cancelled') FROM orders", db)[0], [6, true], "FILTER·BOOL_OR");
  err("SELECT SUM(name) FROM members", db, /SUM는 수에만/);
  err("SELECT COUNT(MAX(price)) FROM books", db, /집계 함수 안에 집계 함수/);
}

/* ------------------------------------------------------------ 윈도 함수(손으로 계산한 값) */
{
  const db = DB.createDB();
  run("CREATE TABLE s (id INTEGER PRIMARY KEY, g TEXT, x INTEGER); INSERT INTO s VALUES (1, 'a', 10), (2, 'a', 20), (3, 'a', 20), (4, 'a', 30), (5, 'b', 5), (6, 'b', 5), (7, 'b', NULL)", db);
  const col1 = (sql) => rows(sql, db).map((r) => r[r.length - 1]);
  const W = (expr, extra = "") => col1(`SELECT id, ${expr} FROM s ${extra} ORDER BY id`);
  eq(W("SUM(x) OVER (ORDER BY x)", "WHERE g = 'a'"), [10, 50, 50, 80], "기본 프레임 RANGE: 동점(20, 20)은 함께 더해진다");
  eq(W("SUM(x) OVER (ORDER BY x ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)", "WHERE g = 'a'"), [10, 30, 50, 80], "ROWS 프레임: 한 행씩");
  eq(W("SUM(x) OVER (ORDER BY x, id)", "WHERE g = 'a'"), [10, 30, 50, 80], "정렬 키가 유일하면 RANGE = ROWS");
  eq(W("LAST_VALUE(x) OVER (ORDER BY x)", "WHERE g = 'a'"), [10, 20, 20, 30], "LAST_VALUE 함정: 기본 프레임 끝은 현재 행의 마지막 동점");
  eq(W("LAST_VALUE(id) OVER (ORDER BY x)", "WHERE g = 'a'"), [1, 3, 3, 4], "LAST_VALUE(id): 동점 행 중 마지막");
  eq(W("LAST_VALUE(x) OVER (ORDER BY x ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)", "WHERE g = 'a'"), [30, 30, 30, 30], "프레임을 끝까지 넓히면 마지막 값");
  eq(W("FIRST_VALUE(x) OVER (PARTITION BY g ORDER BY id)"), [10, 10, 10, 10, 5, 5, 5], "FIRST_VALUE + PARTITION BY");
  eq(W("SUM(x) OVER ()"), [90, 90, 90, 90, 90, 90, 90], "ORDER BY 없으면 파티션 전체");
  eq(W("SUM(x) OVER (PARTITION BY g)"), [80, 80, 80, 80, 10, 10, 10], "파티션 합");
  eq(W("COUNT(x) OVER (PARTITION BY g)"), [4, 4, 4, 4, 2, 2, 2], "COUNT(x)는 NULL을 세지 않는다");
  eq(W("ROW_NUMBER() OVER (ORDER BY x, id)", "WHERE g = 'a'"), [1, 2, 3, 4], "ROW_NUMBER");
  eq(W("RANK() OVER (ORDER BY x)", "WHERE g = 'a'"), [1, 2, 2, 4], "RANK는 건너뛴다");
  eq(W("DENSE_RANK() OVER (ORDER BY x)", "WHERE g = 'a'"), [1, 2, 2, 3], "DENSE_RANK는 건너뛰지 않는다");
  eq(W("RANK() OVER (ORDER BY x DESC)"), [5, 3, 3, 2, 6, 6, 1], "DESC에서 NULL은 처음(순위 1)");
  eq(W("PERCENT_RANK() OVER (ORDER BY x)", "WHERE g = 'a'"), [0, 1 / 3, 1 / 3, 1], "PERCENT_RANK");
  eq(W("CUME_DIST() OVER (ORDER BY x)", "WHERE g = 'a'"), [0.25, 0.75, 0.75, 1], "CUME_DIST");
  eq(W("NTILE(3) OVER (ORDER BY id)"), [1, 1, 1, 2, 2, 3, 3], "NTILE(3): 7행 → 3, 2, 2");
  eq(W("NTILE(10) OVER (ORDER BY id)", "WHERE g = 'a'"), [1, 2, 3, 4], "NTILE이 행보다 많으면 한 행씩");
  eq(W("LAG(x) OVER (ORDER BY id)"), [null, 10, 20, 20, 30, 5, 5], "LAG");
  eq(W("LEAD(x, 2, -1) OVER (ORDER BY id)"), [20, 30, 5, 5, -1, -1, -1].map((v, i) => (i === 4 ? null : v)), "LEAD(x, 2, 기본값)");
  eq(W("x - LAG(x) OVER (PARTITION BY g ORDER BY id)"), [null, 10, 0, 10, null, 0, null], "전 행 대비 차이");
  eq(W("AVG(x) OVER (ORDER BY id ROWS BETWEEN 1 PRECEDING AND 1 FOLLOWING)", "WHERE g = 'a'"), [15, 50 / 3, 70 / 3, 25], "이동 평균(앞뒤 1행)");
  eq(W("SUM(x) OVER (ORDER BY id ROWS 1 PRECEDING)", "WHERE g = 'a'"), [10, 30, 40, 50], "ROWS n PRECEDING 줄임꼴");
  eq(W("SUM(x) OVER (ORDER BY id ROWS BETWEEN 2 PRECEDING AND 1 PRECEDING)", "WHERE g = 'a'"), [null, 10, 30, 40], "앞의 두 행만(빈 프레임은 NULL)");
  eq(W("SUM(x) OVER (ORDER BY x RANGE BETWEEN 10 PRECEDING AND CURRENT ROW)", "WHERE g = 'a'"), [10, 50, 50, 70], "RANGE 10 PRECEDING(값 거리)");
  eq(W("COUNT(*) OVER (ORDER BY x RANGE BETWEEN CURRENT ROW AND UNBOUNDED FOLLOWING)", "WHERE g = 'a'"), [4, 3, 3, 1], "RANGE CURRENT ROW 시작은 첫 동점부터");
  eq(W("MAX(x) OVER w", "WINDOW w AS (PARTITION BY g)"), [30, 30, 30, 30, 5, 5, 5], "이름 붙인 WINDOW");
  eq(rows("SELECT g, SUM(x), SUM(SUM(x)) OVER () FROM s GROUP BY g ORDER BY g", db), [["a", 80, 90], ["b", 10, 90]], "집계 위의 윈도");
  eq(rows("SELECT g, RANK() OVER (ORDER BY SUM(x) DESC) FROM s GROUP BY g ORDER BY g", db), [["a", 1], ["b", 2]], "집계로 순위");
  eq(rows("SELECT id FROM s ORDER BY ROW_NUMBER() OVER (ORDER BY id DESC) LIMIT 2", db), [[7], [6]], "ORDER BY 안의 윈도");
  eq(rows("SELECT id FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY g ORDER BY x DESC NULLS LAST, id) AS rn FROM s) t WHERE rn <= 2 ORDER BY id", db), [[2], [4], [5], [6]], "그룹별 상위 2개");
  err("SELECT id FROM s WHERE SUM(x) OVER () > 1", db, /윈도 함수 SUM는 WHERE에 쓸 수 없다/);
  err("SELECT COUNT(DISTINCT x) OVER () FROM s", db, /DISTINCT/);
  const m = mini();
  const ranks = rows("SELECT book_id, ROW_NUMBER() OVER (ORDER BY price DESC NULLS LAST, book_id), RANK() OVER (ORDER BY price DESC NULLS LAST), DENSE_RANK() OVER (ORDER BY price DESC NULLS LAST) FROM books ORDER BY 2", m);
  eq(ranks.slice(0, 5), [[11, 1, 1, 1], [3, 2, 2, 2], [15, 3, 2, 2], [12, 4, 4, 3], [2, 5, 5, 4]], "책 가격 순위(동점 32000)");
  const run1 = rows("SELECT ym, SUM(n) OVER (ORDER BY ym) FROM (SELECT SUBSTR(ordered_at, 1, 7) AS ym, COUNT(*) AS n FROM orders GROUP BY 1) t ORDER BY ym", m).map((r) => r[1]);
  eq(run1, [5, 10, 16, 21, 26, 32], "월별 누적 주문 수");
}

/* ------------------------------------------------------------ CTE와 재귀 */
{
  const db = mini();
  const r = run("WITH RECURSIVE t(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM t WHERE n < 10) SELECT n FROM t", db);
  eq(r.rows.map((x) => x[0]), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], "1..10"); eq(r.stats.recursion, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], "단계별 새 행 수(비재귀 항 + 9단계)");
  const org = run("WITH RECURSIVE org(id, name, depth) AS (SELECT employee_id, name, 1 FROM employees WHERE manager_id IS NULL UNION ALL SELECT e.employee_id, e.name, o.depth + 1 FROM employees e JOIN org o ON e.manager_id = o.id) SELECT depth, COUNT(*) FROM org GROUP BY depth ORDER BY depth", db);
  eq(org.rows, [[1, 1], [2, 3], [3, 6], [4, 2]], "조직도 깊이별 인원"); eq(org.stats.recursion, [1, 3, 6, 2], "재귀 단계별 행 수 = 깊이별 인원");
  eq(rows("WITH RECURSIVE path(id, p) AS (SELECT category_id, name::text FROM categories WHERE parent_id IS NULL UNION ALL SELECT c.category_id, p.p || ' > ' || c.name FROM categories c JOIN path p ON c.parent_id = p.id) SELECT p FROM path WHERE id = 10", db), [["문학 > 소설 > SF"]], "분류 경로(3단계)");
  eq(rows("WITH RECURSIVE d(day) AS (SELECT DATE '2025-01-30' UNION ALL SELECT day + 1 FROM d WHERE day < DATE '2025-02-02') SELECT day FROM d", db).map((x) => x[0]), ["2025-01-30", "2025-01-31", "2025-02-01", "2025-02-02"], "날짜 생성(날짜 + 정수)");
  err("WITH RECURSIVE t(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM t) SELECT COUNT(*) FROM t", db, /1000단계를 넘었다/, "끝나지 않는 재귀");
  eq(rows("WITH RECURSIVE t(n) AS (SELECT 1 UNION SELECT n FROM t) SELECT * FROM t", db), [[1]], "UNION은 새 행이 없으면 멈춘다(사이클 방지)");
  run("UPDATE employees SET manager_id = 8 WHERE employee_id = 1", db);
  err("WITH RECURSIVE org(id) AS (SELECT 1 UNION ALL SELECT e.employee_id FROM employees e JOIN org o ON e.manager_id = o.id) SELECT COUNT(*) FROM org", db, /1000단계/, "사이클이 있는 조직도");
  eq(rows("WITH a AS (SELECT 1 AS x), b AS (SELECT x + 1 AS y FROM a) SELECT * FROM a, b", db), [[1, 2]], "여러 CTE, 앞의 CTE 참조");
  eq(rows("SELECT * FROM generate_series(1, 5, 2) AS g(n)", db), [[1], [3], [5]], "generate_series");
}

/* ------------------------------------------------------------ 제약, 문장 원자성, 트랜잭션 */
{
  const db = mini();
  err("INSERT INTO members VALUES (1, '중복', NULL, NULL, '서울', '2025-01-01', '일반')", db, /^기본 키 위반\(members_pkey\): members.member_id = 1인 행이 이미 있다$/);
  err("INSERT INTO members (member_id, name, city, joined_at) VALUES (20, NULL, '서울', '2025-01-01')", db, /^NOT NULL 위반: members.name에 NULL을 넣을 수 없다/);
  err("INSERT INTO members VALUES (20, 'x', 'haneul@example.com', NULL, '서울', '2025-01-01', '일반')", db, /UNIQUE 위반\(members_email_key\)/);
  run("INSERT INTO members VALUES (20, 'x', NULL, NULL, '서울', '2025-01-01', '일반'), (21, 'y', NULL, NULL, '서울', '2025-01-01', '일반')", db);
  ok(true, "UNIQUE 열의 NULL은 여럿이어도 된다");
  eq(one("SELECT grade FROM members WHERE member_id = 20", db), "일반", "값");
  run("INSERT INTO members (member_id, name, city, joined_at) VALUES (22, 'z', '서울', '2025-01-01')", db);
  eq(one("SELECT grade FROM members WHERE member_id = 22", db), "일반", "DEFAULT");
  err("INSERT INTO members VALUES (23, 'x', NULL, NULL, '서울', '2025-01-01', '다이아')", db, /CHECK 위반\(members_grade_check\)/);
  err("INSERT INTO orders VALUES (200, 99, '2025-07-01', 'paid')", db, /^외래 키 위반\(orders_member_id_fkey\): orders.member_id = 99에 해당하는 members.member_id가 없다$/, "FK 삽입");
  err("INSERT INTO orders VALUES (200, 1, '2025-13-01', 'paid')", db, /없는 날짜|날짜/);
  err("INSERT INTO books (book_id, title, publisher_id, category_id, price) VALUES (30, 'x', 1, 1, 'abc')", db, /INTEGER 열이라/);
  err("INSERT INTO members VALUES (24, '이름이 아주 아주 아주 아주 아주 아주 긴 회원', NULL, NULL, '서울', '2025-01-01', '일반')", db, /VARCHAR\(20\)/);
  // CHECK는 UNKNOWN이면 통과
  run("INSERT INTO books VALUES (40, '가격 미정', 1, 1, NULL, NULL)", db);
  err("INSERT INTO books VALUES (41, '음수', 1, 1, -1, NULL)", db, /CHECK 위반\(books_price_check\)/);
  // 문장 원자성: 둘째 행이 틀리면 첫째 행도 들어가지 않는다
  const before = one("SELECT COUNT(*) FROM members", db);
  err("INSERT INTO members VALUES (30, 'a', NULL, NULL, '서울', '2025-01-01', '일반'), (1, 'b', NULL, NULL, '서울', '2025-01-01', '일반')", db, /기본 키 위반/);
  eq(one("SELECT COUNT(*) FROM members", db), before, "INSERT 원자성");
  err("UPDATE books SET price = price - 20000", db, /CHECK 위반/);
  eq(one("SELECT SUM(price) FROM books WHERE book_id <= 16", db), PRICE_SUM, "UPDATE 원자성: 하나도 바뀌지 않는다");
  err("UPDATE members SET member_id = 100 WHERE member_id = 1", db, /외래 키 위반\(orders_member_id_fkey\): members.member_id = 1을\(를\) orders의 행이 참조하고 있어 바꿀 수 없다/, "참조되는 키 UPDATE");
  run("UPDATE members SET member_id = 100 WHERE member_id = 11", db);
  ok(true, "참조되지 않는 키는 바꿀 수 있다");
  err("UPDATE members SET member_id = 2 WHERE member_id = 100", db, /기본 키 위반/);
  // DELETE: RESTRICT, CASCADE, SET NULL
  err("DELETE FROM members WHERE member_id = 1", db, /외래 키 위반\(orders_member_id_fkey\): members.member_id = 1을\(를\) orders의 행 6개가 참조하고 있어 지울 수 없다/);
  const items = one("SELECT COUNT(*) FROM order_items", db);
  const d = run("DELETE FROM orders WHERE member_id = 7", db);
  eq(d.rowCount, 2, "주문 2건 삭제"); ok(/order_items 3행 삭제/.test(d.message), "CASCADE 메시지: " + d.message);
  eq(one("SELECT COUNT(*) FROM order_items", db), items - 3, "ON DELETE CASCADE");
  const s = run("DELETE FROM members WHERE member_id = 7", db);
  ok(/reviews 2행의 외래 키를 NULL로/.test(s.message), "SET NULL 메시지");
  eq(rows("SELECT review_id, member_id FROM reviews WHERE review_id IN (13, 19) ORDER BY 1", db), [[13, null], [19, null]], "ON DELETE SET NULL");
  // 연쇄 중 하나라도 막히면 전부 취소
  const ba = one("SELECT COUNT(*) FROM book_authors", db);
  err("DELETE FROM books WHERE book_id IN (16, 1)", db, /order_items의 행/);
  eq(one("SELECT COUNT(*) FROM book_authors", db), ba, "DELETE 원자성: CASCADE도 되돌린다");
  eq(one("SELECT COUNT(*) FROM books WHERE book_id = 16", db), 1, "책 16도 남는다");
  // 자기 참조 CASCADE
  const e = DB.createDB();
  run("CREATE TABLE node (id INTEGER PRIMARY KEY, parent INTEGER REFERENCES node(id) ON DELETE CASCADE); INSERT INTO node VALUES (1, NULL), (2, 1), (3, 2), (4, NULL)", e);
  run("DELETE FROM node WHERE id = 1", e);
  eq(rows("SELECT id FROM node", e), [[4]], "자기 참조 CASCADE는 자손까지");
  // CREATE TABLE 문법과 제약 이름
  const c = DB.createDB();
  run(`CREATE TABLE t (a INTEGER, b TEXT NOT NULL DEFAULT 'x', c INTEGER CHECK (c > 0), PRIMARY KEY (a), CONSTRAINT b_short CHECK (LENGTH(b) < 5));
       CREATE TABLE u (id SERIAL PRIMARY KEY, a INTEGER, FOREIGN KEY (a) REFERENCES t(a) ON DELETE SET NULL)`, c);
  run("INSERT INTO t (a, c) VALUES (1, NULL); INSERT INTO u (a) VALUES (1), (1)", c);
  eq(rows("SELECT * FROM u", c), [[1, 1], [2, 1]], "SERIAL");
  err("INSERT INTO t VALUES (2, 'toolong', 1)", c, /CHECK 위반\(b_short\)/);
  err("INSERT INTO t VALUES (2, 'ok', 0)", c, /CHECK 위반\(t_c_check\)/);
  run("DELETE FROM t", c);
  eq(rows("SELECT a FROM u", c), [[null], [null]], "표 제약의 ON DELETE SET NULL");
  err("CREATE TABLE v (x INTEGER REFERENCES t(b))", c, /기본 키나 UNIQUE가 아니다/);
  err("CREATE TABLE t (z INTEGER)", c, /이미 있다/);
  err("DROP TABLE t", c, /참조하고 있어 지울 수 없다/);
  run("DROP TABLE t CASCADE", c);
  eq(c.tables.u.fks.length, 0, "DROP … CASCADE는 외래 키 제약을 지운다");
  run("ALTER TABLE u ADD COLUMN note TEXT DEFAULT '-'", c);
  eq(rows("SELECT note FROM u", c), [["-"], ["-"]], "ALTER TABLE ADD COLUMN");
  err("ALTER TABLE u ADD CONSTRAINT note_x CHECK (note = 'x')", c, /CHECK 위반/);
  // 트랜잭션
  const b = DB.sample("bank");
  run("BEGIN; UPDATE accounts SET balance = balance - 30000 WHERE account_id = 1; UPDATE accounts SET balance = balance + 30000 WHERE account_id = 2", b);
  eq(one("SELECT balance FROM accounts WHERE account_id = 1", b), 70000, "트랜잭션 안에서 보인다");
  run("ROLLBACK", b);
  eq(rows("SELECT balance FROM accounts ORDER BY account_id", b).map((r) => r[0]), [100000, 50000, 0, 250000], "ROLLBACK은 처음으로");
  run("BEGIN; UPDATE accounts SET balance = balance - 30000 WHERE account_id = 1; COMMIT", b);
  eq(one("SELECT balance FROM accounts WHERE account_id = 1", b), 70000, "COMMIT");
  run("BEGIN", b);
  err("UPDATE accounts SET balance = balance - 1 WHERE account_id = 3", b, /CHECK 위반\(accounts_balance_check\)/);
  err("SELECT 1", b, /중단됐다/, "오류 뒤에는 ROLLBACK 전까지 막힌다");
  ok(/ROLLBACK/.test(run("COMMIT", b).message), "중단된 트랜잭션의 COMMIT은 ROLLBACK");
  eq(one("SELECT COUNT(*) FROM accounts", b), 4, "다시 쓸 수 있다");
  const multi = DB.sql("INSERT INTO accounts VALUES (5, 'a', 1); INSERT INTO accounts VALUES (5, 'b', 1); INSERT INTO accounts VALUES (6, 'c', 1)", b);
  ok(!multi.ok && multi.index === 1 && multi.results.length === 2, "여러 문장: 틀린 문장에서 멈춘다");
  eq(one("SELECT COUNT(*) FROM accounts", b), 5, "앞 문장은 남는다(트랜잭션 밖)");
  const ret = run("INSERT INTO transfers (from_account, to_account, amount) VALUES (1, 2, 500) RETURNING transfer_id, amount", b);
  eq([ret.columns, ret.rows], [["transfer_id", "amount"], [[1, 500]]], "RETURNING");
  // cloneDB는 깊은 복사
  const m2 = mini(), cl = DB.cloneDB(m2);
  run("DELETE FROM reviews", cl);
  eq(one("SELECT COUNT(*) FROM reviews", m2), 22, "cloneDB 뒤 원본은 그대로");
  ok(DB.ddl(m2, "order_items").includes("PRIMARY KEY (order_id, book_id)"), "DB.ddl");
  const fresh = DB.createDB();
  run(DB.ddl(m2, "members"), fresh);
  eq(fresh.tables.members.checks.length, 1, "DB.ddl을 다시 실행할 수 있다");
}

/* ------------------------------------------------------------ 단계 기록(4장 단계 재생기) */
{
  const db = mini();
  const r = run("SELECT city, COUNT(*) AS n FROM members WHERE grade <> '골드' GROUP BY city HAVING COUNT(*) >= 2 ORDER BY n DESC LIMIT 1", db, { trace: true });
  eq(r.stages.map((s) => s.step), ["FROM", "WHERE", "GROUP BY", "HAVING", "SELECT", "DISTINCT", "ORDER BY", "LIMIT"], "단계 순서");
  eq(r.stages.map((s) => s.rowCount), [12, 9, 9, 2, 2, 2, 2, 1], "단계별 행 수");
  eq(r.stages[2].groups.map((g) => [g.key[0], g.count]).sort(), [["광주", 1], ["대구", 1], ["부산", 2], ["서울", 4], ["인천", 1]], "그룹과 행 수");
  eq(r.stages[2].groupOf.length, 9, "그룹 번호");
  eq(r.stages[3].rows, [["부산", 2], ["서울", 4]], "HAVING 뒤의 그룹");
  eq(r.stages[3].kept.filter(Boolean).length, 2, "HAVING kept");
  ok(r.stages[5].skipped && !r.stages[6].skipped, "없는 단계는 skipped");
  eq(r.rows, [["서울", 4]], "최종 결과");
  ok(r.stages.every((s) => typeof s.note === "string" && s.note.length > 5 && Array.isArray(s.columns)), "단계 설명");
  const j = run("SELECT m.name, o.order_id FROM members m, orders o WHERE m.member_id = o.member_id AND m.city = '인천'", db, { trace: true });
  eq([j.stages[0].rowCount, j.stages[1].rowCount], [384, 2], "trace에서는 FROM이 진짜 카티션 곱");
  eq(j.stages[0].columns.slice(0, 2), ["m.member_id", "m.name"], "조인 단계의 열 이름은 별칭을 붙인다");
  const capped = run("SELECT * FROM members m, orders o", db, { trace: true, maxRows: 10 });
  eq([capped.rows.length, capped.rowCount, capped.stages[0].rows.length, capped.stages[0].rowCount], [10, 384, 10, 384], "maxRows");
}

/* ------------------------------------------------------------ EXPLAIN */
{
  const db = mini();
  const p = DB.explain("SELECT m.name FROM members m JOIN orders o ON o.member_id = m.member_id WHERE m.city = '서울' ORDER BY m.name", db);
  ok(p.ok && p.op === "Sort", "계획 뿌리");
  const find = (t, op) => (t.op === op ? t : t.children.map((c) => find(c, op)).find(Boolean));
  const join = find(p, "Join");
  eq([join.kind, join.method, join.actualRows], ["INNER", "Hash", 15], "조인 노드");
  const scan = join.children.find((c) => c.detail.startsWith("members"));
  eq([scan.op, scan.actualRows, scan.estRows], ["Seq Scan", 5, 2], "조건을 내린 스캔: 실제 5행, 추정 12/6 = 2행");
  run("CREATE INDEX idx_members_city ON members (city)", db);
  const p2 = DB.explain("SELECT name FROM members WHERE city = '서울'", db);
  const s2 = find(p2, "Index Scan");
  ok(s2 && s2.index === "idx_members_city", "CREATE INDEX 뒤 Index Scan 이름표");
  ok(find(DB.explain("SELECT * FROM members WHERE member_id = 3", db), "Index Scan").index === "members_pkey", "기본 키 인덱스");
  ok(find(DB.explain("SELECT * FROM members WHERE name = 'x'", db), "Seq Scan"), "인덱스 없는 열은 Seq Scan");
  const sp = find(DB.explain("SELECT name, (SELECT COUNT(*) FROM orders o WHERE o.member_id = m.member_id) FROM members m", db), "SubPlan");
  eq([sp.correlated, sp.loops], [true, 12], "상관 서브플랜은 12번 실행");
  const txt = run("EXPLAIN ANALYZE SELECT COUNT(*) FROM orders WHERE status = 'paid'", db);
  ok(txt.columns[0] === "QUERY PLAN" && txt.rows.some((r) => /Aggregate/.test(r[0])) && txt.rows.some((r) => /실제 6행/.test(r[0])), "EXPLAIN ANALYZE 글자");
  ok(/With/.test(DB.planText(DB.explain("WITH x AS (SELECT 1) SELECT * FROM x", db))), "WITH 계획");
  ok(!DB.explain("SELECT * FROM nope", db).ok, "EXPLAIN 오류");
}

/* ------------------------------------------------------------ 함수 */
{
  const db = DB.createDB();
  const v = (e) => one("SELECT " + e, db);
  eq(v("UPPER('abc') || LOWER('DEF')"), "ABCdef", "UPPER·LOWER"); eq(v("LENGTH('책다락')"), 3, "LENGTH는 글자 수");
  eq(v("SUBSTR('database', 5)"), "base", "SUBSTR 둘"); eq(v("SUBSTR('database', 1, 4)"), "data", "SUBSTR 셋"); eq(v("SUBSTRING('database' FROM 2 FOR 3)"), "ata", "SUBSTRING FROM FOR");
  eq(v("SUBSTR('abc', 0, 2)"), "a", "SUBSTR 시작 0(PostgreSQL)"); eq(v("TRIM('  x  ') || '|'"), "x|", "TRIM"); eq(v("TRIM(LEADING '0' FROM '007')"), "7", "TRIM LEADING");
  eq(v("ROUND(2.5)"), 3, "ROUND 반올림(0에서 먼 쪽)"); eq(v("ROUND(-2.5)"), -3, "ROUND 음수"); eq(v("ROUND(1.005, 2)"), 1.01, "ROUND 소수 자리"); eq(v("ROUND(1234.5, -2)"), 1200, "ROUND 음수 자리");
  eq(v("ABS(-3) + FLOOR(2.7) + CEIL(2.1) + MOD(7, 3)"), 9, "ABS·FLOOR·CEIL·MOD");
  eq(v("CAST('42' AS INTEGER) + CAST(2.6 AS INTEGER)"), 45, "CAST INTEGER 반올림"); eq(v("CAST(3 AS TEXT) || 'x'"), "3x", "CAST TEXT"); eq(v("'2.5'::real * 2"), 5, "::real");
  eq(v("DATE '2025-03-01' - 1"), "2025-02-28", "날짜 − 일"); eq(v("DATE '2024-03-01' - DATE '2024-02-01'"), 29, "날짜 − 날짜(윤년)"); eq(v("DATE '2025-12-31' + 1"), "2026-01-01", "날짜 + 일");
  eq(v("EXTRACT(YEAR FROM DATE '2025-06-30')"), 2025, "EXTRACT YEAR"); eq(v("EXTRACT(DOW FROM DATE '2025-06-01')"), 0, "EXTRACT DOW(일요일 0)");
  eq(v("DATE_TRUNC('month', DATE '2025-06-17')"), "2025-06-01", "DATE_TRUNC"); eq(v("TO_CHAR(DATE '2025-06-17', 'YYYY-MM')"), "2025-06", "TO_CHAR");
  eq(v("'2025-03-15' < '2025-12-01'"), true, "날짜 글자는 사전순 = 시간순");
  eq(v("'abc' LIKE 'a%'"), true, "LIKE %"); eq(v("'abc' LIKE 'a_c'"), true, "LIKE _"); eq(v("'ABC' LIKE 'a%'"), false, "LIKE는 대소문자 구분"); eq(v("'ABC' ILIKE 'a%'"), true, "ILIKE");
  eq(v("'50%' LIKE '50\\%'"), true, "LIKE 이스케이프"); eq(v("'a.c' LIKE 'a.c'"), true, "정규식 특수 문자"); eq(v("'abc' NOT LIKE '%b%'"), false, "NOT LIKE");
  eq(v("REPLACE('a-b-c', '-', '+')"), "a+b+c", "REPLACE"); eq(v("CONCAT('a', NULL, 1)"), "a1", "CONCAT은 NULL을 건너뛴다"); eq(v("LEFT('abcd', 2) || RIGHT('abcd', 1)"), "abd", "LEFT·RIGHT");
  eq(v("POSITION('c' IN 'abc')"), 3, "POSITION"); eq(v("COALESCE(NULL, NULL)"), null, "COALESCE 모두 NULL");
  eq(rows("SELECT $1 + 1, $2", db, { params: [41, "x"] })[0], [42, "x"], "매개변수 $1");
  err("SELECT $3", db, /\$3에 넣을 값이 없다/);
}

/* ------------------------------------------------------------ 관계 대수 = SQL */
{
  const db = mini(), ra = DB.ra;
  const B = ra.fromTable(db, "books");
  sameBag(ra.select(B, "price > 20000").rows, rows("SELECT * FROM books WHERE price > 20000", db), "σ = WHERE");
  sameBag(ra.select(B, (o) => o.price !== null && o.price > 20000).rows, rows("SELECT * FROM books WHERE price > 20000", db), "σ(함수)");
  sameBag(ra.project(B, ["price"]).rows, rows("SELECT DISTINCT price FROM books", db), "π는 중복을 없앤다");
  eq(ra.project(B, ["price"], { bag: true }).rows.length, 16, "백 의미의 π");
  const MJ = ra.naturalJoin(ra.fromTable(db, "members"), ra.fromTable(db, "orders"));
  sameBag(MJ.rows, rows("SELECT * FROM members NATURAL JOIN orders", db).map((r) => [r[0]].concat(r.slice(1))).map((r) => { const m = T.members.rows.find((x) => x[0] === r[0]); return m.concat(r.slice(7)); }), "자연 조인");
  eq(MJ.cols, ["member_id", "name", "email", "phone", "city", "joined_at", "grade", "order_id", "ordered_at", "status"], "자연 조인 열");
  const L = ra.leftJoin(ra.fromTable(db, "members"), ra.fromTable(db, "orders"));
  eq(L.rows.length, 34, "왼쪽 외부 조인 ⟕");
  sameBag(ra.semiJoin(ra.fromTable(db, "members"), ra.fromTable(db, "orders")).rows, rows("SELECT * FROM members m WHERE EXISTS (SELECT 1 FROM orders o WHERE o.member_id = m.member_id)", db), "세미 조인 = EXISTS");
  sameBag(ra.antiJoin(ra.fromTable(db, "members"), ra.fromTable(db, "orders")).rows, rows("SELECT * FROM members m WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.member_id = m.member_id)", db), "안티 조인 = NOT EXISTS");
  const P = ra.product(ra.fromTable(db, "publishers"), ra.fromTable(db, "warehouses"));
  eq([P.rows.length, P.cols], [15, ["publisher_id", "publishers.name", "city", "warehouse_id", "warehouses.name", "region"]], "곱: 겹치는 이름에 릴레이션 이름을 붙인다");
  sameBag(ra.thetaJoin(ra.fromTable(db, "books"), ra.rename(ra.fromTable(db, "publishers"), "p", ["pid", "pname", "pcity"]), "publisher_id = pid AND pcity = '부산'").rows.map((r) => r[0]), rows("SELECT book_id FROM books b JOIN publishers p ON b.publisher_id = p.publisher_id WHERE p.city = '부산'", db).map((r) => r[0]), "세타 조인 + ρ");
  sameBag(ra.union(ra.project(ra.fromTable(db, "members"), ["city"]), ra.project(ra.fromTable(db, "publishers"), ["city"])).rows, rows("SELECT city FROM members UNION SELECT city FROM publishers", db), "∪");
  sameBag(ra.diff(ra.project(ra.fromTable(db, "publishers"), ["city"]), ra.project(ra.fromTable(db, "members"), ["city"])).rows, [["파주"]], "−");
  assert.throws(() => ra.union(ra.fromTable(db, "members"), ra.fromTable(db, "orders")), /합병 가능하지 않다/); n++;
  // 나눗셈: 출판사 2(새벽나루)의 책을 모두 산 회원
  const bought = ra.project(ra.naturalJoin(ra.fromTable(db, "orders"), ra.fromTable(db, "order_items")), ["member_id", "book_id"]);
  const pub2 = ra.project(ra.select(ra.fromTable(db, "books"), "publisher_id = 2"), ["book_id"]);
  const div = ra.divide(bought, pub2);
  const sqlDiv = rows(`SELECT m.member_id FROM members m WHERE NOT EXISTS (
      SELECT * FROM books b WHERE b.publisher_id = 2 AND NOT EXISTS (
        SELECT * FROM orders o JOIN order_items oi ON oi.order_id = o.order_id WHERE o.member_id = m.member_id AND oi.book_id = b.book_id))`, db);
  sameBag(div.rows, sqlDiv, "나눗셈 = NOT EXISTS 두 겹"); eq(div.rows, [[12]], "출판사 2의 책을 모두 산 회원은 12 오세진");
  eq(rows("SELECT o.member_id FROM orders o JOIN order_items oi ON oi.order_id = o.order_id JOIN books b ON b.book_id = oi.book_id WHERE b.publisher_id = 2 GROUP BY o.member_id HAVING COUNT(DISTINCT oi.book_id) = (SELECT COUNT(*) FROM books WHERE publisher_id = 2)", db), [[12]], "나눗셈 = GROUP BY + COUNT");
  // 텍스트 문법과 단계
  const e = ra.eval("π[title, price](σ[price > 30000](books))", db, { trace: true });
  ok(e.ok, "ra.eval"); sameBag(e.rows, [["트랜잭션의 모든 것", 35000], ["인덱스 설계 실전", 32000], ["분산 시스템 입문", 32000]], "σ π");
  eq([e.trace.label, e.trace.size, e.trace.children[0].label, e.trace.children[0].size, e.trace.children[0].children[0].size], ["π title, price", 3, "σ price > 30000", 3, 16], "연산 트리와 중간 크기");
  eq(e.steps.map((s) => s.op), ["rel", "select", "project"], "후위 순서 단계");
  const t2 = ra.eval("π[member_id, book_id](orders ⋈ order_items) ÷ π[book_id](σ[publisher_id = 2](books))", db);
  eq(t2.rows, [[12]], "텍스트 나눗셈");
  eq(ra.eval("members ▷ orders", db).size, 2, "▷ 안티 조인"); eq(ra.eval("members ⋉ orders", db).size, 10, "⋉"); eq(ra.eval("members ⟕ orders", db).size, 34, "⟕");
  eq(ra.eval("π[city](members) − π[city](publishers)", db).size, 3, "− (유니코드)"); eq(ra.eval("π[city](members) - π[city](publishers)", db).size, 3, "- (ASCII)");
  eq(ra.eval("π[city](members) ∪ π[city](publishers) ∩ π[city](publishers)", db).size, new Set(T.publishers.rows.map((r) => r[2])).size, "같은 단계는 왼쪽부터: (A ∪ B) ∩ B = B");
  eq(ra.eval("σ[price > 30000 ∧ category_id = 3](books)", db).size, 2, "∧");
  eq(ra.eval("σ[b.price > 30000](ρ[b](books))", db).size, 3, "ρ 뒤 새 이름으로 참조");
  eq(ra.eval("books ⋈[books.publisher_id = publishers.publisher_id ∧ publishers.city = '부산'] publishers", db).size, 3, "세타 조인 조건의 릴레이션 이름");
  const bad = ra.eval("σ[pricee > 1](books)", db);
  ok(!bad.ok && /pricee/.test(bad.error) && bad.pos === 2, "조건 오류 위치");
  ok(!ra.eval("π[title](bookz)", db).ok && /bookz/.test(ra.eval("π[title](bookz)", db).error), "없는 릴레이션");
  ok(!ra.parse("σ[x > 1](").ok, "파스 오류");
  for (const q of ["π[title, price](σ[price > 30000](books))", "members ⋈ orders", "members ▷ orders", "members ⋉ orders", "π[city](members) − π[city](publishers)", "π[member_id, book_id](orders ⋈ order_items) ÷ π[book_id](σ[publisher_id = 2](books))", "members ⟕ orders"]) {
    const sql = ra.toSQL(q, db), a = ra.eval(q, db).rows, b = rows(sql, db);
    sameBag(a.map(keyOf).filter((x, i, arr) => arr.indexOf(x) === i), b.map(keyOf).filter((x, i, arr) => arr.indexOf(x) === i), "toSQL 왕복: " + q + " → " + sql);
  }
}

/* ------------------------------------------------------------ 결과표 HTML과 결과 비교 */
{
  const db = mini();
  const h = DB.renderResult(DB.sql("SELECT member_id, email FROM members WHERE member_id IN (3, 4) ORDER BY 1", db), { highlight: new Set([1]) });
  ok(h.startsWith('<div class="table-wrap result-wrap"><table class="result">') && h.includes('<th class="num">member_id</th>') && h.includes('<td class="num">3</td>') && h.includes('<span class="null">NULL</span>') && h.includes('<tr class="hl">') && h.includes(">2행<"), "결과표: " + h);
  ok(DB.renderResult(DB.sql("SELECT '<b>&'", db)).includes("&lt;b&gt;&amp;"), "HTML 이스케이프");
  ok(DB.renderResult(DB.sql("SELECT * FROM orders", db), { maxRows: 5 }).includes("32행 · 앞 5행만 표시"), "잘린 표");
  ok(DB.renderResult(DB.sql("SELEC 1", db)).startsWith('<div class="sql-error">'), "오류 상자");
  ok(DB.renderResult(DB.sql("UPDATE books SET price = price WHERE price > 30000", db)).includes("3행을 바꿨다"), "DML 메시지");
  ok(DB.renderResult(DB.sql("SELECT 1 WHERE FALSE", db)).includes("결과 행이 없다"), "빈 결과");
  ok(DB.renderResult(DB.sql("SELECT NULL", db), { nullText: "∅" }).includes(">∅<"), "nullText");
  const A = DB.sql("SELECT city, COUNT(*) FROM members GROUP BY city", db), Bq = DB.sql("SELECT city AS c, COUNT(member_id) AS k FROM members GROUP BY city ORDER BY 2", db);
  ok(DB.sameResult(A, Bq).ok, "순서·열 이름을 무시하고 같다");
  ok(!DB.sameResult(A, Bq, { ordered: true }).ok, "ordered면 순서도 본다");
  ok(/행 수가 다르다/.test(DB.sameResult(DB.sql("SELECT city FROM members", db), DB.sql("SELECT DISTINCT city FROM members", db)).reason), "행 수가 다르다");
  ok(/열 개수/.test(DB.sameResult(DB.sql("SELECT 1, 2", db), DB.sql("SELECT 1", db)).reason), "열 개수");
  ok(/정답에 없는 행/.test(DB.sameResult(DB.sql("SELECT 1", db), DB.sql("SELECT 2", db)).reason), "다른 행");
  ok(DB.sameResult(DB.sql("SELECT 0.1 + 0.2", db), DB.sql("SELECT 0.3", db)).ok, "수는 작은 오차를 무시");
  ok(!DB.sameResult(DB.sql("SELEC", db), A).ok, "실행 실패");
}

/* ------------------------------------------------------------ 예제 데이터: 무결성과 설계한 사례 */
function integrity(db, label) {
  for (const t of Object.values(db.tables)) {
    const tc = (c) => t.columns.findIndex((x) => x.name === c);
    for (const u of [t.pk].concat(t.uniques)) if (u && u.length) { const idx = u.map(tc), seen = new Set(); for (const r of t.rows) { if (idx.some((i) => r[i] === null)) { assert(u !== t.pk, `${label} ${t.name} 기본 키 NULL`); continue; } const k = keyOf(idx.map((i) => r[i])); assert(!seen.has(k), `${label} ${t.name} 키 중복 ${k}`); seen.add(k); } }
    for (const fk of t.fks) {
      const rt = db.tables[fk.refTable], ri = fk.refCols.map((c) => rt.columns.findIndex((x) => x.name === c)), fi = fk.cols.map(tc);
      const keys = new Set(rt.rows.map((r) => keyOf(ri.map((i) => r[i]))));
      for (const r of t.rows) { const v = fi.map((i) => r[i]); if (v.some((x) => x === null)) continue; assert(keys.has(keyOf(v)), `${label} ${t.name}.${fk.cols} = ${v} 외래 키 위반`); }
    }
    for (const c of t.columns) if (c.notNull) assert(t.rows.every((r) => r[tc(c.name)] !== null), `${label} ${t.name}.${c.name} NOT NULL`);
    t.rows.forEach((r) => assert.equal(r.length, t.columns.length, `${label} ${t.name} 행 길이`));
  }
  for (const t of Object.values(db.tables)) for (const ck of t.checks) eq(one(`SELECT COUNT(*) FROM ${t.name} WHERE NOT (${ck.expr})`, db), 0, `${label} ${ck.name}`);
  n++;
}
{
  const db = mini();
  integrity(db, "mini");
  const cnt = Object.fromEntries(Object.keys(db.tables).map((k) => [k, db.tables[k].rows.length]));
  eq(cnt, { members: 12, publishers: 5, authors: 10, categories: 10, books: 16, book_authors: 23, orders: 32, order_items: 55, reviews: 22, employees: 12, warehouses: 3, stock: 33 }, "테이블 행 수");
  const C = DB.sampleCases;
  eq(rows("SELECT member_id FROM members WHERE email IS NULL ORDER BY 1", db).map((r) => r[0]), C.nullEmail, "이메일 NULL");
  eq(rows("SELECT member_id FROM members WHERE phone IS NULL ORDER BY 1", db).map((r) => r[0]), C.nullPhone, "전화 NULL");
  eq(rows("SELECT m.member_id FROM members m LEFT JOIN orders o ON o.member_id = m.member_id WHERE o.order_id IS NULL ORDER BY 1", db).map((r) => r[0]), C.membersWithoutOrders, "주문 없는 회원");
  eq(rows("SELECT book_id FROM books b WHERE NOT EXISTS (SELECT 1 FROM reviews r WHERE r.book_id = b.book_id) ORDER BY 1", db).map((r) => r[0]), C.booksWithoutReviews, "리뷰 없는 책");
  eq(rows("SELECT book_id FROM books WHERE price IS NULL", db), [[C.bookWithNullPrice]], "가격 NULL인 책");
  eq(rows("SELECT book_id FROM books b WHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.book_id = b.book_id)", db).map((r) => r[0]), C.booksNeverOrdered, "주문된 적 없는 책");
  eq(rows("SELECT book_id FROM book_authors GROUP BY book_id HAVING COUNT(*) > 1 ORDER BY 1", db).map((r) => r[0]), C.multiAuthorBooks, "여러 저자 책");
  eq(rows("SELECT author_id FROM authors a WHERE NOT EXISTS (SELECT 1 FROM book_authors ba WHERE ba.author_id = a.author_id)", db), [[C.authorWithoutBooks]], "책 없는 저자");
  eq(Object.fromEntries(rows("SELECT price, STRING_AGG(book_id::text, ',') FROM books WHERE price IS NOT NULL GROUP BY price HAVING COUNT(*) > 1", db).map((r) => [r[0], r[1].split(",").map(Number)])), Object.fromEntries(Object.entries(C.priceTies).map(([k, v]) => [+k, v])), "가격 동점");
  eq(rows("SELECT order_id FROM orders WHERE status = 'cancelled' ORDER BY 1", db).map((r) => r[0]), C.cancelledOrders, "취소 주문");
  eq(rows("SELECT employee_id FROM employees WHERE manager_id IS NULL", db), [[C.ceo]], "대표");
  eq(rows("SELECT MAX(depth) FROM (WITH RECURSIVE o(id, depth) AS (SELECT employee_id, 1 FROM employees WHERE manager_id IS NULL UNION ALL SELECT e.employee_id, o.depth + 1 FROM employees e JOIN o ON e.manager_id = o.id) SELECT depth FROM o) t", db), [[C.deepestChain.length]], "가장 깊은 사슬");
  eq(rows("SELECT MAX(d) FROM (WITH RECURSIVE c(id, d) AS (SELECT category_id, 1 FROM categories WHERE parent_id IS NULL UNION ALL SELECT x.category_id, c.d + 1 FROM categories x JOIN c ON x.parent_id = c.id) SELECT d FROM c) t", db), [[3]], "분류 3단계");
  eq(rows("SELECT order_id FROM order_items oi JOIN books b USING (book_id) WHERE oi.unit_price <> b.price ORDER BY 1", db).map((r) => r[0]), C.priceChange.orders, "가격이 바뀐 책의 옛 주문");
  eq(rows("SELECT COUNT(DISTINCT SUBSTR(ordered_at, 1, 7)) FROM orders", db), [[6]], "6개월");
  ok(rows("SELECT rating, COUNT(*) FROM reviews GROUP BY rating", db).every((r) => r[0] >= 1 && r[0] <= 5), "평점 범위");
  eq(rows("SELECT COUNT(*) FROM stock WHERE qty = 0", db)[0][0] > 0, true, "재고 0인 행");
  eq(rows("SELECT COUNT(*) FROM stock WHERE book_id = 16", db), [[0]], "책 16은 재고 없음");
  eq(rows("SELECT COUNT(*) FROM orders WHERE member_id = 1", db), [[6]], "회원 1의 주문 6건");
  ok(Object.keys(DB.sampleInfo).includes("order_items") && DB.sampleInfo.members.columns.email.includes("NULL"), "sampleInfo");
  for (const t of Object.keys(db.tables)) ok(DB.sampleInfo[t] && db.tables[t].columns.every((c) => DB.sampleInfo[t].columns[c.name]), "sampleInfo 열 설명 " + t);
  integrity(DB.sample("bank"), "bank");
  ok(DB.sample() !== DB.sample() && DB.sample().tables.members.rows !== DB.sample().tables.members.rows, "sample은 매번 새 db");
}

/* ------------------------------------------------------------ 큰 데이터와 속도 */
{
  const t0 = performance.now(); const big = DB.sample("big"); const dt = performance.now() - t0;
  ok(dt < 100, `big 생성 ${dt.toFixed(1)} ms < 100 ms`);
  const sz = Object.fromEntries(Object.keys(big.tables).map((k) => [k, big.tables[k].rows.length]));
  eq([sz.members, sz.books, sz.orders], [2000, 1000, 5000], "big 크기");
  ok(sz.order_items > 9000 && sz.order_items < 11000, "order_items 약 10,000: " + sz.order_items);
  integrity(big, "big");
  eq(keyOf(DB.sample("big", { seed: 3 }).tables.orders.rows.slice(0, 5)), keyOf(DB.sample("big", { seed: 3 }).tables.orders.rows.slice(0, 5)), "같은 시드 같은 데이터");
  const top = rows("SELECT book_id, SUM(qty) AS q FROM order_items GROUP BY book_id ORDER BY q DESC LIMIT 10", big);
  ok(top[0][1] > 10 * (sz.order_items / 1000), "지프 분포: 1위 책이 평균의 10배 넘게 팔린다");
  const seoul = one("SELECT COUNT(*) FROM members WHERE city = '서울'", big) / 2000;
  ok(seoul > 0.28 && seoul < 0.42, "서울 비율 약 35%: " + seoul);
  const time = (sql, db, ms) => { let best = Infinity, r; for (let i = 0; i < 3; i++) { const a = performance.now(); r = DB.sql(sql, db); best = Math.min(best, performance.now() - a); } assert(r.ok, r.error); ok(best < ms, `${sql.slice(0, 60)}… ${best.toFixed(1)} ms < ${ms} ms`); return r; };
  const huge = DB.sample("big", { members: 20000, books: 200, orders: 0 });
  time("SELECT COUNT(*) FROM members WHERE city = '부산' AND grade <> '일반'", huge, 50);
  time("SELECT m.city, SUM(oi.qty * oi.unit_price) FROM members m JOIN orders o ON o.member_id = m.member_id JOIN order_items oi ON oi.order_id = o.order_id JOIN books b ON b.book_id = oi.book_id WHERE b.category_id = 5 GROUP BY m.city", big, 150);
  time("SELECT o.member_id, COUNT(*) FROM orders o, order_items oi WHERE o.order_id = oi.order_id AND o.status = 'paid' GROUP BY o.member_id", big, 100);
  const m = mini();
  time("SELECT m.name, b.title FROM members m JOIN orders o ON o.member_id = m.member_id JOIN order_items oi ON oi.order_id = o.order_id JOIN books b ON b.book_id = oi.book_id", m, 10);
  const est = DB.explain("SELECT * FROM members WHERE city = '서울'", big);
  const scan = est.children[0];
  eq(scan.estRows, 200, "추정 = 2000행 / 도시 10개(고유값마다 같은 수라고 가정)");
  ok(scan.actualRows > 2 * scan.estRows, `실제 ${scan.actualRows}행: 서울이 많은 치우친 분포라 균등 가정 추정이 크게 어긋난다`);
}

console.log(`check-sqlengine: ${n} checks passed`);
