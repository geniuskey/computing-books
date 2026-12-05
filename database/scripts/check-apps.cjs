/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 23장 애플리케이션과 데이터베이스: 본문 숫자(연결 비용, 리틀의 법칙, 왕복, OFFSET, 인젝션, 멱등성, 진단, 캐시, 마이그레이션),
   장 안의 계산 함수(대기 줄·캐시 시뮬레이션은 해석해와, 페이지·N+1·인젝션은 DB.sql을 직접 돌린 결과와, 코드 리뷰 판정은 손으로 붙인 정답과) 비교한다. */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("apps");
const fn = (n, d) => c.fn(n, d);
const poolArrivals = fn("poolArrivals"), poolSim = fn("poolSim"), fetchPage = fn("fetchPage"), pageSql = fn("pageSql"), pageCost = fn("pageCost");
const loginQuery = fn("loginQuery"), idemSim = fn("idemSim"), idemExpect = fn("idemExpect"), cacheSim = fn("cacheSim"), scanRows = fn("scanRows");
const findBug = fn("findBug"), bugBank = fn("bugBank");
const db = DB.sample();
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

/* ---- 커넥션 풀 ---- */
{
  c.has("새 연결에 5 ms가 든다고 가정한다", "연결 비용 가정"); c.near((5 / 6) * 100, 83, 0.5, "83%"); c.has("요청 시간 6 ms 가운데 83%가 연결 준비다", "83%");
  c.has("초당 페이지 조회 2,500건", "피크"); c.near(2500 * 0.004, 10, 1e-9, "L = λW"); c.has("2,500 × 0.004 = 10개", "리틀");
  c.eq(20 * 50, 1000, "서버 20대 × 풀 50"); c.has("서버 20대가 각각 풀 50을 잡으면 데이터베이스에는 연결 1,000개", "연결 합");
  c.ok(c.html.includes("const base = { cpu: 2, io: 2, cores: 8, alpha: 0.003, dur: 3000, s0: 1000, s1: 1500, seed: 1 };"), "시뮬레이터 설정");
  c.has("0.3%씩 떨어진다고 가정했다", "효율 가정"); c.has("CPU 2 ms와 디스크 대기 2 ms, 모두 4 ms", "질의 시간");
  // M/M/1: λ = 100/s, 평균 5 ms → W = 1 / (μ − λ) = 10 ms
  {
    const o = { lambda: 100, cpu: 5, io: 0, cores: 1, pool: 1, alpha: 0, dur: 2000000, spike: 1, seed: 3 };
    const s = poolSim(poolArrivals(o), o);
    c.ok(Math.abs(s.resp - 10) < 0.4, "poolSim = M/M/1 (W = 10 ms): " + s.resp.toFixed(3));
  }
  // M/M/4(풀 = 코어 = 4): 얼랑 C 공식과 비교
  {
    const lam = 0.6, mu = 0.2, k = 4, a = lam / mu, rho = a / k; // 단위: 건/ms
    let sum = 0, f = 1; for (let i = 0; i < k; i++) { if (i) f *= i; sum += Math.pow(a, i) / f; }
    const top = Math.pow(a, k) / (f * k) / (1 - rho), C = top / (sum + top), Wq = C / (k * mu - lam);
    const o = { lambda: 600, cpu: 5, io: 0, cores: 4, pool: 4, alpha: 0, dur: 400000, spike: 1, seed: 5 };
    const s = poolSim(poolArrivals(o), o);
    c.ok(Math.abs(s.wait - Wq) / Wq < 0.06, `poolSim 대기 = 얼랑 C(${Wq.toFixed(3)} ms): ${s.wait.toFixed(3)}`);
    c.ok(Math.abs(s.resp - (Wq + 5)) < 0.3, "poolSim 응답 = Wq + 5 ms");
  }
  // 도착 수 = 강도 × 시간(급증 포함)
  {
    let n = 0; for (let seed = 1; seed <= 20; seed++) n += poolArrivals({ lambda: 2500, cpu: 2, io: 2, dur: 3000, s0: 1000, s1: 1500, spike: 2, seed }).length;
    c.ok(Math.abs(n / 20 - 8750) < 60, "도착 수 평균 8,750: " + n / 20);
  }
  const base = { cpu: 2, io: 2, cores: 8, alpha: 0.003, dur: 3000, s0: 1000, s1: 1500, seed: 1 };
  const run = (lambda, spike, pool) => { const o = Object.assign({}, base, { lambda, spike }); return poolSim(poolArrivals(o), Object.assign({}, o, { pool })); };
  const r24 = run(2500, 2, 24), r200 = run(2500, 2, 200);
  c.eq(Math.round(r24.resp), 33, "풀 24 평균 33 ms"); c.eq(Math.round(r200.resp), 253, "풀 200 평균 253 ms");
  c.has("풀 24일 때 약 33 ms, 풀 200일 때 약 253 ms", "예측 해설");
  const POOLS = [4, 6, 8, 10, 12, 16, 24, 32, 48, 64, 100, 200, 400];
  c.ok(c.html.includes("const POOLS = [" + POOLS.join(", ") + "];"), "풀 목록");
  const calm = POOLS.map((p) => run(2500, 1, p));
  POOLS.forEach((p, i) => { if (p >= 12) c.ok(calm[i].resp >= 4 && calm[i].resp < 5, `급증 없음, 풀 ${p}: 4 ms 남짓 (${calm[i].resp.toFixed(2)})`); });
  c.has("풀이 12 이상일 때 어디서나 평균이 4 ms 남짓이다", "설명 ①");
  c.ok(calm[2].resp > 100 && calm[2].maxQ > 100, "풀 8은 급증 없이도 줄이 자란다"); c.ok(8 / 0.004 < 2500, "풀 8의 상한 2,000건/초 < 2,500");
  const spiky = POOLS.map((p) => run(2500, 2, p).resp), best = spiky.indexOf(Math.min(...spiky));
  c.ok(best > 2 && best < POOLS.length - 3 && spiky[0] > 3 * spiky[best] && spiky[POOLS.length - 1] > 3 * spiky[best], "급증 때 U자: 가장 좋은 풀 " + POOLS[best]);
  c.ok(r200.maxUse > 150 && r24.maxUse === 24, "큰 풀은 연결을 많이 쓴다");
}

