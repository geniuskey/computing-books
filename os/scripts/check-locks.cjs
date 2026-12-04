/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("locks");
const spinSim = c.fn("spinSim"), tpExp = c.fn("tpExp"), tpSim = c.fn("tpSim"), fairSim = c.fn("fairSim"), bucketSim = c.fn("bucketSim"), rwSim = c.fn("rwSim"), abaRun = c.fn("abaRun");

// 스핀락: 코어 하나, 스레드 4개 (sim-spin 기본값)
{
  const O = { slice: 200, cs: 20, out: 60, sw: 5, T: 60000, rec: 2000 };
  const seeds = OS.range(10, (i) => i + 1);
  const sp = seeds.map((s) => spinSim("spin", 4, O, s).spin);
  c.ok(OS.min(sp) > 0.25 && OS.max(sp) < 0.4, "스레드 4개의 헛돌기는 3분의 1 가까이: " + sp.map((v) => v.toFixed(2)));
  c.near(OS.mean(sp), 1 / 3, 0.04, "헛돌기 평균");
  c.has("3분의 1 가까이를 버린다", "sim-spin 설명");
  seeds.forEach((s) => ["yield", "sleep"].forEach((p) => { const r = spinSim(p, 4, O, s); c.ok(r.spin < 0.01 && r.useful > 0.94, `${p}: 헛돌기 거의 없음, seed ${s}`); c.ok(r.sw > spinSim("spin", 4, O, s).sw, `${p}: 문맥 교환이 조금 는다`); }));
  ["spin", "yield", "sleep"].forEach((p) => c.ok(Math.abs(spinSim(p, 1, O, 1).useful - 1) < 1e-12, `스레드 1개면 같다: ${p}`));
  const s2 = spinSim("spin", 2, O, 1).spin, s4 = spinSim("spin", 4, O, 1).spin, s8 = spinSim("spin", 8, O, 1).spin;
  c.ok(s2 < s4 && s4 < s8 && s8 > 0.5, "스레드를 늘리면 헛돌기가 빠르게 는다");
  const r = spinSim("spin", 4, O, 1);
  c.ok(r.seg.length > 10 && r.seg.every((g) => g.t1 <= 2000 && g.t0 < g.t1 && g.th >= 0 && g.th < 4), "시간표 구간");
  c.ok(r.seg.some((g) => g.kind === "spin" && g.t1 - g.t0 >= 150), "시간표에 슬라이스 통째 헛돌기가 있다(예측 해설)");
  c.ok(r.held > 0, "락 주인이 임계 구역 도중 선점되는 일이 있다");
  c.ok(Math.abs(r.work + r.cs + r.spin + r.sw + r.idle - 1) < 1e-9, "비율 합 1");
}

