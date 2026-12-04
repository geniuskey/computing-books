/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("race");
const C = (a, b) => { let r = 1; for (let i = 1; i <= b; i++) r = (r * (a - b + i)) / i; return Math.round(r); };
const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
const runInc = c.fn("runInc"), enumInc = c.fn("enumInc");

// 그림 7-1: 1, 2, 1, 2, 1, 2 순서
{ const o = runInc(1, [0, 1, 0, 1, 0, 1]); c.ok(o.mem === 1, "그림 7-1의 최종값 1"); c.eq(o.trace.map((s) => s.reg[s.t]), [0, 0, 1, 1, 1, 1], "그림 7-1의 레지스터"); c.eq(o.trace.map((s) => s.mem), [0, 0, 0, 0, 1, 1], "그림 7-1의 메모리"); }
c.ok(runInc(1, [0, 0, 0, 1, 1, 1]).mem === 2, "끊기지 않으면 2");

// 모든 순서를 직접 늘어놓아 enumInc와 비교(n = 1, 2)
function brute(n) {
  const L = 3 * n, out = new Array(2 * n + 1).fill(0);
  const rec = (order, a, b) => { if (a === L && b === L) { out[runInc(n, order).mem]++; return; } if (a < L) rec(order.concat(0), a + 1, b); if (b < L) rec(order.concat(1), a, b + 1); };
  rec([], 0, 0); return out;
}
c.eq(enumInc(1), brute(1), "n=1 전수"); c.eq(enumInc(2), brute(2), "n=2 전수");
const e1 = enumInc(1), e2 = enumInc(2), e3 = enumInc(3);
c.ok(OS.sum(e1) === 20 && C(6, 3) === 20 && e1[2] === 2 && e1[1] === 18, "20가지 중 2가지");
c.has("C(6, 3) = 20가지", "격자"); c.has("2가지(10%)뿐", "그림 7-2 설명");
c.ok(fact(9) / fact(3) ** 3 === 1680, "9!/(3!)^3"); c.has("9! ÷ (3!)³ = 1,680가지", "세 스레드"); c.has("362,880 ÷ 216 = 1,680가지", "퀴즈 1"); c.ok(fact(9) === 362880 && C(9, 3) === 84, "퀴즈 보기");
c.ok(OS.sum(e2) === 924 && C(12, 6) === 924, "924"); c.has("C(12, 6) = 924가지", "두 번씩");
c.ok(OS.sum(e3) === 48620, "48,620"); c.has("C(18, 9) = 48,620가지", "세 번씩");
{ let s = 0; const m = 3e6; for (let i = 1; i <= m; i++) s += Math.log10(m + i) - Math.log10(i); c.ok(Math.floor(s) === 1806176, "10^1806176"); c.ok(c.html.includes("10^{1806176}"), "본문 수식"); }
c.ok(e2[4] === 6 && e2[3] === 216 && e2[2] === 702 && e2[1] === 0 && e2[0] === 0, "n=2 분포");
c.has("924가지 중 6가지다", "올바른 순서"); c.has("924가지 중 702가지(약 76%)가 2, 216가지가 3, 6가지만 4다", "예측 해설"); c.near(702 / 924, 0.76, 0.005, "76%");
for (let n = 1; n <= 6; n++) { const e = enumInc(n); c.ok(e[2 * n] === C(2 * n, n), `올바른 순서는 C(2n, n): n=${n}`); if (n >= 2) c.ok(e.findIndex((v) => v > 0) === 2, `최솟값 2: n=${n}`); }
{ const e6 = enumInc(6), t = OS.sum(e6); c.ok(t === 9075135300, "약 91억"); c.ok(e6[12] / t > 0.5e-7 && e6[12] / t < 1.5e-7, "0.00001% 수준"); }
// 최솟값 2를 만드는 순서(본문의 여섯 단계)를 실제로 실행
for (let n = 2; n <= 5; n++) {
  const o = [0]; for (let k = 0; k < 3 * (n - 1); k++) o.push(1); o.push(0, 0, 1); for (let k = 0; k < 3 * (n - 1); k++) o.push(0); o.push(1, 1);
  c.ok(runInc(n, o).mem === 2 && o.length === 6 * n, `여섯 단계 순서 n=${n}`);
}

