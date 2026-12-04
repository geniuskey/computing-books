/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("condvar");
const pct = (v, d = 1) => (v * 100).toFixed(d) + "%";
const E = ["exState", "exRunnable", "exStep", "exOutcome"];
const exCount = c.fn("exCount", E), exPath = c.fn("exPath", E.concat("exCount")), cvPrograms = c.fn("cvPrograms", ["bbPrograms"]), bbPrograms = c.fn("bbPrograms");
const exStep = c.fn("exStep"), exState = c.fn("exState"), exRunnable = c.fn("exRunnable", []), exOutcome = c.fn("exOutcome", ["exRunnable"]);
// 메모 없이 모든 순서를 끝까지 따라가 같은 수가 나오는지(메모가 결과를 바꾸지 않는다)
function brute(p) { const r = { ok: 0, stuck: 0, error: 0 }; const go = (s) => { const o = exOutcome(p.code, s); if (o) { r[o]++; return; } p.code.forEach((_, i) => { if (exRunnable(p.code, s, i)) go(exStep(p.code, s, i)); }); }; go(exState(p.code, p.init)); return r; }
const same = (p) => { const a = exCount(p.code, p.init), b = brute(p); return a.ok === b.ok && a.stuck === b.stuck && a.error === b.error; };

// 잃어버린 깨우기: 세 가지 코드
const naive = exCount(cvPrograms("naive").code, cvPrograms("naive").init), unl = exCount(cvPrograms("unlock").code, cvPrograms("unlock").init), cv = exCount(cvPrograms("cv").code, cvPrograms("cv").init);
c.ok(naive.total === 6 && naive.stuck === 1 && naive.error === 0, "sleep/wakeup 6가지 중 1가지");
c.ok(unl.total === 6 && unl.stuck === 2 && unl.error === 0, "락을 놓고 잠들기 6가지 중 2가지");
c.ok(cv.total === 2 && cv.ok === 2, "조건 변수 2가지 모두 정상");
c.has("6가지 순서 가운데 1가지에서 소비자가 영원히 잠든다", "naive"); c.has("6가지 중 2가지에서 잠든다", "unlock"); c.has("가능한 순서가 2가지로 줄고 둘 다 정상", "cv");
{ // 엔진을 쓰지 않고 sleep/wakeup 코드를 정의대로 다시 따라간다
  const go = (cpc, ppc, n, asleep) => {
    const cr = cpc < 3 && !asleep, pr = ppc < 2;
    if (cpc === 3 && ppc === 2) return [1, 0];
    if (!cr && !pr) return [0, 1];
    let ok = 0, st = 0; const add = (r) => { ok += r[0]; st += r[1]; };
    if (cr) add(cpc === 0 ? go(n === 0 ? 1 : 2, ppc, n, false) : cpc === 1 ? go(2, ppc, n, true) : go(3, ppc, n - 1, false));
    if (pr) add(ppc === 0 ? go(cpc, 1, n + 1, asleep) : go(cpc, 2, n, false));
    return [ok, st];
  };
  const [ok, st] = go(0, 0, 0, false); c.ok(ok + st === 6 && st === 1, "손 계산: 6가지 중 1가지");
}
c.ok([cvPrograms("naive"), cvPrograms("unlock"), cvPrograms("cv")].every(same), "메모 없는 전수 탐색과 같다");
{ const p = cvPrograms("naive"), path = exPath(p.code, p.init, "stuck"); c.ok(path.join("") === "0110", "naive의 문제 순서: 확인, 넣기, 깨우기, 잠들기"); }

// 유한 버퍼의 네 가지 코드: 버퍼 1칸, 생산자 2장, 소비자 둘
const bb = (v) => bbPrograms(Object.assign({ cap: 1, items: 2, consumers: 2 }, v));
const cnt = (v) => { const p = bb(v); return exCount(p.code, p.init); };
const if2 = cnt({ loop: "if", cvs: 2, wake: "signal" }), w1s = cnt({ loop: "while", cvs: 1, wake: "signal" }), w1b = cnt({ loop: "while", cvs: 1, wake: "bcast" }), w2s = cnt({ loop: "while", cvs: 2, wake: "signal" });
c.ok(if2.total === 28 && if2.error === 4 && if2.stuck === 0, "if · 줄 둘: 28가지 중 4가지 오류");
c.ok(w1s.total === 30 && w1s.stuck === 2 && w1s.error === 0, "while · 줄 하나 · signal: 30가지 중 2가지 모두 잠듦");
c.ok(w1b.total === 40 && w1b.ok === 40, "broadcast: 40가지 모두 정상");
c.ok(w2s.total === 28 && w2s.ok === 28, "줄 둘: 28가지 모두 정상");
c.has("28가지 순서 중 4가지에서 소비자가 빈 버퍼에서 꺼낸다", "if2"); c.has("30가지 중 2가지에서 세 스레드가 모두 잠든다", "w1s"); c.has("40가지 모두", "w1b"); c.has("28가지 모두 정상", "w2s");
c.ok([{ loop: "if", cvs: 2, wake: "signal" }, { loop: "while", cvs: 1, wake: "signal" }].every((v) => same(bb(v))), "버퍼 코드도 전수 탐색과 같다");
{ // if 코드의 오류 순서: 깨어난 소비자가 락을 다시 잡기 전에 다른 소비자가 가져간다
  const p = bb({ loop: "if", cvs: 2, wake: "signal" }), path = exPath(p.code, p.init, "error");
  let s = exState(p.code, p.init), sawSteal = false;
  path.forEach((i) => { const before = s; s = exStep(p.code, s, i); if (before.st.some((x, j) => x === "want" && j !== i) && s.v.n < before.v.n) sawSteal = true; });
  c.ok(exOutcome(p.code, s) === "error" && sawSteal, "깨어난 소비자 대신 다른 소비자가 꺼낸다");
  const q = bb({ loop: "while", cvs: 1, wake: "signal" }), qp = exPath(q.code, q.init, "stuck"); let t = exState(q.code, q.init); qp.forEach((i) => { t = exStep(q.code, t, i); });
  c.ok(exOutcome(q.code, t) === "stuck" && t.st[0] === "cv", "줄 하나: 생산자가 잠든 채 끝난다");
}

