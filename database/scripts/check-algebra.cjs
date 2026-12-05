/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 3장 관계 대수: 본문 숫자, 그림 3-1~3-4(관계 대수 엔진으로 계산해 그린다), 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-algebra.cjs --print   그림 SVG를 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const ev = (t, d, o) => { const r = DB.ra.eval(t, d, o); if (!r.ok) throw new Error(t + ": " + r.error); return r; };
const cellText = (v) => (v === null ? "NULL" : String(v));
// 작은 표 하나를 SVG로 그린다. mark(row) → 칠할 클래스
function svgTable(x, y, title, R, o = {}) {
  const cw = o.cw || R.cols.map(() => 70), rh = o.rh || 20, W = cw.reduce((a, b) => a + b, 0);
  let s = `<text x="${x}" y="${y - 8}" class="t" style="font-size:12.5px;font-weight:700">${esc(title)}</text>`;
  s += `<rect x="${x}" y="${y}" width="${W}" height="${rh}" class="f-acc2-soft s-line"/>`;
  let cx = x;
  R.cols.forEach((c, i) => { s += `<text x="${cx + 6}" y="${y + 14}" class="t-mono t-dim" style="font-size:11px;font-weight:700">${esc(c)}</text>`; cx += cw[i]; });
  R.rows.forEach((row, j) => {
    const yy = y + rh * (j + 1), m = o.mark ? o.mark(row) : "";
    s += `<rect x="${x}" y="${yy}" width="${W}" height="${rh}" class="${m || (j % 2 ? "f-surface" : "f-elev")} s-line"/>`;
    let xx = x;
    row.forEach((v, i) => { s += `<text x="${xx + 6}" y="${yy + 14}" class="${v === null ? "t-dim" : "t"} t-mono" style="font-size:11px${v === null ? ";font-style:italic" : ""}">${esc(cellText(v))}</text>`; xx += cw[i]; });
  });
  if (!R.rows.length) s += `<text x="${x + 6}" y="${y + rh + 14}" class="t-dim" style="font-size:11px">(빈 릴레이션)</text>`;
  return { s, w: W, h: rh * (Math.max(1, R.rows.length) + 1) };
}

