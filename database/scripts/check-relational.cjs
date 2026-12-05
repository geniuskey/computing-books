/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 2장 관계형 모델: 본문 숫자, 그림 2-1·2-3·2-4(실제 데이터와 SQL로 만든다), 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-relational.cjs --print   그림 SVG를 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const FIGS = {
  // 그림 2-1: books의 네 속성·네 튜플
  fig1() {
    const r = DB.sql("SELECT book_id, title, price, pub_date FROM books WHERE book_id IN (1, 2, 7, 16) ORDER BY book_id", DB.sample());
    const W = [80, 240, 100, 120], x0 = 150, y0 = 64, rh = 34, X = [x0]; W.forEach((w, i) => X.push(X[i] + w));
    let s = `<text x="${(x0 + X[4]) / 2}" y="22" text-anchor="middle" class="t-acc" style="font-size:13px;font-weight:700">속성(열) · 이름이 있다</text>`;
    s += `<path d="M${x0} 34 V40 H${X[4]} V34" class="s-acc" fill="none" stroke-width="1.5"/>`;
    s += `<rect x="${x0}" y="${y0 - 20}" width="${X[4] - x0}" height="${rh}" class="f-acc2-soft s-line"/>`;
    r.columns.forEach((c, i) => { s += `<text x="${X[i] + 10}" y="${y0 + 2}" class="t-mono" style="font-size:13px;font-weight:700">${c}</text>`; });
    r.rows.forEach((row, j) => {
      const y = y0 - 20 + rh * (j + 1);
      s += `<rect x="${x0}" y="${y}" width="${X[4] - x0}" height="${rh}" class="${j % 2 ? "f-surface" : "f-elev"} s-line"/>`;
      row.forEach((v, i) => { const t = v === null ? "NULL" : typeof v === "number" && i === 2 ? v.toLocaleString("en-US") : String(v); s += `<text x="${X[i] + 10}" y="${y + 22}" class="${v === null ? "t-dim" : "t"}${i !== 1 ? " t-mono" : ""}" style="font-size:13px${v === null ? ";font-style:italic" : ""}">${esc(t)}</text>`; });
    });
    const yb = y0 - 20 + rh * (r.rows.length + 1);
    for (let i = 1; i < 4; i++) s += `<line x1="${X[i]}" y1="${y0 - 20}" x2="${X[i]}" y2="${yb}" class="s-line" stroke-width="1"/>`;
    s += `<path d="M${x0 - 14} ${y0 + 14} H${x0 - 20} V${yb} H${x0 - 14}" class="s-acc2" fill="none" stroke-width="1.5"/>`;
    s += `<text x="${x0 - 28}" y="${(y0 + 14 + yb) / 2 - 4}" text-anchor="end" class="t" style="font-size:13px;font-weight:700">튜플(행)</text>`;
    s += `<text x="${x0 - 28}" y="${(y0 + 14 + yb) / 2 + 14}" text-anchor="end" class="t-dim" style="font-size:12px">순서 없음</text>`;
    s += `<text x="${X[4] + 16}" y="${y0 + 2}" class="t" style="font-size:13px">차수 = ${r.columns.length}</text>`;
    s += `<text x="${X[4] + 16}" y="${(y0 + 14 + yb) / 2 + 4}" class="t" style="font-size:13px">카디널리티 = ${r.rowCount}</text>`;
    s += `<text x="${X[2] + 50}" y="${yb + 26}" text-anchor="middle" class="t-dim" style="font-size:12px">도메인: 0 이상의 정수(또는 NULL)</text>`;
    s += `<line x1="${X[2] + 50}" y1="${yb + 4}" x2="${X[2] + 50}" y2="${yb + 12}" class="s-line" stroke-width="1"/>`;
    const H = yb + 44;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 800 ${H}" style="min-width:560px" role="img" aria-label="books 릴레이션에서 네 속성과 네 튜플을 떼어 속성, 튜플, 차수, 카디널리티, 도메인을 표시한 그림">${s}</svg></div>`, r };
  },
  // 그림 2-3: 외래 키와 ON DELETE 규칙
  fig3() {
    const db = DB.sample(), B = { w: 150, h: 46 };
    const P = { members: [20, 30], orders: [230, 30], order_items: [440, 30], stock: [630, 30], reviews: [20, 160], books: [440, 160], warehouses: [630, 160], authors: [20, 290], book_authors: [230, 290], publishers: [440, 290], categories: [630, 290] };
    const NAME = { cascade: "CASCADE", "set null": "SET NULL", restrict: "RESTRICT", "no action": "NO ACTION" };
    const c = (t) => [P[t][0] + B.w / 2, P[t][1] + B.h / 2];
    const clip = (t, dx, dy) => { const s = Math.min(dx ? (B.w / 2 + 3) / Math.abs(dx) : Infinity, dy ? (B.h / 2 + 3) / Math.abs(dy) : Infinity); return [c(t)[0] + dx * s, c(t)[1] + dy * s]; };
    const r1 = (v) => Math.round(v * 10) / 10;
    let s = "", edges = 0;
    Object.values(db.tables).forEach((t) => t.fks.forEach((f) => {
      if (!P[t.name] || !P[f.refTable]) return;
      edges++;
      if (t.name === f.refTable) {
        const [x, y] = P[t.name];
        s += `<path d="M${x + B.w - 30} ${y + B.h} v18 h48 v-${B.h / 2 + 18} h-18" class="s-line" fill="none" stroke-width="1.5"/><polygon points="${x + B.w},${y + B.h / 2} ${x + B.w + 8},${y + B.h / 2 - 4} ${x + B.w + 8},${y + B.h / 2 + 4}" style="fill:var(--text-dim)"/>`;
        s += `<text x="${x + B.w - 34}" y="${y + B.h + 30}" text-anchor="end" class="t-dim" style="font-size:11px">${NAME[f.onDelete]}</text>`;
        return;
      }
      const [ax, ay] = c(t.name), [bx, by] = c(f.refTable), dx = bx - ax, dy = by - ay;
      const p1 = clip(t.name, dx, dy), p2 = clip(f.refTable, -dx, -dy), d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d;
      const hx = r1(p2[0]), hy = r1(p2[1]), bx2 = r1(p2[0] - ux * 9), by2 = r1(p2[1] - uy * 9);
      s += `<line x1="${r1(p1[0])}" y1="${r1(p1[1])}" x2="${bx2}" y2="${by2}" class="${f.onDelete === "cascade" ? "s-acc" : "s-line"}" stroke-width="1.6"/>`;
      s += `<polygon points="${hx},${hy} ${r1(bx2 - uy * 4.5)},${r1(by2 + ux * 4.5)} ${r1(bx2 + uy * 4.5)},${r1(by2 - ux * 4.5)}" class="${f.onDelete === "cascade" ? "f-acc" : ""}"${f.onDelete === "cascade" ? "" : ' style="fill:var(--text-dim)"'}/>`;
      const mx = r1((p1[0] + p2[0]) / 2), my = r1((p1[1] + p2[1]) / 2), txt = NAME[f.onDelete], tw = txt.length * 7 + 10;
      s += `<rect x="${r1(mx - tw / 2)}" y="${my - 9}" width="${tw}" height="17" rx="4" class="f-surface"/><text x="${mx}" y="${my + 4}" text-anchor="middle" class="${f.onDelete === "cascade" ? "t-acc" : "t-dim"} t-mono" style="font-size:11px">${txt}</text>`;
    }));
    Object.entries(P).forEach(([t, [x, y]]) => {
      s += `<rect x="${x}" y="${y}" width="${B.w}" height="${B.h}" rx="8" class="f-elev s-line"/><text x="${x + B.w / 2}" y="${y + 20}" text-anchor="middle" class="t-mono" style="font-size:13px;font-weight:700">${t}</text><text x="${x + B.w / 2}" y="${y + 37}" text-anchor="middle" class="t-dim" style="font-size:11.5px">${db.tables[t].rows.length}행</text>`;
    });
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 820 370" style="min-width:600px" role="img" aria-label="책다락 미니의 표 열한 개와 외래 키 화살표, 화살표마다 붙은 ON DELETE 규칙">${s}</svg></div>`, edges };
  },
  // 그림 2-4: 3값 논리 진리표(엔진으로 계산)
  fig4() {
    const V = ["TRUE", "FALSE", "NULL::boolean"], L = ["T", "F", "U"], name = (v) => (v === true ? "T" : v === false ? "F" : "U");
    const ev = (e) => name(DB.sql("SELECT " + e, DB.createDB()).rows[0][0]);
    const cls = { T: "f-ok-soft", F: "f-bad-soft", U: "f-warn-soft" };
    const full = { T: "TRUE", F: "FALSE", U: "UNKNOWN" };
    const cw = 66, ch = 30;
    let s = "";
    const grid = (x0, title, op) => {
      let g = `<text x="${x0 + (cw * 4) / 2}" y="22" text-anchor="middle" class="t" style="font-weight:700">${title}</text>`;
      L.forEach((l, j) => { g += `<text x="${x0 + cw * (j + 1) + cw / 2}" y="52" text-anchor="middle" class="t-mono t-dim" style="font-size:12px;font-weight:700">${full[l]}</text>`; });
      const T = [];
      V.forEach((a, i) => {
        g += `<text x="${x0 + cw / 2}" y="${60 + ch * i + 20}" text-anchor="middle" class="t-mono t-dim" style="font-size:12px;font-weight:700">${full[L[i]]}</text>`;
        T.push([]);
        V.forEach((b, j) => {
          const v = ev(`(${a}) ${op} (${b})`); T[i].push(v);
          g += `<rect x="${x0 + cw * (j + 1)}" y="${60 + ch * i}" width="${cw}" height="${ch}" class="${cls[v]} s-line"/><text x="${x0 + cw * (j + 1) + cw / 2}" y="${60 + ch * i + 20}" text-anchor="middle" class="t-mono" style="font-size:12px;font-weight:700">${full[v]}</text>`;
        });
      });
      return { g, T };
    };
    const A = grid(10, "x AND y (왼쪽이 x, 위가 y)", "AND"), O = grid(290, "x OR y", "OR");
    s += A.g + O.g;
    const N = V.map((a) => ev(`NOT (${a})`));
    s += `<text x="${570 + cw}" y="22" text-anchor="middle" class="t" style="font-weight:700">NOT x</text>`;
    N.forEach((v, i) => { s += `<text x="${570 + cw / 2}" y="${60 + ch * i + 20}" text-anchor="middle" class="t-mono t-dim" style="font-size:12px;font-weight:700">${full[L[i]]}</text><rect x="${570 + cw}" y="${60 + ch * i}" width="${cw}" height="${ch}" class="${cls[v]} s-line"/><text x="${570 + cw * 1.5}" y="${60 + ch * i + 20}" text-anchor="middle" class="t-mono" style="font-size:12px;font-weight:700">${full[v]}</text>`; });
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 720 160" style="min-width:600px" role="img" aria-label="TRUE, FALSE, UNKNOWN에 대한 AND, OR, NOT의 진리표">${s}</svg></div>`, AND: A.T, OR: O.T, NOT: N };
  },
};
if (process.argv[2] === "--print") { ["fig1", "fig3", "fig4"].forEach((f) => console.log(`==== ${f}\n${FIGS[f]().s}`)); process.exit(0); }

