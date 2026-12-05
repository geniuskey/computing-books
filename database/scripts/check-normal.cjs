/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 8장 함수 종속과 정규화: 본문 숫자, 그림 8-1·8-4, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-normal.cjs --print   그림 SVG 안쪽을 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");

const FIGS = (function () {
const FLAT_SQL = "SELECT o.order_id, o.ordered_at, m.member_id, m.name AS member_name, m.city, b.book_id, b.title, p.name AS publisher, oi.qty FROM orders o JOIN members m ON m.member_id = o.member_id JOIN order_items oi ON oi.order_id = o.order_id JOIN books b ON b.book_id = oi.book_id JOIN publishers p ON p.publisher_id = b.publisher_id";
function fig1() {
  const s = DB.sample(), r = DB.sql(FLAT_SQL + " WHERE o.order_id IN (101, 104, 108, 116) ORDER BY o.order_id, b.book_id", s);
  const cols = [["order_id", 0, 70], ["member_id", 2, 82], ["member_name", 3, 100], ["city", 4, 52], ["book_id", 5, 66], ["title", 6, 170], ["publisher", 7, 106], ["qty", 8, 44]];
  const cnt = {}; r.rows.forEach((x) => { cnt[x[5]] = (cnt[x[5]] || 0) + 1; });
  let x = 20, s2 = "";
  const X = cols.map(([, , w]) => { const v = x; x += w; return v; }), W = x - 20, rh = 26, y0 = 20;
  s2 += `<rect x="20" y="${y0}" width="${W}" height="${rh}" class="f-elev s-line"/>`;
  cols.forEach(([n], i) => { s2 += `<text x="${X[i] + 6}" y="${y0 + 17}" class="t-mono" style="font-size:12px;font-weight:700">${n}</text>`; });
  r.rows.forEach((row, j) => {
    const y = y0 + rh * (j + 1);
    cols.forEach(([n, k, w], i) => {
      const cls = k === 3 || k === 4 ? "f-warn-soft" : (k === 6 || k === 7) && cnt[row[5]] > 1 ? "f-acc2-soft" : "f-surface";
      s2 += `<rect x="${X[i]}" y="${y}" width="${w}" height="${rh}" class="${cls} s-line" stroke-width="0.6"/><text x="${X[i] + 6}" y="${y + 17}" class="t${k === 6 || k === 3 || k === 7 || k === 4 ? "" : " t-mono"}" style="font-size:12px">${row[k]}</text>`;
    });
  });
  const H = y0 + rh * (r.rows.length + 1);
  s2 += `<text x="20" y="${H + 22}" class="t-dim" style="font-size:12px">주황: 김하늘의 이름·도시가 ${r.rows.length}행에 반복 · 보라: 같은 도서의 제목·출판사가 두 번씩</text>`;
  return { s: s2, rows: r.rows, H: H + 34, W: W + 40, dupBooks: Object.keys(cnt).filter((k) => cnt[k] > 1).map(Number) };
}
function fig4() {
  const F = DB.fd.parse("B->C"), parts = [[["AB", "BC"], 20], [["AB", "AC"], 400]];
  let s = "";
  const res = parts.map(([D, x0]) => {
    const L = DB.fd.isLossless("ABC", D, F), cw = 64, rh = 30, y0 = 50;
    s += `<text x="${x0}" y="22" class="t" style="font-size:14px;font-weight:700">분해 {${D.join(", ")}}, F = {B → C}</text>`;
    ["", "A", "B", "C"].forEach((h, j) => { if (j) s += `<text x="${x0 + 60 + (j - 1) * cw + cw / 2}" y="${y0 - 8}" text-anchor="middle" class="t-dim" style="font-size:13px;font-weight:700">${h}</text>`; });
    L.tableau.forEach((row, i) => {
      const y = y0 + i * rh;
      s += `<text x="${x0 + 28}" y="${y + 20}" text-anchor="middle" class="t-dim t-mono" style="font-size:12.5px">${D[i]}</text>`;
      row.forEach((v, j) => {
        const changed = v !== L.initial[i][j], isA = v[0] === "a", x = x0 + 60 + j * cw;
        s += `<rect x="${x}" y="${y}" width="${cw}" height="${rh}" class="${changed ? "f-ok-soft" : isA ? "f-acc-soft" : "f-surface"} s-line"/><text x="${x + cw / 2}" y="${y + 20}" text-anchor="middle" class="t-mono${isA ? " t-acc" : ""}" style="font-size:13px${changed ? ";font-weight:700" : ""}">${changed ? L.initial[i][j] + "→" + v : v}</text>`;
      });
    });
    const yb = y0 + L.tableau.length * rh + 26;
    s += `<text x="${x0}" y="${yb}" class="t" style="font-size:13px;font-weight:700">${L.lossless ? `${L.row + 1}행이 모두 a → 무손실` : "모두 a인 행이 없다 → 손실"}</text>`;
    s += `<text x="${x0}" y="${yb + 20}" class="t-dim" style="font-size:12px">${L.steps.length ? `B가 같은 두 행의 C를 같게: ${L.steps.map((st) => st.from.join(",") + " → " + st.to).join("; ")}` : "B가 같은 행이 없어 바꿀 칸이 없다"}</text>`;
    return L;
  });
  return { s, res };
}
  return { fig1, fig4, FLAT_SQL };
})();
if (process.argv[2] === "--print") { console.log(FIGS.fig1().s); console.log("\n====\n"); console.log(FIGS.fig4().s); process.exit(0); }