/* ---- N+1 ---- */
{
  c.eq(51 * 0.5, 25.5, "N+1 50건"); c.has("왕복 51번, 네트워크 대기만 51 × 0.5 = 25.5 ms", "25.5 ms");
  c.eq(51 * 150, 7650, "대륙 간"); c.has("51 × 150 = 7,650 ms, 7.65초", "7.65초");
  c.eq(31 * 0.5, 15.5, "퀴즈 2"); c.has("모두 31번이고 31 × 0.5 = 15.5 ms", "퀴즈 2 해설");
  const T = db.tables, mem = new Map(T.members.rows.map((r) => [r[0], r[1]]));
  const sorted = T.orders.rows.slice().sort((a, b) => (a[2] < b[2] ? 1 : a[2] > b[2] ? -1 : b[0] - a[0]));
  for (let n = 1; n <= 32; n++) {
    const want = sorted.slice(0, n).map((o) => [o[0], o[2], mem.get(o[1])]);
    const R = { n1: fetchPage(db, n, "n1"), join: fetchPage(db, n, "join"), in: fetchPage(db, n, "in") };
    const k = new Set(sorted.slice(0, n).map((o) => o[1])).size;
    Object.values(R).forEach((r) => c.eq(r.rows, want, "fetchPage 결과 " + n));
    c.eq([R.n1.trips, R.join.trips, R.in.trips], [n + 1, 1, 2], "왕복 수 " + n);
    c.eq([R.n1.rowsBack, R.join.rowsBack, R.in.rowsBack], [2 * n, n, n + k], "돌려받은 행 " + n);
  }
  const k10 = new Set(sorted.slice(0, 10).map((o) => o[1])).size;
  c.eq(k10, 9, "최근 10건의 회원 9명"); c.has("N을 10으로 두면 N+1은 11번, IN은 2번이다. 최근 주문 10건의 회원은 9명이라 IN 목록에 번호가 9개 들어간다", "N+1 설명");
}