// 타이머 선점: 위험한 선점은 약 3분의 2, 짧은 실행은 선점 없이 맞는다
{
  const sim = c.fn("raceSim"); let bad = 0, sw = 0;
  for (let s = 1; s <= 20; s++) { const o = sim("one", 100000, 3000, s); bad += o.bad; sw += o.switches; c.ok(o.final === 200000 - o.lost && o.final <= 200000 && o.final >= 2, "선점 모드 값"); }
  c.near(bad / sw, 2 / 3, 0.03, "위험한 선점 3분의 2"); c.has("선점 중 약 3분의 2가 위험하다", "해볼 것");
  let none = 0; for (let s = 1; s <= 40; s++) { const o = sim("one", 1000, 30000, s); if (o.switches === 0) { none++; c.ok(o.final === 2000, "선점 없으면 정확"); } }
  c.ok(none > 20, "대개 선점이 없다");
  let lostTwo = 0; for (let s = 1; s <= 5; s++) lostTwo += sim("two", 100000, 0, s).lost / 200000; c.ok(lostTwo / 5 > 0.38 && lostTwo / 5 < 0.5, "코어 둘: 절반 가까이 사라진다"); c.has("증가의 절반 가까이가 사라진다", "해볼 것");
  // 한 번의 선점이 지운 양: 읽은 직후 선점되고 상대가 1,000번 증가한 경우
  const o = [0]; for (let k = 0; k < 3000; k++) o.push(1); o.push(0, 0);
  const res = runInc(1000, o); c.ok(res.mem === 1 && res.trace.filter((x) => x.k === 2).length === 1001, "1,000개가 지워짐");
}

// 모델 검사
{
  const chk = c.fn("mutexCheck", ["mutexAlg", "mutexStep"]);
  const lv = chk("lockvar"), tn = chk("turn"), fl = chk("flags"), pt = chk("peterson"), sw = chk("swapped");
  c.ok(lv.me && lv.me.length === 6, "잠금 변수: 6걸음 반례"); c.has("6걸음 만에 둘 다 임계 구역에 들어간다", "해볼 것");
  c.ok(!tn.me && !tn.dead && tn.prog, "차례만: 진행 위반");
  c.ok(!fl.me && fl.dead && fl.dead.length === 4 && !fl.prog, "깃발만: 4걸음 교착"); c.has("4걸음 만에 둘 다 멈춘다", "해볼 것");
  c.ok(!pt.me && !pt.dead && !pt.prog, "피터슨: 반례 없음");
  c.ok(sw.me && sw.me.length === 8, "순서 바꾼 피터슨: 8걸음 반례"); c.has("8걸음짜리 반례", "퀴즈 4");
  // 본문의 말로 옮긴 반례: 스레드 0이 turn = 1, 스레드 1이 turn = 0, flag[1] = 1, 검사 통과
  const step = c.fn("mutexStep"); let s = { pc: [0, 0], lock: 0, turn: 0, f: [0, 0] };
  for (const t of [0, 0, 1, 1, 1, 1, 0, 0]) s = step("swapped", s, t);
  c.ok(s.pc[0] === 4 && s.pc[1] === 4, "본문의 반례 순서");
  // 독립 확인: 피터슨을 무작위 순서 2만 번 돌려도 둘이 함께 임계 구역에 있지 않다
  const r = OS.rng(3); let both = 0; for (let k = 0; k < 20000; k++) { let x = { pc: [0, 0], lock: 0, turn: 0, f: [0, 0] }; for (let j = 0; j < 40; j++) { x = step("peterson", x, r.int(2)); if (x.pc[0] === 4 && x.pc[1] === 4) both++; } }
  c.ok(both === 0, "피터슨 무작위 확인");
}

// 원자 카운터
{
  const sim = c.fn("atomicSim");
  for (const k of [2, 4, 8]) { const p = sim("plain", k, 1000, 1), a = sim("cas", k, 1000, 1), f = sim("faa", k, 1000, 1); c.ok(p.mem < k * 1000 && a.mem === k * 1000 && f.mem === k * 1000 && f.steps === k * 1000, `세 카운터 k=${k}`); }
  c.ok(sim("cas", 8, 1000, 1).fails > 3 * sim("cas", 2, 1000, 1).fails, "스레드가 늘면 CAS 실패가 빠르게 는다");
}

// 저장 버퍼
{
  const sb = c.fn("sbOutcomes"), k = (o) => Object.keys(o.counts).sort().join(" ");
  const sc = sb("sc", false), tso = sb("tso", false), tf = sb("tso", true), scf = sb("sc", true);
  c.ok(k(sc) === "0,1 1,0 1,1" && OS.sum(Object.values(sc.counts)) === 6, "SC: (0,0) 없음, 경로 6개");
  c.ok(k(tso) === "0,0 0,1 1,0 1,1" && OS.sum(Object.values(tso.counts)) === 80 && tso.counts["0,0"] === 18, "TSO: 80개 중 18개");
  c.ok(k(tf) === "0,1 1,0 1,1" && k(scf) === "0,1 1,0 1,1", "펜스가 (0,0)을 없앤다");
  c.has("80개 중 18개", "예측 보기"); c.has("6개의 경로 중 하나도 없다", "예측 해설");
}
c.done();