// 바쁜 대기와 잠자기
const spinSim = c.fn("spinSim");
{
  const segs = (strip) => { const out = []; strip.forEach((k, i) => { const L = out[out.length - 1]; if (L && L.k === k) L.e = i + 1; else out.push({ k, s: i, e: i + 1 }); }); return out.map((o) => ({ k: o.k, s: o.s / 10, e: o.e / 10 })); };
  const fx = (v) => +v.toFixed(1), res = {};
  [["spin", 50], ["sleep", 130]].forEach(([mode, y]) => {
    const r = spinSim({ arrivals: [12, 63], work: 20, q: 10, mode, T: 110, seed: 1, strip: 1100 }); res[mode] = r;
    segs(r.strip).forEach((g) => c.ok(c.html.includes(`<rect x="${fx(100 + g.s * 6)}" y="${y}" width="${fx((g.e - g.s) * 6)}" height="40"`), `그림 9-1 ${mode} ${g.k} ${g.s}-${g.e}`));
  });
  c.near(res.spin.backup * 110, 50, 1e-6, "바쁜 대기의 백업 50 ms"); c.near(res.sleep.backup * 110, 70, 1e-6, "잠자기의 백업 70 ms"); c.near(res.spin.spin * 110, 20, 1e-6, "헛돈 20 ms");
  c.near(res.spin.latency, 39, 1e-6, "지연 39 ms"); c.near(res.sleep.latency, 37.5, 1e-6, "지연 37.5 ms");
  c.has("백업 50 ms", "그림"); c.has("백업 70 ms", "그림"); c.has("붉은 칸 20 ms", "그림"); c.has("평균 39 ms와 37.5 ms", "그림");
  // 예측해 보기: 초당 5장 × 40 ms. 여러 시드의 평균
  const S = OS.range(6, (i) => ({ a: spinSim({ rate: 5, work: 40, q: 4, mode: "spin", T: 60000, seed: i + 1, strip: 0 }), b: spinSim({ rate: 5, work: 40, q: 4, mode: "sleep", T: 60000, seed: i + 1, strip: 0 }) }));
  c.near(OS.mean(S.map((x) => x.a.backup)), 0.5, 0.005, "바쁜 대기의 백업 약 50%"); c.near(OS.mean(S.map((x) => x.b.backup)), 0.8, 0.02, "잠자기의 백업 약 80%"); c.near(OS.mean(S.map((x) => x.a.spin)), 0.3, 0.02, "헛돎 약 30%");
  c.ok(S.every((x) => Math.abs(x.a.work - x.b.work) < 0.002), "두 방식의 썸네일 작업량은 (끝에 남은 한 장을 빼면) 같다");
  c.near(5 * 0.04, 0.2, 1e-12, "20%"); c.has("CPU는 20%다", "예측"); c.has("나머지 약 30%는 헛돈다", "예측"); c.has("백업이 약 80%를 쓴다", "예측");
  c.near(12 * 40 / 1000, 0.48, 1e-12, "48%"); c.has("초당 12 × 40 ms = 48%", "해볼 것");
  for (const rate of [1, 6, 12]) for (const q of [1, 20]) { const a = spinSim({ rate, work: 40, q, mode: "spin", T: 20000, seed: 3, strip: 0 }); c.ok(Math.abs(a.backup - 0.5) < 0.01 && Math.abs(a.backup + a.work + a.spin + a.idle - 1) < 1e-9, `바쁜 대기의 백업은 절반 rate=${rate} q=${q}`); }
}

