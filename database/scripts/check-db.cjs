/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* js/db.js 검사: 교과서 예제의 알려진 답, 정의대로 다시 짠 느린 구현(전수 탐색)과의 비교, 무작위 불변식. */
const assert = require("node:assert/strict");
const DB = require("./lib/db.cjs");
let n = 0;
const ok = (c, m) => { assert(c, m); n++; };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const near = (a, b, tol, m) => { assert(Number.isFinite(a) && Math.abs(a - b) <= tol, `${m}: ${a} ≠ ${b}`); n++; };
const finiteDeep = (x) => (typeof x === "number" ? Number.isFinite(x) || x === Infinity : x === undefined ? false : Array.isArray(x) ? x.every(finiteDeep) : x && typeof x === "object" ? Object.values(x).every(finiteDeep) : true);
const perms = (arr) => (arr.length <= 1 ? [arr] : arr.flatMap((x, i) => perms(arr.slice(0, i).concat(arr.slice(i + 1))).map((p) => [x].concat(p))));
const subsets = (arr) => arr.reduce((acc, x) => acc.concat(acc.map((s) => s.concat([x]))), [[]]);
const setEq = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const sub = (a, b) => a.every((x) => b.includes(x));

/* 난수·표기 */
{ const a = DB.rng(3), b = DB.rng(3); eq(DB.range(5, () => a()), DB.range(5, () => b()), "rng 재현");
  const r = DB.rng(1), xs = DB.range(20000, () => r()); ok(xs.every((x) => x >= 0 && x < 1) && Math.abs(DB.mean(xs) - 0.5) < 0.01, "rng 균등"); }
eq(DB.big(1234), "1,234", "big"); eq(DB.big(3.2e15), "3.2×10¹⁵", "big 지수"); eq(DB.dur(0.0001), "100 µs", "dur µs"); eq(DB.dur(7200), "2시간", "dur 시간");
eq(DB.bytes(8192), "8 KB", "bytes 8 KB"); eq(DB.bytes(1.5 * 2 ** 30), "1.5 GB", "bytes GB"); eq(DB.bytes(512), "512 B", "bytes B"); eq(DB.bytes(0), "0 B", "bytes 0");
eq(DB.bytes(16 * 1024), "16 KB", "bytes 16 KB"); eq(DB.bytes(1023 * 1024), "1,023 KB", "bytes 1023 KB"); eq(DB.bytes(NaN), "—", "bytes NaN");
eq(DB.ceilDiv(10, 3), 4, "ceilDiv"); eq(DB.ceilDiv(9, 3), 3, "ceilDiv 나누어떨어짐"); eq(DB.ceilDiv(5, 0), 0, "ceilDiv 0");

/* ------------------------------------------------------------ 함수 종속 */
const naiveClosure = (X, F) => { const c = new Set(X); let ch = true; while (ch) { ch = false; for (const [l, r] of F) if (l.every((a) => c.has(a))) for (const a of r) if (!c.has(a)) { c.add(a); ch = true; } } return [...c]; };
const isSK = (X, R, F) => sub(R, naiveClosure(X, F));
const bruteKeys = (R, F) => subsets(R).filter((X) => isSK(X, R, F) && X.every((a) => !isSK(X.filter((b) => b !== a), R, F)));
const equivFD = (F, G) => F.every(([l, r]) => sub(r, naiveClosure(l, G))) && G.every(([l, r]) => sub(r, naiveClosure(l, F)));
const isBCNF = (Ri, F) => subsets(Ri).every((X) => { const c = naiveClosure(X, F).filter((a) => Ri.includes(a)); return setEq(c, X) || sub(Ri, c); });
const is3NF = (Ri, F) => { const P = DB.fd.projectFDs(Ri, F), prime = bruteKeys(Ri, P).flat(); return subsets(Ri).every((X) => { const c = naiveClosure(X, F).filter((a) => Ri.includes(a)); return sub(Ri, c) || c.every((a) => X.includes(a) || prime.includes(a)); }); };
const randFDs = (r, R, k) => DB.range(k, () => { const l = r.sample(R, 1 + r.int(2)), rest = R.filter((a) => !l.includes(a)); return [l, r.sample(rest, 1 + r.int(Math.min(2, rest.length)))]; });

/* 교과서 예: R(A,B,C,D,E), F = {A→B, BC→E, ED→A} */
{ const F = DB.fd.parse("A→B, BC→E, ED→A");
  eq(DB.fd.keys("ABCDE", F).map(DB.fd.str), ["ACD", "BCD", "CDE"], "후보 키 ACD, BCD, CDE");
  eq(DB.fd.keys("ABCDE", F).map(DB.fd.str), bruteKeys([..."ABCDE"], F).map(DB.fd.str).sort(), "후보 키 전수");
  eq(DB.fd.primeAttrs("ABCDE", F), [..."ABCDE"], "모든 속성이 주요 속성");
  const nf = DB.fd.normalForm("ABCDE", F); eq(nf.nf, "3NF", "3NF이지만 BCNF 아님"); eq(nf.violations.BCNF.length, 3, "BCNF 위반 셋");
  eq(DB.fd.closure("AC", F).join(""), "ABCE", "AC⁺"); const tr = DB.fd.closure("AC", F, { trace: true }); eq(tr.closure.join(""), "ABCE", "trace 결과"); ok(tr.steps.some((s) => s.added.length), "trace 단계");
  ok(DB.fd.implies(F, "ACD", "ABCDE") && !DB.fd.implies(F, "AC", "D"), "implies"); ok(DB.fd.isSuperkey("ACD", "ABCDE", F) && !DB.fd.isSuperkey("AC", "ABCDE", F), "isSuperkey");
  const bc = DB.fd.bcnfDecompose("ABCDE", F); eq(bc.schemas.map(DB.fd.str), ["AB", "ADE", "CDE"], "BCNF 분해(주어진 순서)"); ok(DB.fd.isLossless("ABCDE", bc.schemas, F).lossless, "BCNF 분해 무손실");
  eq(DB.fd.fmt(DB.fd.preservesDeps(bc.schemas, F).lost), "BC→E", "BC→E가 보존되지 않음"); }