/* ---- 페이지네이션 ---- */
{
  c.eq(pageCost(1000, 20), { offsetRead: 20000, discarded: 19980, keysetRead: 20 }, "1,000쪽"); c.has("1,000쪽은 20,000행을 읽어 19,980행을 버린다", "1,000쪽");
  c.has("OFFSET 19980", "코드"); c.eq((1000 - 1) * 20, 19980, "OFFSET 19980");
  c.eq(24000000 / 20, 1200000, "마지막 쪽"); c.eq(pageCost(1200000, 20).offsetRead, 24000000, "마지막 쪽 읽기"); c.has("마지막 쪽은 1,200,000쪽이고, 그 쪽 하나를 위해 24,000,000행을 읽는다", "마지막 쪽");
  c.eq(pageCost(100, 20).offsetRead, 2000, "예측: 100쪽"); c.eq(pageCost(100, 20).discarded, 1980, "1,980"); c.has("모두 2,000행을 읽어 1,980행을 버린다", "예측 해설");
  c.eq(pageCost(3, 5).offsetRead, 15, "그림 23-3"); c.ok(c.html.includes("읽는 행 = OFFSET + LIMIT = 15"), "그림 23-3 글자");
  for (let p = 1; p <= 50; p++) for (const z of [10, 20, 50]) { const q = pageCost(p, z); if (q.offsetRead !== p * z || q.discarded !== (p - 1) * z || q.keysetRead !== z) c.ok(false, "pageCost " + p); }
  // OFFSET 쪽들과 키셋 쪽들이 모두 전체 정렬을 빠짐없이 겹침 없이 나눈다
  const all = DB.sql("SELECT order_id, ordered_at FROM orders ORDER BY ordered_at DESC, order_id DESC", db).rows;
  for (const size of [1, 3, 5, 7]) {
    const off = [], key = [];
    for (let p = 1; off.length < all.length + size; p++) { const r = DB.sql(pageSql("offset", size, p), db).rows; if (!r.length) break; off.push(...r); }
    let cur = null;
    for (;;) { const r = DB.sql(pageSql("keyset", size, 0, cur), db).rows; if (!r.length) break; key.push(...r); cur = [r[r.length - 1][1], r[r.length - 1][0]]; }
    c.eq(off, all, "OFFSET 쪽 " + size); c.eq(key, all, "키셋 쪽 " + size);
  }
  // 시뮬레이터의 두 사건
  const p1 = DB.sql(pageSql("offset", 5, 1), db).rows;
  c.eq(p1.map((r) => r[0]), [132, 131, 130, 129, 128], "1쪽");
  const d1 = DB.cloneDB(db); DB.sql("INSERT INTO orders (order_id, member_id, ordered_at, status) VALUES (133, 2, '2025-06-30', 'paid')", d1);
  c.eq(DB.sql(pageSql("offset", 5, 2), d1).rows.map((r) => r[0]), [128, 127, 126, 125, 124], "삽입 뒤 OFFSET 2쪽: 128 중복");
  c.eq(DB.sql(pageSql("keyset", 5, 2, ["2025-06-08", 128]), d1).rows.map((r) => r[0]), [127, 126, 125, 124, 123], "삽입 뒤 키셋 2쪽");
  const d2 = DB.cloneDB(db); const r2 = DB.sql("DELETE FROM order_items WHERE order_id = 130; DELETE FROM orders WHERE order_id = 130", d2);
  c.ok(r2.ok, "주문 130 삭제");
  c.eq(DB.sql(pageSql("offset", 5, 2), d2).rows.map((r) => r[0]), [126, 125, 124, 123, 122], "삭제 뒤 OFFSET 2쪽: 127 건너뜀");
  c.eq(DB.sql(pageSql("keyset", 5, 2, ["2025-06-08", 128]), d2).rows.map((r) => r[0]), [127, 126, 125, 124, 123], "삭제 뒤 키셋 2쪽");
}

