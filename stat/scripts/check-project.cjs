/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("project");
const n0 = (v) => Math.round(v).toLocaleString("en-US"), pc = (v, d = 1) => (v * 100).toFixed(d) + "%", pp = (v, d = 2) => (v < 0 ? "−" : "+") + Math.abs(v * 100).toFixed(d);
const make = c.fn("makeData"), clean = c.fn("cleanData"), month = c.fn("monthRate"), decompose = c.fn("decompose"), KM = c.fn("kaplanMeier"), at = c.fn("survAt"), observe = c.fn("observe"), arm = c.fn("armResult"), net = c.fn("netDraws");
const seed = +c.html.match(/const SEED = (\d+)/)[1], raw = make(seed);
c.has(`시드 ${seed}으로 만든 가상의 원본 ${n0(raw.length)}행`, "원본 행 수"); c.ok(JSON.stringify(make(seed)) === JSON.stringify(raw), "같은 시드는 같은 자료");
// ② 정제 기록
const steps = [[{}, false, "처음 보고(원본, 그달의 모든 해지)"], [{ dup: 1 }, false, "구독 번호의 중복 제거"], [{ dup: 1, test: 1 }, false, "시험 계정 제외"], [{ dup: 1, test: 1, date: 1 }, false, "해지일 11건 수정"], [{ dup: 1, test: 1, date: 1 }, true, "월초 활성 구독자만 분자에 포함"]];
for (const [opt, cohort, name] of steps) { const d = clean(raw, opt).rows; c.has(`${name} ${n0(d.length)} ${[300, 330].map((t) => pc(month(d, t, cohort).rate, 2)).join(" ")}`, name); }
const rows = clean(raw, { dup: 1, test: 1, date: 1 }).rows, M0 = month(rows, 300, true), M1 = month(rows, 330, true), all1 = month(rows, 330, false), active = rows.filter((o) => o.end === null).length;
c.ok(new Set(rows.map((o) => o.id)).size === rows.length && rows.every((o) => !o.test && (o.end === null || o.end >= o.start)), "정제 후에는 중복·시험 계정·잘못된 날짜가 없다");
c.has(`중복이 ${raw.length - clean(raw, { dup: 1 }).rows.length}행`, "중복"); c.has(`시험 계정 ${raw.filter((o) => o.test).length}개`, "시험 계정"); c.has(`빠른 ${rows.filter((o) => o.badDate).length}건`, "날짜"); { const k = rows.filter((o) => o.channel === null).length; c.has(`비어 있는 ${k}건`, "채널 결측"); c.ok(clean(raw, { dup: 1, test: 1, date: 1, miss: 1 }).rows.length === rows.length - k, "결측 삭제"); c.has(`행이 ${k}개 줄어든다`, "결측 삭제 표기"); }
c.ok(clean(raw, {}).rows.filter((o) => o.badDate).every((o) => o.end < o.start), "고치기 전에는 해지일이 가입일보다 빠르다");
// ① 분모
c.has(`${M1.k}/${n0(M1.n)} = ${pc(M1.rate, 2)}`, "월초 활성"); c.has(`${all1.k}/${n0(M1.n)} = ${pc(all1.rate, 2)}`, "모든 해지"); c.has(`${all1.k}/${n0(active)} = ${pc(all1.k / active, 2)}`, "월말 활성");
{ // 월초·월말 재고가 맞는지: 월초 + 신규 − 해지 = 월말
  const joined = rows.filter((o) => o.start >= 330).length; c.ok(M1.n + joined - all1.k === active, "월초 + 신규 − 모든 해지 = 월말"); }