const c = check("relational");
const F1 = FIGS.fig1(), F3 = FIGS.fig3(), F4 = FIGS.fig4();
[F1, F3, F4].forEach((f, i) => c.ok(c.html.includes(f.s), `그림 2-${[1, 3, 4][i]} SVG가 계산과 같다`));
c.has("그림 2-4.", "그림 번호");
c.eq(F3.edges, 12, "그림 2-3 외래 키 12개(직원 표 제외)");
// 그림 2-4: 독립 구현(클레이니 논리: T=1, U=0.5, F=0)과 같다
{
  const num = { T: 1, U: 0.5, F: 0 }, back = (x) => (x === 1 ? "T" : x === 0 ? "F" : "U"), L = ["T", "F", "U"];
  L.forEach((a, i) => L.forEach((b, j) => { c.eq(F4.AND[i][j], back(Math.min(num[a], num[b])), "AND = min"); c.eq(F4.OR[i][j], back(Math.max(num[a], num[b])), "OR = max"); }));
  L.forEach((a, i) => c.eq(F4.NOT[i], back(1 - num[a]), "NOT = 1 − x"));
}

const db = DB.sample();
const q = (s, d = db) => { const r = DB.sql(s, d); c.ok(r.ok, "SQL: " + s + (r.error ? " " + r.error : "")); return r; };
const one = (s, d = db) => q(s, d).rows[0][0];