const FIGS = {
  // 그림 3-1: 선택과 투영
  fig1() {
    const db = DB.sample();
    const M = ev("π[member_id, name, city](members)", db), S = ev("π[member_id, name, city](σ[city = '부산'](members))", db), P = ev("π[city](members)", db);
    const busan = new Set(S.rows.map((r) => r[0]));
    const a = svgTable(20, 34, `members (${M.size}행)`, M, { cw: [80, 70, 54], mark: (r) => (busan.has(r[0]) ? "f-acc-soft" : "") });
    const b = svgTable(330, 34, `σ[city = '부산'] → ${S.size}행`, S, { cw: [80, 70, 54] });
    const c = svgTable(620, 34, `π[city] → ${P.size}행`, P, { cw: [90] });
    let s = a.s + b.s + c.s;
    s += `<path d="M232 ${34 + 10} H316" class="s-acc" stroke-width="1.6" fill="none"/><polygon points="322,${44} 312,${39} 312,${49}" class="f-acc"/>`;
    s += `<text x="274" y="${34 + 30}" text-anchor="middle" class="t-acc" style="font-size:11.5px">행 고르기</text>`;
    s += `<path d="M232 ${34 + 120} C 420 ${34 + 160}, 520 ${34 + 60}, 606 ${34 + 40}" class="s-line" stroke-width="1.4" fill="none" stroke-dasharray="4 3"/><polygon points="614,${74} 603,${71} 606,${81}" style="fill:var(--text-dim)"/>`;
    s += `<text x="620" y="${34 + P.size * 20 + 44}" class="t-dim" style="font-size:11.5px">열 고르기 · 같은 값은 하나로</text>`;
    s += `<text x="620" y="${34 + P.size * 20 + 62}" class="t-dim" style="font-size:11.5px">(12행 → ${P.size}행)</text>`;
    const H = 34 + a.h + 16;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 800 ${H}" style="min-width:600px" role="img" aria-label="회원 12명 표에서 선택으로 부산 회원 3명을 고르고, 투영으로 도시 열만 남겨 서로 다른 도시 6개를 얻는 그림">${s}</svg></div>`, M, S, P };
  },
  // 그림 3-2: 조인 가족
  fig2() {
    const db = DB.sample();
    DB.sql("CREATE TABLE rr AS SELECT member_id, name FROM members WHERE member_id >= 8", db);
    DB.sql("CREATE TABLE ss AS SELECT order_id, member_id FROM orders WHERE ordered_at >= '2025-06-01'", db);
    const R = ev("rr", db), S = ev("ss", db), J = ev("rr ⋈ ss", db), LJ = ev("rr ⟕ ss", db), SJ = ev("rr ⋉ ss", db), AJ = ev("rr ▷ ss", db);
    const pad = (r) => (r.some((v) => v === null) ? "f-warn-soft" : "");
    const T = [
      svgTable(20, 30, "R", R, { cw: [76, 62] }),
      svgTable(200, 30, "S", S, { cw: [64, 76] }),
      svgTable(380, 30, `R ⋈ S (${J.size}행)`, J, { cw: [76, 62, 64] }),
      svgTable(20, 210, `R ⟕ S (${LJ.size}행)`, LJ, { cw: [76, 62, 64], mark: pad }),
      svgTable(270, 210, `R ⋉ S (${SJ.size}행)`, SJ, { cw: [76, 62] }),
      svgTable(450, 210, `R ▷ S (${AJ.size}행)`, AJ, { cw: [76, 62] }),
    ];
    let s = T.map((t) => t.s).join("");
    s += `<text x="620" y="60" class="t-dim" style="font-size:11.5px">⋈ 짝이 있는 것만, 열은 합친다</text>`;
    s += `<text x="620" y="80" class="t-dim" style="font-size:11.5px">⟕ 짝 없는 R도 NULL로 채워 남긴다</text>`;
    s += `<text x="620" y="100" class="t-dim" style="font-size:11.5px">⋉ 짝이 있는 R, R의 열만</text>`;
    s += `<text x="620" y="120" class="t-dim" style="font-size:11.5px">▷ 짝이 없는 R, R의 열만</text>`;
    const H = 210 + Math.max(...T.slice(3).map((t) => t.h)) + 14;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 820 ${H}" style="min-width:600px" role="img" aria-label="회원 다섯 명의 R과 주문 여섯 건의 S로 계산한 자연 조인, 왼쪽 외부 조인, 세미 조인, 안티 조인의 결과">${s}</svg></div>`, R, S, J, LJ, SJ, AJ };
  },
  // 그림 3-3: 나눗셈 격자
  fig3() {
    const db = DB.sample();
    const Rp = ev("π[member_id, book_id](orders ⋈ order_items)", db), Sb = ev("π[book_id](σ[category_id = 5](books))", db);
    const books = Sb.rows.map((r) => r[0]).sort((a, b) => a - b), bset = new Set(books);
    const pairs = Rp.rows.filter((r) => bset.has(r[1])), has = new Set(pairs.map((r) => r[0] + ":" + r[1]));
    const mem = [...new Set(pairs.map((r) => r[0]))].sort((a, b) => a - b);
    const D = ev("π[member_id, book_id](orders ⋈ order_items) ÷ π[book_id](σ[category_id = 5](books))", db), win = new Set(D.rows.map((r) => r[0]));
    const x0 = 150, y0 = 50, cw = 80, rh = 28;
    let s = `<text x="${x0 + (cw * books.length) / 2}" y="20" text-anchor="middle" class="t" style="font-size:12.5px;font-weight:700">S: SQL 분류의 책</text>`;
    books.forEach((b, j) => { s += `<text x="${x0 + cw * j + cw / 2}" y="${y0 - 8}" text-anchor="middle" class="t-mono t-dim" style="font-size:12px;font-weight:700">책 ${b}</text>`; });
    mem.forEach((m, i) => {
      const y = y0 + rh * i, all = books.every((b) => has.has(m + ":" + b));
      s += `<text x="${x0 - 12}" y="${y + 19}" text-anchor="end" class="${all ? "t-acc" : "t"} t-mono" style="font-size:12px;font-weight:700">회원 ${m}</text>`;
      books.forEach((b, j) => {
        const on = has.has(m + ":" + b);
        s += `<rect x="${x0 + cw * j}" y="${y}" width="${cw}" height="${rh}" class="${on ? (all ? "f-acc-soft" : "f-acc2-soft") : "f-surface"} s-line"/>`;
        if (on) s += `<text x="${x0 + cw * j + cw / 2}" y="${y + 19}" text-anchor="middle" class="t" style="font-size:13px">✓</text>`;
      });
      s += `<text x="${x0 + cw * books.length + 14}" y="${y + 19}" class="${all ? "t-acc" : "t-dim"}" style="font-size:12px${all ? ";font-weight:700" : ""}">${all ? "모두 샀다 → 결과" : `${books.filter((b) => has.has(m + ":" + b)).length}/${books.length}권`}</text>`;
    });
    const H = y0 + rh * mem.length + 16;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 520 ${H}" style="min-width:420px;max-width:620px" role="img" aria-label="SQL 분류의 책 세 권을 칸으로, 그 책을 산 회원을 줄로 놓고 산 칸에 표시한 격자. 세 칸이 다 찬 회원이 나눗셈의 결과다">${s}</svg></div>`, books, mem, win: [...win].sort((a, b) => a - b), has };
  },
  // 그림 3-4: 같은 결과의 두 연산 트리
  fig4() {
    const db = DB.sample();
    const P = ["π[title](σ[city = '부산'](members ⋈ orders ⋈ order_items ⋈ books))", "π[title](σ[city = '부산'](members) ⋈ orders ⋈ order_items ⋈ books)"];
    const res = P.map((p) => ev(p, db, { trace: true }));
    const sum = (n) => (n.children && n.children.length ? n.size + n.children.reduce((a, c) => a + sum(c), 0) : 0);
    let s = "";
    const drawTree = (root, ox, title, total) => {
      const nodes = []; let leaf = 0, depth = 0;
      const walk = (n, d, par) => { const me = { n, d, par }; nodes.push(me); depth = Math.max(depth, d); const k = (n.children || []).map((c) => walk(c, d + 1, me)); me.x = k.length ? k.reduce((a, b) => a + b.x, 0) / k.length : leaf++; return me; };
      walk(root, 0, null);
      const bw = 82, bh = 34, X = (x) => ox + 10 + bw / 2 + x * ((380 - 20 - bw) / Math.max(1, leaf - 1)), Y = (d) => 70 + d * 52;
      let g = `<text x="${ox + 190}" y="20" text-anchor="middle" class="t" style="font-size:13px;font-weight:700">${title}</text><text x="${ox + 190}" y="38" text-anchor="middle" class="t-acc" style="font-size:12px;font-weight:700">중간 결과 합 ${total}행</text>`;
      nodes.forEach((m) => { if (m.par) g += `<line x1="${X(m.x).toFixed(1)}" y1="${Y(m.d) - bh / 2}" x2="${X(m.par.x).toFixed(1)}" y2="${Y(m.par.d) + bh / 2}" class="s-line" stroke-width="1.3"/>`; });
      nodes.forEach((m) => {
        const leafy = !(m.n.children && m.n.children.length), x = X(m.x), y = Y(m.d), sel = m.n.op === "select";
        const lab = m.n.op === "select" ? "σ city" : m.n.label;
        g += `<rect x="${(x - bw / 2).toFixed(1)}" y="${y - bh / 2}" width="${bw}" height="${bh}" rx="7" class="${sel ? "f-acc-soft s-acc" : leafy ? "f-surface s-line" : "f-elev s-line"}"/>`;
        g += `<text x="${x.toFixed(1)}" y="${y - 3}" text-anchor="middle" class="t-mono${leafy ? " t-dim" : ""}" style="font-size:11px${leafy ? "" : ";font-weight:700"}">${esc(lab)}</text>`;
        g += `<text x="${x.toFixed(1)}" y="${y + 11}" text-anchor="middle" class="${leafy ? "t-dim" : "t"}" style="font-size:10.5px">${m.n.size}행</text>`;
      });
      return { g, depth };
    };
    const sums = res.map((r) => sum(r.trace));
    const A = drawTree(res[0].trace, 0, "다 잇고 거르기", sums[0]), B = drawTree(res[1].trace, 400, "회원부터 거르기", sums[1]);
    s = A.g + B.g + `<line x1="395" y1="10" x2="395" y2="${70 + 52 * Math.max(A.depth, B.depth) + 20}" class="s-line" stroke-dasharray="3 4"/>`;
    const H = 70 + 52 * Math.max(A.depth, B.depth) + 26;
    return { s: `<div style="overflow-x:auto"><svg viewBox="0 0 780 ${H}" style="min-width:620px" role="img" aria-label="부산 회원이 산 책의 제목을 구하는 두 연산 트리. 선택을 맨 위에 둔 트리와 회원 바로 위로 내린 트리의 노드별 행 수">${s}</svg></div>`, sums, res };
  },
};
if (process.argv[2] === "--print") { ["fig1", "fig2", "fig3", "fig4"].forEach((f) => console.log(`==== ${f}\n${FIGS[f]().s}`)); process.exit(0); }

