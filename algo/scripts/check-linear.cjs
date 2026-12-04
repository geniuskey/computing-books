/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 8장 숫자 검사. `node check-linear.cjs --figs`는 계산으로 만드는 그림 조각을 출력만 한다. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("linear");
const f = (n, d) => c.fn(n, d);
const ringOp = f("ringOp"), largestRect = f("largestRect");
const FIGS = {
  ring() { // 용량 8, 칸 하나 비우기: 1..7 넣고 1..5 꺼낸 뒤 8, 9, 10 넣기
    let s = { buf: new Array(8).fill(null), head: 0, tail: 0, count: 0 };
    for (let v = 1; v <= 7; v++) s = ringOp(s, "slot", "enq", v).state;
    for (let k = 0; k < 5; k++) s = ringOp(s, "slot", "deq").state;
    for (const v of [8, 9, 10]) s = ringOp(s, "slot", "enq", v).state;
    let out = "";
    s.buf.forEach((v, i) => {
      const x = 60 + i * 66, cls = v == null ? "f-surface" : "f-acc2-soft";
      out += `<rect x="${x}" y="70" width="58" height="44" rx="6" class="${cls} s-line"/><text x="${x + 29}" y="98" class="t-mono" text-anchor="middle">${v == null ? "" : v}</text><text x="${x + 29}" y="60" class="t-dim" text-anchor="middle" style="font-size:12px">${i}</text>`;
    });
    out += `<text x="${60 + s.head * 66 + 29}" y="140" class="t-acc" text-anchor="middle" style="font-weight:700">▲ head</text><text x="${60 + s.tail * 66 + 29}" y="140" class="t" text-anchor="middle" style="font-weight:700">▲ tail</text>`;
    return { out, s };
  },
  hist() {
    const H = [2, 1, 5, 6, 2, 3], R = largestRect(H), [l, r, h] = R.at;
    let out = "";
    H.forEach((v, i) => { const x = 80 + i * 70, top = 250 - v * 36, inR = i >= l && i <= r;
      out += `<rect x="${x}" y="${top}" width="64" height="${v * 36}" class="${inR ? "f-acc-soft" : "f-surface"} s-line"/><text x="${x + 32}" y="${top - 8}" class="t-mono" text-anchor="middle">${v}</text><text x="${x + 32}" y="270" class="t-dim" text-anchor="middle" style="font-size:12px">${i}</text>`; });
    out += `<rect x="${80 + l * 70}" y="${250 - h * 36}" width="${(r - l + 1) * 70 - 6}" height="${h * 36}" fill="none" class="s-acc" style="stroke-width:3"/>`;
    return { out, R };
  },
};
if (process.argv.includes("--figs")) { console.log("=== ring\n" + FIGS.ring().out); console.log("=== hist\n" + FIGS.hist().out); process.exit(0); }
const rg = FIGS.ring(); c.ok(c.html.includes(rg.out), "그림 8-3 원형 버퍼"); c.ok(rg.s.head === 5 && rg.s.tail === 2 && rg.s.count === 5, "head 5, tail 2, 5개");
c.has("head = 5, tail = 2", "그림 설명");
const hg = FIGS.hist(); c.ok(c.html.includes(hg.out), "그림 8-4 히스토그램"); c.ok(hg.R.best === 10, "최대 직사각형 10"); c.has("넓이 10", "본문");
// 그림 8-1 주소
c.has("1000 + 4 × 5 = 1020", "주소 계산"); c.ok(1000 + 4 * 5 === 1020, "1020");