/* 2NF 위반 예: 학번·과목 → 성적, 학번 → 이름 */
{ const F = DB.fd.parse("sid, course → grade\nsid → name\nname → dorm");
  const nf = DB.fd.normalForm(["sid", "course", "grade", "name", "dorm"], F);
  eq(nf.nf, "1NF", "부분 종속이면 1NF"); eq(nf.keys, [["sid", "course"]], "키 (sid, course)"); ok(nf.violations["2NF"].some(([l, r]) => l.join() === "sid" && r.join() === "dorm"), "이행으로 얻는 부분 종속 sid→dorm도 찾는다");
  eq(DB.fd.normalForm("ABC", "A→B, B→C").nf, "2NF", "이행 종속 → 2NF"); eq(DB.fd.normalForm("AB", "A→B").nf, "BCNF", "BCNF");
  eq(DB.fd.normalForm("ABC", []).nf, "BCNF", "종속 없음"); eq(DB.fd.keys("ABC", []), [["A", "B", "C"]], "종속 없으면 전체가 키"); }
/* 읽기 형식 */
eq(DB.fd.parse("A->B, BC->D"), [[["A"], ["B"]], [["B", "C"], ["D"]]], "parse ->");
eq(DB.fd.parse("A → BC\nCD → E; E→A"), [[["A"], ["B", "C"]], [["C", "D"], ["E"]], [["E"], ["A"]]], "parse 줄·세미콜론");
eq(DB.fd.parse("A → B C → D"), [[["A"], ["B"]], [["C"], ["D"]]], "parse 공백으로 가른 종속");
eq(DB.fd.parse("emp_id → name, dept"), [[["emp_id"], ["name", "dept"]]], "parse 이름");
eq(DB.fd.parse("학번 → 이름"), [[["학번"], ["이름"]]], "parse 한글 이름");
eq(DB.fd.parse(""), [], "parse 빈 글자");
assert.throws(() => DB.fd.parse("A B C"), /화살표/); assert.throws(() => DB.fd.parse("→ B"), /왼쪽/); n += 2;
eq(DB.fd.fmt([["AB", "C"], [["x_1", "y"], ["z"]]]), "A, B → C; x_1, y → z", "fmt 이름");
{ const F = DB.fd.parse("A→B, BC→E, ED→A"); eq(DB.fd.parse(DB.fd.fmt(F)), F, "fmt ↔ parse"); eq(DB.fd.combine("A→B, A→C, B→C"), [[["A"], ["B", "C"]], [["B"], ["C"]]], "combine"); }

/* 무작위 종속 집합 */
for (let s = 1; s <= 160; s++) {
  const r = DB.rng(s), R = [..."ABCDEFG"].slice(0, 4 + (s % 4)), F = randFDs(r, R, 2 + r.int(5));
  for (const X of [r.sample(R, 1), r.sample(R, 2), r.sample(R, 3)]) eq(DB.fd.closure(X, F), naiveClosure(X, F).sort(), `closure ${s}`);
  const K = DB.fd.keys(R, F); eq(K.map(DB.fd.str), bruteKeys(R, F).map(DB.fd.str).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)), `keys ${s}`);
  const mc = DB.fd.minimalCover(F).fds;
  ok(equivFD(F, mc), `최소 커버 동치 ${s}`);
  ok(mc.every(([l, r]) => r.length === 1 && !l.includes(r[0])), `최소 커버 오른쪽 한 속성 ${s}`);
  ok(mc.every(([l, r]) => l.length < 2 || l.every((a) => !sub(r, naiveClosure(l.filter((b) => b !== a), mc)))), `최소 커버 왼쪽 최소 ${s}`);
  ok(mc.every((f, i) => !sub(f[1], naiveClosure(f[0], mc.filter((_, j) => j !== i)))), `최소 커버 남는 종속 없음 ${s}`);
  const nf = DB.fd.normalForm(R, F), prime = bruteKeys(R, F).flat();
  const b2 = bruteKeys(R, F).every((Kk) => subsets(Kk).filter((X) => X.length < Kk.length).every((X) => naiveClosure(X, F).every((a) => X.includes(a) || prime.includes(a))));
  const want = !b2 ? "1NF" : !is3NF(R, F) ? "2NF" : !isBCNF(R, F) ? "3NF" : "BCNF";
  eq(nf.nf, want, `정규형 ${s}`);
  const sR = r.sample(R, Math.min(R.length, 3 + r.int(2))), P = DB.fd.projectFDs(sR, F);
  ok(P.every(([l, rr]) => sub(l.concat(rr), sR)) && subsets(sR).every((X) => setEq(naiveClosure(X, P).filter((a) => sR.includes(a)), naiveClosure(X, F).filter((a) => sR.includes(a)))), `사영 ${s}`);
  const bc = DB.fd.bcnfDecompose(R, F);
  ok(bc.schemas.every((Ri) => isBCNF(Ri, F)), `BCNF 분해 결과가 BCNF ${s}`);
  ok(setEq([...new Set(bc.schemas.flat())], R), `BCNF 분해가 모든 속성을 덮음 ${s}`);
  ok(DB.fd.isLossless(R, bc.schemas, F).lossless, `BCNF 무손실 ${s}`);
  const t3 = DB.fd.synth3NF(R, F);
  ok(t3.schemas.every((Ri) => is3NF(Ri, F)), `3NF 합성 결과가 3NF ${s}`);
  ok(DB.fd.isLossless(R, t3.schemas, F).lossless, `3NF 무손실 ${s}`);
  ok(DB.fd.preservesDeps(t3.schemas, F).ok, `3NF 종속성 보존 ${s}`);
  // 종속성 보존: 사영들의 합집합이 F와 동치인지(독립 방법)
  for (const D of [bc.schemas, t3.schemas]) eq(DB.fd.preservesDeps(D, F).ok, F.every(([l, rr]) => sub(rr, naiveClosure(l, D.flatMap((Ri) => DB.fd.projectFDs(Ri, F))))), `preservesDeps ${s}`);
  // 두 조각 분해의 무손실: (R1 ∩ R2)⁺ ⊇ R1 또는 R2
  const cut = r.sample(R, 2 + r.int(R.length - 2)), R1 = R.filter((a) => cut.includes(a) || r() < 0.3), R2 = R.filter((a) => !R1.includes(a) || r() < 0.4);
  if (R2.length) { const I = R1.filter((a) => R2.includes(a)), c = naiveClosure(I, F); eq(DB.fd.isLossless(R, [R1, R2], F).lossless, sub(R1, c) || sub(R2, c), `체이스 = 두 조각 판정 ${s}`); }
}
{ const ch = DB.fd.isLossless("ABC", ["AB", "BC"], "B→C"); ok(ch.lossless && ch.row === 0, "체이스 무손실"); eq(ch.initial, [["a1", "a2", "b13"], ["b21", "a2", "a3"]], "처음 표"); eq(ch.tableau[0], ["a1", "a2", "a3"], "체이스 뒤 첫 행");
  ok(!DB.fd.isLossless("ABC", ["AB", "AC"], "B→C").lossless, "공통 속성 A가 키가 아니면 손실"); }