const c = check("algebra");
const F = { 1: FIGS.fig1(), 2: FIGS.fig2(), 3: FIGS.fig3(), 4: FIGS.fig4() };
Object.entries(F).forEach(([k, f]) => c.ok(c.html.includes(f.s), `그림 3-${k} SVG가 계산과 같다`));
const db = DB.sample();
const R = (t, o) => { const r = DB.ra.eval(t, db, o); c.ok(r.ok, "RA: " + t + (r.error ? " " + r.error : "")); return r; };
const one = (s, d = db) => { const r = DB.sql(s, d); c.ok(r.ok, "SQL: " + s + (r.error ? " " + r.error : "")); return r.rows[0][0]; };
const ids = (r) => r.rows.map((x) => x[0]).sort((a, b) => a - b);

/* 그림 3-1, 선택·투영 */
c.eq([F[1].M.size, F[1].S.size, F[1].P.size], [12, 3, 6], "그림 3-1: 12 → 3, 6");
c.has("부산 회원은 3명이고, 도시를 투영하면 서로 다른 도시 6개", "캡션");
c.has("12행이 아니라 서로 다른 도시 6개, 6행", "본문");
c.eq(R("π[city](members)", { bag: true }).size, 12, "백 의미 12행");
c.eq(R("π[member_id, city](members)").size, 12, "키를 포함하면 그대로");
// 선택과 투영의 교환
{ const a = R("π[name, city](σ[city = '부산'](members))"), b = R("σ[city = '부산'](π[name, city](members))"); c.ok(DB.sameResult({ ok: true, columns: a.cols, rows: a.rows, rowCount: a.size }, { ok: true, columns: b.cols, rows: b.rows, rowCount: b.size }).ok, "σ와 π 교환"); }
c.ok(!DB.ra.eval("σ[city = '부산'](π[name](members))", db).ok, "투영으로 사라진 열로 선택하면 오류");

