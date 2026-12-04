/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("fairshare");
const pct = (v) => (100 * v).toFixed(1) + "%";
const binom = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };

// ── MLFQ
const mlfq = c.fn("mlfqSim");
{
  const old = mlfq({ inter: 1, gamer: true, strict: false, boost: 0, horizon: 600 });
  c.ok(pct(old.shareA) === "30.0%" && pct(old.shareG) === "50.0%" && pct(old.shareI) === "20.0%", "옛 규칙: A 30 · G 50 · 대화형 20");
  c.has("G가 50%, A가 30%, 대화형 작업이 요구한 만큼인 20%", "예측 해설"); c.has("옛 규칙의 A는 30.0%를 받는다", "본문 옛 규칙");
  c.ok(old.own.slice(100).filter((x) => x === "G").length > 0 && old.lvl.every((l, t) => old.own[t] !== "G" || l === 0), "G는 늘 큐 0에서 실행");
  const st = mlfq({ inter: 1, gamer: true, strict: true, boost: 0, horizon: 600 });
  c.ok(pct(st.shareA) === "65.7%" && pct(st.shareG) === "28.5%" && pct(st.shareI) === "5.8%" && st.waitI.toFixed(1) === "11.9", "고친 규칙 4");
  c.has("A는 65.7%, G는 28.5%로 바뀌지만 대화형 작업의 몫이 20%에서 5.8%로 떨어지고 평균 대기가 11.9 ms로 늘어난다", "본문 고친 규칙");
  const bo = mlfq({ inter: 1, gamer: true, strict: true, boost: 100, horizon: 600 });
  c.ok(pct(bo.shareI) === "13.2%" && bo.waitI.toFixed(1) === "2.2", "규칙 5까지");
  c.has("대화형 작업은 13.2%를 받고 평균 대기가 2.2 ms로 준다", "본문 규칙 5");
  // 해볼 것 ③: G 없이 대화형 5개 이상이면 A가 굶고, 규칙 5를 켜면 100 ms 안에 한 번은 실행
  for (const n of [5, 6]) c.ok(mlfq({ inter: n, gamer: false, strict: false, boost: 0 }).maxGapA > 500, `대화형 ${n}개면 A가 굶는다`);
  for (let n = 1; n <= 6; n++) for (const g of [false, true]) for (const s of [false, true]) { const r = mlfq({ inter: n, gamer: g, strict: s, boost: 100 }); c.ok(OS.range(6, (k) => r.own.slice(100 * k, 100 * k + 100).includes("A")).every(Boolean) && r.maxGapA < 110, `규칙 5: 주기마다 A가 실행 (n=${n})`); }
  c.has("규칙 5를 켜면 A는 끌어올리기 주기(100 ms)마다 적어도 한 번은 실행된다", "해볼 것");
  for (let n = 1; n <= 6; n++) { const r = mlfq({ inter: n, gamer: true, strict: false, boost: 0 }); c.near(r.own.filter((x) => x !== null).length / 600, r.shareA + r.shareG + r.shareI, 1e-12, "몫의 합 = 바쁜 비율"); }
}