/* ---- SQL 인젝션 ---- */
{
  const go = (email, mode, d) => { const q = loginQuery(email, mode); return DB.sql(q.sql, d, { params: q.params }); };
  c.eq(go("minjun@example.com", "concat", db).rows, [[4, "최민준"]], "정상 입력"); c.has("회원 4 최민준 한 행이 나온다", "정상");
  c.eq(go("minjun@example.com", "param", db).rows, [[4, "최민준"]], "정상 입력(매개변수)");
  c.eq(go("' OR '1'='1", "concat", db).rows.length, 12, "OR 조건: 12명"); c.has("책다락 미니의 회원 12명이 모두 나온다", "12명");
  c.eq(go("' OR '1'='1", "param", db).rows.length, 0, "매개변수: 0명");
  c.eq(loginQuery("' OR '1'='1", "concat").sql, "SELECT member_id, name FROM members WHERE email = '' OR '1'='1'", "완성된 SQL"); c.has("WHERE email = '' OR '1'='1'", "완성된 SQL");
  const d = DB.cloneDB(db), before = DB.sql("SELECT COUNT(*) FROM reviews", d).rows[0][0];
  c.eq(before, 22, "리뷰 22행"); c.has("리뷰 22행이 사라진다", "22행");
  const r = go("x'; DELETE FROM reviews; --", "concat", d);
  c.ok(r.ok && r.results && r.results.length === 2, "문장 두 개"); c.eq(DB.sql("SELECT COUNT(*) FROM reviews", d).rows[0][0], 0, "리뷰가 지워짐");
  const d2 = DB.cloneDB(db), r2 = go("x'; DELETE FROM reviews; --", "param", d2);
  c.ok(r2.ok && r2.rows.length === 0 && DB.sql("SELECT COUNT(*) FROM reviews", d2).rows[0][0] === 22, "매개변수는 안전");
  // 매개변수 방식: 모든 회원 이메일은 그 회원 하나, 따옴표·세미콜론이 든 무작위 입력은 0행이고 데이터가 그대로다
  db.tables.members.rows.filter((m) => m[2] !== null).forEach((m) => c.eq(go(m[2], "param", db).rows, [[m[0], m[1]]], "이메일 " + m[2]));
  const rg = DB.rng(23), CH = "'\";-- OR=1()x@.%_\\";
  const d3 = DB.cloneDB(db);
  for (let t = 0; t < 200; t++) { let s = ""; const n = 1 + rg.int(20); for (let i = 0; i < n; i++) s += CH[rg.int(CH.length)]; const q = go(s, "param", d3); if (!q.ok || q.rows.length) c.ok(false, "매개변수 입력 " + s); }
  c.ok(DB.sameResult(DB.sql("SELECT * FROM reviews", d3), DB.sql("SELECT * FROM reviews", db)).ok, "무작위 입력 200개 뒤에도 데이터 그대로");
}