/* 집합 연산 */
c.eq(R("π[city](members)").size, 6, "회원 도시 6"); c.eq(R("π[city](publishers)").size, 4, "출판사 도시 4");
c.eq(R("π[city](members) ∩ π[city](publishers)").size, 3, "겹치는 3"); c.eq(R("π[city](members) ∪ π[city](publishers)").size, 7, "합집합 7");
c.has("회원이 사는 도시 6곳과 출판사가 있는 도시 4곳을 합치면, 겹치는 3곳이 한 번씩만 남아 7곳", "본문");
c.eq(ids(R("π[member_id](members) − π[member_id](orders)")), [10, 11], "주문 없는 회원 {10, 11}"); c.has("{10, 11}", "본문");
c.ok(!DB.ra.eval("π[name](members) ∪ π[member_id](orders)", db).ok, "합병 불가능은 거절");
// 시뮬레이터 예제 넷: |A ∪ B| = |A − B| + |A ∩ B| + |B − A|
[["π[city](members)", "π[city](publishers)"], ["π[member_id](members)", "π[member_id](orders)"], ["π[book_id](reviews)", "π[book_id](order_items)"]].forEach(([a, b]) => {
  const U = R(`${a} ∪ ${b}`).size, I = R(`${a} ∩ ${b}`).size, D1 = R(`${a} − ${b}`).size, D2 = R(`${b} − ${a}`).size;
  c.eq(U, D1 + I + D2, "합 = 세 칸 " + a); c.eq(I, R(`${a} − (${a} − ${b})`).size, "∩ = R − (R − S)");
});
c.ok(c.html.includes('["π[name](members)", "π[member_id](orders)"]'), "합병 불가능 예제가 페이지에 있다");