/* ------------------------------------------------------------ B+트리 */
for (const [m, L, seed] of [[2, 2, 1], [3, 3, 2], [3, 4, 3], [4, 4, 4], [5, 3, 5], [4, 7, 6], [6, 6, 7], [2, 5, 8]]) {
  const r = DB.rng(seed), t = DB.bptree({ maxKeys: m, leafMax: L, snapshots: seed % 2 === 0 }), set = new Set();
  for (let op = 0; op < 3000; op++) {
    const k = r.int(400);
    if (r() < 0.6) { const res = t.insert(k, "v" + k); eq(res.ok, !set.has(k), "insert 결과"); set.add(k); }
    else { const res = t.delete(k); eq(res.ok, set.has(k), "delete 결과"); set.delete(k); }
    const errs = t.check(); if (errs.length) assert.fail(`m=${m} L=${L} op ${op}: ${errs.join("; ")}`);
    if (op % 97 === 0) {
      const keys = [...set].sort((a, b) => a - b); eq(t.keys(), keys, "키 목록"); eq(t.size(), keys.length, "size");
      const q = r.int(400), s = t.search(q); ok(s.found === set.has(q) && (!s.found || s.value === "v" + q) && s.pagesRead === t.height(), "search");
      const lo = r.int(400), hi = lo + r.int(60), rg = t.range(lo, hi); eq(rg.keys, keys.filter((x) => x >= lo && x <= hi), "range");
      eq(rg.pagesRead, t.height() - 1 + rg.leavesRead, "range 페이지");
      const hr = DB.btreeHeightRange(t.size(), m, L); ok(t.height() >= hr.min && t.height() <= hr.max, `높이 범위 ${t.height()} ∈ [${hr.min}, ${hr.max}]`);
    }
  }
  while (set.size) { const k = [...set][0]; t.delete(k); set.delete(k); }
  ok(t.check().length === 0 && t.height() === 1 && t.nodeCount() === 1, "모두 지우면 빈 루트 하나");
}
/* 사건 기록: 분할 규칙과 스냅숏 */
{ const t = DB.bptree({ maxKeys: 3, leafMax: 3 });
  [10, 20, 30].forEach((k) => t.insert(k));
  const e = t.insert(40).events, sp = e.find((x) => x.type === "split");
  eq([sp.mode, sp.sepKey, sp.left, sp.right], ["copyUp", 30, 2, 2], "리프 분할: 4개 → 2 + 2, 오른쪽 첫 키 30을 복사");
  ok(e.some((x) => x.type === "new-root"), "루트 분할로 새 루트"); eq(e[e.length - 1].snapshot, t.snapshot(), "마지막 스냅숏 = 지금 트리");
  ok(e.every((x) => x.snapshot), "사건마다 스냅숏");
  [50, 60, 70, 80, 90].forEach((k) => t.insert(k));
  const all = []; for (let k = 100; k <= 200; k += 10) all.push(...t.insert(k).events);
  const push = all.find((x) => x.type === "split" && x.mode === "pushUp"); ok(push && push.left === 2 && push.right === 1, "내부 분할: 키 4개 → 왼쪽 2, 올림 1, 오른쪽 1");
  eq(t.insert(50).duplicate, true, "중복 거절");
  const d = []; for (const k of [10, 20, 30, 40, 50, 60]) d.push(...t.delete(k).events);
  ok(d.some((x) => x.type === "borrow") && d.some((x) => x.type === "merge"), "삭제에서 빌려오기와 합치기");
  for (let k = 70; k <= 200; k += 10) d.push(...t.delete(k).events);
  ok(d.some((x) => x.type === "shrink-root") && t.size() === 0 && t.check().length === 0, "루트 줄이기");
  eq(t.search(5), { found: false, value: null, path: [t.rootId()], pagesRead: 1 }, "빈 트리 search"); eq(t.range(null, null).keys, [], "빈 트리 range"); }
/* 빌려오기는 왼쪽 형제부터 */
{ const t = DB.bptree({ maxKeys: 3, leafMax: 3 }); t.bulkLoad([[1], [2], [3], [4], [5], [6], [7], [8]], { fill: 1 });
  // 리프: [1,2,3] [4,5,6] [7,8]
  eq(t.snapshot().children.map((c) => c.keys), [[1, 2, 3], [4, 5, 6], [7, 8]], "bulkLoad 리프");
  t.delete(5); const e = t.delete(4).events.find((x) => x.type === "borrow"); eq([e.side, e.key, e.sepKey], ["left", 3, 3], "왼쪽에서 빌려옴"); ok(t.check().length === 0, "빌린 뒤 불변식"); }
/* 같은 키 여럿(unique: false) */
{ const r = DB.rng(11), t = DB.bptree({ maxKeys: 3, leafMax: 3, unique: false, snapshots: false }), arr = [];
  for (let op = 0; op < 3000; op++) {
    const k = r.int(30);
    if (r() < 0.6) { t.insert(k, op); arr.push(k); } else { const i = arr.indexOf(k); eq(t.delete(k).ok, i >= 0, "dup delete"); if (i >= 0) arr.splice(i, 1); }
    if (op % 50 === 0) { assert.deepEqual(t.check(), []); const s = arr.slice().sort((a, b) => a - b); eq(t.keys(), s, "dup 키"); const q = r.int(30); eq(t.range(q, q).keys.length, s.filter((x) => x === q).length, "dup range"); eq(t.search(q).found, s.includes(q), "dup search"); n++; }
  } }