/* ---- 재시도와 멱등성 키 ---- */
{
  // idemExpect를 모든 결과 순서를 늘어놓아 확인
  const brute = (q, R) => {
    const P = [q, (1 - q) * q, (1 - q) * (1 - q)], acc = { none: 0, once: 0, dup: 0, unknown: 0 };
    const walk = (a, ex, p) => {
      for (let o = 0; o < 3; o++) {
        const ex2 = ex + (o > 0 ? 1 : 0), p2 = p * P[o];
        if (o === 2 || a === R) { const key = ex2 === 0 ? "none" : ex2 === 1 ? "once" : "dup"; acc[key] += p2; if (o !== 2) acc.unknown += p2; }
        else walk(a + 1, ex2, p2);
      }
    };
    walk(0, 0, 1);
    return acc;
  };
  for (const q of [0, 0.05, 0.1, 0.2, 0.3]) for (let R = 0; R <= 5; R++) {
    const e = idemExpect(q, R), b = brute(q, R);
    ["none", "once", "dup", "unknown"].forEach((k) => c.ok(Math.abs(e[k] - b[k]) < 1e-12, `idemExpect ${q} ${R} ${k}`));
  }
  const e = idemExpect(0.1, 3);
  c.near(e.dup * 1000, 99.6, 0.05, "기댓값 99.6건"); c.has("계산한 기댓값은 99.6건이다", "99.6");
  const s = idemSim({ n: 1000, q: 0.1, retries: 3, key: false, seed: 1, logN: 12 });
  c.ok(Math.abs(s.dup - 100) <= 15, "약 100건: " + s.dup); c.has("1,000건 중 약 100건이 두 번 이상 들어간다", "약 100건");
  c.eq(idemSim({ n: 1000, q: 0.1, retries: 3, key: true, seed: 1, logN: 0 }).dup, 0, "키가 있으면 중복 0");
  c.eq(idemSim({ n: 1000, q: 0.3, retries: 0, key: false, seed: 1, logN: 0 }).dup, 0, "재시도 0이면 중복 0");
  c.ok(idemSim({ n: 1000, q: 0.1, retries: 0, key: false, seed: 1, logN: 0 }).unknown > s.unknown * 5, "재시도 0이면 모르는 주문이 는다");
  // 시뮬레이션 평균 = 기댓값(큰 수의 법칙)
  for (const q of [0.05, 0.2]) for (const R of [1, 3]) {
    const n = 40000, sm = idemSim({ n, q, retries: R, key: false, seed: 7, logN: 0 }), ex = idemExpect(q, R);
    c.ok(Math.abs(sm.dup / n - ex.dup) < 0.01 && Math.abs(sm.unknown / n - ex.unknown) < 0.005 && Math.abs(sm.none / n - ex.none) < 0.005, `idemSim ≈ idemExpect ${q} ${R}`);
    const sk = idemSim({ n, q, retries: R, key: true, seed: 7, logN: 0 });
    c.ok(sk.dup === 0 && sk.once === n - sk.none && sk.attempts === sm.attempts, "키: 같은 시도, 중복만 사라짐");
  }
}

/* ---- 느린 쿼리 진단 ---- */
{
  const big = DB.sample("big", { seed: 1 });
  DB.sql("CREATE INDEX orders_date_idx ON orders (ordered_at)", big);
  const N = DB.sql("SELECT COUNT(*) FROM orders", big).rows[0][0];
  c.eq(N, 5000, "주문 5,000건"); c.has("책다락 큰 예제(주문 5,000건)", "5,000건");
  const O = big.tables.orders.rows;
  const r1 = scanRows(big, "orders", "member_id = 7", true), r2 = scanRows(big, "orders", "ordered_at >= DATE '2025-12-01' AND ordered_at < DATE '2026-01-01'", true);
  c.eq(r1, O.filter((r) => r[1] === 7).length, "scanRows 회원 7"); c.eq(r2, O.filter((r) => r[2] >= "2025-12-01" && r[2] < "2026-01-01").length, "scanRows 12월");
  c.eq(scanRows(big, "orders", "member_id = 7", false), N, "scanRows 전체");
  c.eq([r1, r2], [14, 211], "14행, 211행");
  const Q2 = "SELECT COUNT(*) FROM orders WHERE DATE_TRUNC('month', ordered_at) = DATE '2025-12-01'", Q2b = "SELECT COUNT(*) FROM orders WHERE ordered_at >= DATE '2025-12-01' AND ordered_at < DATE '2026-01-01'";
  c.ok(c.html.includes(`const Q2 = "${Q2}";`) && c.html.includes(`const Q2b = "${Q2b}";`), "진단 질의");
  c.ok(DB.sameResult(DB.sql(Q2, big), DB.sql(Q2b, big)).ok, "고친 질의의 결과가 같다");
  const p2 = DB.planText(DB.explain(Q2, big)), p2b = DB.planText(DB.explain(Q2b, big));
  c.ok(/Seq Scan/.test(p2) && /예상 25행, 실제 211행/.test(p2), "함수를 씌우면 Seq Scan, 예상 25행"); c.has("예상 25행과 실제 행 수가 크게 다르다", "예상 25행");
  c.ok(/Index Scan/.test(p2b), "범위 조건은 Index Scan");
  const Q1 = "SELECT order_id, ordered_at, status FROM orders WHERE member_id = 7 ORDER BY ordered_at DESC LIMIT 10";
  c.ok(/Seq Scan/.test(DB.planText(DB.explain(Q1, big))), "인덱스 전 Seq Scan");
  const b2 = DB.cloneDB(big); DB.sql("CREATE INDEX orders_member_idx ON orders (member_id)", b2);
  c.ok(/Index Scan/.test(DB.planText(DB.explain(Q1, b2))), "인덱스 뒤 Index Scan");
  const CALLS = [200000, 300, 1000000];
  c.ok(c.html.includes("const CALLS = [200000, 300, 1000000];"), "하루 호출 수");
  const tot = (rows) => rows.reduce((a, r, i) => a + r * CALLS[i], 0);
  c.eq(tot([N, N, 1]), 1002500000, "처음 하루 총량"); c.eq(tot([r1, r2, 1]), 3863300, "고친 뒤 하루 총량");
  c.eq(5000 * 200000, 1e9, "회원 질의가 압도적");
}