const c = check("normal");
const fn = (n, d) => c.fn(n, d);
const flatSetup = fn("flatSetup"), fdHolds = fn("fdHolds"), closureStates = fn("closureStates"), keyProblem = fn("keyProblem"), judgeKey = fn("judgeKey");
const nfReport = fn("nfReport"), bcnfStates = fn("bcnfStates"), splitJoin = fn("splitJoin"), asgRun = fn("asgRun");
const A = ["order_id", "ordered_at", "member_id", "member_name", "city", "book_id", "title", "publisher", "qty"];
const FF = "order_id → ordered_at, member_id; member_id → member_name, city; book_id → title, publisher; order_id, book_id → qty";
const subsets = (L) => { const out = []; for (let m = 1; m < 1 << L.length; m++) out.push(L.filter((_, i) => m & (1 << i))); return out; };
// 독립 구현: 정의대로의 폐포
const clo = (X, F) => { const r = new Set(X); let ch = true; while (ch) { ch = false; for (const [l, q] of F) if (l.every((a) => r.has(a)) && q.some((a) => !r.has(a))) { q.forEach((a) => r.add(a)); ch = true; } } return [...r].sort(); };
const keysBrute = (L, F) => { const sk = subsets(L).filter((X) => L.every((a) => clo(X, F).includes(a))); return sk.filter((X) => !sk.some((Y) => Y.length < X.length && Y.every((a) => X.includes(a)))).map((k) => k.join("")).sort(); };

/* ---------- 그림 ---------- */
const F1 = FIGS.fig1(), F4 = FIGS.fig4();
c.ok(c.html.includes(F1.s), "그림 8-1 SVG가 계산과 같다"); c.ok(c.html.includes(F4.s), "그림 8-4 SVG가 계산과 같다");
c.eq(F1.rows.length, 8, "그림 8-1은 8행"); c.eq(F1.dupBooks, [1, 12], "두 번 나오는 도서 1, 12"); c.has("주문 101·104·108·116의 8행", "캡션"); c.has("김하늘의 이름과 도시가 8번", "캡션");
c.eq(F4.res.map((r) => r.lossless), [true, false], "그림 8-4: {AB, BC} 무손실, {AB, AC} 손실"); c.eq(F4.res[0].steps[0].to, "a3", "b13 → a3"); c.has("첫 행의 C가 a3이 되고", "캡션");
c.has("그림 8-4.", "그림 번호");