// ③ 분해
const gone = (d, e) => d.filter((o) => o.end !== null && o.end < e).length, group = (keys) => keys.map(([name, f]) => { const a = M0.base.filter((o) => f(o, 300)), b = M1.base.filter((o) => f(o, 330)); return { name, na: a.length, nb: b.length, ka: gone(a, 330), kb: gone(b, 361), w0: a.length / M0.n, w1: b.length / M1.n, r0: gone(a, 330) / a.length, r1: gone(b, 361) / b.length }; });
const G = group([["검색"], ["제휴"], ["광고"], ["모름"]].map(([n]) => [n, (o) => (o.channel || "모름") === n])), D = decompose(G), mix = S.sum(D.map((x) => x.mix)), rate = S.sum(D.map((x) => x.rate)), dr = M1.rate - M0.rate;
for (const g of G) { const t = S.propTest(g.ka, g.na, g.kb, g.nb); c.has(`${g.name} ${pc(g.w0)} ${pc(g.w1)} ${g.ka}/${n0(g.na)} = ${pc(g.r0)} ${g.kb}/${n0(g.nb)} = ${pc(g.r1)} ${pp(t.diff)}%p (${pp(t.lo)} ~ ${pp(t.hi)})`, "채널 표 " + g.name); c.ok(t.lo < 0 && t.hi > 0, "구간이 0을 포함"); }
c.near(mix + rate, dr, 1e-12, "분해의 합"); c.has(`구성 효과가 ${pp(mix)}%p, 비율 효과가 ${pp(rate)}%p이고 합은 ${pp(dr)}%p`, "분해"); c.has(`${pp(dr)}%p는 채널 기준으로 ${pp(mix)}%p와 ${pp(rate)}%p`, "핵심 정리");
{ const r = S.rng(1); for (let q = 0; q < 50; q++) { const w = () => { const v = S.range(4, () => r.exp()), s = S.sum(v); return v.map((x) => x / s); }, a = w(), b = w(), g = S.range(4, (i) => ({ w0: a[i], w1: b[i], r0: r(), r1: r() })), d = decompose(g); c.near(S.sum(d.map((x) => x.mix + x.rate)), S.sum(g.map((x) => x.w1 * x.r1 - x.w0 * x.r0)), 1e-12, "임의의 값에서도 합이 맞는다"); } }
const TN = group([["신규", (o, t) => t - o.start < 30], ["중간", (o, t) => t - o.start >= 30 && t - o.start < 120], ["오래", (o, t) => t - o.start >= 120]]), TD = decompose(TN);
c.has(`구성 효과는 ${pp(S.sum(TD.map((x) => x.mix)))}%p, 비율 효과는 ${pp(S.sum(TD.map((x) => x.rate)))}%p가 된다`, "가입 기간 기준"); c.has(`${pc(TN[0].r0)}에서 ${pc(TN[0].r1)}로 높아졌기`, "신규 해지율");
// ④ 구간
const T = S.propTest(M0.k, M0.n, M1.k, M1.n);
c.has(`${n0(M0.n)}명 중 ${M0.k}명, 이번 달은 ${n0(M1.n)}명 중 ${M1.k}명`, "해지 수"); c.has(`차이는 ${pp(T.diff)}%p이고 95% 신뢰구간은 ${pp(T.lo)} ~ ${pp(T.hi)}%p다(p = ${T.p.toFixed(3)})`, "차이"); c.has(`${pc(M0.rate, 2)}에서 ${pc(M1.rate, 2)}로 ${(dr * 100).toFixed(2)}%p`, "해지율");
// ⑤ 카플란–마이어: 손계산 예와 독립적인 구현
{ const k = KM([2, 3, 4, 4, 5, 7], [1, 0, 1, 1, 0, 1]); c.ok(k.length === 3 && k.map((x) => x.risk).join() === "6,4,1" && k.map((x) => x.d).join() === "1,2,1", "위험집단"); c.has(`= ${k[1].s.toFixed(3)}`, "손계산"); c.near(k[0].s, 5 / 6, 1e-12, "2개월"); c.near(k[1].s, 5 / 12, 1e-12, "4개월"); c.near(k[2].s, 0, 1e-12, "7개월"); c.has(`추정은 ${pc(k[1].s)}다`, "41.7%"); c.near(k[1].se, (5 / 12) * Math.sqrt(1 / 30 + 2 / 8), 1e-12, "그린우드"); c.has("1/4 = 25%", "해지자만"); c.has("3/6 = 50%", "모두 남음"); }
{ // 절단이 없으면 경험적 생존함수와 같고, 동점에서는 해지를 먼저 센다
  const r = S.rng(2), x = S.range(300, () => Math.ceil(r.exp(8))), k = KM(x, x.map(() => 1)); for (const d of [1, 5, 12]) { const p = x.filter((v) => v > d).length / 300, v = at(k, d); c.near(v.s, p, 1e-12, "절단이 없는 경우"); c.near(v.se, Math.sqrt((p * (1 - p)) / 300), 1e-12, "절단이 없으면 이항 표준오차"); } c.near(KM([3, 3], [0, 1])[0].s, 0.5, 1e-12, "동점");
  const naive = (t, e, day) => { let s = 1; for (const u of [...new Set(t.filter((v, i) => e[i] && v <= day))].sort((a, b) => a - b)) s *= 1 - t.filter((v, i) => v === u && e[i]).length / t.filter((v) => v >= u).length; return s; };
  const tt = S.range(400, () => Math.ceil(r.exp(10))), e = tt.map(() => r.bern(0.6)), kk = KM(tt, e); for (const d of [2, 9, 25]) c.near(at(kk, d).s, naive(tt, e, d), 1e-10, "정의대로 다시 계산"); }
