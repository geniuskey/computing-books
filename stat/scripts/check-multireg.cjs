/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("multireg");
const f1 = (v) => String(+v.toFixed(1)), neg = (t) => t.replace("-", "−"), pc = (v, d = 1) => (v * 100).toFixed(d) + "%";
const fig = (id) => c.html.slice(c.html.indexOf(`id="${id}"`), c.html.indexOf("</figure>", c.html.indexOf(`id="${id}"`)));
// 고객 열 명
const x = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], y = [26, 27, 30, 29, 33, 12, 15, 14, 18, 17], z = x.map((v) => +(v <= 5));
c.has(`${x.slice(0, 5).join(" · ")} ${y.slice(0, 5).join(" · ")}`, "활발한 고객"); c.has(`${x.slice(5).join(" · ")} ${y.slice(5).join(" · ")}`, "뜸한 고객");
const raw = S.line(x, y), m = S.ols(x.map((v, i) => [v, z[i]]), y), d = S.line(x, z);
c.has(`기울기는 ${neg(raw.b.toFixed(2))}다`, "단순회귀"); c.ok(c.html.includes(`${m.coef[0].toFixed(2)} + ${m.coef[1].toFixed(2)}\\,x + ${m.coef[2].toFixed(2)}\\,z`), "다중회귀 식");
c.near(raw.b, -1.74, 1e-3, "알림 1회 −1,740원"); c.near(m.coef[1], 1.45, 1e-9, "1,450원"); c.near(d.b, -0.1515, 5e-5, "d"); c.near(m.coef[1] + m.coef[2] * d.b, raw.b, 1e-9, "누락변수 공식");
[0, 1].forEach((g) => { const k = x.map((_, i) => i).filter((i) => z[i] === g); c.ok(S.line(k.map((i) => x[i]), k.map((i) => y[i])).b > 0, "집단 안에서는 양수"); });
// FWL
const cf = c.fn("controlFit"), rd = c.fn("roleData");
c.near(cf(x, y, z).adj.b, m.coef[1], 1e-9, "FWL(고객 열 명)");
{ const q = rd(S.rng(9), 300, "conf", 0.7), o = S.ols(q.x.map((v, i) => [v, q.z[i]]), q.y); c.near(cf(q.x, q.y, q.z).adj.b, o.coef[1], 1e-9, "FWL(연속형 z)"); }
// 그림 15-1
x.forEach((v, i) => { c.ok(fig("fig-fwl").includes(`cx="${f1(60 + v * 30)}" cy="${f1(260 - (y[i] - 8) * 8.6)}"`), "왼쪽 점"); const g = z[i] ? [3, 29] : [8, 15.2]; c.ok(fig("fig-fwl").includes(`cx="${f1(600 + (v - g[0]) * 52)}" cy="${f1(140 - (y[i] - g[1]) * 20)}"`), "오른쪽 점"); });
c.ok(fig("fig-fwl").includes(`M${f1(600 - 130)} ${f1(140 + 2.5 * 1.45 * 20)}`), "오른쪽 직선");
// 교란·매개·충돌: 여러 시드에서 어느 쪽이 전체 효과에 가까운가
for (let s = 1; s <= 15; s++) for (const role of ["conf", "med", "col"]) { const q = rd(S.rng(s), 300, role, 0.7), o = cf(q.x, q.y, q.z), e0 = Math.abs(o.raw.b - q.truth), e1 = Math.abs(o.adj.b - q.truth); c.ok(role === "conf" ? e1 < e0 : e0 < e1, `${role} 시드 ${s}`); if (role === "conf") c.ok(o.raw.b < 0 && o.adj.b > 0.2, "교란: 부호가 바뀐다"); if (role === "col") c.ok(o.adj.b < 0, "충돌: 음수가 된다"); }
for (const k of [0, 0.4, 0.9]) for (const role of ["conf", "med", "col"]) { const q = rd(S.rng(3), 60000, role, k), o = cf(q.x, q.y, q.z); c.near(role === "conf" ? o.adj.b : o.raw.b, q.truth, 0.03, `큰 표본에서 진짜 효과(${role}, ${k})`); }
{ const q = rd(S.rng(4), 60000, "conf", 0), o = cf(q.x, q.y, q.z); c.near(o.raw.b, 0.5, 0.03, "강도 0이면 둘 다 진짜 효과 근처"); }
// 더미와 상호작용
{ const g = ["검색", "앱", "제휴"], mu = [26, 31, 22], rows = g.flatMap((_, i) => [-1, 1].map((e) => [i, mu[i] + e])), fit = (b) => S.ols(rows.map((r) => [0, 1, 2].filter((k) => k !== b).map((k) => +(r[0] === k))), rows.map((r) => r[1]));
  const a = fit(0), b = fit(1); [[a.coef[0], 26], [a.coef[1], 5], [a.coef[2], -4], [b.coef[0], 31], [b.coef[1], -5], [b.coef[2], -9]].forEach(([u, v]) => c.near(u, v, 1e-9, "더미 계수")); c.near(a.r2, b.r2, 1e-12, "적합도는 같다"); }