/* ---- 코드 리뷰 연습 ---- */
{
  const B = bugBank();
  const WANT = { n1: 5, inject: 3, race: 5, atomic: 2, cache: 1, idem: 2, offset: 3 }; // 손으로 붙인 정답(0부터 센 줄)
  c.eq(B.length, 7, "문제 7개"); c.eq(B.map((b) => b.kind).sort(), Object.keys(WANT).sort(), "문제 종류");
  B.forEach((b) => {
    c.eq(findBug(b.code), { line: WANT[b.kind], kind: b.kind }, "findBug " + b.kind);
    c.eq(findBug(b.fixed), null, "고친 코드에는 문제가 없다 " + b.kind);
    c.ok(b.why.length > 20 && b.title && b.context, "설명 " + b.kind);
  });
  // 본문의 코드 조각도 깨끗해야 한다
  const strip = (h) => h.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/&quot;/g, '"');
  const boxes = [...c.html.matchAll(/<pre class="codebox">([\s\S]*?)<\/pre>/g)].map((m) => strip(m[1]).split("\n"));
  const py = boxes.filter((l) => l.some((s) => /conn\.execute|def /.test(s)));
  c.ok(py.length >= 4, "파이썬 코드 상자");
  const flagged = py.map((l) => findBug(l));
  // 인젝션 절의 첫 상자는 일부러 위험한 예를 담는다. 나머지는 깨끗해야 한다
  const bad = py.filter((l, i) => flagged[i] && !l.some((s) => s.includes("# 위험")) && !l.some((s) => s.includes("# (1) N+1")));
  c.eq(bad.length, 0, "본문의 바른 코드 상자는 검사기를 통과한다");
  c.ok(flagged.some((f) => f && f.kind === "inject") && flagged.some((f) => f && f.kind === "n1"), "본문의 나쁜 예는 걸린다");
}