const ch = (n) => rows.filter((o) => o.channel === n), surv = (n, q, kind, day, s = 21) => { const o = observe(ch(n), q, kind, s); return { ...at(KM(o.t, o.e), day), cens: 1 - S.mean(o.e), o }; }, truth = (n, d) => ch(n).filter((o) => o.life > d).length / ch(n).length;
{ const a = surv("광고", 0, "random", 90), ev = a.o.t.filter((_, i) => a.o.e[i]), N = a.o.t.length; c.has(`광고로 가입한 ${n0(N)}명 중 ${pc(a.cens, 0)}는`, "광고 절단"); c.has(`생존율은 ${pc(a.s)}이고 정답은 ${pc(truth("광고", 90))}다`, "90일"); c.has(`해지자만 쓰면 ${pc(ev.filter((t) => t > 90).length / ev.length)}로`, "해지자만"); c.has(`모두 남았다고 보면 ${pc(1 - ev.filter((t) => t <= 90).length / N)}로`, "모두 남음"); }
for (const n of ["검색", "제휴", "광고"]) for (const d of [60, 180]) { const v = surv(n, 0, "random", d); c.ok(Math.abs(v.s - truth(n, d)) < 2.5 * v.se, "정답 근처 " + n + d); }
for (const s of [21, 22, 23]) { const a = surv("광고", 0.6, "random", 90, s), z = surv("광고", 0, "random", 90), b = surv("광고", 0.6, "info", 90, s); c.ok(Math.abs(a.s - truth("광고", 90)) < 2.6 * a.se && a.se > z.se && a.cens > z.cens, "무관한 절단은 구간만 넓힌다"); c.ok(b.s > truth("광고", 90) + 0.1 && surv("광고", 0.3, "info", 90, s).s < b.s, "해지를 숨기면 높게 치우친다"); }
for (const kind of ["random", "info"]) for (const n of ["검색", "광고"]) { const v = surv(n, 0.8, kind, 324); c.ok(v.s >= 0 && v.s <= 1 && Number.isFinite(v.se), "극단값"); }
// 생성 모형의 분포: 채널별 월 해지 위험
{ const big = [1, 2, 3, 4].flatMap((s) => make(s)).filter((o) => !o.test); for (const [n, h] of [["검색", 0.04], ["광고", 0.1]]) { const x = big.filter((o) => o.channel === n); c.near(x.filter((o) => o.life < 30).length / x.length, n === "광고" ? 0.107 : 0.041, 0.012, "첫 30일 해지 " + n + h); } }
// ⑥ 로지스틱 회귀와 누수
const X = (m, t0, leak) => m.base.map((o) => [+(o.channel === "광고"), +(o.channel === "제휴"), +(o.channel === null), +(t0 - o.start < 30), o.visits].concat(leak ? [o.ask] : [])), Y = (m, t0) => m.base.map((o) => +(o.end !== null && o.end < t0 + 30.001));
const fit = S.logit(X(M1, 330), Y(M1, 330)); c.ok(fit.converged, "수렴"); c.ok(S.sum(Y(M1, 330)) === M1.k, "해지 수");
["광고 채널 검색 채널", "제휴 채널 검색 채널", "채널 모름 검색 채널", "가입한 지 30일 미만 30일 이상", "가입 전 방문일이 하루 많음 —"].forEach((name, i) => { const b = fit.coef[i + 1], s = fit.se[i + 1]; c.has(`${name} ${Math.exp(b).toFixed(2)} (${Math.exp(b - 1.96 * s).toFixed(2)} ~ ${Math.exp(b + 1.96 * s).toFixed(2)})`, name); });
c.near(1 - fit.or[5], 0.17, 0.005, "오즈 17% 감소");
const auc = (m, y, x) => { const p = x.map(m.prob); return S.mannWhitney(p.filter((_, i) => !y[i]), p.filter((_, i) => y[i])).auc; };
c.near(auc(S.logit(X(M0, 300), Y(M0, 300)), Y(M1, 330), X(M1, 330)), 0.68, 0.005, "시간을 나눈 AUC"); c.near(auc(S.logit(X(M1, 330, true), Y(M1, 330)), Y(M1, 330), X(M1, 330, true)), 0.97, 0.005, "누수 AUC");
{ const y = Y(M1, 330); c.near(S.mean(M1.base.filter((_, i) => y[i]).map((o) => o.ask)), 0.94, 0.005, "해지자의 기록"); c.near(S.mean(M1.base.filter((_, i) => !y[i]).map((o) => o.ask)), 0.02, 0.005, "남은 사람의 기록"); }
// ⑦ 실험
const E = { all: arm(rows, 0, 99), low: arm(rows, 0, 1), mid: arm(rows, 2, 5), high: arm(rows, 6, 99) };
c.has(`활성이던 ${n0(active)}명`, "실험 대상"); c.ok(E.all.na + E.all.nb === active && E.low.na + E.mid.na + E.high.na === E.all.na && E.low.kb + E.mid.kb + E.high.kb === E.all.kb, "집단 합계"); c.has(`대조군은 ${n0(E.all.na)}명, 메시지 집단은 ${n0(E.all.nb)}명으로 SRM 검정의 p값은 ${S.chi2Gof([E.all.na, E.all.nb], [1, 1]).p.toFixed(3)}`, "SRM");
for (const [k, name] of [["all", "전체"], ["low", "방문 0~1일"], ["mid", "방문 2~5일"], ["high", "방문 6일 이상"]]) {
  const e = E[k]; c.has(`${name} ${e.ka}/${n0(e.na)} = ${pc(e.pa)} ${e.kb}/${n0(e.nb)} = ${pc(e.pb)} ${pp(e.diff, 1)}%p (${pp(e.lo, 1)} ~ ${pp(e.hi, 1)})`, "실험 표 " + name); c.has(`${pc(e.pa)} → ${pc(e.pb)}`, "그림 21-4 글자");
  const x = (v) => 470 + 2800 * v, m = c.html.match(new RegExp(`M${x(e.lo).toFixed(1).replace(".", "\\.")} \\d+ H${x(e.hi).toFixed(1).replace(".", "\\.")}`)); c.ok(m, "그림 21-4 구간 " + name); c.ok([...c.html.matchAll(/<circle cx="([\d.]+)" cy="\d+" r="7"/g)].some((q) => Math.abs(q[1] - x(e.diff)) < 0.06), "그림 21-4 점 " + name); }