/* 릴레이션 절 */
c.eq(one("SELECT COUNT(*) FROM members"), 12, "회원 12명"); c.has("회원 12명은 이름이 모두 다르다", "본문");
c.eq(one("SELECT COUNT(DISTINCT name) FROM members"), 12, "이름 12개");
c.eq(q("SELECT city FROM members").rowCount, 12, "SELECT city 12행"); c.eq(one("SELECT COUNT(*) FROM members WHERE city = '서울'"), 5, "서울 5번");
c.eq(q("SELECT DISTINCT city FROM members").rowCount, 6, "DISTINCT 6행");
c.has("12행을 돌려주며 ‘서울’이 다섯 번 나온다", "본문 12·5"); c.has("그러면 6행이 된다", "본문 6");
c.eq(F1.r.rows.find((r) => r[0] === 16)[2], null, "책 16 가격 NULL");
c.has("책 16은 아직 가격이 정해지지 않아 price가 NULL", "본문");

/* 키 */
const dupPair = c.fn("dupPair"), instanceKeys = c.fn("instanceKeys", ["bitsOf", "dupPair"]), keyRelation = c.fn("keyRelation", ["bitsOf", "dupPair", "instanceKeys"]), judgeKey = c.fn("judgeKey", ["dupPair"]);
{
  // instanceKeys: SQL DISTINCT로 센 유일성과 정의대로 비교
  const subsets = (n) => Array.from({ length: (1 << n) - 1 }, (_, m) => m + 1);
  const bits = (m, n) => Array.from({ length: n }, (_, i) => i).filter((i) => m & (1 << i));
  ["members", "order_items", "stock", "reviews"].forEach((t) => {
    const T = db.tables[t], cols = T.columns.map((x) => x.name), n = cols.length;
    const uniq = subsets(n).filter((m) => one(`SELECT COUNT(*) FROM (SELECT DISTINCT ${bits(m, n).map((i) => cols[i]).join(", ")} FROM ${t}) x`) === T.rows.length);
    const minimal = uniq.filter((m) => !uniq.some((u) => u !== m && (u & m) === u)).map((m) => bits(m, n).join());
    c.eq(instanceKeys(T.rows, n).map((k) => k.join()).sort(), minimal.sort(), `instanceKeys = SQL 전수 ${t}`);
    c.ok(instanceKeys(T.rows, n).some((k) => k.join() === T.pk.map((p) => cols.indexOf(p)).sort((a, b) => a - b).join()), `선언된 기본 키는 인스턴스에서 반증되지 않는다 ${t}`);
  });
  const mk = instanceKeys(db.tables.members.rows, 7).map((k) => k.map((i) => db.tables.members.columns[i].name).join(","));
  c.ok(mk.includes("name"), "members에서 {name}은 반증되지 않는다");
  c.ok(!mk.includes("city"), "{city}는 반증된다");
  c.eq(one("SELECT COUNT(*) FROM members WHERE email IS NULL"), 2, "NULL 이메일 2명");
  c.eq(q("SELECT member_id FROM members WHERE email IS NULL ORDER BY member_id").rows.map((r) => r[0]), [3, 8], "3번, 8번");
  c.has("이메일이 없는 회원은 2명(3번, 8번)", "본문");
  // order_items: order_id 혼자, book_id 혼자는 반증된다
  c.ok(one("SELECT COUNT(DISTINCT order_id) FROM order_items") < 55 && one("SELECT COUNT(DISTINCT book_id) FROM order_items") < 55, "order_items 단일 열은 키가 아니다");
  // keyRelation·judgeKey: 무작위 문제 200개
  for (let seed = 1; seed <= 200; seed++) {
    const rel = keyRelation(seed);
    c.ok(rel.rows.length === 6 && rel.cols.length === 5, "문제 모양");
    c.ok(!dupPair(rel.rows, [0, 1, 2, 3, 4]), "행이 서로 다르다");
    c.ok(rel.keys.length >= 1, "최소 유일 집합이 있다");
    c.eq(rel.keys.map((k) => k.join()), instanceKeys(rel.rows, 5).map((k) => k.join()), "keys 일관");
    for (let m = 1; m < 32; m++) {
      const cols = bits(m, 5), j = judgeKey(rel, cols);
      // 정의대로: 유일(모든 행 쌍이 다르다) && 최소(하나 뺀 것은 유일하지 않다)
      const uniq = (cs) => rel.rows.every((a, i) => rel.rows.every((b, k) => k <= i || cs.some((x) => a[x] !== b[x])));
      const truth = uniq(cols) && cols.every((x) => cols.length === 1 || !uniq(cols.filter((y) => y !== x)));
      c.eq(j.ok, truth, "judgeKey = 정의");
      c.ok(j.why.length > 8, "judgeKey 이유");
      c.eq(rel.keys.some((k) => k.join() === cols.join()), truth, "정답 목록 = 판정");
    }
  }
  c.eq(judgeKey(keyRelation(1), []).ok, false, "빈 집합");
}