// opCost: 실제 배열과 연결 리스트를 흉내 내어 센 값과 같다
const opCost = f("opCost");
function realCost(kind, op, n, i) {
  if (kind === "array") { const a = AL.range(n); let move = 0; if (op === "insert") { a.push(null); for (let k = n; k > i; k--) { a[k] = a[k - 1]; move++; } } else if (op === "delete") { for (let k = i; k < n - 1; k++) { a[k] = a[k + 1]; move++; } } return { move, hop: 0 }; }
  // 노드를 따라갈 때만 hop을 센다. 머리·꼬리 포인터로 바로 닿는 노드는 0
  const need = op === "get" ? i : op === "insert" ? i - 1 : i - 1; // 단일: 앞 노드(또는 그 노드)까지
  if (kind === "slist") { if (op === "get") return { move: 0, hop: i === n - 1 ? 0 : i }; if (i === 0 || (op === "insert" && i === n)) return { move: 0, hop: 0 }; let hop = 0, cur = 0; while (cur < need) { cur++; hop++; } return { move: 0, hop }; }
  // 이중: 머리나 꼬리 중 가까운 쪽에서 출발. 넣기는 앞 노드(i−1)나 뒤 노드(i) 중 하나에 닿으면 된다
  if (op === "insert") { if (i === 0 || i === n) return { move: 0, hop: 0 }; return { move: 0, hop: Math.min(i - 1, n - 1 - i) }; }
  return { move: 0, hop: Math.min(i, n - 1 - i) };
}
for (let n = 1; n <= 12; n++) for (const kind of ["array", "slist", "dlist"]) for (const op of ["insert", "delete", "get"]) for (let i = 0; i <= (op === "insert" ? n : n - 1); i++) c.eq(opCost(kind, op, n, i), realCost(kind, op, n, i), `${kind} ${op} n=${n} i=${i}`);
{ const n = 1000; c.ok(opCost("array", "insert", n, 0).move === 1000 && opCost("slist", "insert", n, 0).hop === 0 && opCost("array", "insert", n, 500).move === 500 && opCost("slist", "insert", n, 500).hop === 499 && opCost("dlist", "delete", n, 999).hop === 0 && opCost("slist", "delete", n, 999).hop === 998, "본문 예"); c.has("998번", "단일 리스트 끝 삭제"); c.has("499번", "가운데"); }

// 동적 배열
const dynArraySim = f("dynArraySim"), opsSeq = f("opsSeq");
{ const p = (g) => dynArraySim(opsSeq("push", 1000), g, "none");
  c.ok(p(2).copies === 1023 && p(1.5).copies === 2120 && p(3).copies === 1093, "복사 수");
  c.has("1,023번", "2배"); c.has("2,120번", "1.5배"); c.has("1,093번", "3배");
  const waste = (s) => { let w = 0, m = 0; s.cap.forEach((cp, i) => { const x = (cp - s.size[i]) / cp; w += x; m = Math.max(m, x); }); return [w / s.cap.length, m]; };
  const w2 = waste(p(2)), w15 = waste(p(1.5)), w3 = waste(p(3));
  c.near(w2[0] * 100, 25.3, 0.05, "2배 평균 낭비"); c.near(w15[0] * 100, 17.3, 0.05, "1.5배"); c.near(w3[0] * 100, 40.4, 0.05, "3배"); c.has("25.3%", "2배"); c.has("17.3%", "1.5배"); c.has("40.4%", "3배");
  // 용량 1, 2, 4, …에서 복사 합 = 2^⌈log₂ n⌉ − 1 (2배)
  for (let n = 1; n < 300; n++) { const s = dynArraySim(opsSeq("push", n), 2, "none"); let pw = 1; while (pw < n) pw *= 2; c.ok(s.copies === pw - 1 && s.copies < 2 * n, "2배 복사 합"); }
  // 복사 합 ≈ n/(g−1)
  [1.25, 1.5, 2, 3].forEach((g) => { const r = AL.mean([4000, 5000, 6000, 7000].map((n) => dynArraySim(opsSeq("push", n), g, "none").copies / n)); c.ok(r > 0.4 / (g - 1) && r < 1.6 / (g - 1) + 0.6, "복사 ≈ n/(g−1) " + g); });
}
{ const e = opsSeq("edge", 1000); c.ok(e.slice(0, 256).every((v) => v === 1) && e[256] === 1 && e[257] === -1, "경계 연산열");
  const h = dynArraySim(e, 2, "half"), q = dynArraySim(e, 2, "quarter");
  c.ok(h.copies === 190719 && q.copies === 511 && h.copies - 255 === 744 * 256, "스래싱 복사 수"); c.has("190,464번", "스래싱"); c.has("256개", "연산마다"); c.ok(q.copies - 255 === 256, "1/4 규칙 경계 복사"); c.has("190,464번에서 256번", "1/4 규칙 결과");
  c.ok(h.cost.slice(256).every((x, i) => x === (i % 2 ? 256 : 257)), "연산마다 256개 복사");
  // 1/4 규칙: 어떤 연산열에서도 총 비용 ≤ 3 × 연산 수(분할 상환 상수)
  for (let s = 1; s <= 50; s++) { const ops = opsSeq("random", 2000, s); const r = dynArraySim(ops, 2, "quarter"); c.ok(r.total <= 3 * ops.length, "1/4 규칙 분할 상환"); c.ok(r.cap.every((cp, i) => r.size[i] <= cp && (cp <= 1 || r.size[i] >= cp / 4 - 1)), "용량 범위"); }
  c.ok(dynArraySim([1, 1, -1, -1, -1], 2, "half").size.join() === "1,2,1,0,0", "빈 배열에서 pop"); }