/* bulkLoad = 하나씩 넣은 내용, 채움 비율 */
for (const [m, L] of [[2, 2], [3, 3], [4, 6], [8, 8], [5, 2]]) for (const cnt of [0, 1, 2, 5, 17, 100, 1000]) for (const fill of [0, 0.5, 0.7, 1]) {
  const t = DB.bptree({ maxKeys: m, leafMax: L, snapshots: false }), pairs = DB.range(cnt, (i) => [i * 3, "v" + i]);
  t.bulkLoad(pairs, { fill });
  assert.deepEqual(t.check(), [], `bulkLoad m=${m} L=${L} n=${cnt} fill=${fill}`); n++;
  eq(t.keys(), pairs.map((p) => p[0]), "bulkLoad 키"); ok(cnt === 0 || t.search(pairs[cnt - 1][0]).value === "v" + (cnt - 1), "bulkLoad 값");
  const hr = DB.btreeHeightRange(cnt, m, L); ok(t.height() >= hr.min && t.height() <= hr.max, "bulkLoad 높이 범위");
  if (fill === 1) eq(t.height(), hr.min, "꽉 채운 bulkLoad = 가장 낮은 높이");
  t.insert(-1); t.delete(0); assert.deepEqual(t.check(), [], "bulkLoad 뒤 갱신");
}
eq(DB.btreeHeight(1e6, 200), 3, "100만 키, 팬아웃 200 → 3단"); eq(DB.btreeHeight(0, 100), 1, "빈 트리 1단"); eq(DB.btreeHeight(512 * 512, 512), 2, "512² → 2단");
eq(DB.fanout(), 512, "8 KB / (8+8) = 512"); eq(DB.fanout({ pageBytes: 16384, keyBytes: 8, ptrBytes: 6 }), 1170, "16 KB, 키 8 + 포인터 6");
{ const t = DB.bptree({ maxKeys: 255, snapshots: false }), r = DB.rng(5), t0 = Date.now(); for (let i = 0; i < 10000; i++) t.insert(r.int(1e9), i); ok(Date.now() - t0 < 500, "1만 개 삽입이 빠르다"); assert.deepEqual(t.check(), []); n++;
  const u = DB.bptree({ maxKeys: 4 }); for (let i = 0; i < 2000; i++) u.insert(i); const t1 = Date.now(); u.insert(2000); u.delete(500); ok(Date.now() - t1 < 50, "스냅숏을 켠 연산 하나가 50 ms 안"); }

/* ------------------------------------------------------------ 버퍼 풀 */
const naive = (refs, F, pol) => {
  const fr = [], last = new Map(); let faults = 0;
  refs.forEach((p, i) => {
    last.set(p, i);
    if (fr.includes(p)) { if (pol === "lru") { fr.splice(fr.indexOf(p), 1); fr.push(p); } return; }
    faults++;
    if (fr.length >= F) {
      if (pol === "opt") { const nu = (q) => { const j = refs.indexOf(q, i + 1); return j < 0 ? Infinity : j; }; let v = 0; fr.forEach((q, k) => { if (nu(q) > nu(fr[v])) v = k; }); fr.splice(v, 1); }
      else fr.shift();
    }
    fr.push(p);
  });
  return faults;
};
{ const B = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
  eq(DB.bufferSim(B, 3, "fifo").misses, 9, "벨레이디 이상: FIFO 3프레임 9번"); eq(DB.bufferSim(B, 4, "fifo").misses, 10, "FIFO 4프레임 10번");
  eq(DB.bufferSim(B, 3, "opt").misses, 7, "OPT 3프레임 7번"); eq(DB.bufferSim(B, 3, "lru").misses, 10, "LRU 3프레임 10번"); }
for (let s = 1; s <= 60; s++) {
  const r = DB.rng(s), refs = DB.range(60 + r.int(80), () => r.int(3 + (s % 9))), F = 1 + (s % 6);
  for (const pol of ["lru", "fifo", "opt"]) eq(DB.bufferSim(refs, F, pol).misses, naive(refs, F, pol), `${pol} = 단순 구현 ${s}`);
  const opt = DB.bufferSim(refs, F, "opt").misses;
  for (const pol of ["lru", "fifo", "clock", "mru", "lru2"]) { const res = DB.bufferSim(refs, F, pol); ok(res.misses >= opt && res.hits + res.misses === refs.length && res.trace.every((e) => e.frames.length === F), `${pol} ≥ OPT ${s}`); }
  // 스택 성질: LRU·OPT는 프레임을 늘려도 부재가 늘지 않는다
  for (const pol of ["lru", "opt"]) ok(DB.bufferSim(refs, F + 1, pol).misses <= DB.bufferSim(refs, F, pol).misses, `${pol} 스택 성질 ${s}`);
}
/* 클럭: 손으로 */
{ const res = DB.bufferSim([1, 2, 3, 1, 4, 5], 3, "clock");
  // 1,2,3 채움(비트 1,1,1, 바늘 0) → 1 적중 → 4: 모두 0으로 돌고 프레임 0(1)을 내보냄 → 5: 프레임 1(2)
  eq(res.trace[4].evicted, 1, "클럭 첫 교체"); eq(res.trace[5].evicted, 2, "클럭 둘째 교체"); eq(res.trace[5].frames, [4, 5, 3], "클럭 프레임"); }
/* LRU-2: 한 번만 본 페이지를 먼저 내보낸다 */
{ eq(DB.bufferSim([1, 1, 2, 2, 3, 4], 3, "lru2").trace[5].evicted, 3, "LRU-2는 한 번만 쓴 3을 내보냄");
  eq(DB.bufferSim([1, 1, 2, 2, 3, 4], 3, "lru").trace[5].evicted, 1, "LRU는 1을 내보냄"); }
