/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 13장 쿼리 실행과 조인 알고리즘: 본문 숫자, 그림 13-1~13-4, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-exec.cjs --print   그림 SVG 안쪽을 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");
const f = DB.big;
const r1 = (v) => +v.toFixed(1);

const c = check("exec");
const fn = (n, d) => c.fn(n, d);
const iterRun = fn("iterRun"), extSortRun = fn("extSortRun"), mergeTrace = fn("mergeTrace"), graceTrace = fn("graceTrace");
const joinCosts = fn("joinCosts"), pickProblem = fn("pickProblem"), judgePick = fn("judgePick", ["joinCosts"]);
const mini = DB.sample();
const BOOKS = DB.sql("SELECT book_id, title, price FROM books", mini).rows;

/* ---------------------------------------------------------------- 그림 */
const FIGS = (function () {
  const box = (x, y, w, h, cls, label, sub) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" class="${cls} s-line"/><text x="${x + w / 2}" y="${y + (sub ? h / 2 - 3 : h / 2 + 5)}" text-anchor="middle" class="t" style="font-weight:700">${label}</text>` + (sub ? `<text x="${x + w / 2}" y="${y + h / 2 + 15}" text-anchor="middle" class="t-dim t-mono" style="font-size:12px">${sub}</text>` : "");
  const vline = (x, y1, y2) => `<path d="M${x} ${y1}V${y2}" class="s-line"/>`;
  // 그림 13-1: ORDER BY가 있는 계획과 없는 계획의 next() 호출 수
  function fig1() {
    const A = iterRun(BOOKS, { minPrice: 20000, limit: 3, sort: true }), Bn = iterRun(BOOKS, { minPrice: 20000, limit: 3, sort: false });
    const cnt = (R, node) => R.events.filter((e) => e.node === node && e.call === "next").length;
    const tree = (x0, title, R, nodes) => {
      let s = `<text x="${x0 + 110}" y="22" text-anchor="middle" class="t" style="font-weight:700">${title}</text>`;
      nodes.forEach(([node, label], i) => {
        const y = 40 + i * 62;
        s += box(x0, y, 220, 44, node === "sort" ? "f-warn-soft" : "f-surface", label, `next() 응답 ${cnt(R, node)}번`);
        if (i) s += vline(x0 + 110, y - 18, y);
      });
      s += `<text x="${x0 + 110}" y="${40 + nodes.length * 62 + 8}" text-anchor="middle" class="t-acc" style="font-weight:700">스캔이 읽은 행 ${R.scanRows}개</text>`;
      return s;
    };
    const s = tree(40, "ORDER BY price LIMIT 3", A, [["limit", "Limit 3"], ["sort", "Sort price (블로킹)"], ["filter", "Filter price ≥ 20000"], ["scan", "Seq Scan books"]]) +
      tree(440, "LIMIT 3 (정렬 없음)", Bn, [["limit", "Limit 3"], ["filter", "Filter price ≥ 20000"], ["scan", "Seq Scan books"]]);
    return { s, A, Bn, cnt };
  }
  // 그림 13-2: N = 108, B = 5 외부 병합 정렬의 단계별 런
  function fig2() {
    const N = 108, B = 5, ref = DB.cost.extSort(N, B);
    let sizes = DB.range(Math.ceil(N / B), (i) => Math.min(B, N - i * B));
    const rows = [sizes];
    while (sizes.length > 1) { const nx = []; for (let i = 0; i < sizes.length; i += B - 1) nx.push(DB.sum(sizes.slice(i, i + B - 1))); sizes = nx; rows.push(sizes); }
    const x0 = 150, W = 620, gap = 2;
    let s = "";
    rows.forEach((row, p) => {
      const y = 28 + p * 58, scale = (W - gap * (row.length - 1)) / N;
      s += `<text x="10" y="${y + 18}" class="t" style="font-weight:700">${p === 0 ? "단계 0" : "단계 " + p}</text><text x="10" y="${y + 36}" class="t-dim" style="font-size:12px">런 ${row.length}개</text>`;
      let x = x0;
      row.forEach((pg) => { const w = pg * scale; s += `<rect x="${r1(x)}" y="${y}" width="${r1(w)}" height="30" rx="3" class="${p === rows.length - 1 ? "f-ok-soft" : p === 0 ? "f-surface" : "f-acc-soft"} s-line"/>`; if (row.length <= 6) s += `<text x="${r1(x + w / 2)}" y="${y + 20}" text-anchor="middle" class="t-mono" style="font-size:12px">${pg}쪽</text>`; x += w + gap; });
    });
    s += `<text x="400" y="${28 + rows.length * 58 + 6}" text-anchor="middle" class="t-acc" style="font-weight:700">${rows.length}단계 × 2 × ${N}쪽 = ${f(2 * N * rows.length)} I/O</text>`;
    return { s, rows, ref };
  }
  // 그림 13-3: 블록 중첩 루프의 버퍼 배치
  function fig3() {
    const M = 1000, N = 500, B = 102, j = DB.cost.join("bnl", { M, N, B });
    let s = `<text x="90" y="24" text-anchor="middle" class="t" style="font-weight:700">R (바깥) ${f(M)}쪽</text><text x="710" y="24" text-anchor="middle" class="t" style="font-weight:700">S (안쪽) ${f(N)}쪽</text><text x="400" y="24" text-anchor="middle" class="t" style="font-weight:700">버퍼 B = ${B}쪽</text>`;
    for (let i = 0; i < 6; i++) s += `<rect x="40" y="${40 + i * 26}" width="100" height="20" rx="3" class="${i < 2 ? "f-acc-soft" : "f-surface"} s-line"/>`;
    s += `<text x="90" y="210" text-anchor="middle" class="t-dim" style="font-size:12px">${B - 2}쪽씩 블록으로</text>`;
    for (let i = 0; i < 6; i++) s += `<rect x="660" y="${40 + i * 26}" width="100" height="20" rx="3" class="${i === 0 ? "f-acc2-soft" : "f-surface"} s-line"/>`;
    s += `<text x="710" y="210" text-anchor="middle" class="t-dim" style="font-size:12px">블록마다 처음부터 끝까지</text>`;
    s += `<rect x="250" y="40" width="300" height="96" rx="8" class="f-acc-soft s-acc"/><text x="400" y="80" text-anchor="middle" class="t" style="font-weight:700">R 블록: ${B - 2}쪽</text><text x="400" y="102" text-anchor="middle" class="t-dim" style="font-size:12px">(조인 키로 해시 테이블을 만들어 두면 비교가 빠르다)</text>`;
    s += `<rect x="250" y="148" width="140" height="34" rx="6" class="f-acc2-soft s-line"/><text x="320" y="170" text-anchor="middle" class="t" style="font-size:13px">S 입력 1쪽</text><rect x="410" y="148" width="140" height="34" rx="6" class="f-ok-soft s-line"/><text x="480" y="170" text-anchor="middle" class="t" style="font-size:13px">출력 1쪽</text>`;
    s += `<path d="M142 70H244" class="s-acc" stroke-width="2"/><path d="M658 66C600 90 420 150 394 160" class="s-line" stroke-width="1.6" fill="none"/>`;
    s += `<text x="400" y="232" text-anchor="middle" class="t-acc" style="font-weight:700">I/O = M + ⌈M/(B−2)⌉·N = ${f(M)} + ${j.blocks}·${f(N)} = ${f(j.io)}</text>`;
    return { s, j };
  }
  // 그림 13-4: 그레이스 해시 조인의 두 단계
  function fig4() {
    const M = 1000, N = 500, B = 102, j = DB.cost.join("hash", { M, N, B });
    let s = `<text x="200" y="22" text-anchor="middle" class="t" style="font-weight:700">1단계: 분할 (읽기 M + N, 쓰기 약 M + N)</text><text x="610" y="22" text-anchor="middle" class="t" style="font-weight:700">2단계: 분할 쌍마다 빌드·탐사</text>`;
    s += box(20, 50, 90, 40, "f-surface", "S " + f(N) + "쪽") + box(20, 130, 90, 40, "f-surface", "R " + f(M) + "쪽");
    s += box(150, 80, 110, 60, "f-acc-soft", "h(키) mod", (B - 1) + "개 분할");
    s += `<path d="M112 70L148 100" class="s-line"/><path d="M112 150L148 122" class="s-line"/>`;
    const parts = ["1", "2", "…", String(B - 1)];
    parts.forEach((p, i) => {
      const y = 40 + i * 36;
      s += `<rect x="300" y="${y}" width="44" height="26" rx="4" class="f-acc2-soft s-line"/><text x="322" y="${y + 18}" text-anchor="middle" class="t-mono" style="font-size:12px">S${p === "…" ? "…" : p}</text><rect x="350" y="${y}" width="44" height="26" rx="4" class="f-surface s-line"/><text x="372" y="${y + 18}" text-anchor="middle" class="t-mono" style="font-size:12px">R${p === "…" ? "…" : p}</text>`;
      s += `<path d="M262 110L298 ${y + 13}" class="s-line"/>`;
    });
    s += `<text x="347" y="196" text-anchor="middle" class="t-dim" style="font-size:12px">분할 쌍 Sᵢ, Rᵢ (디스크)</text>`;
    s += box(470, 50, 150, 52, "f-acc2-soft", "Sᵢ로 해시 테이블", "≤ B − 2쪽이어야 한다") + box(470, 128, 150, 52, "f-surface", "Rᵢ로 탐사", "한 쪽씩 읽으며") + box(660, 89, 120, 52, "f-ok-soft", "결과", "키가 같은 쌍");
    s += `<path d="M396 53L466 76" class="s-line"/><path d="M396 53L466 154" class="s-line"/><path d="M545 104V126" class="s-line"/><path d="M622 154L658 120" class="s-line"/>`;
    s += `<text x="400" y="232" text-anchor="middle" class="t-acc" style="font-weight:700">I/O = 2(M + N) + (M + N) = 3 × ${f(M + N)} = ${f(j.io)}</text>`;
    return { s, j };
  }
  return { fig1, fig2, fig3, fig4 };
})();