/* 조인 */
c.eq(R("members × orders").size, 384, "곱 384"); c.has("회원 12명 × 주문 32건 = 384행", "본문");
c.eq(R("members ⋈ orders").size, 32, "자연 조인 32"); c.has("member_id로 이어져 32행", "본문");
c.eq(R("members ⟕ orders").size, 34, "외부 조인 34"); c.has("32 + 2 = 34행", "본문");
c.eq(R("members ⋉ orders").size, 10, "세미 조인 10"); c.has("members ⋉ orders, 10명", "본문");
c.eq(R("members ▷ orders").size, 2, "안티 조인 2"); c.has("members ▷ orders는 2명", "본문");
c.eq(R("members ⋈ publishers").size, 0, "members ⋈ publishers 0행"); c.has("결과는 0행", "본문");
c.eq(R("members ⋈[members.city = publishers.city] publishers").size, 14, "같은 도시 14쌍"); c.has("짝은 14쌍", "whatif");
c.eq(R("members ⋈ publishers").cols.filter((x) => ["name", "city"].includes(x)).length, 2, "공통 열 name, city");
c.eq(R("π[m.name, p.name](σ[m.city = p.city](ρ[m](members) × ρ[p](publishers)))").size, 14, "ρ로 쓴 같은 도시 짝");
// 정의대로: 세미 조인 = π_R(R ⋈ S), 안티 = R − 세미
c.eq(R("members ⋉ orders").size, R("π[member_id, name, email, phone, city, joined_at, grade](members ⋈ orders)").size, "⋉ = π(⋈)");
c.eq(R("members ▷ orders").size, R("members − (members ⋉ orders)").size, "▷ = R − ⋉");
// 그림 3-2와 시뮬레이터
{
  const f = F[2];
  c.eq([f.R.size, f.S.size, f.J.size, f.LJ.size, f.SJ.size, f.AJ.size], [5, 6, 2, 5, 2, 3], "그림 3-2 크기");
  c.has("자연 조인은 짝이 있는 2행, 왼쪽 외부 조인은 짝 없는 회원 3명을 NULL로 채워 5행, 세미 조인은 짝이 있는 회원 2명, 안티 조인은 짝이 없는 회원 3명", "캡션");
  const joinDB = c.fn("joinDB"), d = joinDB(), r = (t) => DB.ra.eval(t, d);
  c.eq([r("r × s").size, r("r ⋈ s").size, r("r ⋈[r.member_id < s.member_id] s").size, r("r ⟕ s").size, r("r ⟗ s").size, r("r ⋉ s").size, r("r ▷ s").size], [30, 2, 4, 5, 9, 2, 3], "조인 시뮬레이터 크기");
  c.has("곱은 5 × 6 = 30행", "해볼 것");
  c.eq(ids(r("π[member_id](s) − π[member_id](r)")), [1, 4, 5, 6], "R에 없는 회원의 주문 4, 5, 1, 6"); c.has("(4, 5, 1, 6번 회원)", "해볼 것");
  c.eq(r("r ⋉ s").size + r("r ▷ s").size, r("r").size, "세미 + 안티 = R");
}

