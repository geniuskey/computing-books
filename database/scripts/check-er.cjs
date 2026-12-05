/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 7장 개념 설계와 ER 모델: 본문 숫자와 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-er.cjs */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("er");
const fn = (n, d) => c.fn(n, d);

const phoneRun = fn("phoneRun", ["phoneDesign", "phoneTruth"]), phoneDesign = fn("phoneDesign");
const fkSide = fn("fkSide"), erTables = fn("erTables", ["fkSide"]), erLegal = fn("erLegal"), erInsert = fn("erInsert");
const erVerdict = fn("erVerdict", ["fkSide", "erTables", "erLegal", "erInsert"]);
const ternRun = fn("ternRun", ["ternSQL"]), inheritRun = fn("inheritRun", ["inheritRows", "inheritSQL"]), reqJudge = fn("reqJudge", ["fkSide"]);

// 장 스크립트의 상수(PEOPLE, REQ)를 글자 그대로 꺼낸다
const grab = (name) => { const m = c.html.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\]);\\n`)); c.ok(!!m, `${name} 상수`); return new Function(`return ${m[1]}`)(); };
const PEOPLE = grab("PEOPLE"), REQ = grab("REQ");

/* ---------- 다중 값 속성 ---------- */
c.eq(PEOPLE.length, 5, "회원 다섯 명"); c.has("회원은 다섯 명, 전화번호는 모두 아홉 개", "본문");
c.eq(PEOPLE.reduce((s, p) => s + p[2].length, 0), 9, "번호 아홉 개");
const truthCount = PEOPLE.map((p) => p[2].length);
const R = {};
for (const m of ["csv", "cols", "table"]) for (const t of ["find", "count", "add"]) { const r = phoneRun(m, t, PEOPLE); c.ok(r.setupOk && r.result.ok, `${m} ${t} 실행`); R[m + t] = r; }
c.eq(R.tablefind.got, ["이도윤"], "별도 테이블: 번호 주인"); c.ok(R.tablefind.right && R.tablecount.right && R.tableadd.right, "별도 테이블은 세 질문 모두 정답");
c.eq(R.csvfind.got, ["이도윤", "정유나"], "쉼표 목록: 정유나도 잡힌다"); c.ok(!R.csvfind.right, "쉼표 목록 찾기는 틀린다");
c.ok("0502-555-6666".includes("02-555-6666"), "0502-555-6666 안에 02-555-6666"); c.has("0502-555-6666 안에 02-555-6666이라는 글자", "본문");
c.eq(R.colscount.got, [1, 2, 0, 3, 2], "열 셋: 최민준이 3"); c.eq(R.tablecount.got, truthCount, "별도 테이블 세기 = 정답");
c.eq(R.colsadd.result.results[0].affected, 0, "열 셋: UPDATE가 한 행도 바꾸지 못한다"); c.has("번호를 더하는 UPDATE는 한 행도 바꾸지 못한다", "본문");
c.eq(R.colsfind.lost.length, 1, "넣지 못한 번호 1개"); c.eq(PEOPLE[3][2].length, 4, "최민준 번호 넷"); c.has("번호가 넷인 최민준", "본문");
c.eq([R.csvfind.nulls, R.colsfind.nulls, R.tablefind.nulls], [1, 7, 0], "NULL 칸 1, 7, 0");
c.eq([R.csvfind.tables, R.colsfind.tables, R.tablefind.tables], [1, 1, 2], "테이블 수");
// 쉼표 목록을 제대로 찾는 방법: 앞뒤에 쉼표를 붙인 LIKE
{ const db = DB.createDB(); DB.sql(phoneDesign("csv", PEOPLE).stmts.join(";\n"), db); const r = DB.sql("SELECT name FROM member WHERE ',' || phones || ',' LIKE '%,02-555-6666,%'", db); c.eq(r.rows, [["이도윤"]], "쉼표를 붙인 LIKE"); }

/* ---------- ER → 테이블: 모든 조합 × 모든 인스턴스 ---------- */
const N = { A: "member", aKey: "member_id", Ak: "회원", B: "orders", bKey: "order_id", Bk: "주문", R: "member_order" };
const ALLP = [[1, 1], [1, 2], [2, 1], [2, 2]];
// 독립 판정: 정의대로 다시 쓴 규칙 검사
const legalRef = (pairs, card, pa, pb) => {
  const [l, r] = card.split(":"), degA = [0, 0], degB = [0, 0];
  pairs.forEach(([a, b]) => { degA[a - 1]++; degB[b - 1]++; });
  return !(degA.some((d) => (r === "1" && d > 1) || (pa === "total" && d === 0)) || degB.some((d) => (l === "1" && d > 1) || (pb === "total" && d === 0)));
};
let combos = 0, miss = 0;
for (const card of ["1:1", "1:N", "N:1", "M:N"]) for (const pa of ["partial", "total"]) for (const pb of ["partial", "total"]) {
  const d = erTables(card, pa, pb, N);
  c.ok(DB.sql(d.stmts.join(";\n"), DB.createDB()).ok, `${card} ${pa} ${pb} CREATE TABLE이 돌아간다`);
  for (let mask = 0; mask < 16; mask++) {
    const pairs = ALLP.filter((_, i) => mask & (1 << i)), v = erVerdict(card, pa, pb, pairs, N), viol = erLegal(pairs, card, pa, pb, 2, 2);
    combos++;
    c.eq(v.legal, legalRef(pairs, card, pa, pb), "erLegal = 정의");
    c.ok(v.cls !== "wrong", `규칙을 지킨 인스턴스를 거부하지 않는다 (${card} ${pa} ${pb} ${JSON.stringify(pairs)})`);
    if (v.cls === "miss") { miss++; c.ok(viol.every((x) => d.unenforced.includes(x.rule)), "못 막은 위반은 모두 선언으로 못 지키는 규칙"); }
    if (!v.legal && viol.some((x) => !d.unenforced.includes(x.rule))) c.ok(!v.accepted, "지킬 수 있는 규칙을 어기면 막는다");
    // 최댓값 규칙은 언제나 지킨다
    if (viol.some((x) => x.rule === "maxA" || x.rule === "maxB")) c.ok(!v.accepted, "최댓값 위반은 언제나 막는다");
  }
  // 못 지키는 규칙: 외래 키를 갖지 않은 쪽의 전체 참여
  const want = [];
  if (pa === "total" && d.fk !== "A") want.push("totA");
  if (pb === "total" && d.fk !== "B") want.push("totB");
  c.eq(d.unenforced, want, "선언으로 못 지키는 규칙 = 외래 키 없는 쪽의 전체 참여");
}
c.eq(combos, 256, "16조합 × 16인스턴스"); c.ok(miss > 0, "못 막는 경우가 있다");
// 본문의 기본값과 whatif
const PRESETS = [[[1, 1], [2, 2]], [[1, 1], [1, 2]], [[1, 1], [2, 1]], [[1, 1], [1, 2], [2, 1], [2, 2]], [[1, 1]], []];
{
  const v = PRESETS.map((p) => erVerdict("1:N", "partial", "total", p, N));
  c.eq(v.map((x) => x.cls), ["pass", "pass", "block", "block", "block", "block"], "기본값: 어긴 인스턴스를 모두 막는다");
  const v2 = PRESETS.map((p) => erVerdict("1:N", "total", "total", p, N));
  c.eq(v2[1].cls, "miss", "회원 전체 참여: a1이 b 둘과 = 못 막음"); c.eq(v2[1].violations.map((x) => x.rule), ["totA"], "그 인스턴스의 위반은 회원 전체 참여뿐");
  c.eq(erTables("M:N", "total", "total", N).unenforced, ["totA", "totB"], "M:N 양쪽 전체 참여는 못 지킨다");
  c.eq(erTables("1:N", "partial", "total", N).fk, "B", "1:N은 N 쪽");
  c.ok(/member_id INTEGER NOT NULL REFERENCES member/.test(erTables("1:N", "partial", "total", N).stmts[1]), "N 쪽 외래 키 NOT NULL");
  c.ok(/UNIQUE/.test(erTables("1:1", "partial", "total", N).stmts.join("")), "1:1에는 UNIQUE");
}

/* ---------- 약한 개체 ---------- */
{
  const html = c.html, base = html.match(/const BASE = ("[\s\S]*?");\n/)[1], BASE = new Function(`return ${base}`)();
  const db = DB.createDB(); c.ok(DB.sql(BASE, db).ok, "약한 개체 처음 상태");
  c.eq(DB.sql("SELECT COUNT(*) FROM orders", db).rows[0][0], 3, "주문 3건"); c.eq(DB.sql("SELECT COUNT(*) FROM order_line", db).rows[0][0], 6, "주문 줄 6행"); c.has("주문 3건과 주문 줄 6행", "본문");
  const a = DB.sql("INSERT INTO order_line VALUES (101, 2, 4, 1)", DB.cloneDB(db)); c.ok(!a.ok && /기본 키/.test(a.error), "같은 주문의 줄 번호 2는 기본 키 위반");
  const b = DB.sql("INSERT INTO order_line VALUES (102, 2, 4, 1)", DB.cloneDB(db)); c.ok(b.ok, "다른 주문의 줄 번호 2는 된다");
  const f = DB.sql("INSERT INTO order_line VALUES (104, 1, 3, 1)", DB.cloneDB(db)); c.ok(!f.ok && /외래 키/.test(f.error), "없는 주문은 외래 키 위반");
  const d2 = DB.cloneDB(db), del = DB.sql("DELETE FROM orders WHERE order_id = 103", d2); c.ok(del.ok, "주문 103 삭제");
  c.eq(DB.sql("SELECT COUNT(*) FROM order_line", d2).rows[0][0], 3, "줄 3행이 함께 지워진다"); c.has("주문 103의 줄 3행이 ON DELETE CASCADE로 함께 지워진다", "본문");
}

/* ---------- 3항 관계 ---------- */
{
  const START = [["A택배", "김포", "부산"], ["A택배", "이천", "서울"], ["B택배", "김포", "서울"]];
  const r = ternRun(START, 3); c.eq([r.orig.rowCount, r.join.rowCount, r.fake.length], [3, 4, 1], "세 행 → 4행, 가짜 1행");
  c.eq(r.join.rows[r.fake[0]], ["A택배", "김포", "서울"], "가짜 행 (A택배, 김포, 서울)"); c.has("(A택배, 김포, 서울)이 생긴다", "whatif");
  const r2 = ternRun(START, 2); c.ok(r2.fake.length > r.fake.length, "두 쌍이면 가짜 행이 더 많다");
  // 모든 부분집합: DB.sql 결과 = 직접 계산한 쌍 조인
  const ALL = []; ["A택배", "B택배"].forEach((x) => ["김포", "이천"].forEach((w) => ["서울", "부산"].forEach((z) => ALL.push([x, w, z]))));
  let zeroFake = 0;
  for (let mask = 0; mask < 256; mask++) {
    const T = ALL.filter((_, i) => mask & (1 << i));
    for (const parts of [2, 3]) {
      const res = ternRun(T, parts), has = (a, b, i, j) => T.some((t) => t[i] === a && t[j] === b);
      const ref = ALL.filter(([x, w, z]) => has(x, w, 0, 1) && has(w, z, 1, 2) && (parts === 2 || has(x, z, 0, 2)));
      c.eq(res.join.rowCount, ref.length, "쌍 조인 행 수 = 직접 계산");
      c.ok(res.join.rowCount >= T.length, "조인 결과는 원래 행을 포함한다");
      if (parts === 3 && T.length && !res.fake.length) zeroFake++;
    }
  }
  c.eq(ternRun(ALL, 3).fake.length, 0, "8개를 모두 켜면 가짜 행이 없다"); c.ok(zeroFake > 1, "가짜 행이 0인 사실 집합도 있다");
}

/* ---------- 상속 매핑 ---------- */
{
  const S3 = ["single", "joined", "concrete"];
  for (const counts of [[6, 3, 1], [0, 0, 0], [1, 0, 0], [0, 5, 2], [30, 30, 30], [4, 0, 9]]) {
    const res = Object.fromEntries(S3.map((s) => [s, inheritRun(s, counts)])), n = counts[0] + counts[1] + counts[2];
    S3.forEach((s) => c.ok(res[s].ok && Object.values(res[s].q).every((q) => q.ok), `${s} ${counts} 실행`));
    c.eq(res.single.nulls, 4 * n, "단일 테이블 NULL = 상품 수 × 4"); c.eq([res.joined.nulls, res.concrete.nulls], [0, 0], "다른 둘은 NULL 0");
    c.eq(S3.map((s) => res[s].tables), [1, 4, 3], "테이블 수 1, 4, 3");
    ["all", "ebook", "one"].forEach((k) => S3.forEach((s) => c.eq(res[s].q[k].rows, res.single.q[k].rows, `세 설계의 ${k} 결과가 같다`)));
    c.eq(res.joined.q.one.joins, 3, "클래스 테이블의 상품 하나 = 외부 조인 셋"); c.eq(res.concrete.q.all.unions, 2, "구체 테이블 전체 목록 = UNION ALL 둘");
    if (n) c.eq(S3.map((s) => res[s].dupAccepted), [false, false, true], "같은 id는 구체 테이블만 받아들인다");
  }
  c.has("단일 테이블의 NULL 칸은 언제나 상품 수의 4배", "본문");
  c.eq(300000 * 4, 1200000, "상품 30만 종 → NULL 120만"); c.has("상품 300,000종을 단일 테이블에 두면 NULL 칸은 1,200,000개", "본문");
  c.eq(inheritRun("single", [400, 300, 300]).nulls, 4000, "퀴즈 5: 1,000개 → 4,000칸"); c.has("1,000 × 4 = 4,000칸", "퀴즈 5 본문");
}

/* ---------- 직접 해보기: 요구 사항 ---------- */
c.eq(REQ.length, 10, "문제 10개");
const CARDS = ["1:1", "1:N", "N:1", "M:N"], PS = ["partial", "total"], FK = ["A", "B", "R"];
REQ.forEach((p) => {
  const ans = { card: p.card, pa: p.pa, pb: p.pb, fk: fkSide(p.card, p.pa, p.pb) };
  c.ok(reqJudge(p, ans).ok, `정답 판정 ${p.A}–${p.B}`);
  let okCount = 0;
  CARDS.forEach((card) => PS.forEach((pa) => PS.forEach((pb) => FK.forEach((fk) => { const j = reqJudge(p, { card, pa, pb, fk }); if (j.ok) okCount++; else c.ok(j.why.length > 10, "틀린 이유"); }))));
  c.eq(okCount, 1, "정답은 하나뿐");
  c.ok(DB.sql(erTables(p.card, p.pa, p.pb, { A: p.ta, aKey: p.ka, B: p.tb, bKey: p.kb, R: p.tr }).stmts.join(";\n"), DB.createDB()).ok, "정답 DDL이 돌아간다");
});
// 책다락 미니와 비교: 같은 비율·참여면 같은 외래 키 자리
{
  const s = DB.sample();
  c.ok(s.tables.orders.columns.find((x) => x.name === "member_id").notNull, "orders.member_id NOT NULL");
  c.ok(!s.tables.reviews.columns.find((x) => x.name === "member_id").notNull, "reviews.member_id NULL 허용");
  c.eq(s.tables.reviews.fks.find((f) => f.cols[0] === "member_id").onDelete, "set null", "reviews ON DELETE SET NULL");
  c.eq(s.tables.book_authors.pk, ["book_id", "author_id"], "book_authors 기본 키");
  c.eq(s.tables.order_items.columns.map((x) => x.name), ["order_id", "book_id", "qty", "unit_price"], "order_items 열");
  c.eq(s.tables.stock.columns.map((x) => x.name), ["book_id", "warehouse_id", "qty"], "stock 열");
  c.ok(!s.tables.categories.columns.find((x) => x.name === "parent_id").notNull && !s.tables.employees.columns.find((x) => x.name === "manager_id").notNull, "재귀 관계는 NULL 허용");
}
/* ---------- 퀴즈 6: 쉼표 목록 LIKE ---------- */
{
  const db = DB.createDB(), r = DB.sql("CREATE TABLE books (book_id INTEGER PRIMARY KEY, author_ids TEXT); INSERT INTO books VALUES (1, '1,12'), (2, '3'), (3, '21,4'); SELECT book_id FROM books WHERE author_ids LIKE '%1%'", db);
  c.eq(r.rowCount, 2, "LIKE '%1%'는 2행");
}
c.done();