// ── 추첨과 보폭
const lot = c.fn("lotteryU"), stride = c.fn("strideSched"), strideU = c.fn("strideU", ["strideSched"]);
{
  // 정확한 기댓값: 먼저 끝나는 작업의 마지막 슬라이스가 L + k번째(상대가 k번 실행, k < L)
  const exact = (L) => { let e = 0, p = 0, t = 0; for (let k = 0; k < L; k++) { const q = 2 * binom(L - 1 + k, k) * Math.pow(0.5, L + k); p += q; e += (q * (L + k)) / (2 * L); t += q * (L + k); } return { e, p, t }; };
  const x = exact(10);
  c.near(x.p, 1, 1e-12, "확률의 합"); c.near(x.e, 0.82, 0.005, "L = 10의 기댓값"); c.near(x.t, 16.5, 0.05, "먼저 끝나는 시각 약 16.5");
  c.has("평균 약 16.5번째에 끝나므로 평균은 약 0.82다", "예측 해설"); c.has("공정성 지표 약 0.82", "핵심 정리");
  const r = OS.rng(7), sim = OS.mean(OS.range(20000, () => lot(10, r)));
  c.near(sim, x.e, 0.005, "lotteryU가 정확한 값과 맞다");
  c.ok([1, 5, 20, 50].every((L) => Math.abs(OS.mean(OS.range(4000, () => lot(L, r))) - exact(L).e) < 0.01), "다른 길이도 정확한 값과 맞다");
  c.near(strideU(10), 0.95, 1e-12, "보폭 0.95"); c.has("19번째와 20번째에 끝나 0.95가 된다", "보폭 해설");
  c.ok([1, 2, 5, 10, 100, 1000].every((n) => Math.abs(strideU(n) - (2 * n - 1) / (2 * n)) < 1e-12), "보폭 = (2n − 1) ÷ 2n"); c.has("(2n − 1) ÷ 2n", "식");
  // 해볼 것: 길이 1,000에서도 운이 나쁜 10%는 보폭보다 눈에 띄게 낮다(시뮬레이터처럼 200번)
  for (let s = 1; s <= 10; s++) { const g = OS.rng(s), u = OS.range(200, () => lot(1000, g)); c.ok(OS.quantile(u, 0.1) < strideU(1000) - 0.02, "길이 1,000의 아래 10%"); }
  const seq = stride([100, 50, 250], 8);
  c.eq(seq.map((k) => "ABC"[k]).join(", "), "A, B, C, C, C, A, C, C", "보폭 순서"); c.has("A, B, C, C, C, A, C, C 순서로", "본문 순서");
  c.eq([100, 50, 250].map((n) => 10000 / n), [100, 200, 40], "보폭 값"); c.has("보폭은 100, 200, 40이다", "본문 보폭");
  c.eq([0, 1, 2].map((k) => seq.filter((x) => x === k).length), [2, 1, 5], "2 : 1 : 5"); c.has("정확히 2 : 1 : 5", "본문 비율");
  const long = stride([100, 50, 250], 4000); c.ok([100, 50, 250].every((n, k) => Math.abs(long.filter((x) => x === k).length / 4000 - n / 400) < 1e-3), "오래 돌리면 표의 비율");
  c.eq(stride([200, 100], 6).map((k) => "AB"[k]).join(", "), "A, B, A, A, B, A", "퀴즈 보폭"); c.has("(150, 200) → A (200, 200)", "퀴즈 해설");
}