/* 나눗셈 */
{
  c.eq(F[3].books, [1, 3, 12], "SQL 분류 책 1, 3, 12"); c.has("SQL 분류의 책은 1, 3, 12번 세 권", "본문");
  c.eq(F[3].win, [1, 4], "그림 3-3 결과 1, 4"); c.has("세 칸이 모두 찬 회원 1과 4", "캡션");
  // 독립 계산: 회원마다 산 책 집합 ⊇ {1, 3, 12}
  const d = DB.sql("SELECT DISTINCT o.member_id, i.book_id FROM orders o JOIN order_items i ON i.order_id = o.order_id", db).rows, by = {};
  d.forEach(([m, b]) => (by[m] = by[m] || new Set()).add(b));
  c.eq(Object.keys(by).map(Number).filter((m) => [1, 3, 12].every((b) => by[m].has(b))).sort((a, b) => a - b), [1, 4], "정의대로 계산한 1, 4");
  // 본문의 NOT EXISTS SQL
  const sql = c.html.match(/<pre class="codebox"><span class="k">SELECT DISTINCT<\/span> o\.member_id[\s\S]*?<\/pre>/)[0].replace(/<[^>]+>/g, "").replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/--[^\n]*/g, "");
  const sr = DB.sql(sql, db); c.ok(sr.ok, "NOT EXISTS SQL 실행 " + (sr.error || "")); c.eq(sr.rows.map((x) => x[0]), [1, 4], "NOT EXISTS 결과 1, 4");
  // toSQL로 옮긴 SQL도 같은 결과
  const ts = DB.sql(DB.ra.toSQL("π[member_id, book_id](orders ⋈ order_items) ÷ π[book_id](σ[category_id = 5](books))", db), db); c.eq(ts.rows.map((x) => x[0]).sort((a, b) => a - b), [1, 4], "toSQL 결과");
  // 단계 함수
  const divSteps = c.fn("divSteps");
  const cats = { 5: [1, 4], 10: null, 9: null, 3: null, 1: null };
  Object.keys(cats).forEach((k) => {
    const D = divSteps(+k);
    c.ok(D.steps.every((s) => s.ok), "단계 모두 계산 " + k); c.ok(D.same, "단계 결과 = R ÷ S " + k);
    c.eq(D.steps[3].size, D.steps[2].size * D.steps[1].size, "T2 = T1 × S " + k);
    c.eq(D.steps[4].size, D.steps[3].size - R(`π[member_id, book_id](orders ⋈ order_items) ∩ (π[member_id](orders ⋈ order_items) × π[book_id](σ[category_id = ${k}](books)))`).size, "T3 = T2 − R " + k);
    // 독립: 회원별 집합 포함
    const S = DB.sql(`SELECT book_id FROM books WHERE category_id = ${k}`, db).rows.map((r) => r[0]);
    c.eq(ids(D.steps[6]), Object.keys(by).map(Number).filter((m) => S.every((b) => by[m].has(b))).sort((a, b) => a - b), "결과 = 정의 " + k);
  });
  const D5 = divSteps(5); c.eq([D5.steps[2].size, D5.steps[1].size, D5.steps[3].size], [10, 3, 30], "후보 10 × 책 3 = 30"); c.has("후보 회원 10명 × 책 3권 = 30쌍", "해볼 것");
  const D1 = divSteps(1); c.eq([D1.steps[1].size, D1.steps[6].size], [0, 10], "컴퓨터(1): S 비고 결과 10명"); c.has("주문한 회원 10명 전부", "whatif");
  c.eq(one("SELECT COUNT(*) FROM books WHERE category_id = 9"), 1, "시 분류 한 권");
  c.eq(one("SELECT name FROM categories WHERE category_id = 1"), "컴퓨터", "분류 이름"); c.eq(one("SELECT name FROM categories WHERE category_id = 5"), "SQL", "분류 이름");
  c.eq(one("SELECT name FROM categories WHERE category_id = 10"), "SF", "분류 이름"); c.eq(one("SELECT name FROM categories WHERE category_id = 9"), "시", "분류 이름"); c.eq(one("SELECT name FROM categories WHERE category_id = 3"), "데이터베이스", "분류 이름");
  // 퀴즈 4
  const q = DB.createDB(); DB.sql("CREATE TABLE rr (m INTEGER, b TEXT)", q); DB.sql("INSERT INTO rr VALUES (1,'a'),(1,'b'),(2,'a'),(3,'b'),(3,'a'),(3,'c')", q); DB.sql("CREATE TABLE ss (b TEXT)", q); DB.sql("INSERT INTO ss VALUES ('a'),('b')", q);
  c.eq(ids(DB.ra.eval("rr ÷ ss", q)), [1, 3], "퀴즈 4: {1, 3}");
}