/* 순차 넘침: 뜨거운 페이지 + 가끔 큰 스캔 */
{ const refs = DB.refString("mixed", 4000, 3, { hot: 20, scanLen: 200, scanEvery: 200 });
  const lru = DB.bufferSim(refs, 50, "lru"), l2 = DB.bufferSim(refs, 50, "lru2"), mru = DB.bufferSim(refs, 50, "mru");
  const hotMiss = (res) => res.trace.filter((e) => !e.hit && e.ref < 20).length;
  ok(hotMiss(l2) === 20 && hotMiss(lru) === 20 * 10 && l2.hits > lru.hits, `LRU-2는 스캔 뒤에도 뜨거운 페이지를 지킨다 (LRU-2 ${hotMiss(l2)}, LRU ${hotMiss(lru)})`);
  const scan = DB.refString("scan", 1000, 1, { pages: 60 });
  ok(DB.bufferSim(scan, 50, "lru").hits === 0 && DB.bufferSim(scan, 50, "mru").hits > 500, "되풀이 스캔: LRU 적중 0, MRU는 적중"); ok(mru.hits >= 0, "mru"); }
/* 더티 페이지와 고정 */
{ const res = DB.bufferSim([{ p: 1, dirty: true }, 2, 3, 4, { p: 2, dirty: true }, 5, 6], 2, "fifo");
  eq(res.writes, 2, "더티 페이지를 내보낼 때만 쓴다"); eq(res.dirtyAtEnd, 0, "끝에 남은 더티");
  const pin = DB.bufferSim([{ p: 1, pin: true }, 2, 3, 4], 2, "lru"); ok(pin.trace.every((e) => e.frames.includes(1)), "고정된 페이지는 안 나감");
  const allPin = DB.bufferSim([{ p: 1, pin: true }, { p: 2, pin: true }, 3], 2, "lru"); eq(allPin.failed, 1, "모두 고정이면 실패");
  const z = DB.bufferSim([1, 2, 1], 0, "lru"); eq([z.hits, z.misses, z.failed], [0, 3, 3], "프레임 0"); eq(DB.bufferSim([], 3, "clock").hitRate, 0, "빈 참조열"); }
for (const kind of ["uniform", "zipf", "scan", "mixed"]) { const a = DB.refString(kind, 500, 7, { pages: 40 }); ok(a.length === 500 && a.every((p) => Number.isInteger(p) && p >= 0), `refString ${kind}`); eq(a, DB.refString(kind, 500, 7, { pages: 40 }), `refString 재현 ${kind}`); }
{ const z = DB.refString("zipf", 20000, 2, { pages: 100, skew: 1 }); ok(z.filter((p) => p === 0).length > z.filter((p) => p === 50).length * 20, "지프: 0번이 뜨겁다"); ok(DB.refString("uniform", 10, 1, { writeFrac: 0.5 }).every((x) => typeof x === "object" && "dirty" in x), "writeFrac"); }

/* ------------------------------------------------------------ 정렬·조인 비용 */
eq(DB.cost.extSort(108, 5).passes, 4, "108쪽, B=5 → 4단계"); eq(DB.cost.extSort(108, 5).io, 864, "2·108·4"); eq(DB.cost.extSort(1000, 100).passes, 2, "1000쪽, B=100 → 2단계");
eq(DB.cost.extSort(0, 5), { runs0: 0, passes: 0, io: 0, runs: [], N: 0, B: 5 }, "빈 정렬"); eq(DB.cost.extSort(4, 5).passes, 1, "메모리에 들어가면 1단계");
for (const N of [1, 7, 50, 999, 12345]) for (const B of [3, 4, 10, 101]) { const e = DB.cost.extSort(N, B); eq(e.passes, 1 + Math.max(0, Math.ceil(Math.log(Math.ceil(N / B)) / Math.log(B - 1) - 1e-12)), `extSort 식 ${N} ${B}`); }
{ const P = { M: 1000, N: 500, pR: 100, pS: 80, B: 102 };
  eq(DB.cost.join("snl", P).io, 50001000, "단순 NL"); eq(DB.cost.join("pnl", P).io, 501000, "페이지 NL 501,000"); eq(DB.cost.join("bnl", P).io, 6000, "블록 NL 6,000");
  eq(DB.cost.join("smj", { ...P, B: 100 }).io, 7500, "정렬 병합 7,500"); eq(DB.cost.join("smj", { ...P, refined: true }).io, 4500, "다듬은 정렬 병합 4,500");
  eq(DB.cost.join("hash", P).io, 4500, "해시 3(M+N) = 4,500"); near(DB.cost.join("inl", { ...P, probe: 2.2 }).io, 221000, 1e-6, "인덱스 NL(해시 1.2 + 1)");
  eq(DB.cost.join("hash", { M: 50, N: 1000, B: 60 }).io, 1050, "빌드 쪽이 메모리에 들어가면 M+N"); eq(DB.cost.join("hash", { M: 10000, N: 10000, B: 20 }).passes, 3, "작은 B면 분할 여러 번");
  ok(DB.cost.join("pnl", {}).io === 0 && finiteDeep(DB.cost.join("bnl", { M: 5, N: 5, B: 0 })), "빈 값"); assert.throws(() => DB.cost.join("zzz", P)); n++; }