// 연결 리스트 조작
const listTrace = f("listTrace"), listValues = f("listValues");
{ const g = AL.rng(8); for (let t = 0; t < 300; t++) { const n = g.int(8), v = AL.range(n, () => g.int(50));
  if (n) { const pos = g.int(n + 1) - 1, st = listTrace(v, "insert", pos, 99); const exp = v.slice(); exp.splice(pos + 1, 0, 99); c.eq(listValues(st[st.length - 1]), exp, "삽입"); }
  if (n) { const pos = g.int(n), st = listTrace(v, "delete", pos); const exp = v.slice(); exp.splice(pos, 1); c.eq(listValues(st[st.length - 1]), exp, "삭제"); }
  const st = listTrace(v, "reverse"); c.eq(n ? listValues(st[st.length - 1]) : [], v.slice().reverse(), "뒤집기"); } }
c.ok(listTrace([3, 1, 4, 1, 5], "reverse").length === 1 + 5 * 3 + 1, "뒤집기 단계 수 3n + 2");

// 괄호 검사: 짝 지운 문자열이 빌 때까지 지우는 느린 방법과 같다
const bracketSteps = f("bracketSteps");
{ const slow = (s) => { s = s.replace(/[^()[\]{}]/g, ""); let prev; do { prev = s; s = s.replace(/\(\)|\[\]|\{\}/g, ""); } while (s !== prev); return s === ""; };
  const g = AL.rng(9), A = "()[]{}x"; for (let t = 0; t < 3000; t++) { const s = AL.range(g.int(12), () => A[g.int(A.length)]).join(""); c.ok(bracketSteps(s).ok === slow(s), "괄호 " + s); }
  c.eq(["{[()()]}", "([)]", "(()", "())"].map((s) => bracketSteps(s).end), ["accept", "mismatch", "reject", "mismatch"], "본문 예");
  c.ok(bracketSteps("([)]").steps.length === 3, "([)]은 세 번째 글자에서 멈춘다"); }

// 조차장과 후위 계산: JS 계산과 비교
const tokenize = f("tokenize"), shuntingYard = f("shuntingYard"), evalPostfix = f("evalPostfix");
{ const sy = shuntingYard(tokenize("3 + 4 × 2 ÷ (1 − 5) ^ 2 ^ 3")); c.eq(sy.post.join(" "), "3 4 2 × 1 5 − 2 3 ^ ^ ÷ +", "교과서 예"); c.has("3 4 2 × 1 5 − 2 3 ^ ^ ÷ +", "본문");
  c.near(evalPostfix(sy.post).value, 3.0001220703125, 1e-12, "값"); c.has("3.0001220703125", "본문 값");
  const s2 = shuntingYard(tokenize("(2 + 3) × 4")); c.eq(s2.post.join(" "), "2 3 + 4 ×", "괄호 예"); c.ok(evalPostfix(s2.post).value === 20, "20"); c.has("2 3 + 4 ×", "본문");
  c.ok(evalPostfix([5, 1, 2, "+", 4, "×", "+", 3, "−"]).value === 14, "5 1 2 + 4 × + 3 − = 14"); c.has("5 1 2 + 4 × + 3 −", "본문"); c.has("= 14", "본문 14");
  { const q = shuntingYard(tokenize("8 − 3 − 2")); c.eq(q.post.join(" "), "8 3 − 2 −", "조각 퀴즈 후위"); c.ok(evalPostfix(q.post).value === 3 && evalPostfix([8, 3, 2, "−", "−"]).value === 7, "조각 퀴즈 3, 7"); }
  const g = AL.rng(10), ops = ["+", "−", "×", "÷", "^"], js = { "+": "+", "−": "-", "×": "*", "÷": "/", "^": "**" };
  for (let t = 0; t < 2000; t++) { // 무작위 수식을 만들어 JS로 계산한 값과 비교
    const gen = (d) => (d === 0 || g() < 0.3 ? String(1 + g.int(9)) : g() < 0.3 ? `(${gen(d - 1)})` : `${gen(d - 1)} ${ops[g.int(ops.length)]} ${gen(d - 1)}`);
    const e = gen(3), toks = tokenize(e), r = shuntingYard(toks); c.ok(!r.err, "오류 없음 " + e);
    const v = evalPostfix(r.post).value, jv = Function(`return (${toks.map((x) => (typeof x === "number" ? `(${x})` : js[x] || x)).join(" ")})`)();
    c.ok(Object.is(v, jv) || Math.abs(v - jv) <= 1e-9 * Math.max(1, Math.abs(jv)) || (!isFinite(v) && !isFinite(jv)), `계산 ${e}: ${v} vs ${jv}`); }
  c.ok(shuntingYard(tokenize("(1 + 2")).err && shuntingYard(tokenize("1 + 2)")).err && tokenize("2 $ 3") === null && evalPostfix([1, "+"]).err, "오류 처리"); }