if (process.argv[2] === "--print") {
  ["fig1", "fig2", "fig3", "fig4"].forEach((k) => console.log(`\n==== ${k}\n${FIGS[k]().s}`));
  process.exit(0);
}

const F1 = FIGS.fig1(), F2 = FIGS.fig2(), F3 = FIGS.fig3(), F4 = FIGS.fig4();
[F1, F2, F3, F4].forEach((g, i) => c.ok(c.html.includes(g.s), `그림 13-${i + 1} SVG가 계산과 같다`));
c.has("그림 13-4.", "그림 번호");

/* ---------------------------------------------------------------- 1절: 반복자 모델 */
c.eq(BOOKS.length, 16, "미니 books 16행");
// iterRun이 내놓는 행 = DB.sql의 결과(가격 목록)
for (const mp of [20000, 30000]) for (const lim of [1, 3, 5]) {
  const q = DB.sql(`SELECT book_id, price FROM books WHERE price >= ${mp} ORDER BY price, book_id LIMIT ${lim}`, mini);
  c.eq(iterRun(BOOKS, { minPrice: mp, limit: lim, sort: true }).out.map((r) => r[0]), q.rows.map((r) => r[0]), "정렬 계획 결과 = DB.sql");
  const q2 = DB.sql(`SELECT book_id FROM books WHERE price >= ${mp}`, mini).rows.slice(0, lim).map((r) => r[0]);
  c.eq(iterRun(BOOKS, { minPrice: mp, limit: lim, sort: false }).out.map((r) => r[0]), q2, "정렬 없는 계획 = 저장 순서의 앞 행");
}
const A = F1.A, Bn = F1.Bn;
c.has(`스캔이 16행을 모두 읽어야`, "정렬 계획 스캔 행");
c.eq(A.scanRows, 16, "정렬 있으면 16행"); c.eq(Bn.scanRows, 3, "정렬 없으면 3행");
c.has(`세 행만 읽고 멈춘다`, "정렬 없으면 3행");
c.has(`price ≥ 20000을 만족하는 책은 ${DB.sql("SELECT COUNT(*) FROM books WHERE price >= 20000", mini).rows[0][0]}권`, "조건 만족 행 수");
c.eq(DB.sql("SELECT COUNT(*) FROM books WHERE price >= 30000", mini).rows[0][0], 4, "30000 이상 4권");
const B30 = iterRun(BOOKS, { minPrice: 30000, limit: 3, sort: false });
c.has(`스캔이 ${B30.scanRows}행까지`, "30000 기준 정렬 없을 때 스캔 행");
c.eq(F1.cnt(A, "scan"), 17, "스캔 next 17번(16행 + EOF)");
c.has("16행과 끝 표시(EOF) 하나", "스캔 next 17번");
// 질의 결과 그대로
const q20 = DB.sql("SELECT title, price FROM books WHERE price >= 20000 ORDER BY price LIMIT 3", mini);
c.eq(q20.rows.map((r) => r[1]), [22000, 22000, 25000], "ORDER BY price LIMIT 3의 가격");
c.has("22000, 22000, 25000", "결과 가격");