/* ---------- order_flat과 이상 현상 ---------- */
const db = DB.sample(); c.ok(DB.sql(flatSetup(), db).ok, "order_flat 만들기");
const q1 = (sql, d = db) => DB.sql(sql, d).rows[0][0];
c.eq(q1("SELECT COUNT(*) FROM order_flat"), 55, "55행"); c.has("주문 상품 55행", "본문");
c.eq(q1("SELECT COUNT(DISTINCT member_id) FROM order_flat"), 10, "회원 10명"); c.eq(q1("SELECT COUNT(DISTINCT book_id) FROM order_flat"), 15, "도서 15종");
c.has("주문한 회원 10명의 정보가 55행에, 주문된 도서 15종의 정보도 55행에", "본문");
c.eq(q1("SELECT COUNT(*) FROM order_flat WHERE member_id = 1"), 12, "김하늘 12행"); c.eq(q1("SELECT COUNT(DISTINCT order_id) FROM order_flat WHERE member_id = 1"), 6, "김하늘 주문 6건");
c.has("고쳐야 할 행이 12개", "도입"); c.has("주문 6건에서 도서를 모두 12번", "whatif");
c.eq(q1("SELECT COUNT(*) FROM order_flat WHERE order_id = 130"), 2, "주문 130은 2행"); c.has("주문 하나의 행(2행)만 고치면 나머지 10행", "whatif");
{
  const d = DB.cloneDB(db), u = DB.sql("UPDATE order_flat SET city = '부산' WHERE member_id = 1 AND order_id = 130", d);
  c.eq(u.affected, 2, "한 주문만 고치면 2행"); c.eq(q1("SELECT COUNT(DISTINCT city) FROM order_flat WHERE member_id = 1", d), 2, "김하늘의 도시가 둘");
  c.eq(DB.sql("DELETE FROM order_flat WHERE member_id = 2", d).affected, 5, "이도윤 5행 삭제"); c.eq(q1("SELECT COUNT(*) FROM order_flat WHERE book_id = 14", d), 0, "도서 14가 사라진다");
  c.eq(q1("SELECT COUNT(*) FROM books WHERE book_id = 14", d), 1, "books에는 남아 있다"); c.eq(q1("SELECT title FROM books WHERE book_id = 14", d), "여름밤의 소설집", "도서 14 제목"); c.has("‘여름밤의 소설집’", "본문");
  c.eq(q1("SELECT COUNT(DISTINCT o.member_id) FROM order_items oi JOIN orders o ON o.order_id = oi.order_id WHERE oi.book_id = 14"), 1, "도서 14는 이도윤만 샀다");
  const ins = DB.sql("INSERT INTO order_flat (book_id, title, publisher) VALUES (17, '정규화 입문', '다락출판')", d); c.ok(!ins.ok, "주문 없는 신간은 거부");
  c.eq(DB.sql("UPDATE members SET city = '부산' WHERE member_id = 1", d).affected, 1, "members는 1행");
}
c.eq(q1("SELECT COUNT(*) FROM order_items WHERE book_id = 16"), 0, "도서 16은 주문 없음"); c.eq(q1("SELECT title FROM books WHERE book_id = 16"), "데이터 모델링 워크북", "도서 16 제목"); c.has("도서 16 ‘데이터 모델링 워크북’", "본문");
c.eq(DB.sql("SELECT name FROM members WHERE member_id NOT IN (SELECT member_id FROM orders) ORDER BY member_id", db).rows.map((r) => r[0]), ["임재원", "한소율"], "주문 없는 회원"); c.has("임재원·한소율", "본문");

/* ---------- 함수 종속 검사(데이터) ---------- */
{
  const rows = DB.sql("SELECT * FROM order_flat", db).rows, idx = (a) => A.indexOf(a);
  const holdsRef = (L, r) => { const m = new Map(); return rows.every((row) => { const k = JSON.stringify(L.map((a) => row[idx(a)])), v = row[idx(r)]; if (!m.has(k)) { m.set(k, v); return true; } return m.get(k) === v; }); };
  for (const l of A) for (const r of A) c.eq(fdHolds(db, "order_flat", [l], r).holds, holdsRef([l], r), `fdHolds ${l} → ${r}`);
  for (const L of [["order_id", "book_id"], ["member_name", "title"], ["city", "publisher"]]) for (const r of A) c.eq(fdHolds(db, "order_flat", L, r).holds, holdsRef(L, r), "fdHolds 두 속성");
  // 규칙(네 종속)이 함의하는 것은 데이터에서도 성립한다
  for (const l of A) for (const r of A) if (DB.fd.implies(FF, [l], [r])) c.ok(holdsRef([l], r), "함의되는 종속은 데이터에서 성립");
  c.ok(holdsRef(["member_name"], "member_id") && !DB.fd.implies(FF, ["member_name"], ["member_id"]), "member_name → member_id: 데이터에서만");
  c.ok(!holdsRef(["city"], "member_id"), "city → member_id 반증"); c.ok(DB.fd.implies(FF, ["order_id"], ["city"]), "order_id → city 함의");
  c.ok(!DB.fd.parse(FF).some(([l, r]) => l.join() === "order_id" && r.includes("city")), "order_id → city는 주어진 종속에 없다");
}