/* 제약 */
{
  const d = DB.sample(), r = (s) => DB.sql(s, d);
  const PRE = new Function(`return ${c.html.match(/const PRE = (\{[\s\S]*?\n    \});/)[1]}`)();
  const expect = { pk: "기본 키", pknull: "NOT NULL", uq: "UNIQUE", uqnull: null, ck: "CHECK", cknull: null, nn: "NOT NULL", fk: "외래 키", multi: "CHECK" };
  Object.entries(expect).forEach(([k, e]) => { const x = r(PRE[k]); c.eq(x.ok, e === null, `제약 예제 ${k}`); if (e) c.ok(x.error.includes(e), `제약 예제 ${k}: ${e}`); });
  c.eq(DB.sql("SELECT COUNT(*) FROM stock WHERE book_id = 16", d).rows[0][0], 0, "여러 행 중 하나가 어기면 하나도 안 들어간다");
  c.eq(DB.sql("SELECT COUNT(*) FROM members WHERE email IS NULL", d).rows[0][0], 4, "NULL 이메일이 넷이 된다");
}

/* 외래 키 */
const fkRun = c.fn("fkRun"), fkList = c.fn("fkList");
{
  const all = fkList();
  c.eq(all.length, 13, "외래 키 13개(직원 포함)");
  c.eq(all.find((f) => f.key === "orders.member_id").onDelete, "restrict", "orders RESTRICT");
  c.eq(all.find((f) => f.key === "reviews.member_id").onDelete, "set null", "reviews SET NULL");
  // 회원 4
  c.eq(one("SELECT COUNT(*) FROM orders WHERE member_id = 4"), 4, "회원 4 주문 4건");
  c.eq(one("SELECT COUNT(*) FROM reviews WHERE member_id = 4"), 3, "회원 4 리뷰 3건");
  const oi4 = one("SELECT COUNT(*) FROM order_items WHERE order_id IN (SELECT order_id FROM orders WHERE member_id = 4)");
  c.eq(oi4, 10, "회원 4 주문 상품 10행"); c.has("주문 4건과 그 주문 상품 10행이 지워지고 리뷰 3건의 작성자는 NULL", "whatif 해설");
  c.has("회원 4번(주문 4건, 리뷰 3건)", "whatif");
  const d0 = fkRun("members", 4, {});
  c.eq(d0.ok, false, "기본 규칙: 거절"); c.eq(d0.chained + d0.nulled, 0, "거절이면 아무것도 안 바뀐다");
  const d1 = fkRun("members", 4, { "orders.member_id": "cascade" });
  c.eq([d1.ok, d1.chained, d1.nulled], [true, 4 + oi4, 3], "orders CASCADE");
  // 독립 확인: 같은 일을 SQL로 손수 한 결과와 표마다 행 수 비교
  {
    const d = DB.sample(); d.tables.reviews.fks.forEach((f) => { if (f.cols[0] === "member_id") f.onDelete = "restrict"; }); d.tables.orders.fks[0].onDelete = "restrict";
    q("UPDATE reviews SET member_id = NULL WHERE member_id = 4", d); q("DELETE FROM order_items WHERE order_id IN (SELECT order_id FROM orders WHERE member_id = 4)", d); q("DELETE FROM orders WHERE member_id = 4", d); q("DELETE FROM members WHERE member_id = 4", d);
    const e = DB.sample(); e.tables.orders.fks[0].onDelete = "cascade"; q("DELETE FROM members WHERE member_id = 4", e);
    Object.keys(d.tables).forEach((t) => c.eq(e.tables[t].rows, d.tables[t].rows, `CASCADE 결과 = 손으로 지운 결과 ${t}`));
  }
  const d10 = fkRun("members", 10, {}); c.eq([d10.ok, d10.chained], [true, 0], "회원 10은 지워진다");
  const b1 = fkRun("books", 1, {}); c.eq(b1.ok, false, "책 1 기본 규칙 거절");
  const b1n = fkRun("books", 1, { "order_items.book_id": "set null" }); c.ok(!b1n.ok && /NOT NULL/.test(b1n.error), "책 1 SET NULL은 NOT NULL에 막힌다");
  const b1c = fkRun("books", 1, { "order_items.book_id": "cascade" });
  c.eq(b1c.chained, one("SELECT COUNT(*) FROM order_items WHERE book_id = 1") + one("SELECT COUNT(*) FROM reviews WHERE book_id = 1") + one("SELECT COUNT(*) FROM stock WHERE book_id = 1") + one("SELECT COUNT(*) FROM book_authors WHERE book_id = 1"), "책 1 CASCADE = 자식 행 합");
  const e2 = fkRun("employees", 2, { "employees.manager_id": "cascade" });
  c.eq(e2.chained, 4, "직원 2 CASCADE: 부하의 부하까지 4명");
  const e2n = fkRun("employees", 2, { "employees.manager_id": "set null" });
  c.eq(e2n.nulled, one("SELECT COUNT(*) FROM employees WHERE manager_id = 2"), "직원 2 SET NULL");
  c.eq(fkRun("orders", 101, {}).chained, one("SELECT COUNT(*) FROM order_items WHERE order_id = 101"), "주문 101 CASCADE");
  // 퀴즈 3: 주문 2건(상품 3행) + 리뷰 1건 → 5행. 같은 모양을 만들어 확인
  {
    const d = DB.sample();
    q("INSERT INTO members (member_id, name, city, joined_at) VALUES (90, '시험', '서울', '2025-07-01')", d);
    q("INSERT INTO orders VALUES (190, 90, '2025-07-02', 'paid'), (191, 90, '2025-07-03', 'paid')", d);
    q("INSERT INTO order_items VALUES (190, 1, 1, 22000), (190, 2, 1, 28000), (191, 3, 1, 32000)", d);
    q("INSERT INTO reviews VALUES (90, 1, 90, 5, '2025-07-04')", d);
    d.tables.orders.fks[0].onDelete = "cascade";
    const before = Object.values(d.tables).reduce((s, t) => s + t.rows.length, 0);
    q("DELETE FROM members WHERE member_id = 90", d);
    const after = Object.values(d.tables).reduce((s, t) => s + t.rows.length, 0);
    c.eq(before - after - 1, 5, "퀴즈: 함께 사라지는 행 5개");
  }
  // 모든 부모 × 모든 규칙 조합에서 NaN이 없다
  ["members:4", "members:10", "books:1", "orders:101", "employees:2"].forEach((p) => {
    const [t, v] = p.split(":");
    ["cascade", "set null", "restrict"].forEach((x) => { const rules = {}; all.filter((f) => f.ref === t).forEach((f) => (rules[f.key] = x)); const R = fkRun(t, +v, rules); c.ok(Number.isFinite(R.chained) && Number.isFinite(R.nulled), "fkRun 수"); });
  });
}