// ── CFS
const w = c.fn("niceWeight"), cfs = c.fn("cfsSim", ["niceWeight"]);
{
  const tbl = [[-5, 3121], [-2, 1586], [-1, 1277], [0, 1024], [1, 820], [2, 655], [5, 335], [10, 110], [19, 15]];
  tbl.forEach(([n, v]) => c.ok(w(n) === v, `가중치 nice ${n}`));
  c.has("가중치 3,121 1,586 1,277 1,024 820 655 335 110 15", "가중치 표");
  c.ok(OS.range(39, (i) => w(i - 20) / w(i - 19)).every((q) => q > 1.19 && q < 1.31), "한 단계에 약 1.25배");
  c.ok(pct(1024 / (1024 + 820)) === "55.5%" && pct(820 / 1844) === "44.5%", "nice 0과 1"); c.has("55.5%와 44.5%를 받는다", "본문 0과 1");
  c.ok(pct(1024 / 1359) === "75.3%" && pct(335 / 1359) === "24.7%", "nice 0과 5"); c.has("1024 ÷ (1024 + 335) ≈ 75.3%, B는 24.7%", "본문 0과 5");
  c.ok((1024 / 335).toFixed(2) === "3.06", "1024 ÷ 335"); c.has("1024 ÷ 335 ≈ 3.06 ms", "그림 6-2 설명");
  const f = cfs([{ nice: 0 }, { nice: 5 }], 30, 1);
  c.ok(f.own.filter((k) => k === 0).length === 22 && f.own.filter((k) => k === 1).length === 8, "30 ms에 A 22, B 8"); c.has("30 ms 동안 A가 22 ms, B가 8 ms를 받는다", "본문");
  c.ok(f.own.slice(0, 12).join("") === "010001000100", "A 세 번에 B 한 번");
  c.near(f.trace[29][0], 22, 1e-9, "A의 vruntime"); c.near(f.trace[29][1], (8 * 1024) / 335, 1e-9, "B의 vruntime");
  c.ok(c.html.includes(`<rect x="${70 + 22 * 1}" y="248" width="21" height="16" style="fill:var(--c2)"/>`) && c.html.includes(`<rect x="70" y="248" width="21" height="16" style="fill:var(--c1)"/>`), "그림 6-2 실행 막대(x = 70 + 22t)");
  c.ok(c.html.includes(`${70 + 22 * 30},${+(230 - 8 * 22).toFixed(1)}"`) && c.html.includes(`${70 + 22 * 30},${+(230 - 8 * f.trace[29][1]).toFixed(1)}"`), "그림 6-2 끝점(y = 230 − 8v)");
  const L = cfs([{ nice: 0 }, { nice: 5 }], 3000, 1).share; c.near(L[0], 1024 / 1359, 0.002, "긴 실행의 몫 = 가중치 비율");
  const three = cfs([{ nice: 0 }, { nice: 0 }, { nice: 5 }], 3000, 1).share; c.near(three[2], 335 / 2383, 0.002, "퀴즈: 0, 0, 5"); c.ok(pct(335 / 2383) === "14.1%", "14.1%"); c.has("335 ÷ 2383 ≈ 14.1%", "퀴즈 해설");
  // 시뮬레이터(300 ms, 2 ms마다): 같으면 반반, 5 차이면 약 3 : 1, 함께 올려도 몫이 같다, 대화형 C는 20%
  const s = (a, b, extra) => cfs([{ nice: a }, { nice: b }].concat(extra || []), 300, 2).share;
  c.ok(Math.abs(s(3, 3)[0] - 0.5) < 0.01, "같으면 반반"); const q = s(0, 5); c.ok(q[0] / q[1] > 2.7 && q[0] / q[1] < 3.3, "5 차이면 약 3 : 1");
  c.ok(Math.abs(s(-5, 0)[0] - s(5, 10)[0]) < 0.01, "함께 10 올려도 몫은 같다");
  const io = s(0, 5, { nice: 0, run: 2, sleep: 8 }); c.near(io[2], 0.2, 0.01, "대화형 C는 20%"); c.near(io[0] / io[1], 1024 / 335, 0.35, "A와 B는 나머지를 가중치대로");
  c.has("C는 자기가 원하는 만큼(20%)을 거의 그대로 받고", "해볼 것");
  c.ok(cfs([{ nice: 19 }], 100, 1).share[0] === 1, "혼자면 nice 19도 100%");
}