// 큐 두 가지
const twoStackOp = f("twoStackOp");
{ const g = AL.rng(11); for (let t = 0; t < 200; t++) { const C = 2 + g.int(7); for (const mode of ["slot", "count"]) { let s = { buf: new Array(C).fill(null), head: 0, tail: 0, count: 0 }; const ref = [], cap = mode === "slot" ? C - 1 : C; let v = 0;
  for (let k = 0; k < 60; k++) { if (g() < 0.55) { const r = ringOp(s, mode, "enq", ++v); c.ok(r.ok === ref.length < cap, "가득 참 판정"); if (r.ok) ref.push(v); s = r.state; } else { const r = ringOp(s, mode, "deq"); c.ok(r.ok === ref.length > 0, "빔 판정"); if (r.ok) c.ok(r.out === ref.shift(), "FIFO"); s = r.state; } } } } }
{ let s = { inS: [], outS: [] }, moved = 0, ops = 0; const ref = [], g = AL.rng(12);
  for (let k = 0; k < 5000; k++) { if (g() < 0.5) { s = twoStackOp(s, "enq", k).state; ref.push(k); } else { const r = twoStackOp(s, "deq"); moved += r.moved; s = r.state; c.ok(r.out === (ref.length ? ref.shift() : null), "두 스택 FIFO"); } ops++; }
  c.ok(moved <= ops, "옮긴 수 ≤ 연산 수");
  let t = { inS: [], outS: [] }; for (let k = 0; k < 1000; k++) t = twoStackOp(t, "enq", k).state; const first = twoStackOp(t, "deq"); c.ok(first.moved === 1000, "첫 꺼내기 1,000개"); c.has("1,000개를 옮기지만", "본문"); }

// 단조 스택과 덱: 느린 방법과 비교
const nextGreater = f("nextGreater"), slidingMax = f("slidingMax");
{ const g = AL.rng(13); for (let t = 0; t < 500; t++) { const n = g.int(25), a = AL.range(n, () => g.int(10)), k = 1 + g.int(Math.max(1, n));
  const ng = nextGreater(a); c.eq(ng.ans, a.map((v, i) => { for (let j = i + 1; j < n; j++) if (a[j] > v) return j; return -1; }), "다음 큰 원소"); c.ok(ng.pushes === n && ng.pops <= n, "push n번, pop ≤ n번");
  const lr = largestRect(a); let best = 0; for (let i = 0; i < n; i++) { let m = Infinity; for (let j = i; j < n; j++) { m = Math.min(m, a[j]); best = Math.max(best, m * (j - i + 1)); } } c.ok(lr.best === best, "최대 직사각형");
  if (k <= n) { const sm = slidingMax(a, k); c.eq(sm.out, AL.range(n - k + 1, (i) => Math.max(...a.slice(i, i + k))), "슬라이딩 최댓값"); c.ok(sm.ops <= 3 * n, "덱 연산 ≤ 3n"); } } }
c.eq(nextGreater([2, 1, 2, 4, 3]).ans, [3, 2, 3, -1, -1], "본문 예"); c.has("[2, 1, 2, 4, 3]", "본문");
{ const W = [12, 15, 9, 22, 18, 7, 25, 14, 11, 19, 16, 8]; c.eq(slidingMax(W, 5).out, [22, 22, 25, 25, 25, 25, 25, 19], "골목지도 예"); c.has("22, 22, 25, 25, 25, 25, 25, 19", "본문"); }
{ const q = nextGreater([5, 3, 4, 1, 2]); c.ok(q.pushes + q.pops === 7, "퀴즈: 7"); }
c.ok(evalPostfix([6, 2, "÷", 3, 1, "−", "×"]).value === 6, "퀴즈: 6");
{ const b = bracketSteps("{([])]"); c.ok(b.end === "mismatch" && b.steps.length === 6, "퀴즈: 여섯 번째에서 틀림"); }
c.done();