/* NULL과 3값 논리 */
{
  c.eq(one("SELECT COUNT(*) FROM members WHERE phone IS NULL"), 4, "전화 NULL 4명");
  c.eq(one("SELECT COUNT(*) FROM members WHERE phone <> '010-0000-0001'"), 7, "7행");
  c.eq(one("SELECT COUNT(*) FROM members WHERE NOT (phone <> '010-0000-0001')"), 1, "1행");
  c.has("12 − 1 − 4 = 7행", "whatif 해설"); c.has("-- 7행", "코드 주석"); c.has("-- 1행", "코드 주석"); c.has("나머지 4행", "코드 주석");
  c.eq(one("SELECT COUNT(*) FROM members WHERE email = NULL"), 0, "email = NULL 0행");
  c.eq(one("SELECT COUNT(*) FROM members WHERE NOT (email = NULL)"), 0, "NOT (email = NULL) 0행");
  c.eq(one("SELECT COUNT(*) FROM members WHERE phone IS DISTINCT FROM '010-0000-0001'"), 11, "IS DISTINCT FROM 11행");
  c.eq(q("SELECT 2 IN (1, 2, NULL), 3 IN (1, 2, NULL)").rows[0], [true, null], "IN과 NULL");
  // 퀴즈 5
  c.eq(q("SELECT 3 > 1 OR NULL = 2, 3 > 5 OR NULL = 2").rows[0], [true, null], "퀴즈 5");
  // 퀴즈 4·본문: CHECK는 UNKNOWN을 통과시킨다
  const d = DB.sample(); c.ok(DB.sql("INSERT INTO reviews VALUES (99, 1, 1, 3, '2025-07-01')", d).ok, "정상 리뷰");
  const d2 = DB.sample(); d2.tables.reviews.columns.find((x) => x.name === "rating").notNull = false;
  c.ok(DB.sql("INSERT INTO reviews VALUES (99, 1, 1, NULL, '2025-07-01')", d2).ok, "NOT NULL이 없으면 CHECK는 NULL을 통과시킨다");
  // 3값 논리 탐색기 예제: TRUE 수 = WHERE 행 수, 셋의 합 = 12
  const PRE = new Function(`return ${c.html.match(/const PRE = (\["phone[\s\S]*?\]);/)[1]}`)();
  PRE.forEach((cond) => {
    const r = q(`SELECT CASE WHEN (${cond}) THEN 'TRUE' WHEN NOT (${cond}) THEN 'FALSE' ELSE 'UNKNOWN' END FROM members`);
    const cnt = { TRUE: 0, FALSE: 0, UNKNOWN: 0 }; r.rows.forEach((x) => cnt[x[0]]++);
    c.eq(cnt.TRUE, one(`SELECT COUNT(*) FROM members WHERE ${cond}`), "TRUE = WHERE " + cond);
    c.eq(cnt.FALSE, one(`SELECT COUNT(*) FROM members WHERE NOT (${cond})`), "FALSE = WHERE NOT " + cond);
    c.eq(cnt.TRUE + cnt.FALSE + cnt.UNKNOWN, 12, "합 12");
  });
}