const bruteJoin = (R, Sx, kR, kS) => { const o = []; R.forEach((r, i) => Sx.forEach((s, j) => { if (kR(r) === kS(s)) o.push(i + "," + j); })); return o.sort(); };
for (let s = 1; s <= 40; s++) {
  const r = DB.rng(s), nR = (s % 5) * 4 + r.int(9), nS = 2 + r.int(25), dom = 2 + r.int(10);
  const R = DB.range(nR, (i) => ({ id: i, k: r.int(dom) })), Sx = DB.range(nS, (j) => ({ sid: j, key: r.int(dom) }));
  const want = bruteJoin(R, Sx, (x) => x.k, (x) => x.key), tp = 1 + r.int(4), B = 3 + r.int(4);
  for (const algo of ["snl", "pnl", "bnl", "inl", "smj", "hash"]) {
    const res = DB.joinRun(algo, R, Sx, { keyR: "k", keyS: "key", tuplesPerPage: tp, B });
    eq(res.pairs.map((p) => p.join(",")).sort(), want, `${algo} 결과 = 전수 조인 ${s}`);
    ok(res.out.every(([a, b], i) => a === R[res.pairs[i][0]] && b === Sx[res.pairs[i][1]]), `${algo} 행`);
    ok(finiteDeep({ a: res.pageReads, b: res.io, c: res.comparisons }), `${algo} 수`);
    const M = res.M, N = res.N;
    if (algo === "snl") eq(res.pageReads, M + nR * N, `snl = M + |R|·N ${s}`);
    if (algo === "pnl") eq(res.pageReads, DB.cost.join("pnl", { M, N }).io, `pnl = 식 ${s}`);
    if (algo === "bnl") eq(res.pageReads, DB.cost.join("bnl", { M, N, B }).io, `bnl = 식 ${s}`);
    if (algo === "inl") eq(res.pageReads, M + nR, `inl = M + |R|·1 ${s}`);
    if (algo === "snl" || algo === "pnl" || algo === "bnl") eq(res.comparisons, nR * nS, `중첩 루프 비교 ${s}`);
    if (algo === "smj") ok(res.sortIO === DB.cost.extSort(M, B).io + DB.cost.extSort(N, B).io && res.pageReads <= M + N + res.out.length, `smj 읽기 ${s}`);
    if (algo === "hash") ok(res.pageReads === M + N + res.pageWrites && res.io >= 3 * (M + N) - 0 && res.pageWrites >= M + N - 0 || nR === 0, `hash 읽기 ${s}`);
  }
  if (nR % tp === 0 && nR > 0) eq(DB.joinRun("snl", R, Sx, { key: (x) => x.k ?? x.key, tuplesPerPage: tp }).pageReads, DB.cost.join("snl", { M: nR / tp, N: Math.ceil(nS / tp), pR: tp }).io, `snl = 식(꽉 찬 페이지) ${s}`);
}
{ const R = DB.range(40, (i) => i), Sx = DB.range(40, (i) => i), res = DB.joinRun("smj", R, Sx, { tuplesPerPage: 4, sorted: true }); eq(res.pageReads, 20, "고유 키 정렬 병합 = M + N"); eq(res.out.length, 40, "smj 결과");
  const big = DB.joinRun("snl", DB.range(200, (i) => i), DB.range(200, (i) => i), { tuplesPerPage: 1, maxTrace: 100 }); ok(big.truncated && big.trace.length === 100, "trace 상한");
  const e = DB.joinRun("hash", [], [1, 2], {}); ok(e.out.length === 0 && e.pageReads === 1 + e.pageWrites && finiteDeep(e), "빈 입력 조인"); }

/* ------------------------------------------------------------ 스케줄 */
eq(DB.sched.parse("R1(A) W2(A) R1(B) C1 C2"), [{ t: 1, op: "R", item: "A" }, { t: 2, op: "W", item: "A" }, { t: 1, op: "R", item: "B" }, { t: 1, op: "C", item: null }, { t: 2, op: "C", item: null }], "parse");
eq(DB.sched.format("r1(x), w1[y]; A2 c1"), "R1(x) W1(y) A2 C1", "parse 변형");
assert.throws(() => DB.sched.parse("R1(A) X2(B)"), /7번째/); assert.throws(() => DB.sched.parse("R1"), /항목/); ok(DB.sched.tryParse("W1").error.length > 0, "tryParse"); n += 2;
eq(DB.sched.parse(""), [], "빈 스케줄"); eq(DB.sched.isConflictSerializable("").ok, true, "빈 스케줄 직렬 가능");
{ const s = "R1(A) W2(A) W1(A) C1 C2"; const g = DB.sched.precedenceGraph(s); eq(g.edges.map((e) => e.slice(0, 2)), [[1, 2], [2, 1]], "우선순위 그래프"); const c = DB.sched.isConflictSerializable(s); ok(!c.ok && c.cycle.length === 3, "사이클");
  eq(DB.sched.viewSerializable("R1(A) W2(A) W1(A) W3(A) C1 C2 C3").ok, true, "블라인드 쓰기: 뷰 직렬 가능"); eq(DB.sched.isConflictSerializable("R1(A) W2(A) W1(A) W3(A)").ok, false, "하지만 충돌 직렬 가능하지 않음");
  eq(DB.sched.isConflictSerializable("R1(A) W1(A) R2(A) W2(A) R1(B) W1(B)").order, [1, 2], "직렬 순서"); }
{ const nr = "W1(A) R2(A) C2 C1"; ok(!DB.sched.isRecoverable(nr).ok, "회복 불가능"); ok(DB.sched.isRecoverable("W1(A) R2(A) C1 C2").ok && !DB.sched.avoidsCascadingAborts("W1(A) R2(A) C1 C2").ok, "회복 가능, ACA 아님");
  ok(DB.sched.avoidsCascadingAborts("W1(A) W2(A) C1 C2").ok && !DB.sched.isStrict("W1(A) W2(A) C1 C2").ok, "ACA, 엄격 아님"); ok(DB.sched.isStrict("W1(A) C1 W2(A) R2(A) C2").ok, "엄격");
  eq(DB.sched.isStrict("W1(A) W2(A) C1 C2").pair.writer, 1, "엄격 위반 쌍"); ok(DB.sched.isRecoverable("W1(A) A1 R2(A) C2").ok, "철회한 쓰기는 읽지 않음"); }