/* 연산 트리와 선택 밀어 내리기 */
{
  c.eq(F[4].sums, [165, 48], "그림 3-4 합 165, 48"); c.has("165행", "캡션"); c.has("48행", "캡션");
  const t0 = F[4].res[0].trace, t1 = F[4].res[1].trace;
  c.eq([t0.children[0].children[0].children[0].children[0].size, t0.children[0].children[0].children[0].size, t0.children[0].children[0].size, t0.children[0].size], [32, 55, 55, 14], "왼쪽 트리 32, 55, 55, 14");
  c.has("32행, 주문 상품까지 55행, 책까지 55행을 만든 뒤에야 14행으로", "본문");
  c.has("부산 회원 3명에서 시작해 주문 8건, 주문 상품 14행", "본문");
  c.eq(F[4].res[0].size, F[4].res[1].size, "결과가 같다");
  const layoutTree = c.fn("layoutTree"), interSum = c.fn("interSum"), pushPlans = c.fn("pushPlans");
  c.eq(interSum(t0), 165, "interSum = 그림"); c.eq(interSum(t1), 48, "interSum = 그림");
  const L = layoutTree(t0); c.eq([L.nodes.length, L.leaves, L.depth], [9, 4, 5], "layoutTree");
  c.ok(L.nodes.every((m) => Number.isFinite(m.x) && m.x >= 0 && m.x <= L.leaves - 1), "좌표 범위");
  const big = DB.sample("big");
  c.eq(big.tables.members.rows.length, 2000, "큰 책다락 2,000명"); c.eq(big.tables.orders.rows.length, 5000, "주문 5,000"); c.eq(big.tables.order_items.rows.length, 10071, "주문 상품 10,071");
  const PL = pushPlans();
  PL.forEach((q, qi) => [db, big].forEach((d, di) => {
    const rs = q.plans.map((p) => DB.ra.eval(p, d, { trace: true }));
    c.ok(rs.every((r) => r.ok), "계획 실행");
    rs.forEach((r) => c.ok(DB.sameResult({ ok: true, columns: r.cols, rows: r.rows, rowCount: r.size }, { ok: true, columns: rs[0].cols, rows: rs[0].rows, rowCount: rs[0].size }).ok, `세 계획 결과 같다 ${qi}/${di}`));
    const s = rs.map((r) => interSum(r.trace));
    c.ok(s[1] < s[0], `먼저 거르기가 작다 ${qi}/${di} ${s}`);
    if (qi === 0 && di === 0) c.eq(s.slice(0, 2), [165, 48], "미니");
    if (qi === 0 && di === 1) { c.eq(s.slice(0, 2), [26458, 3008], "큰 책다락"); c.near(s[0] / s[1], 8.8, 0.05, "8.8배"); }
  }));
  c.has("26,458행 대 3,008행으로 약 8.8배", "whatif"); c.has("26,458행이 3,008행으로", "핵심 정리"); c.has("165행이 48행으로", "핵심 정리");
  { const t = DB.ra.eval(PL[0].plans[1], big, { trace: true }).trace; const sel = t.children[0].children[0].children[0].children[0], j1 = t.children[0].children[0].children[0], j2 = t.children[0].children[0];
    c.eq([sel.size, j1.size, j2.size], [206, 491, 995], "부산 206, 주문 491, 주문 상품 995"); c.has("부산 회원 206명의 주문 491건과 그 주문 상품 995행", "whatif"); c.has("(5,000행, 10,071행)", "whatif"); }
  c.has("(165행 대 48행, 약 3배)", "whatif"); c.near(165 / 48, 3.4, 0.1, "약 3배");
}

/* 집합과 백, 퀴즈 */
{
  c.eq(R("π[member_id, book_id](orders ⋈ order_items)").size, 44, "집합 44"); c.eq(R("π[member_id, book_id](orders ⋈ order_items)", { bag: true }).size, 55, "백 55");
  c.eq(one("SELECT COUNT(*) FROM (SELECT DISTINCT o.member_id, i.book_id FROM orders o JOIN order_items i ON i.order_id = o.order_id) x"), 44, "SQL DISTINCT 44");
  c.has("집합 의미에서는 44쌍이지만, 백 의미에서는 주문 상품 행 수 그대로 55행", "본문");
  // 퀴즈 3: 리뷰 없는 책
  const ok3 = ["π[title](books ▷ reviews)", "π[title](books ⋈ (π[book_id](books) − π[book_id](reviews)))", "π[title](books − (books ⋉ reviews))"].map((t) => R(t));
  ok3.forEach((r) => c.eq(r.size, 2, "리뷰 없는 책 2권"));
  c.eq(ids(R("π[book_id](books ▷ reviews)")), [13, 16], "책 13, 16"); c.has("책 13, 16의 제목", "퀴즈 해설");
  c.ok(R("π[title](σ[books.book_id <> reviews.book_id](books × reviews))").size > 2, "틀린 보기는 더 많이 나온다");
  c.eq(R("π[title](books ⋈ σ[name = '다락출판'](publishers))").size, 4, "다락출판 4권");
  // 퀴즈 1: 범위(무작위 표로 확인)
  for (let seed = 1; seed <= 30; seed++) {
    const d = DB.createDB(), rg = DB.rng(seed);
    DB.sql("CREATE TABLE a (x INTEGER, y INTEGER)", d); DB.sql("CREATE TABLE b (z INTEGER, w INTEGER)", d);
    DB.sql("INSERT INTO a VALUES " + Array.from({ length: 20 }, (_, i) => `(${i}, ${rg.int(5)})`).join(","), d);
    DB.sql("INSERT INTO b VALUES " + Array.from({ length: 30 }, (_, i) => `(${i}, ${rg.int(5)})`).join(","), d);
    const X = DB.ra.eval("a × b", d).size, J = DB.ra.eval("a ⋈[y = w] b", d).size, S = DB.ra.eval("a ⋉[y = w] b", d).size;
    c.eq(X, 600, "20 × 30"); c.ok(J <= 600 && S <= 20, "범위");
  }
}

