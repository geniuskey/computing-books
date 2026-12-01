/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("abtraps");
const n0 = (v) => Math.round(v).toLocaleString("en-US"), pc = (v, d = 1) => (v * 100).toFixed(d) + "%", cum = (a) => { let s = 0; return a.map((v) => (s += v)); };
const cross = c.fn("crossProb"), bounds = c.fn("seqBounds"), D = S.norm.inv(0.975) + S.norm.inv(0.8), Z = S.norm.inv(0.975);
// 엿보기: 수치적분
const peek = cum(cross(S.range(28, () => Z), 0));
for (const [k, v] of [[1, 5.0], [5, 14.2], [14, 22.0], [28, 27.5]]) { c.near(peek[k - 1] * 100, v, 0.051, `${k}번 확인`); c.has(`${k}번 → ${v.toFixed(1)}%`, "그림 19-1"); }
c.has(`보면 ${pc(peek[4])}, 매일 14번 보면 ${pc(peek[13])}, 28번 보면 ${pc(peek[27])}다`, "본문"); c.has(`= ${pc(1 - 0.95 ** 14)}가 되지는`, "독립이라면"); c.near(S.sum(cross(S.range(5, () => Z), 0)), peek[4], 1e-6, "간격이 같으면 앞부분은 같다");
for (const G of [80, 320]) c.near(S.sum(cross(S.range(14, () => Z), 0, G)), peek[13], 1e-6, "격자 크기와 무관");
{ const pts = [...c.html.match(/<path d="(M90\.0,205\.0 L[^"]+)" fill="none" stroke="var\(--c3\)"/)[1].matchAll(/([\d.]+),([\d.]+)/g)].map((m) => [+m[1], +m[2]]); c.ok(pts.length === 28, "곡선 점 28개"); pts.forEach(([x, y], i) => { c.near(x, 90 + (i * 600) / 27, 0.06, "그림 19-1 x"); c.near(y, 240 - 700 * peek[i], 0.06, "그림 19-1 y"); }); }
// 순차 경계: 수치적분과 독립적인 몬테카를로
const B = Object.fromEntries(["fixed", "naive", "pocock", "obf", "always"].map((r) => [r, bounds(r, 5)]));
c.near(S.sum(cross(B.pocock, 0)), 0.05, 2e-4, "포콕 상수 2.413"); c.near(S.sum(cross(B.obf, 0)), 0.05, 2e-4, "오브라이언–플레밍 상수 2.040"); c.near(S.sum(cross(B.fixed, 0)), 0.05, 1e-6, "고정 기간"); c.ok(S.sum(cross(B.always, 0)) < 0.05 && S.sum(cross(bounds("always", 28), 0)) < 0.05 && S.sum(cross(bounds("always", 28), 0)) > S.sum(cross(B.always, 0)), "언제 봐도 5% 이하");
{ const r = S.rng(31), R = 60000, hit = { naive: 0, pocock: 0, obf: 0, always: 0 }, pow = { ...hit }; for (let q = 0; q < R; q++) for (const [tab, d] of [[hit, 0], [pow, D / Math.sqrt(5)]]) { let s = 0; const z = []; for (let k = 1; k <= 5; k++) { s += r.n(d, 1); z.push(Math.abs(s) / Math.sqrt(k)); } for (const id in tab) if (z.some((v, i) => v > B[id][i])) tab[id]++; }
  for (const id in hit) { c.near(hit[id] / R, S.sum(cross(B[id], 0)), 0.005, `${id} 1종 오류 몬테카를로`); c.near(pow[id] / R, S.sum(cross(B[id], D)), 0.008, `${id} 검정력 몬테카를로`); } }
B.obf.forEach((b) => c.ok(c.html.includes(`<td class="num">${b.toFixed(3)}</td>`), "오브라이언–플레밍 표 " + b)); c.near(B.obf[4], 2.04, 1e-9, "마지막 경계");
const power = (id) => S.sum(cross(B[id], D)), used = (id) => { const q = cross(B[id], D); return S.sum(q.map((v, i) => (v * (i + 1)) / 5)) + 1 - S.sum(q); };
c.has(`낮은 ${pc(power("obf"))}이면서 평균적으로 표본의 ${pc(used("obf"), 0)}만`, "오브라이언–플레밍"); c.has(`평균 ${pc(used("pocock"), 0)}만 쓰지만 검정력이 ${pc(power("pocock"))}로`, "포콕"); c.has(`고정 기간(${pc(power("fixed"))})`, "고정 기간"); c.has(`쓰면 ${pc(S.sum(cross(B.naive, 0)))}, 포콕과`, "순진한 규칙");
const inflate = (id) => { let lo = 2, hi = 4; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (S.sum(cross(B[id], m, 100)) < 0.8) lo = m; else hi = m; } return (lo / D) ** 2 - 1; };
c.has(`포콕은 ${pc(inflate("pocock"))}, 오브라이언–플레밍은 ${pc(inflate("obf"))} 늘려야`, "최대 표본");
{ const sp = (t) => 2 * S.norm.sf(Z / Math.sqrt(t)); c.has(`0.001%, ${[0.4, 0.6, 0.8, 1].map((t) => pc(sp(t), 2)).join(", ")}를 쓴다`, "소비 함수"); c.near(sp(0.2), 1e-5, 3e-6, "첫 소비"); }
c.has(`1.96에서 ${B.always[4].toFixed(2)}로`, "언제 봐도 유효한 마지막 경계"); c.has(`검정력이 ${pc(power("always"))}로`, "언제 봐도 유효한 검정력"); c.near(1 / 0.05, 20, 1e-9, "1/α");
{ const t = 0.6, rr = 8, z = B.always[2]; c.near(Math.exp((z * z * t * rr) / (2 * (1 + t * rr))) / Math.sqrt(1 + t * rr), 20, 1e-9, "경계에서 혼합 가능도 비가 20"); }
// 엿보기 시뮬레이터
const pk = c.fn("peekSim");
for (const s of [9, 10]) { const o = pk(14, 0, 1000, S.rng(s)); c.near(o.filter((x) => x.first > 0).length / 1000, peek[13], 0.04, "엿보기 시뮬레이션"); c.near(o.filter((x) => x.last).length / 1000, 0.05, 0.022, "마지막 한 번"); }
{ const h = pk(14, 0.5, 1500, S.rng(3)).filter((x) => x.first > 0), m = (f) => S.mean(h.filter(f).map((x) => Math.abs(x.at))); c.ok(m((x) => x.first <= 4) > m((x) => x.first >= 10) && m(() => true) > 0.003, "일찍 멈출수록 부풀린다"); }
// CUPED
const cu = c.fn("cupedSim");
for (const [r, left] of [[0.3, 91000], [0.5, 75000], [0.7, 51000], [0.9, 19000]]) { c.near((1 - r * r) * 100000, left, 1e-6, "필요 인원"); c.has(`${n0(left)}명`, "그림 19-2"); c.ok(c.html.includes(`width="${left / 200}"`), "그림 19-2 막대"); }
c.has("0.5라면 분산이 25%, 0.7이면 49%", "감소율");
for (const s of [2, 3, 4]) { const o = cu(0.7, 0.2, "pre", 200, 500, s), q = cu(0.7, 0.2, "during", 200, 500, s); c.near(1 - S.variance(o.adj) / S.variance(o.raw), 0.49, 0.1, "분산 감소"); c.near(S.mean(o.adj), 0.2, 0.012, "중심은 그대로"); c.near(S.mean(q.adj), 0.2 * (1 - 0.7), 0.015, "실험 중 값은 치우친다"); c.ok(S.sd(q.adj) < S.sd(q.raw), "그래도 좁다"); }
{ const o = cu(0, 0.2, "pre", 200, 500, 2); c.near(S.variance(o.adj) / S.variance(o.raw), 1, 0.03, "상관 0"); }
// 비율 지표
const U = [[1, 1], [2, 0], [4, 2], [13, 2]]; c.ok(S.sum(U.map((u) => u[0])) === 20 && S.sum(U.map((u) => u[1])) === 5, "세션 20, 클릭 5"); c.has(`5 ÷ 20 = ${pc(5 / 20)}, 사용자별 클릭률의 평균은 ${pc(S.mean(U.map((u) => u[1] / u[0])))}다`, "두 클릭률"); c.has(`= ${pc(2 / 13)}`, "사용자 라");
c.ok((c.html.match(/id="fig-ratio"[\s\S]*?<\/figure>/)[0].match(/<circle/g) || []).length === 20, "그림 19-3 원 20개");
const mk = c.fn("makeUsers"), rt = c.fn("ratioTest"), fpr = (het, m, n, s) => { const pool = mk(20000, het, m, 50 + s), r = S.rng(s), o = S.range(500, () => { const A = [], C = []; for (let i = 0; i < n; i++) { A.push(pool[r.int(20000)]); C.push(pool[r.int(20000)]); } return rt(A, C); }); return ["naive", "delta"].map((k) => o.filter((x) => x[k] < 0.05).length / 500); };
const avg = (f) => { const q = [3, 4, 5].map(f); return [0, 1].map((i) => S.mean(q.map((v) => v[i]))); };
{ const a = avg((s) => fpr(0.1, 7, 500, s)); c.near(a[0], 0.18, 0.025, "순진한 거짓 양성 약 18%"); c.has("거짓 양성률이 약 18%이고", "표기"); c.near(a[1], 0.05, 0.022, "델타 방법"); const z = avg((s) => fpr(0, 7, 500, s)); c.near(z[0], 0.05, 0.022, "차이가 없으면 순진한 방법도 5%"); c.ok(fpr(0.3, 7, 500, 3)[0] > 0.3 && fpr(0.1, 18, 500, 3)[0] > 0.28 && fpr(0.3, 7, 500, 3)[1] < 0.09, "차이나 세션이 늘면 커진다"); }
{ // 델타 분산 = 전개한 공식, 사용자 단위 부트스트랩과도 비슷하다
  const d = mk(800, 0.15, 7, 9), x = d.map((u) => u[0]), y = d.map((u) => u[1]), R = S.sum(y) / S.sum(x), f = (S.variance(y) - 2 * R * S.cov(x, y) + R * R * S.variance(x)) / (800 * S.mean(x) ** 2), t = rt(d, d);
  c.near(t.va / f, 1, 1e-9, "델타 공식"); const r = S.rng(2), b = S.range(800, () => { let a = 0, e = 0; for (let i = 0; i < 800; i++) { const u = d[r.int(800)]; a += u[0]; e += u[1]; } return e / a; }); c.near(S.sd(b) / Math.sqrt(f), 1, 0.1, "사용자 단위 부트스트랩"); }
{ const d = mk(40000, 0.1, 2, 4).filter((u) => u[0] === 2), p = S.mean(d.map((u) => u[1])) / 2, both = d.filter((u) => u[1] === 2).length / d.length; c.near((both - p * p) / (p * (1 - p)), 0.1, 0.025, "같은 사용자의 두 세션 상관"); }
for (const m of [1, 20]) for (const h of [0, 0.4]) { const d = mk(200, h, m, 1); c.ok(d.every((u) => u[0] >= 1 && u[1] <= u[0]), "극단값"); const t = rt(d.slice(0, 100), d.slice(100)); c.ok(t.naive >= 0 && t.delta <= 1 && Number.isFinite(t.delta), "p값 범위"); } c.ok(rt([[1, 0], [1, 0]], [[1, 0], [2, 0]]).naive === 1, "클릭이 하나도 없을 때");
// 매출 상한: 주문의 99%는 중앙값 22,000원·평균 28,000원, 1%는 중앙값 400,000원·σ 0.8인 로그정규, 구매율 4%
const comp = [[0.99, Math.log(22000), Math.sqrt(2 * Math.log(28 / 22))], [0.01, Math.log(400000), 0.8]];
const moments = (cap) => { let m1 = 0, m2 = 0; for (const [w, mu, s] of comp) { const N = 20000; for (let i = 0; i < N; i++) { const x = Math.min(cap, Math.exp(mu + s * S.norm.inv((i + 0.5) / N))); m1 += (w * x) / N; m2 += (w * x * x) / N; } } return [0.04 * m1, Math.sqrt(0.04 * m2 - (0.04 * m1) ** 2)]; };
const exact = (cap) => { const E = (k) => S.sum(comp.map(([w, mu, s]) => { const a = Math.exp(k * mu + (k * k * s * s) / 2); return cap === Infinity ? w * a : w * (a * S.norm.cdf((Math.log(cap) - mu - k * s * s) / s) + cap ** k * S.norm.sf((Math.log(cap) - mu) / s)); })), m = 0.04 * E(1); return [m, Math.sqrt(0.04 * E(2) - m * m)]; };
for (const cap of [Infinity, 300000, 100000]) { const [m, s] = exact(cap); c.has(`${n0(m)}원 ${n0(s)}원 ${n0(S.nMeans((0.1 * m) / s))}명`, "상한 표 " + cap); }
{ const a = moments(100000), b = exact(100000); c.near(a[0] / b[0], 1, 2e-3, "수치적분으로 평균 확인"); c.near(a[1] / b[1], 1, 3e-3, "수치적분으로 표준편차 확인"); } c.has("주문의 99%", "가정 표기");
// 시간에 따른 효과
const nov = (t) => 0.2 + 0.9 * Math.exp(-(t - 1) / 4), lea = (t) => 0.6 - 0.9 * Math.exp(-(t - 1) / 6), w7 = (f) => S.mean(S.range(7, (i) => f(i + 1)));
c.has(`첫 7일 평균 +${w7(nov).toFixed(2)}%p`, "새로움"); c.has(`첫 7일 평균 +${w7(lea).toFixed(2)}%p`, "숙련"); c.has(`28일째 +${nov(28).toFixed(2)}%p`, "새로움 28일"); c.has(`28일째 +${lea(28).toFixed(2)}%p`, "숙련 28일");
for (const [f, x0] of [[nov, 50], [lea, 430]]) for (const t of [1, 7, 28]) c.ok(c.html.includes(`${(x0 + 12 * t).toFixed(1)},${(170 - 100 * f(t)).toFixed(1)}`), "그림 19-4 점");
c.near(0.5 * 4, 2, 1e-12, "첫날 구성"); c.near(0.8 * 4, 3.2, 1e-12, "14일째 구성"); c.has("0.8 × 4 = 3.2%p", "표기");
// 간섭
const it = c.fn("interSim"), full = c.fn("fullEffect");
{ const r = S.rng(5), sold = (p, s) => { let t = 0; for (let q = 0; q < 8000; q++) t += Math.min(s, r.binom(100, p)); return t / 8e5; }; for (const s of [6, 10, 20]) c.near(sold(0.13, s) - sold(0.1, s), full("stock", s, 0), 0.0012, "전체 적용 효과 몬테카를로"); }
c.near(full("stock", 10, 0), 0.009, 5e-4, "재고 10권의 참 효과"); c.near(full("stock", 30, 0), 0.03, 1e-4, "재고 30권"); c.near(full("net", 10, 0.02), 0.05, 1e-12, "추천");
for (const s of [6, 7]) { const o = it("stock", 10, 0, 60, s), p = it("net", 10, 0.02, 60, s); c.near(S.mean(o.user), 0.0244, 0.003, "사용자 배정은 과대평가"); c.near(S.mean(o.cluster), full("stock", 10, 0), 0.0012, "지역 배정"); c.near(S.mean(p.user), 0.03, 0.003, "추천에서는 과소평가"); c.near(S.mean(p.cluster), 0.05, 0.003, "추천, 지역 배정"); }
c.near(S.mean(it("stock", 30, 0, 60, 6).user), 0.03, 0.003, "재고가 넉넉하면 같다");
// 밴딧
const bd = c.fn("banditRun"), many = (ps, T, kind, R, s) => { const r = S.rng(s); let reg = 0, m = 0; for (let i = 0; i < R; i++) { const o = bd(ps, T, kind, r); reg += o.regret / R; m += o.k[0] / Math.max(1, o.n[0]) / R; c.ok(S.sum(o.n) === T, "방문자 합계"); } return { reg, m }; };
{ const a = many([0.1, 0.11, 0.14], 6000, "ts", 120, 4), b = many([0.1, 0.11, 0.14], 6000, "eq", 120, 5); c.near(a.reg, 34, 6, "톰슨의 후회"); c.near(b.reg, 140, 1e-6, "균등 배정의 후회"); c.near((6000 / 3) * (0.04 + 0.03), 140, 1e-9, "균등 배정 손계산"); c.ok(a.m < 0.094 && a.m > 0.083, "톰슨의 단순 평균은 낮다"); c.near(b.m, 0.1, 0.002, "균등 배정은 치우치지 않는다"); }
c.done();