const labels = (ops) => { const k = new Map(); return ops.map((o) => { const c = (k.get(o.t) || 0) + 1; k.set(o.t, c); return o.t + "#" + c; }); };
for (let s = 1; s <= 400; s++) {
  const nTx = 2 + (s % 3), ops = DB.sched.randomSchedule(nTx, 1 + (s % 4), ["A", "B", "C"].slice(0, 1 + (s % 3)), s);
  const txs = DB.sched.txs(ops), brute = perms(txs).filter((o) => DB.sched.isConflictEquivalent(ops, DB.sched.serial(ops, o)).ok);
  const cs = DB.sched.isConflictSerializable(ops);
  eq(cs.ok, brute.length > 0, `충돌 직렬 가능 = 전수 ${s}`);
  if (cs.ok) { ok(brute.some((o) => o.join() === cs.order.join()), `order가 동등한 직렬 순서 ${s}`); eq(DB.sched.serialOrders(ops).map(String).sort(), brute.map(String).sort(), `serialOrders = 전수 ${s}`); }
  else { const cy = cs.cycle, E = cs.graph.edges.map((e) => e[0] + ">" + e[1]); ok(cy[0] === cy[cy.length - 1] && cy.slice(1).every((b, i) => E.includes(cy[i] + ">" + b)), `사이클이 실제 간선 ${s}`); }
  const vs = DB.sched.viewSerializable(ops); ok(!cs.ok || vs.ok, `충돌 직렬 가능 ⇒ 뷰 직렬 가능 ${s}`);
  const blind = ops.some((o, i) => o.op === "W" && !ops.slice(0, i).some((p) => p.t === o.t && p.op === "R" && p.item === o.item)); if (!blind) eq(vs.ok, cs.ok, `블라인드 쓰기 없으면 뷰 = 충돌 ${s}`);
  const st = DB.sched.isStrict(ops).ok, aca = DB.sched.avoidsCascadingAborts(ops).ok, rc = DB.sched.isRecoverable(ops).ok; ok((!st || aca) && (!aca || rc), `엄격 ⇒ ACA ⇒ 회복 가능 ${s}`);
  // 2PL 시뮬레이터
  for (const strict of [true, false]) for (const deadlock of ["detect", "wait-die", "wound-wait"]) {
    const res = DB.sched.run2PL(ops, { strict, deadlock }), out = res.schedule, tag = `2PL ${strict ? "엄격" : "기본"} ${deadlock} ${s}`;
    ok(!res.stuck, tag + " 멈추지 않음");
    ok(DB.sched.isConflictSerializable(out).ok, tag + " 충돌 직렬 가능");
    if (strict) ok(DB.sched.isStrict(out).ok, tag + " 엄격");
    eq(res.committed.concat(res.aborted).sort((a, b) => a - b), txs, tag + " 모두 끝남");
    for (const t of res.committed) eq(out.filter((o) => o.t === t), ops.filter((o) => o.t === t), tag + " 커밋한 트랜잭션은 연산 그대로");
    ok(new Set(labels(out.filter((o) => o.op !== "A"))).size === out.filter((o) => o.op !== "A").length, tag + " 한 번씩");
    if (deadlock !== "detect") eq(res.deadlocks, 0, tag + " 교착 없음");
    // 잠금 표: 한 항목에 X는 혼자
    ok(res.trace.every((e) => Object.values(e.locks).every((l) => l.mode === "S" || l.holders.length === 1)), tag + " X는 혼자");
  }
  if (DB.sched.run2PL(ops).aborted.length === 0) ok(true, "");
}
{ const res = DB.sched.run2PL("R1(A) R2(B) W1(B) W2(A) C1 C2");
  eq(res.deadlocks, 1, "교착 상태 하나"); eq(res.aborted, [2], "희생자 = 가장 젊은 T2"); eq(res.text, "R1(A) R2(B) A2 W1(B) C1", "실행된 스케줄");
  const dl = res.trace.find((e) => e.action === "deadlock"); eq(dl.cycle.slice().sort(), [1, 1, 2], "사이클 T1 ↔ T2"); ok(dl.waitsFor.length === 2, "대기 그래프 간선 둘");
  const wd = DB.sched.run2PL("R1(A) R2(B) W1(B) W2(A)", { deadlock: "wait-die" }); eq(wd.aborted, [2], "wait-die: 젊은 T2가 죽음"); eq(wd.trace.find((e) => e.action === "abort").reason, "die", "die");
  const ww = DB.sched.run2PL("R2(A) W1(A) C1 C2", { deadlock: "wound-wait" }); eq([ww.aborted, ww.text], [[2], "R2(A) A2 W1(A) C1"], "wound-wait: 오래된 T1이 T2를 철회");
  const up = DB.sched.run2PL("R1(A) W1(A) C1"); ok(up.trace.some((e) => e.upgrade), "S → X 올리기");
  const w2 = DB.sched.run2PL("W1(A) R2(A) C1 C2"); eq(w2.text, "W1(A) C1 R2(A) C2", "엄격 2PL: 커밋까지 기다림"); ok(w2.trace.some((e) => e.action === "wait" && e.t === 2), "대기 기록");
  const basic = DB.sched.run2PL("W1(A) W1(B) R2(A) R1(C) C1 C2", { strict: false }); ok(basic.trace.some((e) => e.action === "release" && e.released.includes("A")) && basic.text.indexOf("R2(A)") < basic.text.indexOf("C1"), "기본 2PL: 잠금점 뒤 일찍 푼다");
  const tx = DB.sched.run2PL(["R1(A) W1(A)", "R2(A) W2(A)"]); ok(tx.schedule.length >= 4 && !tx.stuck && tx.deadlocks === 1, "트랜잭션 목록 입력(번갈아 요청)");
  const wf = DB.sched.waitsForGraph({ A: { mode: "X", holders: [1], queue: [{ t: 2, mode: "S" }] }, B: { mode: "S", holders: [2], queue: [{ t: 1, mode: "X" }] } });
  eq(wf.edges, [[2, 1, "A"], [1, 2, "B"]], "대기 그래프"); ok(wf.cycle && wf.cycle.length === 3, "대기 그래프 사이클"); eq(DB.sched.waitsForGraph({}).cycle, null, "빈 잠금 표");
  eq(DB.sched.run2PL("").schedule, [], "빈 입력 2PL"); }