c.near(2 + 1.5 * 4, 8, 1e-12, "방문 4회의 차이"); c.near(1 + 1.5, 2.5, 1e-12, "회원의 기울기"); c.near(10 + 2 * 5, 20, 1e-12, "퀴즈: 20");
{ const fi = c.fn("interFit"); for (let s = 1; s <= 10; s++) { const r = S.rng(s), p = S.range(120, (i) => [Math.min(10, Math.max(0, 5 + 2.2 * r.n())), i % 2, r.n()]), yy = p.map((v) => 20 + v[0] + 2 * v[1] + 1.5 * v[0] * v[1] + 4 * v[2]), go = (k) => fi(p.map((v) => v[0]), p.map((v) => v[1]), yy, k), a = go(0), b = go(5), e = go(10);
  c.near(a.coef[3], e.coef[3], 1e-7, "상호작용 계수는 그대로"); c.near(a.r2, e.r2, 1e-9, "R²는 그대로"); c.near(b.coef[2], a.coef[2] + 5 * a.coef[3], 1e-7, "중심을 옮긴 회원 계수"); c.ok(b.se[2] < a.se[2] && b.se[2] < e.se[2], "가운데의 구간이 더 좁다"); } }
// 다중공선성
const co = c.fn("collinearOnce");
{ const sim = (rho, n, seed) => { const r = S.rng(seed), o = S.range(3000, () => co(r, n, rho)); return { m: S.mean(o.map((v) => v.b1)), b1: S.sd(o.map((v) => v.b1)), sum: S.sd(o.map((v) => v.b1 + v.b2)), rmse: S.mean(o.map((v) => v.rmse)), neg: o.filter((v) => v.b1 < 0).length / 3000 }; };
  for (const seed of [1, 2]) { const a = sim(0, 60, seed), b = sim(0.95, 60, seed); c.near(b.b1 / a.b1, Math.sqrt(1 / (1 - 0.95 ** 2)), 0.15, "√VIF만큼 흔들린다"); c.ok(b.sum < a.sum && b.neg > 0.05 && a.neg < 0.01, "합은 오히려 안정, 부호는 흔들림"); c.near(b.rmse, a.rmse, 0.02, "예측 오차는 거의 그대로"); c.near(b.m, 1, 0.06, "편향되지 않는다"); }
  const n = 25, rho = 0.8, r0 = S.rng(7), X = [], Y = []; for (let i = 0; i < n; i++) { const a = r0.n(), b = rho * a + 0.6 * r0.n(); X.push([a, b]); Y.push(a + b + 2 * r0.n()); } const q = co(S.rng(7), n, rho), ref = S.ols(X, Y); [["b0", 0], ["b1", 1], ["b2", 2]].forEach(([k, i]) => c.near(q[k], ref.coef[i], 1e-9, "두 변수 회귀 공식"));
  const rj = S.line(X.map((v) => v[1]), X.map((v) => v[0])).r2; c.near(ref.se[1], (ref.sigma / (S.sd(X.map((v) => v[0])) * Math.sqrt(n - 1))) * Math.sqrt(1 / (1 - rj)), 1e-9, "VIF로 쓴 표준오차");
  const r = S.rng(2); let ss = 0; for (let i = 0; i < 200000; i++) { const a = r.n(), b = rho * a + 0.6 * r.n(); ss += (a + b + 2 * r.n() - q.b0 - q.b1 * a - q.b2 * b) ** 2; } c.near(Math.sqrt(ss / 200000), q.rmse, 0.02, "새 자료의 RMSE 공식"); }