/* 직접 해보기: 참값 맞히기. 독립 구현(클레이니 논리를 JS로)과 비교 */
const make3vl = c.fn("make3vl", ["tvOf", "subst"]), judge3vl = c.fn("judge3vl");
{
  const K = { T: 1, U: 0.5, F: 0 }, N = (x) => (x === 1 ? "TRUE" : x === 0 ? "FALSE" : "UNKNOWN");
  const cmp = (x, y, f) => (x === null || y === null ? 0.5 : f(x, y) ? 1 : 0);
  const atomV = (a, v) => ({
    "a = b": cmp(v.a, v.b, (x, y) => x === y), "a > 1": cmp(v.a, 1, (x, y) => x > y), "b <> 2": cmp(v.b, 2, (x, y) => x !== y), "c IS NULL": v.c === null ? 1 : 0,
    "a IN (1, 2, NULL)": v.a === null ? 0.5 : v.a === 1 || v.a === 2 ? 1 : 0.5, "b NOT IN (1, NULL)": v.b === 1 ? 0 : 0.5, "a = NULL": 0.5,
    "c >= a": cmp(v.c, v.a, (x, y) => x >= y), "b IS NOT NULL": v.b === null ? 0 : 1, "c < 3": cmp(v.c, 3, (x, y) => x < y),
  })[a];
  const seen = new Set(), ans = { TRUE: 0, FALSE: 0, UNKNOWN: 0 };
  for (let seed = 1; seed <= 400; seed++) {
    const Q = make3vl(seed), v = Q.vals, x = atomV(Q.atoms[0], v), y = Q.atoms[1] ? atomV(Q.atoms[1], v) : null;
    c.ok(x !== undefined && (Q.atoms.length === 1 || y !== undefined), "아는 비교만 나온다");
    c.ok(v.a === null || v.b === null || v.c === null, "NULL이 하나 이상 있다");
    const exp = [x, 1 - x, Math.min(x, y), Math.max(x, y), 1 - Math.max(x, y)][Q.form];
    c.eq(Q.answer, N(exp), `make3vl 정답 = 클레이니 ${Q.text}`);
    c.eq(Q.atomTV, Q.atoms.map((a) => N(atomV(a, v))), "비교별 참값");
    ["TRUE", "FALSE", "UNKNOWN"].forEach((a) => { const j = judge3vl(Q, a); c.eq(j.ok, a === Q.answer, "judge3vl"); c.ok(j.why.length > 8, "이유"); });
    if (Q.atoms[1]) c.ok(Q.atoms[0] !== Q.atoms[1], "두 비교는 다르다");
    seen.add(Q.form); ans[Q.answer]++;
  }
  c.eq(seen.size, 5, "다섯 꼴이 모두 나온다");
  c.ok(ans.TRUE > 30 && ans.FALSE > 30 && ans.UNKNOWN > 30, "세 답이 고루 나온다 " + JSON.stringify(ans));
}
c.done();
