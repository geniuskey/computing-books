/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 22장 다양한 데이터 모델: 그림 22-1~22-4의 값, 본문 숫자(문서 모델의 읽기·쓰기 수, 재귀 CTE, 경로 수, 시계열 크기,
   역색인, 벡터 검색의 일의 양), 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다. */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("nosql");
const fn = (n, d) => c.fn(n, d);
const ko = (x) => x.toLocaleString("en-US");
const docStats = fn("docStats"), docCosts = fn("docCosts"), wideServe = fn("wideServe"), wideHot = fn("wideHot"), widePlan = fn("widePlan", ["wideServe"]);
const genGraph = fn("genGraph"), hopStats = fn("hopStats"), genSeries = fn("genSeries"), downsample = fn("downsample");
const tokenize = fn("tokenize"), buildIndex = fn("buildIndex", ["tokenize"]), searchIndex = fn("searchIndex", ["tokenize"]);
const genVectors = fn("genVectors"), bruteTopK = fn("bruteTopK", ["dot"]), kmeans = fn("kmeans", ["dot"]), ivfSearch = fn("ivfSearch", ["dot"]), recallAt = fn("recallAt");
const db = DB.sample();
c.has("1,200,000명", "책다락 회원 수");

/* ---- 문서 모델 ---- */
{
  const items = DB.sql("SELECT oi.book_id, b.title, oi.qty, oi.unit_price FROM order_items oi JOIN books b ON b.book_id = oi.book_id WHERE oi.order_id = 112 ORDER BY oi.book_id", db).rows;
  c.eq(items, [[1, "처음 만나는 SQL", 1, 22000], [2, "관계형 모델의 이해", 1, 28000], [11, "트랜잭션의 모든 것", 1, 35000]], "주문 112의 상품");
  const o = DB.sql("SELECT o.ordered_at, o.status, m.member_id, m.name FROM orders o JOIN members m ON m.member_id = o.member_id WHERE o.order_id = 112", db).rows[0];
  c.eq(o, ["2025-03-08", "shipped", 4, "최민준"], "주문 112");
  items.forEach((r) => c.ok(c.text.includes(`"book_id": ${r[0]}, `) && c.text.includes(`"title": "${r[1]}"`) && c.text.includes(`"unit_price": ${r[3]} }`), "JSON 예 " + r[0]));
  c.ok(c.text.includes('"ordered_at": "2025-03-08", "status": "shipped"') && c.text.includes('"member": { "id": 4, "name": "최민준" }'), "JSON 머리");
  c.has("주문 112(회원 4 최민준, 책 1·2·11 한 권씩)", "그림 설명"); c.has("관계형은 정규화된 네 테이블의 행 8개", "행 8개");
  const s112 = docStats(db, 112, 1, 1);
  c.eq(2 + 2 * s112.k, 8, "행 8개 = 2 + 2k");
  c.has("책다락 미니에서 책 1은 주문 6건에 들어 있다", "책 1 주문 수"); c.eq(s112.ob, 6, "ob");
  c.eq(docCosts(s112).emb.title.write, 7, "예측: 7개"); c.has("7개. 책 문서와 주문 문서 6개", "예측 보기");
  const pc = DB.sql("SELECT order_id, unit_price FROM order_items WHERE book_id = 1 AND unit_price <> 22000 ORDER BY order_id", db).rows;
  c.eq(pc, [[101, 20000], [105, 20000]], "책 1의 옛 가격"); c.has("주문 101·105 때 20000원이었고 지금은 22000원", "가격 변화");
  c.eq(DB.sql("SELECT COUNT(*) FROM orders", db).rows[0][0], 32, "주문 32건"); c.has("주문 32건을 모두 훑는다", "주문 32건");
  // docStats를 테이블 행을 직접 세어 확인
  const T = db.tables, OI = T.order_items.rows, OR = T.orders.rows;
  for (const oid of [112, 101, 123]) for (const b of [1, 7, 16]) for (const m of [1, 4, 11]) {
    const s = docStats(db, oid, b, m), myOrders = new Set(OR.filter((r) => r[1] === m).map((r) => r[0])), mi = OI.filter((r) => myOrders.has(r[0]));
    c.eq(s, { k: OI.filter((r) => r[0] === oid).length, ob: new Set(OI.filter((r) => r[1] === b).map((r) => r[0])).size, om: myOrders.size, im: mi.length, bm: new Set(mi.map((r) => r[1])).size, nOrders: OR.length, nItems: OI.length }, `docStats ${oid} ${b} ${m}`);
  }
  const s11 = docStats(db, 112, 16, 11), c11 = docCosts(s11);
  c.eq([c11.rel.list.read, c11.emb.list.read, c11.ref.list.read], [0, 0, 0], "회원 11은 목록 0"); c.eq(c11.emb.title.write, 1, "책 16은 쓰기 1");
  c.ok(c.html.includes("list: 20000, sales: 24, title: FREQ[tt()], rename: 50") && c.text.includes("하루 각각 20,000번·24번·50번"), "고정 작업량");
}