c.near(Math.sqrt(10), 3.2, 0.05, "√10");
// 로지스틱
const odds = (p) => p / (1 - p), back = (o) => o / (1 + o), pr = (v) => S.sigmoid(-4 + 0.5 * v);
c.near(odds(0.2), 0.25, 1e-12, "오즈 0.25"); c.near(Math.exp(0.5), 1.65, 2e-3, "오즈비 1.65");
[[4, 5], [8, 9]].forEach(([a, b]) => { c.has(`${a}회 → ${b}회: ${pc(pr(a))} → ${pc(pr(b))} (+${((pr(b) - pr(a)) * 100).toFixed(1)}%p)`, "그림 15-3 글"); c.near(odds(pr(b)) / odds(pr(a)), Math.exp(0.5), 1e-9, "어디서나 같은 오즈비"); [a, b].forEach((v) => c.ok(fig("fig-logit").includes(`cx="${f1(70 + v * 42)}" cy="${f1(250 - pr(v) * 220)}"`), "그림 15-3 점")); });
[0.01, 0.1, 0.3, 0.5].forEach((p) => { const q = back(odds(p) * 2); c.has(`${pc(p, 0)} ${pc(q)} ${(q / p).toFixed(2)} +${((q - p) * 100).toFixed(1)}%p`, `오즈비 2, 기준 ${p}`); });
c.near(odds(0.5) / odds(0.2), 4, 1e-9, "집단 A"); c.near(odds(0.8) / odds(0.5), 4, 1e-9, "집단 B"); c.near((0.2 + 0.5) / 2, 0.35, 1e-12, "35%"); c.near((0.5 + 0.8) / 2, 0.65, 1e-12, "65%"); c.near(odds(0.65) / odds(0.35), 3.45, 5e-3, "합친 오즈비"); c.near(back(0.5), 1 / 3, 1e-9, "퀴즈: 33%");
{ const q = (v) => S.sigmoid(0.55 * Math.log(v / (1 - v))); for (let i = 0; i < 10; i++) { const v = 0.05 + 0.1 * i; c.ok(fig("fig-cal").includes(`cx="${f1(80 + v * 300)}" cy="${f1(250 - q(v) * 220)}"`), "그림 15-4 점"); } c.ok(fig("fig-cal").includes(`5%로 예측했지만 실제로는 ${pc(q(0.05))}`) && fig("fig-cal").includes(`95%로 예측했지만 실제로는 ${pc(q(0.95))}`), "보정 예"); }
const ls = c.fn("logisticState");
{ const a = [1, 2, 3, 4, 2.5, 5, 6], b = [0, 0, 0, 0, 1, 1, 1], f = ls(a, b, 0), ll = (u, v) => S.sum(a.map((t, i) => { const p = S.sigmoid(u + v * t); return Math.log(b[i] ? p : 1 - p); }));
  c.ok(f.state === "ok", "겹치는 자료"); for (const [du, dv] of [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]]) c.ok(ll(f.a, f.b) > ll(f.a + du, f.b + dv), "가능도가 가장 크다");
  const sx = [1, 2, 3, 5, 6], sy = [0, 0, 0, 1, 1]; c.ok(ls(sx, sy, 0).state === "sep" && !ls(sx, sy, 0).prob, "완전 분리"); c.ok(Number.isFinite(ls(sx, sy, 1).b) && ls(sx, sy, 1).b > 0, "벌점을 주면 유한"); c.ok(ls([1, 2, 2, 3], [0, 0, 1, 1], 0).state === "quasi", "준완전 분리");
  c.ok(ls(sx, sy.map((v) => 1 - v), 0).state === "sep", "반대 방향의 분리"); c.ok(ls([1, 2], [1, 1], 1).state === "one" && ls([2, 2], [0, 1], 1).state === "same", "계산할 수 없는 경우"); c.ok(ls(sx.concat(5.5), sy.concat(0), 0).state === "ok", "점 하나를 옮겨 겹치면 추정할 수 있다"); }
// 과적합
{ const ps = c.fn("polySim"); let better = 0;
  for (let s = 1; s <= 12; s++) { const a = ps(S.rng(s), 20, 12), b = ps(S.rng(s), 100, 12); for (let k = 1; k <= 12; k++) c.ok(a.train[k] <= a.train[k - 1] + 1e-9, "훈련 오차는 커지지 않는다"); c.ok(a.valid[12] > a.valid[3] && a.valid[1] > a.valid[3], `시드 ${s}: 1차와 12차는 3차보다 나쁘다`); if (b.valid[12] < a.valid[12]) better++; c.ok(a.valid.concat(b.valid).every(Number.isFinite), "유한한 값"); }
  c.ok(better >= 10, "자료를 늘리면 대체로 과적합이 줄어든다"); }
// 단계적 선택
c.has(`${Math.round((1 - 0.95 ** 20) * 100)}\\%`, "20개 중 하나 이상");
{ const r = S.rng(5); let hit = 0; for (let k = 0; k < 400; k++) { const n = 60, yy = S.range(n, () => r.n()), t = S.t.inv(0.975, n - 2); let best = 0; for (let j = 0; j < 20; j++) { const q = Math.abs(S.corr(S.range(n, () => r.n()), yy)); best = Math.max(best, q); } if (best * Math.sqrt((n - 2) / (1 - best * best)) > t) hit++; } c.near(hit / 400, 0.64, 0.08, "난수 변수 20개의 모의실험"); }
c.done();
