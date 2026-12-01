/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("abtest");
const n0 = (v) => Math.round(v).toLocaleString("en-US"), pc = (v, d = 1) => (v * 100).toFixed(d) + "%", pp = (v, d = 2) => (v < 0 ? "−" : "+") + Math.abs(v * 100).toFixed(d);
// 표본 크기
const n = S.nProps(0.04, 0.044); c.ok(n === 39473, "집단당 표본 수"); c.has(`집단당 ${n0(n)}명`, "표본 수"); c.has(`합치면 ${n0(2 * n)}명`, "합계"); c.ok(c.text.includes("39{,}473"), "수식의 표본 수");
c.near(S.norm.inv(0.975), 1.96, 5e-4, "분위수"); c.near(S.norm.inv(0.8), 0.842, 5e-4, "분위수");
c.has(`집단당 ${n0(S.nProps(0.04, 0.042))}명으로 약 네 배`, "MDE 절반"); c.has(`집단당 ${n0(S.nProps(0.04, 0.041))}명이 필요했을`, "0.1%p");
c.near((S.norm.inv(0.975) / (S.norm.inv(0.975) + S.norm.inv(0.8))) * 0.4, 0.28, 0.002, "유의해지는 관측 차이"); c.has("약 0.28%p만", "표기");
{ const x = Math.round(0.04 * n), q = S.propTest(x, n, x + Math.ceil(0.0028 * n), n); c.ok(q.p < 0.05, "0.28%p면 유의"); }
// 트리거
const nt = S.nProps(0.2, 0.22); c.has(`집단당 ${n0(nt)}명이 필요하고`, "트리거"); c.has(`${n0(nt / 0.2)}명이다`, "배정 환산"); c.near(1 - nt / 0.2 / n, 0.18, 0.005, "18% 적다"); c.near(0.2 * 0.2, 0.04, 1e-12, "희석"); c.near(0.2 * 0.22, 0.044, 1e-12, "희석"); c.near(152 / 760, 0.2, 1e-12, "그림 18-3 너비");
// 고유 사용자와 기간
const uq = c.fn("uniqueUsers"), plan = c.fn("planN"), u = (d) => uq(d, 10000, 0.6, 0.2);
{ const r = S.rng(4), M = 30000, seen = new Uint8Array(M); let one = 0, reg = 0, visits = 0; for (let d = 1; d <= 7; d++) { one += 4000; visits += 4000; for (let i = 0; i < M; i++) if (r() < 0.2) { visits++; if (!seen[i]) { seen[i] = 1; reg++; } } } c.near(one + reg, u(7), 350, "고유 사용자 모형을 직접 시뮬레이션"); c.near(visits, 70000, 500, "방문 수"); }
c.has(`약 ${n0(Math.round(u(7) / 100) * 100)}명이다. 13일째`, "7일"); c.has(`약 ${n0(Math.round(u(13) / 100) * 100)}명이 되어`, "13일"); c.ok(u(12) < 2 * n && u(13) >= 2 * n, "13일째에 넘는다"); c.has(`약 ${n0(Math.round(u(14) / 100) * 100)}명이다. 마지막 날`, "14일"); c.ok(Math.ceil((2 * n) / 10000) === 8, "방문 수로 계산하면 8일");
{ const q = plan(0.04, 0.044, 0.5, 0.8); c.ok(q.a === n && q.b === n, "planN = nProps"); const t = plan(0.04, 0.044, 0.1, 0.8); c.has(`${n0(t.a + t.b)}명이 필요하다`, "10:90"); c.near((t.a + t.b) / (2 * n), 2.88, 0.01, "2.9배"); const se = Math.sqrt((0.04 * 0.96) / t.a + (0.044 * 0.956) / t.b); c.near(S.powerZ(0.004 / se), 0.8, 1e-3, "10:90의 검정력"); }
{ const t = plan(0.04, 0.042, 0.5, 0.8); let d = 1; while (u(d) < t.a + t.b) d++; c.ok(Math.ceil(d / 7) === 10, "MDE 5%는 10주"); }
for (const p of [0.01, 0.2]) for (const m of [1.05, 1.3]) for (const s of [0.1, 0.5]) for (const w of [0.8, 0.9]) { const t = plan(p, p * m, s, w); c.ok(t.a > 0 && t.b > 0 && Number.isFinite(t.a + t.b), "극단값"); }
// 배분과 검정력(그림 18-4)
const pw = (s) => S.powerZ(0.004 / Math.sqrt((0.04 * 0.96) / (2 * n * (1 - s)) + (0.044 * 0.956) / (2 * n * s)));
c.has(`50:50 → ${pc(pw(0.5))}`, "50:50"); c.has(`B 20% → ${pc(pw(0.2))}`, "20%"); c.has(`B 10% → ${pc(pw(0.1))}`, "10%"); c.has(`${pc(pw(0.5))}에서 ${pc(pw(0.1))}로`, "본문"); c.ok(pw(0.1) < pw(0.9), "대칭이 아니다");
{ const pts = [...c.html.match(/<path d="(M102\.0,216\.0[^"]+)"/)[1].matchAll(/([\d.]+),([\d.]+)/g)].map((m) => [+m[1], +m[2]]); c.ok(pts.length === 49, "곡선의 점 49개"); for (const [x, y] of pts) c.near(240 - 200 * pw((x - 90) / 600), y, 0.06, "그림 18-4 곡선"); }
// SRM 예
{ const g = S.chi2Gof([41220, 39780], [1, 1]); c.near(g.stat, 25.6, 1e-9, "SRM 카이제곱"); c.near(g.p, 4.2e-7, 1e-9, "SRM p"); c.near(1440 / 81000, 0.018, 3e-4, "1.8%"); c.ok(S.chi2Gof([50800, 49200], [1, 1]).p < 1e-6, "퀴즈 SRM"); }
// 예시 실험
const A = [40188, 1603], B = [39914, 1748], t = S.propTest(A[1], A[0], B[1], B[0]), g = S.chi2Gof([A[0], B[0]], [1, 1]);
c.has(`${n0(A[0] + B[0])}명으로 예상한`, "전체 인원"); c.has(`기대한 ${n0((A[0] + B[0]) / 2)}명씩`, "기대 인원"); c.has(`χ² = ${g.stat.toFixed(2)}, p = ${g.p.toFixed(3)}`, "SRM"); c.ok(A[0] + B[0] > 2 * n, "필요 인원을 넘었다");
c.has(`A ${pc(t.pa, 2)}, B ${pc(t.pb, 2)}`, "구매율"); c.has(`${pp(t.diff)}%p (95% 신뢰구간 ${pp(t.lo)} ~ ${pp(t.hi)}%p)`, "차이"); c.near(t.p, 0.006, 5e-4, "p"); c.ok(t.lo > 0.001, "아래쪽 끝이 δ를 넘는다"); c.near(t.diff * 1000, 3.9, 0.05, "1,000명당");
const rr = t.pb / t.pa, sl = Math.sqrt(1 / A[1] - 1 / A[0] + 1 / B[1] - 1 / B[0]), rl = Math.exp(Math.log(rr) - 1.959964 * sl) - 1, rh = Math.exp(Math.log(rr) + 1.959964 * sl) - 1;
c.has(`+${pc(rr - 1)} (95% 신뢰구간 +${pc(rl)} ~ +${pc(rh)})`, "상대 차이");
{ const r = S.rng(3), v = S.range(4000, () => r.binom(B[0], t.pb) / B[0] / (r.binom(A[0], t.pa) / A[0]) - 1); c.near(S.quantile(v, 0.025), rl, 0.006, "상대 구간(모수 부트스트랩)"); c.near(S.quantile(v, 0.975), rh, 0.006, "상대 구간(모수 부트스트랩)"); }
const yr = 10000 * 0.04 * 365; c.has(`1년에 ${n0(yr)}건`, "연간 주문"); c.near(yr * rl, 4000, 60, "하한 건수"); c.near(yr * rh, 25300, 60, "상한 건수"); c.near(yr * (rr - 1), 14300, 60, "점추정 건수");
c.near((yr * rl * 28000) / 1e8, 1.1, 0.05, "하한 매출"); c.near((yr * rh * 28000) / 1e8, 7.1, 0.05, "상한 매출"); c.near((yr * (rr - 1) * 28000) / 1e8, 4.0, 0.05, "점추정 매출"); c.has("1.1억~7.1억 원", "매출 범위");
for (const [a, b, lim] of [[201, 215, 0.002], [96, 104, 0.001]]) { const q = S.propTest(a, A[0], b, B[0]); c.has(`${a}명, ${pc(q.pa, 2)}`, "가드레일 A"); c.has(`${b}명, ${pc(q.pb, 2)}`, "가드레일 B"); c.has(`${pp(q.diff)}%p (${pp(q.lo)} ~ ${pp(q.hi)})`, "가드레일 구간"); c.ok(q.hi < lim, "한계 안쪽"); c.has(`${pp(lim)}%p`, "한계"); }
// 하위집단(모바일: 862/26,120과 980/25,960, PC는 나머지)
{ const m = S.propTest(862, 26120, 980, 25960), d = S.propTest(A[1] - 862, A[0] - 26120, B[1] - 980, B[0] - 25960), df = m.diff - d.diff, se = Math.hypot(m.se, d.se); c.has(`모바일에서는 ${pp(m.diff)}%p(p = ${m.p.toFixed(3)})`, "모바일"); c.has(`PC에서는 ${pp(d.diff)}%p(p = ${d.p.toFixed(3)})`, "PC"); c.has(`${pp(df)}%p(95% 신뢰구간 ${pp(df - 1.96 * se)} ~ ${pp(df + 1.96 * se)}`, "효과 차이"); c.near(2 * S.norm.sf(Math.abs(df / se)), 0.449, 6e-4, "상호작용 p"); }
// 해시: 일관성, 균형, 소금값에 따른 독립성
const bk = c.fn("bucketOf", ["hashId"]), hash = c.fn("hashId");
c.ok(hash("a") === hash("a") && hash("a") !== hash("b") && hash("x") >= 0 && hash("x") <= 0xffffffff, "같은 입력은 같은 값");
{ const ps = [], pi = []; for (let k = 0; k < 60; k++) { const s1 = "cart-button-" + (2026 + k), s2 = "search-rank-" + (2026 + k), bins = new Array(100).fill(0), tab = [[0, 0], [0, 0]]; for (let i = 1; i <= 4000; i++) { const a = bk(s1, i), b = bk(s2, i); bins[a]++; tab[+(a >= 50)][+(b >= 50)]++; } ps.push(S.chi2Gof(bins, bins.map(() => 1)).p); pi.push(S.chi2Table(tab).p); } for (const v of [ps, pi]) { c.ok(v.filter((p) => p < 0.05).length <= 9 && Math.min(...v) > 1e-4, "소금값 60개의 균형·독립성"); c.near(S.mean(v), 0.5, 0.13, "p값이 고르게 퍼진다"); } }
{ let same = 0, moved = 0; for (let i = 1; i <= 2000; i++) { const b = bk("cart-button-2026", i); same += +(b === bk("cart-button-2026", i)); if (b >= 80 && !(b >= 50)) moved++; } c.ok(same === 2000 && moved === 0, "비율을 늘려도 B는 B에 남는다"); }
// A/A
const aa = c.fn("aaSim"), rate = (q) => q.filter((o) => o.p < 0.05).length / q.length;
for (const s of [11, 12, 13, 14]) c.near(rate(aa(40000, 0, 1000, s)), 0.05, 0.021, "정상 장치의 거짓 양성률"); { const x = rate(aa(40000, 0.1, 1000, 11)); c.ok(x > 0.5, "누락 10%"); c.ok(rate(aa(100000, 0.1, 1000, 11)) > x, "인원을 늘리면 더 자주"); }
// SRM 시뮬레이터
const sr = c.fn("srmSim"), bias = (0.8 * 0.045 + 0.2 * 0.85 * 0.02) / 0.97 - 0.04; c.near(0.8 * 0.045 + 0.2 * 0.02, 0.04, 1e-12, "전체 4%"); c.near(bias, 0.0006, 5e-5, "+0.06%p");
for (const s of [2, 3, 4]) { const q = sr(0.15, 80000, 300, s); c.ok(q.filter((o) => o.srm < 0.001).length / 300 > 0.75 && rate(q) < 0.14, "SRM은 대부분, 구매율은 드물게"); c.near(S.mean(q.map((o) => o.diff)), bias, 0.0004, "거짓 차이"); c.ok(sr(0.15, 10000, 300, s).filter((o) => o.srm < 0.001).length < 40, "10,000명이면 놓친다"); }
c.ok(sr(0.15, 80000, 1, 2)[0].srm < 0.001, "처음 화면의 첫 실험은 경보"); c.near(S.mean(sr(0, 80000, 300, 9).map((o) => +(o.srm < 0.05))), 0.05, 0.04, "누락이 없으면 정상"); c.near(S.norm.inv(0.9995), 3.2905, 1e-3, "SRM 띠");
// 판정
const vd = c.fn("verdict"), judge = (a, b, N, d) => { const q = S.propTest(a * N, N, b * N, N); return vd(q.lo * 100, q.hi * 100, d); };
c.ok(judge(0.04, 0.042, 40000, 0.1) === "아직 알 수 없음", "처음 설정"); c.ok(judge(0.04, 0.042, 200000, 0.1) === "개선, 크기는 불확실", "20만 명"); c.ok(judge(0.04, 0.0405, 400000, 0.2) === "실질적으로 비슷", "동등"); c.ok(judge(0.04, 0.044, 400000, 0.1) === "실질적으로 개선" && vd(t.lo * 100, t.hi * 100, 0.1) === "실질적으로 개선", "개선");
c.ok(vd(-0.15, 0.05, 0.2) === "실질적으로 비슷" && vd(-0.5, 0.05, 0.1) === "의미 있는 개선은 배제" && vd(-0.5, -0.2, 0.1) === "실질적으로 악화" && vd(-0.5, -0.05, 0.1) === "악화, 크기는 불확실", "나머지 판정");
// 그림 18-5: 0 = 240, δ = 40
for (const [lo, hi, v] of [[300, 400, "실질적으로 개선"], [250, 350, "개선, 크기는 불확실"], [215, 265, "실질적으로 비슷"], [180, 340, "아직 알 수 없음"], [110, 190, "실질적으로 악화"]]) { c.ok(vd(lo - 240, hi - 240, 40) === v && c.html.includes(`M${lo} `) && c.html.includes(`cx="${(lo + hi) / 2}"`), "그림 18-5 " + v); }
c.done();