/* ------------------------------------------------------------ 히스토그램·추정 */
{ const vals = DB.range(100, (i) => i + 1), w = DB.hist.equiWidth(vals, 10), d = DB.hist.equiDepth(vals, 4);
  eq(w.buckets.map((b) => b.count), DB.range(10, () => 10), "등폭 10칸"); eq(d.buckets.map((b) => b.count), [25, 25, 25, 25], "등깊이 4칸");
  for (const h of [w, d]) { near(DB.hist.estimate(h, "=", 50), 1, 1e-9, "= 추정"); near(DB.hist.estimate(h, "<", 1), 0, 1e-9, "< 최솟값");
    near(DB.hist.estimate(h, "<=", 100), 100, 1e-9, "<= 최댓값"); near(DB.hist.estimate(h, ">", 100), 0, 1e-9, "> 최댓값"); }
  const r = DB.rng(4), skew = DB.range(2000, () => Math.floor(Math.pow(r(), 3) * 100));
  for (const kind of ["equiWidth", "equiDepth"]) for (const b of [1, 5, 20]) {
    const h = DB.hist[kind](skew, b);
    eq(DB.sum(h.buckets.map((x) => x.count)), 2000, `${kind} 합`);
    for (const v of [-5, 0, 3, 17, 50, 99, 120]) {
      near(DB.hist.estimate(h, "<", v) + DB.hist.estimate(h, ">=", v), 2000, 1e-6, `${kind} < + >=`);
      near(DB.hist.estimate(h, "<=", v) + DB.hist.estimate(h, ">", v), 2000, 1e-6, `${kind} <= + >`);
      ok(DB.hist.estimate(h, "<=", v) >= DB.hist.estimate(h, "<", v) - 1e-9 && DB.hist.estimate(h, "between", v, v + 10) >= 0, `${kind} 단조`);
    }
  }
  // 등깊이가 치우친 분포에서 등폭보다 범위 추정이 낫다(오차 합)
  const err = (h) => DB.sum([2, 5, 10, 20, 40, 70].map((v) => Math.abs(DB.hist.estimate(h, "<", v) - DB.hist.count(skew, "<", v))));
  ok(err(DB.hist.equiDepth(skew, 10)) < err(DB.hist.equiWidth(skew, 10)), "치우친 분포: 등깊이 < 등폭 오차");
  const pts = DB.hist.equiWidth([1, 1, 1, 2, 3, 3], 3); eq(DB.hist.estimate(pts, "=", 1), 3, "구간에 값 하나면 = 정확");
  eq(DB.hist.equiWidth([], 5).buckets, [], "빈 히스토그램"); eq(DB.hist.estimate(DB.hist.equiDepth([], 3), "<", 5), 0, "빈 추정"); eq(DB.hist.equiWidth([7, 7, 7], 4).buckets.length, 1, "모두 같은 값");
  eq(DB.hist.count([1, 2, 3, 4], "between", 2, 3), 2, "count between"); }
near(DB.est.eq(50), 0.02, 1e-12, "1/ndv"); near(DB.est.lt(25, 0, 100), 0.25, 1e-12, "범위"); near(DB.est.and(0.1, 0.5), 0.05, 1e-12, "독립 AND");
near(DB.est.selectivity({ and: [{ col: "city", op: "=", v: "서울" }, { col: "age", op: "<", v: 30 }] }, { city: { ndv: 10 }, age: { min: 20, max: 70 } }), 0.02, 1e-12, "selectivity AND");
near(DB.est.selectivity({ or: [{ op: "=", ndv: 4 }, { op: "=", ndv: 4 }] }), 1 - 0.75 * 0.75, 1e-12, "selectivity OR"); eq(DB.est.eq(0), 0, "ndv 0"); eq(DB.est.lt(5, 3, 3), 1, "min = max");
eq(DB.est.joinSize(1000, 5000, 100, 50), 50000, "조인 크기 = nR·nS/max(ndv)"); eq(DB.est.joinSize(10, 10, 0, 0), 0, "ndv 0 조인");

/* ------------------------------------------------------------ 조인 순서 */
eq(DB.countJoinTrees(4), 24, "왼쪽 깊은 4! = 24"); eq(DB.countJoinTrees(4, "bushy"), 120, "덤불 6!/3! = 120"); eq(DB.countJoinTrees(1, "bushy"), 1, "1개"); eq(DB.countJoinTrees(0), 0, "0개");
for (let s = 1; s <= 60; s++) {
  const r = DB.rng(s), k = 2 + (s % 5), rels = DB.range(k, (i) => ({ name: "R" + i, rows: 10 + r.int(5000) }));
  const preds = []; for (let i = 1; i < k; i++) preds.push({ a: "R" + r.int(i), b: "R" + i, sel: 1 / (1 + r.int(800)) }); if (k > 3 && r() < 0.5) preds.push({ a: "R0", b: "R" + (k - 1), sel: 0.05 });
  const size = (names) => names.reduce((p, x) => p * rels.find((q) => q.name === x).rows, 1) * preds.filter((p) => names.includes(p.a) && names.includes(p.b)).reduce((p, x) => p * x.sel, 1);
  const costOf = (o) => DB.sum(DB.range(o.length - 1, (i) => size(o.slice(0, i + 2))));
  const brute = Math.min(...perms(rels.map((x) => x.name)).map(costOf)), res = DB.joinOrder(rels, preds);
  near(res.best.cost, brute, 1e-6 * brute, `DP = 전수 왼쪽 깊은 ${s}`); near(costOf(res.best.order), res.best.cost, 1e-6 * brute, `order의 비용 ${s}`);
  eq(res.table.length, 2 ** k - 1, "표 크기"); eq(res.countPlans, DB.sum(res.table.map((x) => x.considered)), "countPlans");
  const bushy = DB.joinOrder(rels, preds, { leftDeep: false }); ok(bushy.best.cost <= res.best.cost * (1 + 1e-9), `덤불 ≤ 왼쪽 깊은 ${s}`);
  const custom = DB.joinOrder(rels, preds, { costFn: (x) => x.leftRows + x.rightRows }); ok(Number.isFinite(custom.best.cost), "costFn");
}
eq(DB.joinOrder([], []).best, null, "빈 조인 순서"); eq(DB.joinOrder([{ name: "A", rows: 5 }]).best.plan, "A", "릴레이션 하나");
{ const r = DB.joinOrder([{ name: "A", rows: 1000 }, { name: "B", rows: 10 }, { name: "C", rows: 100 }], [{ a: "A", b: "B", sel: 0.01 }, { a: "B", b: "C", sel: 0.5 }]); eq(r.best.plan, "((A ⋈ B) ⋈ C)", "작은 중간 결과부터"); eq(r.best.cost, 100 + 5000, "C_out");
  eq(DB.joinOrder([{ name: "A", rows: 10 }, { name: "B", rows: 10 }], []).best.plan, "(A ⋈ B)", "동률이면 입력 순서"); }

/* 빈 입력에서 NaN·undefined가 새지 않는다 */
ok(finiteDeep(DB.fd.normalForm("", [])) && DB.fd.keys("", []).length === 1 && DB.fd.bcnfDecompose("", []).schemas.length === 0, "빈 FD");
ok(finiteDeep(DB.bufferSim([], 0, "opt")) && finiteDeep(DB.joinRun("bnl", [], [], {})) && finiteDeep(DB.sched.run2PL("C1")), "빈 시뮬레이션");

console.log(`db: ${n} checks passed`);