/* ---------------------------------------------------------------- 2절: 외부 병합 정렬 */
const e108 = DB.cost.extSort(108, 5);
c.eq(e108.runs, [22, 6, 2, 1], "N=108, B=5 런"); c.eq(e108.io, 864, "864 I/O");
c.has("22 → 6 → 2 → 1", "런 수"); c.has("864 I/O", "I/O");
c.eq(F2.rows.map((r) => r.length), e108.runs, "그림 13-2 런 수 = extSort");
const s1 = DB.cost.extSort(1e6, 1e4), s2 = DB.cost.extSort(1e6, 1000), s3 = DB.cost.extSort(1e6, 100), s4 = DB.cost.extSort(1e6, 1001);
c.eq([s1.passes, s2.passes, s3.passes, s4.passes], [2, 3, 4, 2], "100만 쪽 정렬 단계");
c.eq([s1.io, s2.io, s3.io], [4e6, 6e6, 8e6], "100만 쪽 정렬 I/O");
c.has("4,000,000 I/O", "B=10,000"); c.has("6,000,000 I/O", "B=1,000"); c.has("8,000,000 I/O", "B=100");
c.has("B = 1,001이면 2단계", "경계"); c.has(`런 ${s1.runs0}개`, "B=10,000 런 수");
c.near(1e6 * 8192 / 2 ** 30, 7.63, 0.01, "100만 쪽 = 7.63 GB"); c.has("약 7.6 GB", "파일 크기");
c.near(1e4 * 8192 / 2 ** 20, 78.1, 0.1, "1만 쪽 = 78 MB"); c.has("약 78 MB", "버퍼 크기");
c.near((4e6 * 8192) / 2 ** 30, 30.5, 0.05, "4백만 쪽 전송량"); c.has("약 30.5 GB", "전송량"); c.has("약 31초", "정렬 시간");
const e27 = DB.cost.extSort(27, 5);
c.eq([e27.runs, e27.passes, e27.io], [[6, 2, 1], 3, 162], "예측 27쪽 B=5"); c.has("2 × 27 × 3 = 162", "예측 정렬 I/O");
c.eq([DB.cost.extSort(20, 5).passes, DB.cost.extSort(21, 5).passes], [2, 3], "20쪽 2단계, 21쪽 3단계"); c.has("20쪽과 21쪽", "단계 경계");
// extSortRun = DB.cost.extSort, 결과는 정렬된 순열
for (let seed = 1; seed <= 80; seed++) {
  const r = DB.rng(seed), n = r.int(90), per = 1 + r.int(4), B = 3 + r.int(7), keys = DB.range(n, () => r.int(500));
  const x = extSortRun(keys, per, B), ref = DB.cost.extSort(Math.ceil(n / per), B);
  c.eq(x.runsPerPass || [], ref.runs, "extSortRun 런 수 = extSort"); c.eq(x.io, ref.io, "extSortRun I/O");
  if (n) c.eq(x.passes[x.passes.length - 1][0], DB.sorted(keys), "마지막 런 = 정렬 결과");
  x.passes.forEach((p) => { c.eq(p.flat().length, n, "단계마다 원소 수 보존"); p.forEach((run) => c.ok(run.every((v, i) => !i || run[i - 1] <= v), "런은 정렬됨")); });
}
c.eq(extSortRun([], 2, 4).io, 0, "빈 입력");