/* ---------- 속성 폐포 ---------- */
{
  const x = closureStates("AG", "A→B, A→C, CG→H, CG→I, B→H");
  c.eq(x.closure, ["A", "B", "C", "G", "H", "I"], "AG⁺"); c.eq(x.passes, 2, "훑기 2번"); c.ok(x.superkey, "AG는 슈퍼키");
  c.has("# ['A', 'B', 'C', 'G', 'H', 'I']", "파이썬 출력");
  const st = x.states.filter((s) => s.i === 2)[0]; c.ok(st.applies && st.added.join("") === "H", "첫 훑기에서 CG → H가 바로 적용");
  const y = closureStates("E", "A→B, B→C, C→D, D→E, E→A"); c.eq(y.passes, 3, "사슬은 훑기 3번"); c.eq(y.closure.join(""), "ABCDE", "사슬 폐포");
  const y1 = y.states.filter((s) => s.pass === 1 && s.added.length).map((s) => s.added.join("")); c.eq(y1, ["A"], "사슬 첫 훑기에는 A 하나");
  c.eq(DB.fd.keys("ABCGHI", "A→B, A→C, CG→H, CG→I, B→H"), [["A", "G"]], "교과서 예 키 AG");
  c.eq(DB.fd.keys(A, FF), [["order_id", "book_id"]], "order_flat 키");
  c.eq(DB.fd.keys("ABCD", "AB→C, C→D, D→A").map((k) => k.join("")), ["AB", "BC", "BD"], "R(ABCD) 키 셋"); c.has("후보 키는 AB, BC, BD 셋이다", "본문");
  // 무작위 종속: 장의 재생기와 독립 구현이 같다
  for (let s = 1; s <= 60; s++) {
    const r = DB.rng(s), L = "ABCDEF".split(""), F = [];
    for (let i = 0; i < 2 + r.int(5); i++) F.push([r.sample(L, 1 + r.int(2)), r.sample(L, 1)]);
    const X = r.sample(L, 1 + r.int(2)), cs = closureStates(X.join(""), DB.fd.fmt(F));
    c.eq(cs.closure, clo(X, F), "closureStates = 정의대로의 폐포");
    c.ok(cs.states.every((st, i) => i === 0 || st.result.length >= cs.states[i - 1].result.length), "result는 줄지 않는다");
    c.eq(cs.states[cs.states.length - 1].result, cs.closure, "마지막 상태 = 폐포");
  }
  // 오류 입력
  let threw = false; try { closureStates("A", "A B"); } catch (e) { threw = true; } c.ok(threw, "화살표 없는 종속은 오류");
}

/* ---------- 직접 해보기: 후보 키 ---------- */
{
  let seed = 1, multi = 0;
  for (let n = 0; n < 40; n++) {
    const P = keyProblem(seed); seed = P.seed + 1;
    c.eq(P.keys.map((k) => k.join("")).sort(), keysBrute(P.all, P.fds), "keyProblem 키 = 전수 탐색");
    c.ok(P.keys.length >= 1 && P.keys.length <= 3 && P.keys.every((k) => k.length >= 2 && k.length <= 3), "문제 조건");
    if (P.keys.length > 1) multi++;
    const keySet = new Set(P.keys.map((k) => k.join("")));
    for (const X of subsets(P.all)) {
      const j = judgeKey(P.all, P.fds, X, []), sup = P.all.every((a) => clo(X, P.fds).includes(a));
      c.eq(j.ok, keySet.has(X.join("")), "judgeKey 정답 = 후보 키");
      c.eq(j.kind, keySet.has(X.join("")) ? "key" : sup ? "notmin" : "notsuper", "judgeKey 분류");
      c.ok(j.why.length > 10, "판정 이유");
    }
    const k0 = P.keys[0]; c.ok(judgeKey(P.all, P.fds, k0, [k0]).dup, "이미 찾은 키");
  }
  c.ok(multi >= 20, "키가 둘 이상인 문제가 많다");
  c.eq(judgeKey(["A", "B"], [], [], []).kind, "empty", "빈 선택");
}