// 버퍼 칸 수와 처리량
const bufferSim = c.fn("bufferSim"), bufferTheory = c.fn("bufferTheory");
{
  const vals = [0, 1, 2, 4, 8, 16].map((K) => bufferTheory(K, 1));
  vals.forEach((v, i) => c.near(v, ([0, 1, 2, 4, 8, 16][i] + 2) / ([0, 1, 2, 4, 8, 16][i] + 3), 1e-12, "ρ = 1 공식"));
  c.has(`${pct(vals[0])}가 ${pct(vals[1])}로 오르고, 16칸이면 ${pct(vals[5])}다`, "그림 9-4 설명");
  [0, 1, 2, 4, 8, 16].forEach((K, i) => { const v = vals[i], h = +(v * 200).toFixed(1), x = 110 + i * 110; c.ok(c.html.includes(`<rect x="${x}" y="${+(250 - h).toFixed(1)}" width="70" height="${h}"`) && c.html.includes(`>${pct(v)}</text>`), `그림 9-4 막대 K=${K}`); });
  c.has("약 66.7%다", "예측"); c.has("66.7%에서 75%로", "퀴즈"); c.near(bufferTheory(1000, 1), 0.999, 5e-4, "1,000칸 99.9%"); c.has("약 99.9%다", "퀴즈");
  for (const K of [0, 1, 4]) for (const rho of [0.7, 1, 1.3]) { const s = bufferSim(K, rho, 1, "exp", 150000, 7 + K); c.near(s.rate, bufferTheory(K, rho), 0.012, `시뮬레이션 = 이론 K=${K} ρ=${rho}`); }
  for (const K of [0, 3]) for (const rho of [0.7, 1, 1.4]) c.near(bufferSim(K, rho, 1, "fixed", 3000, 1).rate, Math.min(1, rho), 0.002, "시간이 일정하면 느린 쪽의 속도");
  // 이론을 정의대로: 상태 0..K+2의 출생-사망 과정을 거듭제곱으로 풀어 정상 분포를 구한다
  for (const K of [0, 2]) for (const rho of [0.8, 1]) {
    const N = K + 2, dt = 0.01; let p = new Array(N + 1).fill(1 / (N + 1));
    for (let it = 0; it < 40000; it++) { const q = p.slice(); for (let n = 0; n <= N; n++) { if (n < N) { q[n] -= rho * dt * p[n]; q[n + 1] += rho * dt * p[n]; } if (n > 0) { q[n] -= dt * p[n]; q[n - 1] += dt * p[n]; } } p = q; }
    c.near(1 - p[0], bufferTheory(K, rho), 1e-6, `마르코프 연쇄 K=${K} ρ=${rho}`);
  }
}

// 연결 풀: 얼랑 C
const erlangC = c.fn("erlangC"), poolSim = c.fn("poolSim");
{
  const fact = (n) => (n <= 1 ? 1 : n * fact(n - 1));
  const direct = (k, a) => { const top = (a ** k / fact(k)) * (k / (k - a)); let s = 0; for (let n = 0; n < k; n++) s += a ** n / fact(n); return top / (s + top); };
  for (let k = 5; k <= 12; k++) c.near(erlangC(k, 4), direct(k, 4), 1e-12, `얼랑 C 직접 계산 k=${k}`);
  c.near(direct(3, 2.5), erlangC(3, 2.5), 1e-12, "얼랑 C 다른 값");
  c.near(400 * 0.01, 4, 1e-12, "제공 부하 4"); c.has("400 × 0.01 = 4개", "제공 부하");
  const lam = 0.4, mu = 0.1, mean = (k) => erlangC(k, 4) / (k * mu - lam), p99 = (k) => Math.log(erlangC(k, 4) / 0.01) / (k * mu - lam);
  c.has(`약 ${pct(erlangC(5, 4))}다`, "예측 해설"); c.has(`약 ${pct(erlangC(6, 4))}로`, "예측 해설 6개");
  c.has(`기다릴 확률 ${pct(erlangC(5, 4))}, 평균 대기 ${mean(5).toFixed(1)} ms`, "5개"); c.has(`약 ${Math.round(p99(5))} ms를 기다린다`, "5개 p99");
  c.has(`${pct(erlangC(6, 4))}, ${mean(6).toFixed(1)} ms, 약 ${Math.round(p99(6))} ms`, "6개"); c.has(`기다릴 확률이 ${pct(erlangC(8, 4))}로`, "8개");
  c.has(`6개 ${pct(erlangC(6, 4))}, 7개 약 ${pct(erlangC(7, 4))}, 8개 약 ${pct(erlangC(8, 4))}`, "퀴즈"); c.ok(erlangC(7, 4) > 0.1 && erlangC(8, 4) < 0.1, "8개에서 처음 10% 아래");
  c.ok(Math.round(p99(5)) === 40 && Math.round(p99(6)) === 17, "꼬리 대기");
  for (const k of [5, 6, 8]) { const s = poolSim(lam, 10, k, 300000, k); c.near(s.pWait, erlangC(k, 4), 0.02, `시뮬레이션 기다릴 확률 k=${k}`); c.near(s.mean, mean(k), Math.max(0.03, mean(k) * 0.12), `시뮬레이션 평균 대기 k=${k}`); }
  c.ok(erlangC(4, 4) === 1 && erlangC(2, 4) === 1, "포화");
  c.ok(erlangC(10, 8) < erlangC(5, 4), "큰 풀은 같은 이용률에서 덜 기다린다");
}
c.done();
