/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { S, check } = require("./lib/chapter.cjs");
const c = check("multiple");
const figs = c.html.split('<figure class="diagram">').slice(1).map((f) => f.split("</figure>")[0]), any = (m, a = 0.05) => 1 - (1 - a) ** m, pc = (v, d = 1) => (v * 100).toFixed(d) + "%";
// 하나라도 유의할 확률과 그림 12-1(x = 80 + 6.6m, y = 250 − 220 × 확률)
c.has(`0.95를 스무 번 곱한 ${pc(0.95 ** 20)}`, "하나도 없을 확률"); c.has(`확률은 ${pc(any(20))}`, "64.2%"); c.ok(any(13) < 0.5 && any(14) > 0.5, "14개면 절반을 넘는다");
for (const [m, px, py] of [[5, 113, 200.2], [14, 172.4, 137.3], [20, 212, 108.9]]) { c.has(`${m}개: ${pc(any(m))}`, "그림 12-1 글자"); c.near(80 + 6.6 * m, px, 0.1, "x"); c.near(250 - 220 * any(m), py, 0.1, "y"); }
const pts = (f, col) => figs[f].match(new RegExp(`<path d="M([\\d., L]+)" stroke="var\\(--${col}\\)"`))[1].split(" L").map((v) => v.split(",").map(Number));
pts(0, "c3").filter((_, i) => i % 5 === 0).forEach(([x, y]) => c.near(250 - 220 * any((x - 80) / 6.6), y, 0.1, "그림 12-1 곡선")); pts(0, "c2").forEach(([x, y]) => { const m = Math.round((x - 80) / 6.6); c.near(250 - 220 * any(m, 0.05 / m), y, 0.1, "본페로니 곡선"); c.ok(any(m, 0.05 / m) <= 0.05 + 1e-12, "5% 이하"); });
c.near(any(10), 0.401, 5e-4, "퀴즈 10개"); c.near(0.95 ** 10, 0.599, 5e-4, "퀴즈 59.9%"); c.near(any(3), 0.143, 5e-4, "퀴즈 14.3%"); c.near(any(24), 0.71, 5e-3, "독립 24개");
// 대시보드: 상관이 있어도 평균 개수는 1
const dash = c.fn("dashSim"), A = (o) => 1 - o.hist[0] / o.reps, mean = (o) => S.sum(o.hist.map((n, k) => n * k)) / o.reps;
for (const seed of [2, 3, 4]) {
  const a = dash(20, 0, seed, 4000, 0.05), b = dash(20, 0.9, seed, 4000, 0.05); c.near(A(a), any(20), 0.025, "독립"); c.near(mean(a), 1, 0.06, "평균 개수(독립)"); c.near(A(b), 0.15, 0.025, "상관 0.9: 약 15%"); c.near(mean(b), 1, 0.25, "평균 개수(상관)"); c.ok(S.sum(b.hist.slice(8)) > S.sum(a.hist.slice(8)) * 5 && b.hist[0] > a.hist[0] * 2, "한꺼번에 몰린다");
  for (const rho of [0, 0.5, 0.9]) c.ok(A(dash(20, rho, seed, 4000, 0.05 / 20)) < 0.061, "본페로니");
}
// 같은 p값 목록에 세 방법
const ps = [0.001, 0.0053, 0.006, 0.0205, 0.024, 0.041, 0.09, 0.21, 0.48, 0.77], m = ps.length, st = c.fn("mtSteps"), adj = { bonf: S.bonferroni(ps), holm: S.holm(ps), bh: S.bh(ps) };
c.ok(c.html.includes(`const BASE = [${ps.join(", ")}]`), "시뮬레이터 p값"); c.ok(ps.filter((p) => p <= 0.05).length === 6, "보정하지 않으면 여섯 개");
for (const [k, n] of [["bonf", 1], ["holm", 3], ["bh", 5]]) { c.ok(st(ps, k, 0.05).k === n, k); c.ok(adj[k].filter((v) => v <= 0.05).length === n, `${k} 보정 p값`); }
c.has("본페로니는 1개, 홀름은 3개, BH는 5개", "기각한 개수");
ps.forEach((p, i) => { const k = i + 1, holm = k <= 4 ? (0.05 / (m - i)).toFixed(4) : "—"; c.has(`${k} ${p.toFixed(4)} 0.0050 ${holm}${k === 4 ? "(멈춤)" : ""} ${((k * 0.05) / m).toFixed(4)}`, `표 ${k}위`); });
c.has(`BH 보정 p값이 모두 ${adj.bh[3].toFixed(4)}`, "BH 보정 p값"); c.near(adj.bh[4], adj.bh[3], 1e-12, "4위와 5위가 같다");
{ const q = ps.slice(); q[4] = 0.03; c.ok(st(q, "bh", 0.05).k === 3, "5위를 0.030으로 올리면 3개"); const s = st(ps, "bh", 0.05).steps, h = st(ps, "holm", 0.05).steps; c.ok(s[0].rank === 10 && s[s.length - 1].rank === 5 && h[0].rank === 1 && h[h.length - 1].rank === 4 && !h[3].ok, "단계의 방향과 멈추는 곳"); }
{ const r = S.rng(5); for (let t = 0; t < 300; t++) { const q = S.range(8, () => r() ** 3); for (const [k, f] of [["bonf", S.bonferroni], ["holm", S.holm], ["bh", S.bh]]) if (st(q, k, 0.05).k !== f(q).filter((v) => v <= 0.05).length) c.ok(false, `${k} 무작위 비교`); } c.ok(true, "무작위 p값 300묶음에서 보정 p값과 같은 판정"); }
{ const q = [0.01, 0.02, 0.03, 0.035]; c.ok(st(q, "bh", 0.05).k === 4 && st(q, "holm", 0.05).k === 1 && st(q, "bonf", 0.05).k === 1, "퀴즈"); c.near(0.05 / 3, 0.0167, 5e-5, "퀴즈 홀름 기준"); }
// 네 방법 비교: p값으로 직접 계산한 결과와 비교
const cmp = c.fn("mtCompare");
{ const r = S.rng(7), B = 1500, f = [(p) => p, S.bonferroni, S.holm, S.bh], T = f.map(() => ({ any: 0, fdp: 0, tp: 0 })); for (let t = 0; t < B; t++) { const p = S.range(20, (j) => 2 * S.norm.sf(Math.abs(r.n(j < 5 ? 3 : 0)))); f.forEach((g, k) => { const hit = g(p).map((v) => v <= 0.05), tp = hit.slice(0, 5).filter(Boolean).length, n = hit.filter(Boolean).length; T[k].any += n > tp; T[k].fdp += n ? (n - tp) / n : 0; T[k].tp += tp; }); } cmp(20, 5, 3, 8, 6000).forEach((o, k) => { c.near(o.fwer, T[k].any / B, 0.04, "FWER"); c.near(o.fdr, T[k].fdp / B, 0.025, "FDR"); c.near(o.power, T[k].tp / (5 * B), 0.025, "검정력"); }); }
for (const seed of [1, 2, 3]) {
  const [n, b, h, f] = cmp(50, 10, 3, seed, 1000); c.ok(n.fwer > 0.8, "보정하지 않으면 80%를 넘는다"); c.ok(b.fwer < 0.07 && h.fwer < 0.07 && b.power < n.power - 0.2 && h.power >= b.power, "FWER 방법"); c.ok(f.fwer > 0.07 && f.fdr < 0.055 && f.power > h.power, "BH");
  cmp(50, 0, 3, seed, 400).forEach((o) => { c.near(o.fwer, o.fdr, 1e-12, "모두 참이면 FWER = FDR"); c.ok(o.power === null, "검정력 없음"); }); cmp(50, 10, 5, seed, 300).forEach((o) => c.ok(o.power > 0.9, "효과가 크면 모두 찾는다"));
}
c.ok(cmp(5, 5, 1, 1, 100).every((o) => o.fwer === 0 && o.fdr === 0), "모두 진짜 효과");
// PPV와 그림 12-2
const ppv = (q, w) => (q * w) / (q * w + (1 - q) * 0.05);
for (const [q, w, v] of [[0.5, 0.8, 94], [0.1, 0.8, 64], [0.1, 0.35, 44], [0.01, 0.8, 14]]) { c.near(ppv(q, w) * 100, v, 0.5, "PPV"); c.ok(new RegExp(`${w * 100}% ${v}%`).test(c.text), "PPV 표"); }
c.ok(900 * 0.05 === 45 && 100 * 0.8 === 80 && 100 * 0.35 === 35, "80, 45, 35개"); c.near((700 * 80) / 125, 448, 1e-9, "그림 12-2 검정력 80%"); c.near((700 * 35) / 80, 306.2, 0.06, "그림 12-2 검정력 35%"); c.near(8 / 57.5, 0.14, 5e-3, "퀴즈 14%"); c.near(990 * 0.05, 49.5, 1e-9, "퀴즈 49.5개");
// 갈림길: 경로의 검정을 stats.js의 웰치와 비교하고, 거짓 양성률을 확인
const fd = c.fn("forkData"), fp = c.fn("forkPaths"), fs = c.fn("forkSim", ["forkData", "forkPaths"]), ALL = { y: 1, t: 1, s: 1, n: 1 };
const D = fd(S.rng(14)), P = fp(D, ALL); c.ok(P.length === 24 && new Set(P.map((q) => [q.y, q.t, q.s, q.n].join())).size === 24 && fp(D, {}).length === 1, "24개 경로"); c.ok(P[0].y === 0 && P[0].t === 0 && P[0].s === 0 && P[0].n === 30, "첫 번째는 미리 정한 경로");
P.forEach((q) => { const [a, b] = D.map((g) => { let v = g.slice(0, q.n).filter((x) => !q.s || x[2] === q.s).map((x) => x[q.y]); if (q.t) { const mu = S.mean(v), sd = S.sd(v); v = v.filter((x) => Math.abs(x - mu) <= 2.5 * sd); } return v; }); c.near(q.p, S.welch(a, b).p, 1e-10, "경로의 p값"); });
const leaf = [...figs[2].matchAll(/<circle cx="690" cy="(\d+)" r="5" fill="var\(--([\w-]+)\)"/g)]; c.ok(leaf.length === 24, "그림 12-3 끝점 24개");
{ let i = 0; for (const y of [0, 1]) for (const t of [0, 1]) for (const s of [0, 1, 2]) for (const n of [30, 40]) { const hit = P.find((q) => q.y === y && q.t === t && q.s === s && q.n === n).p <= 0.05; c.ok(+leaf[i][1] === 50 + 12 * i && (leaf[i][2] === "c3") === hit, "그림 12-3 유의한 경로"); i++; } }
const nSig = P.filter((q) => q.p <= 0.05).length; c.has(`이번에는 ${nSig}개 경로`, "유의한 경로의 수"); c.ok(c.html.includes("let seed = 14, paths") && P[0].p > 0.05, "시뮬레이터의 처음 자료");
for (const seed of [714, 715, 716]) { for (const k of ["y", "t", "s", "n"]) { const o = fs({ [k]: 1 }, seed, 3000); c.near(o.any / 3000, 0.095, 0.035, `갈림길 ${k}: 7~12%`); c.near(o.base / 3000, 0.05, 0.012, "미리 정한 경로"); } c.near(fs(ALL, seed, 2000).any / 2000, 0.355, 0.035, "모두 켜면 35% 안팎"); }
{ const r = S.rng(21); let k = 0; for (let i = 0; i < 8000; i++) k += fp(fd(r), { t: 1 })[1].p <= 0.05; c.near(k / 8000, 0.07, 0.009, "항상 빼도 약 7%"); const x = S.range(200, () => fd(r)).flat(2); c.near(S.corr(x.map((v) => v[0]), x.map((v) => v[1])), 0.5, 0.02, "두 지표의 상관"); c.near(x.filter((v) => v[2] === 1).length / x.length, 0.5, 0.02, "신규 고객 절반"); }
// 깔때기
const fun = c.fn("funnelSim"), pool = c.fn("pooled");
for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
  const o = fun(0.2, 0.05, seed, 300), pub = o.filter((v) => v.pub); c.near(pool(o), 0.2, 0.035, "전체 평균"); c.ok(pool(pub) > 0.25, "발표된 평균은 더 크다"); c.ok(pub.filter((v) => v.sig).length / pub.length > 0.6, "발표된 연구는 대부분 유의하다");
  const low = (l) => l.filter((v) => v.se > 0.25), all = fun(0.2, 1, seed, 300); c.ok(low(pub).filter((v) => v.est < 0.2).length * 1.5 < low(pub).filter((v) => v.est > 0.2).length, "왼쪽 아래가 빈다"); c.ok(all.every((v) => v.pub), "100%면 모두 발표");
  const z = fun(0, 0, seed, 300).filter((v) => v.pub); c.ok(z.length < 20 && z.every((v) => v.sig && v.est > 0), "효과 0, 확률 0%"); c.ok(o.every((v) => v.n >= 10 && v.n <= 200 && v.se < 0.48), "연구의 크기");
}
c.near(pool([{ est: 1, se: 1 }, { est: 4, se: 2 }]), (1 + 4 / 4) / (1 + 1 / 4), 1e-12, "가중평균");
// 그림 12-4와 보고서
c.near(600 * 0.97, 582, 1e-9, "97% 막대"); c.near(600 * 0.36, 216, 1e-9, "36% 막대"); c.ok(0.03 * 19 > 0.05, "탐색 지표 19개 중 가장 작은 p라도 홀름 보정 뒤 유의하지 않다");
c.done();