/* ---------------------------------------------------------------- 3~5절: 조인 비용(공통 예) */
const P = { M: 1000, N: 500, pR: 100, pS: 80, B: 102 };
const J = (a, o) => DB.cost.join(a, Object.assign({}, P, o || {})).io;
c.eq(J("snl"), 50001000, "snl"); c.has("50,001,000 I/O", "snl");
c.eq(J("pnl"), 501000, "pnl"); c.has("501,000 I/O", "pnl");
c.eq(J("bnl"), 6000, "bnl"); c.has("6,000 I/O", "bnl");
c.eq(DB.cost.join("bnl", { M: 500, N: 1000, B: 102 }).io, 5500, "작은 쪽 바깥"); c.has("5,500 I/O", "작은 쪽 바깥");
c.near(J("inl"), 221000, 1e-6, "inl"); c.has("221,000 I/O", "inl");
c.eq(J("smj"), 7500, "smj 기본"); c.has("7,500 I/O", "smj");
c.eq(J("smj", { refined: true }), 4500, "smj 개선"); c.eq(J("hash"), 4500, "hash"); c.has("4,500 I/O", "hash");
c.eq(DB.cost.extSort(1000, 102).io, 4000, "R 정렬 4000"); c.eq(DB.cost.extSort(500, 102).io, 2000, "S 정렬 2000");
c.has("4,000 + 2,000 + 1,000 + 500 = 7,500", "smj 식");
c.eq(J("smj", { sortedR: true, sortedS: true }), 1500, "이미 정렬"); c.has("1,500 I/O", "이미 정렬");
c.near(50001000 * 1e-4 / 60, 83.3, 0.1, "snl 시간(분)"); c.has("약 83분", "snl 시간");
c.near(501000 * 1e-4, 50.1, 1e-6, "pnl 시간"); c.has("50.1초", "pnl 시간");
c.near(6000 * 1e-4, 0.6, 1e-9, "bnl 시간"); c.has("0.6초", "bnl 시간");
c.near(4500 * 1e-4, 0.45, 1e-9, "hash 시간"); c.has("0.45초", "hash 시간");
c.near(DB.cost.join("inl", { M: 1, pR: 50 }).io, 111, 1e-9, "작은 바깥 inl"); c.eq(DB.cost.join("bnl", { M: 1, N: 500, B: 102 }).io, 501, "작은 바깥 bnl");
c.has("111 I/O", "inl 작은 바깥"); c.has("501 I/O", "bnl 작은 바깥");
c.has("100,000행", "R 행 수"); c.eq(P.M * P.pR, 100000, "R 행 수"); c.eq(P.N * P.pS, 40000, "S 행 수"); c.has("40,000행", "S 행 수");
// 해시 조인 B 경계
c.eq(DB.cost.join("hash", { M: 1000, N: 500, B: 24 }).passes, 1, "B=24 한 번 분할"); c.eq(DB.cost.join("hash", { M: 1000, N: 500, B: 23 }).passes, 2, "B=23 두 번");
c.eq(DB.cost.join("hash", { M: 1000, N: 500, B: 23 }).io, 7500, "B=23 해시 I/O"); c.has("B = 24이면", "해시 경계"); c.has("B = 23이면 두 번 분할해야 해서 7,500 I/O", "해시 경계");
c.eq(DB.cost.join("hash", { M: 1000, N: 500, B: 502 }).io, 1500, "빌드가 메모리에"); c.has("B = 502", "메모리 해시 조인");