/* ---- 캐시 ---- */
{
  c.near(500 / 501, 0.998, 5e-4, "적중률 500/501"); c.has("적중률은 500 / 501, 약 99.8%", "99.8%");
  c.near(1 - Math.exp(-50 * 0.02), 0.63, 5e-3, "63%"); c.has("1 − e^(−50 × 0.02) ≈ 63%", "63%");
  const def = { R: 50, W: 12 / 60, ttl: 10000, D: 20, U: 20, dur: 60000, seed: 1 };
  c.ok(c.html.includes("const TTLS = [1, 5, 10, 30, 60], WS = [0, 3, 6, 12, 30, 60], DS = [1, 5, 20, 100, 200];") && c.html.includes('id="cache-t" min="0" max="4" value="2"') && c.html.includes('id="cache-w" min="0" max="5" value="3"') && c.html.includes('id="cache-d" min="0" max="4" value="2"'), "기본 설정");
  const st = (strat, o = {}) => { const s = cacheSim(Object.assign({}, def, o, { strat })); return s.stale / s.reads; };
  c.eq(Math.round(st("ttl") * 100), 45, "TTL만 45%"); c.has("기본 설정에서 읽기의 약 45%", "45%");
  c.eq(Math.round(st("before") * 100), 30, "커밋 전 삭제 30%"); c.has("약 30%", "30%");
  c.ok(st("after") < 0.01, "커밋 후 삭제는 거의 0");
  let races = 0; for (let seed = 1; seed <= 10; seed++) races += cacheSim(Object.assign({}, def, { D: 200, W: 1, seed, strat: "after" })).stale;
  c.ok(races > 0, "DB 읽기 200 ms·잦은 변경이면 커밋 후 삭제도 가끔 낡는다: " + races);
  // 해석해: D = 0, U = 0
  {
    const R = 50, ttl = 10000, n = 30, o = { R, W: 0, ttl, D: 0, U: 0, dur: 600000, strat: "ttl" };
    const h = mean(Array.from({ length: 4 }, (_, i) => { const s = cacheSim(Object.assign({}, o, { seed: i + 1 })); return s.hits / s.reads; }));
    c.ok(Math.abs(h - (R * 10) / (1 + R * 10)) < 0.001, "쓰기 없을 때 적중률 = R·TTL/(1 + R·TTL): " + h);
    const W = 0.2, want = (R * (10 - (1 - Math.exp(-W * 10)) / W)) / (1 + R * 10);
    const sf = mean(Array.from({ length: n }, (_, i) => { const s = cacheSim(Object.assign({}, o, { W, dur: 400000, seed: i + 1 })); return s.stale / s.reads; }));
    c.ok(Math.abs(sf - want) < 0.02, `TTL만의 낡은 읽기 비율 = 해석해 ${want.toFixed(4)}: ${sf.toFixed(4)}`);
    const sa = cacheSim(Object.assign({}, o, { W, dur: 400000, seed: 1, strat: "after" }));
    c.eq(sa.stale, 0, "D = 0이면 커밋 후 삭제에 경쟁이 없다");
  }
  // 낡은 시간 = 띠 길이의 합, 읽기 수 = 포아송 평균
  for (const strat of ["ttl", "after", "before", "set"]) {
    const s = cacheSim(Object.assign({}, def, { strat, seed: 2 }));
    const band = s.bands.reduce((a, [x, y]) => a + (y - x), 0);
    c.ok(Math.abs(band - s.staleTime) < 1e-6 * Math.max(1, s.staleTime) + 1e-6, `띠 합 = 낡은 시간 (${strat})`);
    c.ok(Math.abs(s.reads - 3000) < 200 && s.hits + s.dbReads === s.reads, "읽기 수 " + strat);
  }
}

/* ---- 스키마 변경과 백업 ---- */
{
  c.eq(1200000 / 10000, 120, "회원 채우기 120번"); c.has("회원 1,200,000명을 10,000명씩 나누면 120번", "120번");
  c.eq(48000000 / 10000, 4800, "주문 상품 4,800번"); c.has("주문 상품 48,000,000행이라면 4,800번", "4,800번");
  c.eq(500 / 1, 500, "500 GB / 1 GB/s"); c.near(500 / 60, 8, 0.5, "약 8분"); c.has("500초(약 8분)", "복원 시간");
  c.eq(1000 * 0.008, 8, "퀴즈 1"); c.eq(1 / 0.008, 125, "퀴즈 1 오답");
}
c.done();