/* ---------- 최소 커버, 정규형 ---------- */
{
  const mc = DB.fd.minimalCover("A->BC, B->C, A->B, AB->C");
  c.eq(DB.fd.fmt(mc.fds), "A→B, B→C", "최소 커버"); c.has("남는 것은 {A → B, B → C}다", "본문");
  c.eq(mc.steps.map((s) => s.kind), ["split", "lhs", "redundant"], "쪼개기 → 왼쪽 → 남는 종속"); c.eq(mc.steps[2].fd.map((x) => x.join("")), ["A", "C"], "A → C를 지운다");
  const R = (a, f) => nfReport(a, f);
  const flat = R(A.join(", "), FF); c.eq(flat.nf, "1NF", "order_flat 1NF");
  c.eq(R("order_id, ordered_at, member_id, member_name, city", "order_id → ordered_at, member_id; member_id → member_name, city").nf, "2NF", "주문+회원 2NF");
  const smc = R("member, genre, curator", "curator → genre; member, genre → curator"); c.eq(smc.nf, "3NF", "회원·분야·큐레이터 3NF");
  c.eq(smc.keys, [["member", "genre"], ["member", "curator"]], "키 둘"); c.eq(smc.prime, ["member", "genre", "curator"], "모두 주요 속성");
  c.eq(R("member_id, name, city, grade", "member_id → name, city, grade").nf, "BCNF", "members BCNF");
  c.eq(R("ABCD", "AB→C, C→D, D→A").nf, "3NF", "R(ABCD) 3NF");
  c.eq(R("order_id, book_id, qty, title", "order_id, book_id → qty; book_id → title").nf, "1NF", "퀴즈 3: 1NF");
  let threw = false; try { R("A, B", "A → C"); } catch (e) { threw = true; } c.ok(threw, "목록 밖 속성은 오류");
  threw = false; try { R("", "A → B"); } catch (e) { threw = true; } c.ok(threw, "빈 속성은 오류");
  // 독립 판정: BCNF ⇔ 모든 부분집합 X에서 X⁺가 X 또는 전체
  for (let s = 1; s <= 80; s++) {
    const r = DB.rng(100 + s), L = "ABCDE".split(""), F = [];
    for (let i = 0; i < 1 + r.int(4); i++) { const l = r.sample(L, 1 + r.int(2)), rest = L.filter((a) => !l.includes(a)); F.push([l, [rest[r.int(rest.length)]]]); }
    const rep = R("ABCDE", DB.fd.fmt(F)), bcnf = subsets(L).every((X) => { const cx = clo(X, F); return cx.length === X.length || cx.length === L.length; });
    c.eq(rep.nf === "BCNF", bcnf, "BCNF 판정 = 전수 정의");
    c.eq(rep.keys.map((k) => k.join("")).sort(), keysBrute(L, F), "nfReport 키 = 전수");
    c.ok(rep.rows.every((row) => row.items.every((t) => t.length > 10)), "위반 설명");
  }
}