/* ---------------------------------------------------------------- 시뮬레이터 데이터와 joinRun */
const RK = [3, 7, 1, 4, 7, 2, 9, 3, 5, 7, 10, 2, 6, 1, 4, 8], SK = [5, 2, 9, 1, 7, 3, 10, 4, 6, 8];
c.ok(c.html.includes(`const RK = [${RK.join(", ")}], SK = [${SK.join(", ")}];`), "시뮬레이터 데이터가 검사와 같다");
const brute = (R, S) => { const o = []; R.forEach((a, i) => S.forEach((b, j) => { if (a === b) o.push([i, j]); })); return o; };
const key = (ps) => ps.map((p) => p.join(",")).sort();
const truth = brute(RK, SK);
c.eq(truth.length, 16, "예제 조인 결과 16쌍"); c.has("결과는 16쌍", "예제 결과");
const run = (a, B) => DB.joinRun(a, RK, SK, { B, tuplesPerPage: 2 });
c.eq(run("snl", 4).pageReads, 88, "snl 예 88"); c.eq(run("pnl", 4).pageReads, 48, "pnl 예 48"); c.eq(run("bnl", 4).pageReads, 28, "bnl 예 28"); c.eq(run("inl", 4).pageReads, 24, "inl 예 24");
c.has("88쪽", "snl 예"); c.has("48쪽", "pnl 예"); c.has("28쪽", "bnl 예"); c.has("24쪽", "inl 예");
["snl", "pnl", "bnl", "inl", "smj", "hash"].forEach((a) => [3, 4, 5, 6].forEach((B) => c.eq(key(run(a, B).pairs), key(truth), `joinRun ${a} 결과`)));
[3, 4, 5, 6].forEach((B) => { const j = run("bnl", B); c.eq(j.pageReads, DB.cost.join("bnl", { M: 8, N: 5, B }).io, "joinRun bnl = 식"); });
// mergeTrace: 정렬한 키에서 결과 쌍 수가 무차별 대입과 같다
for (let seed = 1; seed <= 120; seed++) {
  const r = DB.rng(seed), a = DB.sorted(DB.range(r.int(14), () => r.int(8))), b = DB.sorted(DB.range(r.int(14), () => r.int(8)));
  const m = mergeTrace(a, b);
  c.eq(key(m.pairs), key(brute(a, b)), "mergeTrace = 무차별 대입");
  c.ok(m.steps.every((s) => s.i <= a.length && s.j <= b.length), "포인터 범위");
}
const MT = mergeTrace(DB.sorted(RK), DB.sorted(SK));
c.eq(MT.pairs.length, 16, "정렬 병합 예 16쌍");
// graceTrace: 결과 = 무차별 대입, 읽기·쓰기 셈
for (let seed = 1; seed <= 80; seed++) {
  const r = DB.rng(seed), R = DB.range(r.int(30), () => 1 + r.int(15)), S = DB.range(r.int(20), () => 1 + r.int(15)), B = 3 + r.int(5), per = 1 + r.int(3);
  const g = graceTrace(R, S, B, per);
  c.eq(key(g.pairs), key(brute(R, S)), "graceTrace = 무차별 대입");
  c.eq(g.writes, DB.sum(g.pagesR) + DB.sum(g.pagesS), "쓰기 = 분할 쪽 수");
  c.eq(g.reads, g.M + g.N + g.writes, "읽기 = M + N + 쓴 쪽");
  c.ok(g.writes >= g.M + g.N, "쓰기 ≥ M + N(분할마다 쪽 단위로 올림)");
  c.eq(g.overflow, g.pagesS.some((p) => p > B - 2), "넘침 판정");
}
const G4 = graceTrace(RK, SK, 4, 2);
c.eq([G4.k, G4.M, G4.N], [3, 8, 5], "해시 예 분할 3개, 8쪽, 5쪽");
c.eq(G4.io, 41, "해시 예 I/O 41"); c.eq(G4.writes, 14, "쓰기 14쪽"); c.eq(G4.pagesR.concat(G4.pagesS).filter((x) => x > 0).length, 6, "조각 6개"); c.has("읽기 13 + 14 + 쓰기 14 = 41쪽", "해시 예측 해설");
c.eq(DB.cost.join("bnl", { M: 8, N: 5, B: 7 }).blocks, 2, "B=7이면 블록 2개"); c.has("B = 7이면 R 블록이 5쪽이 되어 S를 두 번만", "B=7"); c.has("41쪽", "해시 예 I/O");
c.eq(G4.M + G4.N, 13, "M + N = 13"); c.eq(3 * 13, 39, "3(M+N) = 39"); c.has("3(M + N) = 39", "해시 예 식");