// 두 단계 락
{
  const a = tpExp(2, 10, 10), b = tpExp(50, 10, 10);
  c.near(a.two, 2.05, 0.005, "평균 2 µs의 두 단계 비용"); c.has("약 2.05 µs", "본문");
  c.near(b.two, 17.25, 0.005, "평균 50 µs의 두 단계 비용"); c.has("약 17.25 µs", "본문");
  c.near(b.opt, 9.06, 0.005, "평균 50 µs의 최선"); c.has("약 9.06 µs", "본문");
  c.ok(b.two / b.opt <= 2 && a.two / a.opt <= 2, "2배 이내");
  c.has("평균이 50 µs로 길어지면 계속 돌기는 50 µs, 잠들기는 10 µs", "본문");
  // 그림 8-1: X(w) = 80 + w·440/30, Y(cost) = 250 − cost·220/30
  const X = (w) => 80 + (w * 440) / 30, Y = (v) => 250 - (v * 220) / 30, f = (v) => String(Math.round(v * 10) / 10);
  c.ok(c.html.includes(`M80 250 L${f(X(30))} ${f(Y(30))}`), "그림 8-1 계속 돌기 선");
  c.ok(c.html.includes(`M80 ${f(Y(10))} H${f(X(30))}`), "그림 8-1 잠들기 선");
  c.ok(c.html.includes(`M80 250 L${f(X(10))} ${f(Y(10))} M${f(X(10))} ${f(Y(20))} H520`), "그림 8-1 두 단계 선(θ = C에서 2C로 뛴다)");
  c.ok(c.html.includes(`M80 250 L${f(X(10))} ${f(Y(10))} H520`), "그림 8-1 최선 min(W, C)");
  // 퀴즈 2: W = 30, θ = C = 10
  { const W = 30, C = 10, th = 10; c.ok((W <= th ? W : th + C) === 20 && Math.min(W, C) === 10, "퀴즈 2: 20 µs와 10 µs"); }
  // 2배 한계를 모든 W에서 확인
  for (let w = 0; w <= 100; w += 0.25) { const cost = w <= 10 ? w : 20; c.ok(cost <= 2 * Math.min(w, 10) + 1e-12, `2배 한계 W=${w}`); }
  // 시뮬레이터: 모든 평균, 두 분포에서 θ = 10이면 2배 이하
  [0.5, 1, 2, 5, 10, 20, 50, 100, 200].forEach((m) => ["exp", "bi"].forEach((d) => { const r = tpSim(d, m, 10, 10, 7); c.ok(r.two / r.opt <= 2, `θ=C 2배 이하: ${d} ${m}`); }));
  { const e = tpSim("exp", 50, 10, 10, 7); c.near(e.two, b.two, 0.5, "표본과 공식(평균 50)"); }
  { const bi = (th) => tpSim("bi", 20, 10, th, 7).two, sp = tpSim("bi", 20, 10, 0, 7).spin; c.ok(bi(10) < 0.7 * 10 && bi(10) < 0.4 * sp && bi(0) === 10, "두 갈래 분포: 조금 돌다 잠드는 쪽이 크게 낫다"); }
  { const r = tpSim("bi", 20, 10, 10, 7); c.near(r.spin, 20, 1, "처음 설정의 계속 돌기 약 20 µs"); c.ok(r.two < 0.65 * 10, "처음 설정의 θ = 10은 훨씬 적다"); c.has("θ = 10이 곧바로 잠들기(10 µs)와 계속 돌기(약 20 µs)보다 훨씬 적게 버린다", "sim-twophase 설명"); c.ok(c.html.includes('id="tp-m" min="0" max="8" value="5"') && c.html.includes('data-value="bi" class="on"'), "처음 설정 = 두 갈래, MS[5] = 20"); }
}

// 공정성
{
  const o = { out: 0.3, hop: 1, cs: 1, K: 4000 };
  [1, 2, 3, 4, 5].forEach((s) => {
    const A = fairSim("tas", 4, o, s), B = fairSim("ticket", 4, o, s);
    c.ok(OS.max(B.got) - OS.min(B.got) <= 2 && B.maxRun === 1, `티켓 락은 돌아가며 얻는다: seed ${s}`);
    c.ok(A.maxRun >= 20, `TAS 수십 번 연속: ${A.maxRun}`);
    c.ok(A.maxWait / B.maxWait >= 10, `가장 긴 대기가 몇십 배: ${(A.maxWait / B.maxWait).toFixed(1)}`);
    c.ok(A.rate > B.rate * 1.3, "TAS 처리량이 더 높다");
    c.eq(OS.sum(A.got), 4000, "합 4,000");
  });
  const L = fairSim("tas", 4, { out: 3, hop: 1, cs: 1, K: 4000 }, 1);
  c.ok(OS.max(L.got) / OS.min(L.got) < 1.1 && L.maxRun < 15, "바깥 일이 길면 TAS도 공평해진다");
}