/* ---------- BCNF 분해와 체이스 ---------- */
{
  const S = bcnfStates(A, FF, null);
  c.eq(S.schemas.length, 4, "order_flat 네 조각"); c.ok(S.lossless, "무손실"); c.eq(S.lost, [], "잃은 종속 없음");
  c.eq(S.schemas.map((x) => x.join(",")).sort(), ["book_id,title,publisher", "member_id,member_name,city", "order_id,book_id,qty", "order_id,ordered_at,member_id"].sort(), "orders·members·books·order_items 모양");
  const sj = splitJoin(db, S.schemas, A); c.eq([sj.orig, sj.joined, sj.extra], [55, 55, 0], "SQL: 55행 그대로");
  const own = [A.slice(0, 5), ["member_id", "book_id", "title", "publisher", "qty"]], So = bcnfStates(A, FF, own); c.ok(!So.lossless, "직접 쪼개기는 손실");
  const sj2 = splitJoin(db, own, A); c.eq([sj2.orig, sj2.joined, sj2.extra], [55, 169, 114], "SQL: 169행, 가짜 114행"); c.has("169행이 나오고, 그중 114행이 원래 없던 행", "whatif");
  c.eq(q1("SELECT COUNT(*) FROM (SELECT DISTINCT member_id, book_id, title, publisher, qty FROM order_flat WHERE member_id = 1) t"), 9, "김하늘의 (도서, 수량) 조합 9개");
  c.eq(6 * 9, 54, "6 × 9 = 54"); c.has("6 × 9 = 54행", "whatif");
  const abc = bcnfStates(["A", "B", "C", "D", "E"], "A→BC, CD→E, B→D, E→A", null); c.ok(abc.lossless, "R(ABCDE) 무손실"); c.eq(abc.lost.map((f) => DB.fd.fmt([f])), ["CD→E"], "R(ABCDE)는 CD→E를 잃는다");
  const smc = bcnfStates(["member", "genre", "curator"], "curator → genre; member, genre → curator", null);
  c.ok(smc.lossless, "회원·분야·큐레이터 무손실"); c.eq(smc.schemas, [["genre", "curator"], ["member", "curator"]], "(curator, genre), (member, curator)"); c.eq(smc.lost.map((f) => f.map((x) => x.join(","))), [["member,genre", "curator"]], "(member, genre) → curator를 잃는다");
  c.eq(DB.fd.synth3NF("member, genre, curator", "curator → genre; member, genre → curator").schemas, [["member", "genre", "curator"]], "3NF 합성은 한 테이블");
  // 무작위 분해: 체이스 판정 = 마지막 표에 모두 a인 행, 무손실이면 SQL 조인도 가짜 행이 없다
  for (let s = 1; s <= 40; s++) {
    const r = DB.rng(500 + s), k = 2 + r.int(2), parts = [];
    for (let i = 0; i < k; i++) parts.push(A.filter(() => r() < 0.45));
    A.forEach((a) => { if (!parts.some((p) => p.includes(a))) parts[r.int(k)].push(a); });
    const P = parts.map((p) => A.filter((a) => p.includes(a))).filter((p) => p.length);
    const st = bcnfStates(A, FF, P), last = st.states[st.states.length - 1];
    c.eq(st.lossless, last.tableau.some((row) => row.every((v) => v[0] === "a")), "체이스 판정 = 모두 a인 행");
    c.ok(st.states.filter((x) => x.line === 6).every((x) => x.chg.length > 0), "체이스 단계마다 바뀐 칸이 있다");
    if (st.lossless) { const j = splitJoin(db, P, A); c.eq(j.extra, 0, "무손실이면 SQL 조인에 가짜 행이 없다"); }
    if (P.length === 2) { const I = P[0].filter((a) => P[1].includes(a)), ref = DB.fd.isSuperkey(I, P[0], FF) || DB.fd.isSuperkey(I, P[1], FF); c.eq(st.lossless, ref, "둘로 나눈 분해: 공통 속성이 한쪽의 슈퍼키 ⇔ 무손실"); }
  }
  // 공통 속성이 없는 분해(퀴즈 5)
  c.ok(!DB.fd.isLossless("ABCD", ["AB", "CD"], "A->B, C->D").lossless, "공통 속성 없으면 손실");
}