/* ---------------------------------------------------------------- 직접 해보기 */
const NAMES = ["bnl", "inl", "smj", "hash"];
let wins = { bnl: 0, inl: 0, smj: 0, hash: 0 };
for (let seed = 1; seed <= 400; seed++) {
  const pb = pickProblem(seed), cs = joinCosts(pb);
  // 독립 계산
  const ind = {
    bnl: Math.min(pb.M + Math.ceil(pb.M / (pb.B - 2)) * pb.N, pb.N + Math.ceil(pb.N / (pb.B - 2)) * pb.M),
    inl: pb.index ? pb.M + pb.pR * pb.M * 2.2 : Infinity,
    smj: pb.sorted ? pb.M + pb.N : DB.cost.join("smj", { M: pb.M, N: pb.N, B: pb.B, refined: true }).io,
    hash: DB.cost.join("hash", { M: pb.M, N: pb.N, B: pb.B }).io,
  };
  NAMES.forEach((a) => c.ok(Math.abs(cs[a] - ind[a]) <= 1e-6 * Math.max(1, ind[a]) || (cs[a] === Infinity && ind[a] === Infinity), `joinCosts ${a}`));
  const best = Math.min(...NAMES.map((a) => ind[a]));
  NAMES.forEach((a) => {
    const j = judgePick(pb, a);
    c.eq(j.ok, ind[a] <= best * 1.0005, `judgePick ${a}`);
    if (!j.ok) c.ok(j.why.length > 10, "틀린 이유");
    if (j.ok && j.best.length === 1) wins[a]++;
  });
}
NAMES.forEach((a) => c.ok(wins[a] > 10, `직접 해보기에서 ${a}가 혼자 이기는 문제가 나온다`));