// 락 하나의 천장
{
  const tin = 2, tout = 6;
  c.ok(1e6 / (tin + tout) === 125000 && 1e6 / tin === 500000 && (tin + tout) / tin === 4, "125,000건, 50만 건, 4배");
  c.has("초당 125,000건", "본문"); c.has("1 ÷ 2 µs = 500,000번", "본문"); c.has("초당 50만 건, 즉 스레드 하나의 4배", "본문");
  c.near(1 / (0.25 + 0.75 / 8), 2.9, 0.01, "암달 2.9배"); c.has("약 2.9배", "예측 보기");
  c.near(1 / (0.1 + 0.9 / 32), 7.8, 0.01, "퀴즈 5 암달 7.8배"); c.ok((1 + 9) / 1 === 10, "퀴즈 5 천장 10배");
  const o = (h) => ({ tin, tout, hot: h, T: 20000 });
  const one = OS.range(16, (i) => bucketSim(i + 1, 1, o(0), i + 1).speedup);
  one.forEach((v, i) => c.ok(v <= 4.15 && v <= i + 1 + 0.1, `락 하나 천장 N=${i + 1}: ${v.toFixed(2)}`));
  c.near(one[15], 4, 0.15, "16개면 약 4배(예측 해설)");
  c.ok(one[3] < 3.4, "스레드 4개에서 이미 4배에 꽤 못 미친다");
  const b64 = OS.range(16, (i) => bucketSim(i + 1, 64, o(0), i + 1).speedup);
  c.ok(b64[15] > 15 && b64[7] > 7.6, "버킷 64개면 대각선에 붙는다");
  const hot = bucketSim(16, 64, o(0.5), 16).speedup, bound = (tin + tout) / (tin * (0.5 + 0.5 / 64));
  c.ok(hot <= bound + 0.1 && hot > 7, `인기 키 50%의 천장 ${hot.toFixed(2)} ≤ ${bound.toFixed(2)}`);
  c.near((1 / (0.5 * tin)) * (tin + tout), 8, 1e-12, "1 ÷ (0.5 × 2 µs)는 스레드 하나의 8배");
}

// 읽기-쓰기 락
{
  const o = { tr: 4, tw: 4, tout: 2, T: 50000 };
  [1, 2, 3].forEach((s) => {
    const [m, r, w] = ["mutex", "reader", "writer"].map((p) => rwSim(p, 8, 0.05, o, s));
    c.ok(r.wMean > 10 * w.wMean, `5%: 읽기 선호의 쓰기 대기가 열 배 넘게: ${(r.wMean / w.wMean).toFixed(1)}`);
    c.ok(r.rate < w.rate && m.rate < r.rate, "5%: 처리량 뮤텍스 < 읽기 선호 < 쓰기 선호");
    const h = ["mutex", "reader", "writer"].map((p) => rwSim(p, 8, 0.5, o, s).rate);
    c.ok(OS.max(h) - OS.min(h) < 0.5 * (w.rate - m.rate), "50%: 차이가 좁아진다");
  });
}

// ABA
{
  const MID = [1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2];
  const bad = abaRun(MID, false), good = abaRun(MID, true), seq = abaRun([1, 1, 1], false);
  c.ok(bad.broken && bad.list.join() === "B,C" && bad.own[2].includes("B"), "태그 없음: B가 스택과 T2에 동시에");
  c.ok(bad.log[bad.log.length - 1].ok && /CAS\(top, A → B\) 성공/.test(bad.log[bad.log.length - 1].text), "마지막 CAS가 성공");
  c.ok(!good.broken && good.list.join() === "C" && good.own[1].join() === "A" && good.own[2].join() === "B", "태그: 올바름(top → C)");
  c.ok(good.log.some((e) => !e.ok && /A·0/.test(e.text)) && good.log.some((e) => /A·3/.test(e.text)), "태그 0에서 3으로 바뀌어 CAS 실패");
  c.has("번호가 0에서 3으로 바뀌었으므로", "예측 해설");
  c.ok(!seq.broken, "끼어들지 않으면 태그 없이도 맞다");
  c.has("top → C(T1이 A를, T2가 B를 가짐)", "그림 8-4");
}
c.done();