// ── 멀티코어
const bal = c.fn("balanceSim");
{
  const P = ["rand", "short", "steal"], agg = {};
  P.forEach((p) => { const rs = OS.range(100, (i) => bal(4, p, 1, i + 1)); agg[p] = { ratio: OS.mean(rs.map((x) => x.end / x.ideal)), idle: OS.mean(rs.map((x) => x.idleWait)), moves: OS.mean(rs.map((x) => x.moves)) }; });
  c.eq(P.map((p) => agg[p].ratio.toFixed(2)), ["1.54", "1.41", "1.20"], "끝/이상");
  c.has("이상적인 끝의 1.54배(무작위), 1.41배(큐가 짧은 코어에), 1.20배(일 훔치기)다", "본문");
  c.ok(agg.steal.moves.toFixed(1) === "7.5", "평균 이동 7.5"); c.has("평균 7.5개의 작업만 옮기면서", "본문 이동");
  const fr = agg.steal.idle / agg.rand.idle; c.ok(fr > 0.2 && fr < 0.3, `노는 시간 약 4분의 1 (${agg.rand.idle} → ${agg.steal.idle})`); c.has("약 4분의 1로 줄였다", "본문 노는 시간");
  // 불변식
  for (const p of P) for (const cores of [2, 4, 8]) for (let sd = 1; sd <= 15; sd++) {
    const m = 3, b = bal(cores, p, m, sd);
    c.ok(b.segs.length === 48 && OS.sum(b.segs.map((x) => x.end - x.start)) === b.total + b.moves * m, "실행 시간의 합 = 일 + 이동 비용");
    c.ok(b.end >= Math.max(...b.len) && b.end >= b.ideal && (p === "steal" || b.moves === 0), "끝 ≥ 가장 긴 작업, 이상적인 끝");
    c.ok(OS.range(cores, (k) => b.segs.filter((x) => x.core === k).sort((u, v) => u.start - v.start)).every((a) => a.every((x, i) => !i || x.start >= a[i - 1].end)), "한 코어는 한 번에 하나");
  }
  const win = OS.range(100, (i) => bal(4, "steal", 5, i + 1).end < bal(4, "rand", 5, i + 1).end).filter(Boolean).length;
  c.ok(win > 50, `이동 비용 5 ms에서도 대개 이득 (${win}/100)`); c.has("이동 비용을 5 ms까지 올려도 대개 이득이다", "해볼 것");
}