c.ok(E.low.pa > E.mid.pa && E.mid.pa > E.high.pa && E.mid.hi < 0 && E.low.lo < 0 && E.low.hi > 0 && E.high.hi > 0 && E.all.hi > 0, "이야기와 자료가 맞는다");
{ const g = [E.low, E.mid, E.high], h = S.holm(g.map((e) => e.p))[1], w = g.map((e) => 1 / e.se ** 2), m = S.weightedMean(g.map((e) => e.diff), w), Q = S.sum(g.map((e, i) => w[i] * (e.diff - m) ** 2)); c.has(`p값은 ${E.mid.p.toFixed(4)}이고, 세 집단의 p값을 홀름 방법으로 보정해도 ${h.toFixed(4)}`, "홀름"); c.has(`검정한 p값은 ${S.chi2.sf(Q, 2).toFixed(3)}로`, "이질성 검정"); }
// ⑧ 결정
c.near(500 / 24000, 0.021, 5e-4, "손익분기점"); c.has("500 ÷ 24,000 ≈ 2.1%p", "손익분기점"); c.has(`추정값보다 ${pc(1 - 500 / 24000 / -E.mid.diff, 0)} 넘게`, "43%"); c.has(`집단당 ${n0(S.nProps(0.115, 0.115 - 500 / 24000))}명이 필요하다`, "확인 실험"); c.has(`활성 구독자는 ${n0(E.mid.na + E.mid.nb)}명뿐`, "2~5일 집단 크기");
const draw = (k, s = 5, shrink = 0) => net(E[k], 500, 24000, 0.5, shrink, 20000, s), loss = (d) => d.filter((v) => v < 0).length / d.length;
for (const s of [5, 6]) { const m = draw("mid", s), a = draw("all", s); c.near(S.mean(m), 37, 1, "2~5일 기대 순이익"); c.near(loss(m), 0.16, 0.01, "2~5일 손실 확률"); c.near(S.mean(a), -19, 1, "전체 기대 순이익"); c.near(loss(a), 0.8, 0.012, "전체 손실 확률"); c.ok(loss(draw("low", s)) > 0.95 && S.mean(draw("mid", s, 0.5)) < 0, "0~1일은 손실, 절반으로 줄이면 음수"); }
c.near(S.mean(draw("mid")), (1000 * (-E.mid.diff * 24000 - 500)) / 10000, 0.8, "기대값 손계산");
{ // 손실 확률을 수치적분으로 다시 계산
  let p = 0; for (let i = 0; i < 400; i++) { const v = 12000 + (24000 * (i + 0.5)) / 400; p += S.norm.cdf((500 / v + E.mid.diff) / E.mid.se) / 400; } c.near(loss(draw("mid")), p, 0.01, "손실 확률 수치적분"); }
for (const [cost, v, u, s] of [[0, 6000, 0, 0.8], [2000, 60000, 0.8, 0]]) c.ok(net(E.low, cost, v, u, s, 500, 1).every(Number.isFinite), "극단값");
// 퀴즈와 %·%p
c.near(40 / 1000, 0.04, 1e-12, "퀴즈"); c.near(50 / 1200, 0.042, 4e-4, "퀴즈"); c.near(40 / 1200, 0.033, 4e-4, "퀴즈"); c.near(5 * 1.01, 5.05, 1e-12, "1%와 1%p");
c.done();