/* ---------- 3NF vs BCNF ---------- */
{
  const FACTS = [["하늘", "소설", "김"], ["도윤", "소설", "김"], ["하늘", "역사", "이"], ["하늘", "소설", "박"], ["서연", "역사", "김"], ["서연", "과학", "최"]];
  const a = asgRun("3nf", FACTS), b = asgRun("bcnf", FACTS);
  c.eq(a.log.map((x) => x.ok), [true, true, true, false, true, true], "3NF: ④ 거부"); c.eq(b.log.map((x) => x.ok), [true, true, true, true, false, true], "BCNF: ⑤ 거부");
  c.eq([a.v1, a.v2], [["김"], []], "3NF는 curator → genre 위반을 못 막는다"); c.eq([b.v1, b.v2], [[], ["하늘·소설"]], "BCNF는 (member, genre) → curator 위반을 못 막는다");
  c.ok(/기본 키/.test(a.log[3].error), "④는 기본 키 위반"); c.ok(/기본 키/.test(b.log[4].error), "⑤는 기본 키 위반");
  // 독립 검사: 받아들인 사실들로 두 종속을 직접 센다
  for (let s = 1; s <= 30; s++) {
    const r = DB.rng(900 + s), seq = Array.from({ length: 1 + r.int(8) }, () => FACTS[r.int(FACTS.length)]);
    ["3nf", "bcnf"].forEach((d) => {
      const R = asgRun(d, seq), kept = seq.filter((_, i) => R.log[i].ok);
      let rel = kept;
      if (d === "bcnf") { const cg = new Map(), mc = new Set(); kept.forEach(([m, g, cc]) => { cg.set(cc, g); mc.add(m + "|" + cc); }); rel = [...mc].map((x) => { const [m, cc] = x.split("|"); return [m, cg.get(cc), cc]; }); }
      const grp = (key, val) => { const m = new Map(); rel.forEach((t) => { const k = key(t); if (!m.has(k)) m.set(k, new Set()); m.get(k).add(val(t)); }); return [...m].filter(([, v]) => v.size > 1).map(([k]) => k).sort(); };
      c.eq(R.v1, grp((t) => t[2], (t) => t[1]), `${d} curator → genre 위반 = 직접 센 값`);
      c.eq(R.v2, grp((t) => t[0] + "·" + t[1], (t) => t[2]), `${d} (member, genre) → curator 위반 = 직접 센 값`);
      if (d === "3nf") c.eq(R.v2, [], "3NF는 (member, genre) → curator를 언제나 지킨다"); else c.eq(R.v1, [], "BCNF는 curator → genre를 언제나 지킨다");
    });
  }
  const a3 = asgRun("3nf", FACTS.slice(0, 3)); c.eq(a3.v1.length + a3.v2.length, 0, "①②③은 문제없다");
  c.eq(a3.db.tables.assign.rows.filter((r) => r[2] === "김").length, 2, "3NF에서 (김, 소설)이 두 번");
}

/* ---------- 4NF ---------- */
{
  const d = DB.createDB(), r = DB.sql("CREATE TABLE bak (book_id INTEGER, author TEXT, keyword TEXT, PRIMARY KEY (book_id, author, keyword)); INSERT INTO bak SELECT 7, a, k FROM (VALUES ('가'), ('나')) AS x(a) CROSS JOIN (VALUES ('SQL'), ('설계'), ('입문')) AS y(k); CREATE TABLE ba AS SELECT DISTINCT book_id, author FROM bak; CREATE TABLE bk AS SELECT DISTINCT book_id, keyword FROM bak; SELECT COUNT(*) FROM ba NATURAL JOIN bk", d);
  c.ok(r.ok, "4NF 예 실행"); c.eq(r.rows[0][0], 6, "다시 조인하면 6행"); c.eq(q1("SELECT COUNT(*) FROM bak", d), 6, "2 × 3 = 6행"); c.eq(q1("SELECT COUNT(*) FROM ba", d) + q1("SELECT COUNT(*) FROM bk", d), 5, "2 + 3 = 5행");
  c.has("2 × 3 = 6행", "본문"); c.has("2 + 3 = 5행", "본문");
}
/* ---------- 퀴즈 ---------- */
c.eq(DB.fd.closure("AD", "A->B, B->C, CD->E").join(""), "ABCDE", "퀴즈 1");
c.eq(DB.fd.keys("ABCD", "AB->C, C->D, D->A").map((k) => k.join("")), ["AB", "BC", "BD"], "퀴즈 2");
c.done();