/* ---------------------------------------------------------------- 퀴즈 */
c.eq(DB.cost.join("bnl", { M: 400, N: 200, B: 52 }).io, 2000, "퀴즈 R 바깥"); c.eq(DB.cost.join("bnl", { M: 200, N: 400, B: 52 }).io, 1800, "퀴즈 S 바깥");
c.has("1,800 I/O", "퀴즈 bnl");
const q2 = DB.cost.extSort(250, 4);
c.eq(q2.runs, [63, 21, 7, 3, 1], "퀴즈 정렬 런"); c.eq(q2.passes, 5, "퀴즈 정렬 5단계"); c.eq(q2.io, 2500, "퀴즈 정렬 I/O");
c.has("63 → 21 → 7 → 3 → 1", "퀴즈 런"); c.has("2,500 I/O", "퀴즈 정렬");
c.eq(DB.cost.join("smj", { M: 2000, N: 3000, sortedR: true, sortedS: true }).io, 5000, "퀴즈 정렬된 입력");
c.has("5,000 I/O", "퀴즈 정렬 병합");
c.eq(DB.cost.join("inl", { M: 3, pR: 20, probe: 3 }).io, 183, "퀴즈 inl"); c.has("183 I/O", "퀴즈 inl");
c.eq(DB.cost.join("bnl", { M: 3, N: 20000, B: 100 }).io, 20003, "퀴즈 bnl 대안"); c.has("20,003 I/O", "퀴즈 bnl 대안");

c.done();