// ── 실시간
const rt = c.fn("rtSim");
{
  const U = (T) => OS.sum(T.map((x) => x.C / x.T)), bound = (n) => n * (Math.pow(2, 1 / n) - 1);
  const A = [{ C: 2, T: 5 }, { C: 4, T: 7 }];
  c.ok(U(A).toFixed(3) === "0.971" && bound(2).toFixed(3) === "0.828" && bound(3).toFixed(3) === "0.780" && Math.LN2.toFixed(3) === "0.693" && bound(1) === 1, "U와 한계");
  c.ok(Math.abs(bound(1e6) - Math.LN2) < 1e-6, "n이 커지면 ln 2");
  c.has("U = 2/5 + 4/7 ≈ 0.971", "본문 U"); c.has("n = 2이면 약 0.828, n = 3이면 약 0.780", "본문 한계"); c.has("ln 2 ≈ 0.693", "본문 ln 2");
  const rm = rt(A, "rm", 35), edf = rt(A, "edf", 35);
  c.eq(rm.miss, [{ i: 1, t: 7 }], "RM은 시각 7에 τ2만 놓친다"); c.eq(edf.miss, [], "EDF는 놓치지 않는다");
  c.ok(rm.tl.slice(0, 7).filter((k) => k === 1).length === 3, "시각 7까지 τ2는 3단위"); c.ok(edf.tl[5] === 1, "EDF는 시각 5에 τ2");
  c.has("시각 7까지 τ2가 3단위밖에 실행하지 못하기 때문이다", "본문 RM"); c.has("시각 7: τ2 마감 놓침", "그림 6-4 표시");
  c.ok(c.html.includes(`<rect x="${90 + 19 * 2}" y="${40 + 26}" width="18" height="22" style="fill:var(--c2)"/>`) && c.html.includes(`<rect x="${90 + 19 * 5}" y="${150 + 26}" width="18" height="22" style="fill:var(--c2)"/>`), "그림 6-4 막대(x = 90 + 19t)");
  c.ok(35 === (5 * 7) / 1, "최소공배수 35");
  const W = [{ C: 3, T: 6 }, { C: 4, T: 8 }];
  c.ok(U(W) === 1, "예측: U = 1"); const wr = rt(W, "rm", 24), we = rt(W, "edf", 24);
  c.ok(wr.miss.length > 0 && wr.miss[0].t === 8 && we.miss.length === 0 && we.tl.every((k) => k >= 0), "RM은 놓치고 EDF는 빈틈없이 지킨다");
  c.ok(wr.tl.slice(0, 9).join("") === "000111000", "τ1 0~3, τ2 3~6, τ1 6~9");
  const B = [{ C: 1, T: 4 }, { C: 2, T: 6 }, { C: 1, T: 8 }];
  c.ok(U(B).toFixed(3) === "0.708" && rt(B, "rm", 24).miss.length === 0 && rt(B, "edf", 24).miss.length === 0, "둘째 집합"); c.has("U ≈ 0.708", "본문 둘째 집합");
  const D = [{ C: 3, T: 5 }, { C: 3, T: 7 }], dr = rt(D, "rm", 35), de = rt(D, "edf", 35);
  c.ok(U(D).toFixed(2) === "1.03" && dr.miss.length === 2 && dr.miss.every((m) => m.i === 1) && de.miss.length === 1 && de.miss[0].t === 35, "과부하: RM은 τ2를 두 번, EDF는 마지막에 한 번");
  c.has("과부하(U ≈ 1.03)에서는 둘 다 놓친다. RM은 우선순위가 낮은 τ2를 두 번, EDF는 마지막 마감에서 한 번 놓친다", "해볼 것 ④");
  // 퀴즈: (1,4) (1,5) (2,10)
  const Q = [{ C: 1, T: 4 }, { C: 1, T: 5 }, { C: 2, T: 10 }];
  c.near(U(Q), 0.65, 1e-12, "퀴즈 U"); c.ok(U(Q) <= bound(3) && rt(Q, "rm", 20).miss.length === 0, "퀴즈: RM 가능");
  // 무작위 검증: EDF는 U ≤ 1이면 놓치지 않고 U > 1이면 놓친다. RM은 한계 이하면 놓치지 않는다. 독립 구현과 일정이 같다.
  const ref = (T, pol, H) => { const live = []; const tl = []; for (let t = 0; t < H; t++) { T.forEach((x, i) => { if (t % x.T === 0) live.push({ i, left: x.C, dl: t + x.T }); }); for (let k = live.length - 1; k >= 0; k--) if (live[k].dl <= t) live.splice(k, 1); const cand = live.slice().sort((a, b) => (pol === "rm" ? T[a.i].T - T[b.i].T || a.i - b.i : a.dl - b.dl || a.i - b.i)); const j = cand[0]; tl.push(j ? j.i : -1); if (j && --j.left === 0) live.splice(live.indexOf(j), 1); } return tl; };
  const g = OS.rng(3), gcd = (a, b) => (b ? gcd(b, a % b) : a);
  let edfOk = 0, edfBad = 0, rmOk = 0;
  for (let k = 0; k < 300; k++) {
    const n = 2 + g.int(2), T = OS.range(n, () => { const p = 3 + g.int(10); return { C: 1 + g.int(Math.max(1, Math.floor(p / 2))), T: p }; });
    const H = T.reduce((m, x) => (m * x.T) / gcd(m, x.T), 1); if (H > 3000) continue;
    for (const pol of ["rm", "edf"]) c.eq(rt(T, pol, H).tl, ref(T, pol, H), "독립 구현과 같은 일정");
    const u = U(T), e = rt(T, "edf", H).miss.length;
    if (u <= 1 + 1e-12) { c.ok(e === 0, "U ≤ 1이면 EDF는 지킨다"); edfOk++; } else { c.ok(e > 0, "U > 1이면 누군가 놓친다"); edfBad++; }
    if (u <= bound(n)) { c.ok(rt(T, "rm", H).miss.length === 0, "RM 충분 조건"); rmOk++; }
  }
  c.ok(edfOk > 30 && edfBad > 30 && rmOk > 10, `무작위 집합이 고루 나왔다 (${edfOk}/${edfBad}/${rmOk})`);
  c.has("sched_rt_runtime_us = 950000, sched_rt_period_us = 1000000", "RT 기본값"); c.ok(950000 / 1000000 === 0.95, "0.95초");
}
c.done();
