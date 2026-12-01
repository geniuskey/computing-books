/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("summary");
const n0 = (v) => Math.round(v).toLocaleString("en-US"), pc = (v, d = 1) => (v * 100).toFixed(d) + "%";
// 연봉 열 개(만 원)
const staff = [3200, 3400, 3500, 3600, 3800, 4000, 4200, 4500, 4800], all = staff.concat(35000);
c.has([...staff].map(n0).join(" · "), "연봉 자료");
c.has(`여기서는 ${n0(S.mean(all))}만 원`, "평균"); c.has(`중간인 ${n0(S.median(all))}만 원`, "중앙값");
c.has(`평균은 ${n0(S.mean(staff))}만 원, 중앙값은 ${n0(S.median(staff))}만 원`, "대표 제외");
c.ok(S.mean(all) - S.mean(staff) > 3000 && S.median(all) - S.median(staff) === 100, "평균 3,000만 원 이상, 중앙값 100만 원 이동");
c.ok(all.filter((v) => v >= 5000).length === 1, "5,000만 원 이상은 한 명");
c.has(`절사평균은 ${n0(S.trimmedMean(all, 0.1))}만 원`, "절사평균");
c.has(`표준편차는 ${n0(S.sd(staff))}만 원이지만, 대표를 넣으면 ${n0(S.sd(all))}만 원`, "표준편차");
c.ok(Math.max(...staff) - Math.min(...staff) === 1600, "아홉 명의 범위 1,600만 원");
c.has(`IQR은 ${n0(S.iqr(all))}만 원(${n0(S.quantile(all, 0.25))}만~${n0(S.quantile(all, 0.75))}만 원)`, "IQR");
// 그림 3-1
c.near(S.mean([1, 2, 3, 9]), 3.75, 1e-12, "그림 3-1 평균"); c.near(S.median([1, 2, 3, 9]), 2.5, 1e-12, "그림 3-1 중앙값"); c.near(2.75 + 1.75 + 0.75, 9 - 3.75, 1e-12, "균형");
// 주문 금액 모형
const s = Math.sqrt(2 * Math.log(28000 / 22000));
c.near(22000 * Math.exp((s * s) / 2), 28000, 1e-6, "로그정규 평균"); c.has(`주문의 ${pc(S.norm.cdf(s / 2))}가 평균보다 작다`, "평균 이하 비율");
c.near(S.lognorm.cdf(28000, Math.log(22000), s), 0.636, 5e-4, "누적분포로 다시 확인");
c.near(22000 * Math.exp(-s * s), 13600, 50, "최빈값"); c.near(S.norm.sf(S.norm.inv(0.9) - s), 0.28, 0.005, "상위 10% 매출 비중");
{ const q = (p) => 22000 * Math.exp(s * S.norm.inv(p)); c.near(q(0.25), 14000, 500, "IQR 예 하한"); c.near(q(0.75), 35000, 500, "IQR 예 상한"); }
// 배송, 수업, 버스
c.ok(S.mean([1, 1, 1, 1, 1, 1, 1, 1, 1, 11]) === 2, "B사 평균 2일");
const cls = [...Array(9).fill(10), 110]; c.has(`= ${S.mean(cls)}명`, "수업 기준"); c.has(`= ${S.sum(cls.map((v) => v * v)) / S.sum(cls)}명`, "학생 기준"); c.near(110 / 200, 0.55, 1e-12, "55%");
const bus = c.fn("busSim");
for (const cv of [0, 0.5, 1, 1.5]) { const o = bus(cv, 9, 60000); c.near(o.wait, 5 * (1 + cv * cv), 0.35, `버스 대기 cv=${cv}`); c.near(S.mean(o.seen), 10 * (1 + cv * cv), 0.7, `승객이 만난 간격 cv=${cv}`); }
// 비율·성장률·속도
c.has(`전체 전환율은 ${pc(208 / 10000, 2)}`, "전체 전환율"); c.near(10 / 100, 0.1, 1e-12, "A"); c.near(198 / 9900, 0.02, 1e-12, "B");
c.has(`매년 평균 −${((1 - S.geoMean([1.5, 0.5])) * 100).toFixed(1)}%`, "기하평균"); c.near(S.geoMean([1.5, 0.5]), 0.866, 5e-4, "0.866"); c.near(S.harmMean([60, 40]), 240 / (120 / 60 + 120 / 40), 1e-12, "조화평균"); c.has("왕복 48 km/h", "조화평균 표기");
c.near(0.8 * 1.2, 0.96, 1e-12, "퀴즈 성장률"); c.near(Math.sqrt(0.96), 0.98, 5e-4, "연평균");
// 심슨의 역설(Charig 등, 1986)
const T = { a: [[81, 87], [192, 263]], b: [[234, 270], [55, 80]] }, r = ([k, n]) => k / n, tot = (t) => [t[0][0] + t[1][0], t[0][1] + t[1][1]];
for (const g of ["a", "b"]) { T[g].concat([tot(T[g])]).forEach(([k, n]) => c.has(`${k}/${n} = ${pc(k / n)}`, "결석 표")); }
c.ok(r(T.a[0]) > r(T.b[0]) && r(T.a[1]) > r(T.b[1]) && r(tot(T.a)) < r(tot(T.b)), "방향이 뒤집힌다");
c.near((r(T.a[0]) + r(T.a[1])) / 2, 0.831, 5e-4, "절반씩: 개복"); c.near((r(T.b[0]) + r(T.b[1])) / 2, 0.777, 1.5e-3, "절반씩: 경피적");
c.has("≈ 77.7%", "경피적 표기"); c.near((263 + 80) / 700, 0.49, 1e-12, "큰 결석 49%");
// 그림 3-4의 선과 점: x = 90 + 650q, y = 270 − (성공률 − 0.6) × 600
const y = (v) => 270 - (v - 0.6) * 600;
for (const [v, py] of [[r(T.a[0]), 71.4], [r(T.a[1]), 192], [r(T.b[0]), 110], [r(T.b[1]), 217.5], [r(tot(T.a)), 162], [r(tot(T.b)), 134.6]]) c.near(y(v), py, 0.1, "그림 3-4 높이");
c.near(90 + (650 * 263) / 350, 578.4, 0.1, "그림 3-4 점"); c.near(90 + (650 * 80) / 350, 238.6, 0.1, "그림 3-4 점");
c.done();