/* 직접 해보기 */
{
  const raProblems = c.fn("raProblems"), judgeRA = c.fn("judgeRA"), PB = raProblems();
  c.ok(PB.length >= 8, "문제 수");
  PB.forEach((p, i) => {
    const w = R(p.a); c.ok(w.size > 0, "목표가 비지 않는다 " + i);
    c.eq(judgeRA(p.a, p.a, db).ok, true, "정답 식은 맞다 " + i);
    c.ok(p.hint.length > 4 && p.q.length > 4, "힌트·문제");
    // 다른 문제의 정답은 (결과가 같지 않으면) 틀린다
    PB.forEach((o, k) => { if (k === i) return; const j = judgeRA(o.a, p.a, db), same = DB.sameResult({ ok: true, columns: R(o.a).cols, rows: R(o.a).rows, rowCount: R(o.a).size }, { ok: true, columns: w.cols, rows: w.rows, rowCount: w.size }).ok; c.eq(j.ok, same, `교차 판정 ${i}/${k}`); c.ok(j.why.length > 6, "이유"); });
  });
  // 다른 식이라도 결과가 같으면 맞다
  const alt = [[2, "π[member_id](members ▷ orders)"], [3, "π[name](members ⋈ π[member_id](reviews))"], [9, "π[title](books) − π[title](books ⋈ reviews)"], [4, "π[title](σ[publishers.name = '다락출판'](books ⋈[books.publisher_id = publishers.publisher_id] publishers))"], [5, "π[members.name, publishers.name](members ⋈[members.city = publishers.city] publishers)"]];
  alt.forEach(([i, t]) => c.eq(judgeRA(t, PB[i].a, db).ok, true, "다른 식도 정답 " + t));
  // 오답 메시지
  c.ok(/식을 먼저/.test(judgeRA("  ", PB[0].a, db).why), "빈 식");
  c.ok(/계산하지 못했다/.test(judgeRA("π[name](σ[city = ](members))", PB[0].a, db).why), "문법 오류");
  c.ok(/열이 2개/.test(judgeRA("π[name, city](σ[city = '부산'](members))", PB[0].a, db).why), "열 수");
  c.ok(/느슨하다/.test(judgeRA("π[name](members)", PB[0].a, db).why), "느슨");
  c.ok(/빡빡하다/.test(judgeRA("π[name](σ[city = '부산' ∧ grade = '골드'](members))", PB[0].a, db).why) || judgeRA("π[name](σ[city = '부산' ∧ grade = '골드'](members))", PB[0].a, db).ok, "빡빡");
  c.ok(/빡빡하다/.test(judgeRA("π[name](σ[member_id = 12](members))", PB[0].a, db).why), "빡빡 2");
}
// 편집기 예제가 모두 돌아간다
{
  const PRE = new Function(`return ${c.html.match(/const PRE = (\["π\[name\]\(σ\[city[\s\S]*?\]);/)[1]}`)();
  c.eq(PRE.length, 6, "편집기 예제 6");
  PRE.forEach((t) => { const r = R(t, { trace: true }); c.ok(r.size > 0, "예제 결과 " + t); c.ok(DB.ra.toSQL(t, db), "toSQL " + t); const s = DB.sql(DB.ra.toSQL(t, db), db); c.ok(s.ok, "toSQL 실행 " + t); c.eq(s.rowCount, r.size, "toSQL 결과 행 수 " + t); });
}
c.done();