/* ---- 와이드 컬럼 ---- */
{
  const rows = DB.sql("SELECT member_id, order_id, ordered_at, status FROM orders WHERE member_id IN (1, 4, 12) ORDER BY member_id, ordered_at DESC", db).rows;
  rows.forEach((r) => c.ok(c.html.includes(`>주문 ${r[1]}</text>`) && c.html.includes(`>${r[2].slice(5)}</text>`), "그림 22-2 " + r[1]));
  c.eq(rows.filter((r) => r[0] === 1).slice(0, 3).map((r) => r[1]), [130, 123, 116], "회원 1의 최근 3건");
  const D = (pk, ck) => ({ pk, ck });
  const cases = [
    [D(["member_id"], ["ordered_at"]), { eq: ["member_id"], order: "ordered_at" }, "direct"],
    [D(["member_id"], []), { eq: ["member_id"], order: "ordered_at" }, "partition"],
    [D(["order_id"], []), { eq: ["member_id"], order: "ordered_at" }, "scan"],
    [D(["book_id"], ["ordered_at"]), { eq: ["book_id"], range: "ordered_at" }, "direct"],
    [D(["ordered_at", "bucket"], []), { eq: ["ordered_at"] }, "direct"],
    [D(["member_id"], ["status", "ordered_at"]), { eq: ["member_id", "status"], order: "ordered_at" }, "direct"],
    [D(["member_id"], ["ordered_at"]), { eq: ["member_id", "status"], order: "ordered_at" }, "partition"],
    [D(["member_id"], ["order_id"]), { eq: ["member_id", "order_id"] }, "direct"],
  ];
  cases.forEach(([d, q, want], i) => c.eq(wideServe(d, q).level, want, "wideServe 사례 " + i));
  // 퀴즈 3
  const qd = D(["book_id"], ["ordered_at"]);
  c.eq([wideServe(qd, { eq: ["book_id"], range: "ordered_at" }).level, wideServe(qd, { eq: ["ordered_at"] }).level, wideServe(qd, { eq: ["member_id"] }).level], ["direct", "scan", "scan"], "퀴즈 3");
  // 독립 판정: 정의대로 다시 짠 느린 구현과 모든 조합 비교
  const PKS = ["member_id", "order_id", "book_id", "ordered_at", "ordered_at,bucket", "status"], CKS = ["", "ordered_at", "order_id", "status,ordered_at"];
  const QS = [{ eq: ["member_id"], order: "ordered_at" }, { eq: ["order_id"] }, { eq: ["book_id"], range: "ordered_at" }, { eq: ["member_id", "status"], order: "ordered_at" }, { eq: ["ordered_at"] }, { eq: ["member_id", "order_id"] }, { eq: ["book_id"], order: "ordered_at" }];
  const slow = (d, q) => {
    for (const p of d.pk) if (p !== "bucket" && !q.eq.includes(p)) return "scan";
    const rest = q.eq.filter((x) => !d.pk.includes(x)), j = rest.length, r = q.range || q.order;
    const prefix = d.ck.slice(0, j);
    if (prefix.length !== j || !rest.every((x) => prefix.includes(x))) return "partition";
    if (r && d.ck[j] !== r) return "partition";
    return "direct";
  };
  let agree = 0;
  QS.forEach((q, qi) => {
    let correct = 0;
    PKS.forEach((p) => CKS.forEach((k) => { const d = D(p.split(","), k ? k.split(",") : []); if (wideServe(d, q).level === slow(d, q)) agree++; if (slow(d, q) === "direct" && !wideHot(d)) correct++; }));
    c.ok(correct >= 1, `접근 패턴 ${qi + 1}에 정답이 있다`);
  });
  c.eq(agree, QS.length * PKS.length * CKS.length, "wideServe = 느린 구현(모든 조합)");
  c.ok(wideHot(D(["ordered_at"], [])) && !wideHot(D(["ordered_at", "bucket"], [])) && wideHot(D(["status"], ["ordered_at"])), "쏠림 판정");
  c.ok(QS[4] && slow(D(["ordered_at"], []), QS[4]) === "direct" && wideHot(D(["ordered_at"], [])), "하루 주문: 날짜 하나는 쏠림");
  // 시뮬레이터: DB.sample("big")
  const big = DB.sample("big", { seed: 1 }), O = new Map(big.tables.orders.rows.map((r) => [r[0], r]));
  const R = big.tables.order_items.rows.map((it) => { const o = O.get(it[0]); return { member_id: o[1], order_id: it[0], ordered_at: o[2], status: o[3], book_id: it[1] }; });
  c.eq([big.tables.members.rows.length, big.tables.orders.rows.length], [2000, 5000], "회원 2,000명, 주문 5,000건"); c.has("회원 2,000명, 주문 5,000건", "시뮬레이터 설명");
  const most = (col) => { const m = new Map(); R.forEach((r) => m.set(r[col], (m.get(r[col]) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0]; };
  const par = { member_id: most("member_id"), order_id: R[0].order_id, book_id: most("book_id"), ordered_at: most("ordered_at"), lo: "2025-01-01", hi: "2025-03-31" };
  const SQ = [{ eq: ["member_id"], order: "ordered_at", limit: 20 }, { eq: ["order_id"] }, { eq: ["book_id"], range: "ordered_at" }, { eq: ["ordered_at"] }];
  const lv = SQ.map((q) => widePlan(R, D(["member_id"], ["ordered_at"]), q, par).level);
  c.eq(lv, ["direct", "scan", "scan", "scan"], "기본 설계는 첫 질의만 초록"); c.has("기본 설계는 첫 질의만 초록이다", "설명");
  const st = widePlan(R, D(["status"], ["ordered_at"]), SQ[0], par);
  c.ok(st.partitions === 3 && st.maxPart / R.length > 0.5, "status는 파티션 3개, 가장 큰 것이 대부분");
  c.eq(widePlan(R, D(["member_id"], []), SQ[0], par).level, "partition", "정렬 키 없음 → 파티션 통째로");
  SQ.forEach((q) => { const p = widePlan(R, D(["member_id"], ["ordered_at"]), q, par), brute = R.filter((r) => q.eq.every((x) => r[x] === par[x]) && (!q.range || (r[q.range] >= par.lo && r[q.range] <= par.hi))).length; c.eq(p.match, brute, "맞는 행"); c.ok(p.read >= Math.min(p.match, q.limit || Infinity), "읽은 행 ≥ 필요한 행"); });
}

/* ---- 그래프 ---- */
{
  const r = DB.sql("WITH RECURSIVE sub(employee_id, name, depth) AS (SELECT employee_id, name, 0 FROM employees WHERE employee_id = 2 UNION ALL SELECT e.employee_id, e.name, s.depth + 1 FROM employees e JOIN sub s ON e.manager_id = s.employee_id) SELECT * FROM sub ORDER BY depth, employee_id", db);
  c.eq(r.rows, [[2, "송지아", 0], [5, "허준서", 1], [6, "남궁미나", 1], [7, "표성민", 1], [8, "안다인", 2]], "재귀 CTE 결과");
  c.has("2 송지아 0 · 5 허준서 1 · 6 남궁미나 1 · 7 표성민 1 · 8 안다인 2 (5행)", "결과 주석");
  c.eq(r.stats.recursion, [1, 3, 1], "단계별 새 행"); c.has("단계별 새 행은 1, 3, 1개다", "본문");
  c.eq(r.stats.rowsScanned, 48, "읽은 행 48"); c.has("기본 테이블에서 읽은 행이 48개다", "48"); c.eq(12 * 4, 48, "12행 × 4번");
  // 그림 22-3
  const L = ["A", "B", "C", "D", "E", "F"], adj = [[1, 2], [3], [3], [4, 5], [], []];
  const hs = hopStats(adj, 0, 3);
  c.eq(hs.map((x) => [x.paths, x.found]), [[2, 2], [2, 1], [4, 2]], "그림 22-3 경로와 새 정점");
  c.ok(c.html.includes(">2행: B, C</text>") && c.html.includes(">2행: D×2</text>") && c.html.includes(">4행: E×2, F×2</text>") && c.html.includes(">E, F</text>"), "그림 22-3 글자");
  c.has("3단계에서는 그 둘이 각각 E와 F로 펼쳐져 4행이 된다", "캡션"); c.has("4행, 2개", "퀴즈 4");
  // hopStats를 행렬 거듭제곱과 BFS로 독립 확인
  const brute = (A, s, k) => {
    const n = A.length; let vec = new Array(n).fill(0); vec[s] = 1; const out = [];
    const dist = new Array(n).fill(-1); dist[s] = 0; const q = [s];
    while (q.length) { const v = q.shift(); A[v].forEach((u) => { if (dist[u] < 0) { dist[u] = dist[v] + 1; q.push(u); } }); }
    for (let h = 1; h <= k; h++) { const nv = new Array(n).fill(0); vec.forEach((cnt, v) => A[v].forEach((u) => { nv[u] += cnt; })); vec = nv; out.push([nv.reduce((a, b) => a + b, 0), dist.filter((d) => d === h).length, dist.filter((d) => d > 0 && d <= h).length]); }
    return out;
  };
  for (let seed = 1; seed <= 6; seed++) {
    const g = genGraph(60, 3 + seed, seed);
    g.forEach((l, v) => { if (l.includes(v) || new Set(l).size !== l.length || !l.length) c.ok(false, "genGraph 목록"); });
    c.eq(hopStats(g, 0, 5).map((x) => [x.paths, x.found, x.reach]), brute(g, 0, 5), "hopStats = 행렬 거듭제곱·BFS " + seed);
  }
  const g = genGraph(2000, 10, 1), h4 = hopStats(g, 0, 4), E = g.reduce((a, l) => a + l.length, 0);
  c.ok(Math.abs(E / 2000 - 10) < 0.5, "평균 팔로우 10");
  c.ok(h4[3].paths > 5000 && h4[3].paths < 20000, "4단계 경로 약 10,000: " + h4[3].paths);
  const tot = h4.reduce((a, x) => a + x.paths, 0); c.ok(tot > 5000 && tot < 20000, "누적 경로도 약 10,000");
  c.ok(h4[3].reach < 2000 && h4.reduce((a, x) => a + x.edges, 0) < tot, "순회 간선 < 경로");
  c.has("대략 10⁴ = 10,000개", "예측 해설");
  const t0 = Date.now(); const gb = genGraph(20000, 30, 1); hopStats(gb, 0, 6); c.ok(Date.now() - t0 < 1500, "가장 큰 설정의 계산 시간");
}

/* ---- 시계열 ---- */
{
  c.has("초당 2,500건", "피크 조회");
  c.eq(86400 * 365, 31536000, "1년 초"); c.has("하루 86,400점, 1년 31,536,000점으로 약 505 MB", "원본 크기"); c.near(31536000 * 16 / 1e6, 505, 0.5, "505 MB");
  c.eq(525600, 365 * 1440, "1분 점"); c.has("1년 525,600점으로 약 8.4 MB", "1분"); c.near(525600 * 16 / 1e6, 8.4, 0.05, "8.4 MB");
  c.eq(8760, 365 * 24, "1시간 점"); c.has("8,760점으로 약 140 kB", "1시간"); c.near(8760 * 16 / 1e3, 140, 0.5, "140 kB");
  c.eq((1800 * 20) / 60, 600, "급증 평균"); c.has("1분 평균에는 그 3분의 1인 600건만 남는다", "600");
  const v = genSeries(21600, 1);
  c.eq(v.length, 21600, "6시간"); c.has("6시간(21,600초)", "설명"); c.has("20~50초짜리 급증 세 번", "급증");
  const naive = (a, b, agg) => { const o = []; for (let s = 0; s < a.length; s += b) { const ch = a.slice(s, s + b); o.push(agg === "max" ? Math.max(...ch) : agg === "min" ? Math.min(...ch) : ch.reduce((x, y) => x + y, 0) / ch.length); } return o; };
  for (const b of [1, 10, 60, 600, 3600, 7]) for (const agg of ["avg", "max", "min"]) c.eq(downsample(v, b, agg), naive(v, b, agg), `downsample ${b} ${agg}`);
  c.eq(Math.max(...downsample(v, 3600, "max")), Math.max(...v), "최댓값은 1시간 단위에서도 남는다");
  c.ok(Math.max(...downsample(v, 600, "avg")) < 0.8 * Math.max(...v), "10분 평균은 급증을 낮춘다");
  c.eq(downsample([], 60, "avg"), [], "빈 계열");
}

/* ---- 역색인 ---- */
{
  const docs = DB.sql("SELECT book_id, title FROM books ORDER BY book_id", db).rows;
  c.eq(docs.length, 16, "제목 16개");
  const iw = buildIndex(docs, "word"), ib = buildIndex(docs, "bigram");
  const want = { 데이터: [5, 16], 분석: [5], 파이썬: [13], 파이썬으로: [5], 첫걸음: [4, 13] };
  Object.entries(want).forEach(([t, l]) => { c.eq(iw.get(t), l, "어절 " + t); c.ok(c.html.includes(`>${t}</text>`), "그림 낱말 " + t); });
  const wantB = { 파이: [5, 13], 이썬: [5, 13], 데이: [5, 16], 첫걸: [4, 13] };
  Object.entries(wantB).forEach(([t, l]) => c.eq(ib.get(t), l, "2-gram " + t));
  c.eq(searchIndex(iw, "데이터 분석", "word", "and", 16).hits.map((h) => h.id), [5], "데이터 AND 분석");
  c.has("‘데이터’는 5번과 16번, ‘분석’은 5번에 나오므로 “데이터 분석”의 교집합은 5번이다", "캡션");
  c.eq(searchIndex(iw, "파이썬", "word", "and", 16).hits.map((h) => h.id), [13], "어절 파이썬");
  c.eq(searchIndex(ib, "파이썬", "bigram", "and", 16).hits.map((h) => h.id).sort((a, b) => a - b), [5, 13], "2-gram 파이썬");
  c.has("‘파이썬’을 어절로 찾으면 13번만 나온다", "그림 글"); c.has("5번과 13번이 모두 나온다", "그림 글 2");
  const orr = searchIndex(iw, "데이터 분석", "word", "or", 16).hits;
  c.eq(orr.map((h) => h.id), [5, 16], "OR은 두 낱말이 다 든 책이 앞");
  // 무작위 질의를 낱말 집합 거르기와 비교
  const big = DB.sample("big", { seed: 1 }), bd = big.tables.books.rows.map((r) => [r[0], r[1]]);
  for (const mode of ["word", "bigram"]) {
    const idx = buildIndex(bd, mode), toks = [...idx.keys()], r = DB.rng(mode.length);
    for (let t = 0; t < 60; t++) {
      const q = [toks[r.int(toks.length)], toks[r.int(toks.length)]].join(" "), qt = tokenize(q, mode);
      for (const op of ["and", "or"]) {
        const got = searchIndex(idx, q, mode, op, bd.length).hits.map((h) => h.id).sort((a, b) => a - b);
        const exp = bd.filter(([, title]) => { const s = new Set(tokenize(title, mode)); return op === "and" ? qt.every((x) => s.has(x)) : qt.some((x) => s.has(x)); }).map((d) => d[0]).sort((a, b) => a - b);
        if (got.join() !== exp.join()) c.ok(false, `역색인 ${mode} ${op} "${q}"`);
      }
    }
  }
  c.ok(true, "역색인 = 낱말 집합 거르기(무작위 240개)");
  c.eq(searchIndex(iw, "   ", "word", "and", 16).hits, [], "빈 검색어");
  c.ok(searchIndex(buildIndex(bd, "word"), "데이터베이스", "word", "or", 1000).read < 1000, "1,000권에서 포스팅이 제목 수보다 적다");
}

/* ---- 벡터 검색 ---- */
{
  c.eq(300000 * 768, 230400000, "전수 비교 곱셈"); c.has("300,000 × 768 = 230,400,000번", "전수 비교"); c.has("약 0.23초", "0.23초");
  c.eq(1000 + 10 * 300, 4000, "IVF 비교 수"); c.has("중심 1,000개와 벡터 10 × 300 = 3,000개, 모두 4,000개", "IVF"); c.eq(300000 / 1000, 300, "무리 크기");
  c.eq((300000 * 768) / (4000 * 768), 75, "75분의 1"); c.has("일이 75분의 1로 준다", "75");
  c.eq(500 + 5 * (100000 / 500), 1500, "퀴즈 IVF"); c.near(100000 / 1500, 67, 0.5, "67분의 1");
  const data = genVectors(2000, 40, 16, 20, 1), ivf = kmeans(data.vs, 32, 8, 1);
  data.vs.forEach((v) => { if (Math.abs(Math.hypot(...v) - 1) > 1e-9) c.ok(false, "단위 벡터"); });
  c.eq(ivf.lists.reduce((a, l) => a + l.length, 0), 2000, "무리가 모든 벡터를 나눈다");
  c.ok(new Set(ivf.lists.flat()).size === 2000, "겹치지 않음");
  const truth = data.qs.map((q) => bruteTopK(data.vs, q, 10));
  // 전수 비교를 정의대로 다시 계산
  data.qs.slice(0, 5).forEach((q, i) => { const s = data.vs.map((v, j) => [v.reduce((a, x, t) => a + x * q[t], 0), j]); s.sort((a, b) => b[0] - a[0] || a[1] - b[1]); c.eq(truth[i], s.slice(0, 10).map((x) => x[1]), "bruteTopK"); });
  const ev = (np) => { let rc = 0, w = 0; data.qs.forEach((q, i) => { const r = ivfSearch(ivf, data.vs, q, 10, np); rc += recallAt(r.ids, truth[i]); w += r.work; }); return [rc / data.qs.length, w / data.qs.length]; };
  const [r1] = ev(1), [r4, w4] = ev(4), [r32, w32] = ev(32);
  c.ok(r1 > 0.45 && r1 < 0.65, "nprobe 1 재현율 절반 남짓: " + r1);
  c.ok(r4 > 0.85 && r4 < 0.95, "nprobe 4 약 90%: " + r4);
  c.has("nprobe = 1의 재현율은 절반 남짓이고, nprobe를 4로 올리면 약 90%", "예측 해설");
  c.eq([r32, w32], [1, 2032], "nprobe 32 = 전수 비교 + 중심 32");
  c.ok(w4 < 2000 / 4, "nprobe 4의 일은 전체의 일부");
  c.eq(recallAt([1, 2, 3], [3, 4, 5]), 1 / 3, "recallAt"); c.eq(recallAt([], []), 1, "빈 정답");
  const t0 = Date.now(); [1, 2, 3, 4, 6, 8, 12, 16, 24, 32].forEach((np) => ev(np)); c.ok(Date.now() - t0 < 2000, "곡선 계산 시간");
}
c.done();
