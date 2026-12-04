/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("replace");
// 그림 생성기(그림 13-2~13-4의 좌표와 숫자를 다시 만들어 본문과 글자 그대로 비교한다)
const FIGS = (function () {
  const C = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
  const r1 = (v) => +v.toFixed(1);
  function fig2() {
    const x0 = 104, W = 34;
    let s = `<g class="t-mono" text-anchor="middle" style="font-weight:700">` + C.map((p, i) => `<text x="${x0 + i * W + 17}" y="30">${p}</text>`).join("") + `</g>`;
    [["FIFO", "fifo"], ["OPT", "opt"], ["LRU", "lru"]].forEach(([name, pol], b) => {
      const top = 48 + b * 96, r = OS.pageReplace(C, 3, pol);
      s += `\n<text x="10" y="${top + 26}" class="t" style="font-weight:700">${name}</text><text x="10" y="${top + 46}" class="t-dim">폴트 ${r.faults}번</text>`;
      r.steps.forEach((st, i) => {
        for (let k = 0; k < 3; k++) {
          const cls = k === st.slot ? (st.hit ? "f-ok-soft" : "f-bad-soft") : "f-surface";
          s += `<rect x="${x0 + i * W + 2}" y="${top + k * 24}" width="30" height="22" rx="4" class="${cls}"/>`;
          if (st.frames[k] != null) s += `<text x="${x0 + i * W + 17}" y="${top + k * 24 + 15}" class="t-mono" text-anchor="middle">${st.frames[k]}</text>`;
        }
      });
    });
    return s;
  }
  function fig3() {
    const B = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5], X = (f) => r1(90 + (f - 1) * 110), Y = (v) => r1(250 - v * 17);
    let s = `<g class="s-line"><path d="M90 250H${X(7) + 20}"/><path d="M90 46V250"/></g><g class="t-dim" text-anchor="end">` + [0, 4, 8, 12].map((v) => `<text x="80" y="${Y(v) + 4}">${v}</text>`).join("") + `</g>`;
    s += `<g class="t-dim" text-anchor="middle">` + OS.range(7, (i) => `<text x="${X(i + 1)}" y="272">${i + 1}</text>`).join("") + `</g>`;
    const fi = OS.faultCurve(B, 7, "fifo"), lr = OS.faultCurve(B, 7, "lru");
    [[fi, lr, "var(--c1)"], [lr, fi, "var(--c2)"]].forEach(([f, o, col], j) => {
      s += `\n<path d="${f.map((v, i) => `${i ? "L" : "M"}${X(i + 1)} ${Y(v)}`).join("")}" fill="none" style="stroke:${col};stroke-width:2.5"/>`;
      s += f.map((v, i) => { const up = v > o[i] || (v === o[i] && j === 0); return `<circle cx="${X(i + 1)}" cy="${Y(v)}" r="5" style="fill:${col}"/><text x="${X(i + 1)}" y="${Y(v) + (up ? -12 : 20)}" class="t" text-anchor="middle" style="font-weight:700">${v}</text>`; }).join("");
    });
    return s;
  }
  // 세 국면의 참조열: 국면마다 쓰는 페이지 집합에서 고른다
  function wsRefs() {
    const r = OS.rng(4), sets = [[1, 2, 3], [4, 5, 6, 7, 8], [1, 2]];
    return OS.range(60, (t) => { const s = sets[Math.floor(t / 20)]; return s[r.int(s.length)]; });
  }
  const wsSize = (refs, t, d) => new Set(refs.slice(Math.max(0, t - d + 1), t + 1)).size;
  function fig4() {
    const R = wsRefs(), X = (t) => r1(70 + t * 11.8), Yp = (p) => r1(160 - p * 16), Yw = (v) => r1(290 - v * 16);
    let s = `<g class="s-line"><path d="M64 160H${X(59) + 12}"/><path d="M64 290H${X(59) + 12}"/></g>`;
    s += `<g class="t-dim" text-anchor="end">` + [1, 4, 8].map((p) => `<text x="58" y="${Yp(p) + 4}">${p}</text>`).join("") + [0, 3, 6].map((v) => `<text x="58" y="${Yw(v) + 4}">${v}</text>`).join("") + `</g>`;
    s += `\n<g style="fill:var(--c1)">` + R.map((p, t) => `<circle cx="${X(t)}" cy="${Yp(p)}" r="3.5"/>`).join("") + `</g>`;
    const w = R.map((_, t) => wsSize(R, t, 8));
    s += `\n<path d="${w.map((v, t) => (t ? `H${X(t)}V${Yw(v)}` : `M${X(0)} ${Yw(v)}`)).join("")}H${X(59) + 6}" fill="none" style="stroke:var(--c2);stroke-width:2.5"/>`;
    return { s, w, R };
  }
  return { C, fig2, fig3, fig4, wsRefs, wsSize };
})();
c.ok(c.html.includes(FIGS.fig2()), "그림 13-2 표");
c.ok(c.html.includes(FIGS.fig3()), "그림 13-3 곡선");
const f4 = FIGS.fig4();
c.ok(c.html.includes(f4.s), "그림 13-4 작업 집합");
{ // 그림 13-4 설명: 국면 안 2~5개, 국면이 바뀔 때 최대 6개
  const inside = f4.w.filter((v, t) => (t >= 4 && t < 20) || (t >= 28 && t < 40) || t >= 46);
  c.ok(Math.min(...inside) === 2 && Math.max(...inside) === 5 && Math.max(...f4.w) === 6, "작업 집합 크기 범위");
  c.ok([24, 25, 41, 42].every((t) => f4.w[t] === 6), "국면 전환에서 6개");
  c.ok(f4.w.every((v, t) => v === FIGS.wsSize(f4.R, t, 8)), "작업 집합 정의");
}
c.has("그림 13-4.", "그림 번호");

// 실효 접근 시간
const e1 = OS.faultEat(0.001, 100, 8e6);
c.near(e1, 8099.9, 1e-6, "8,099.9 ns"); c.has("8,099.9 ns", "본문"); c.has(`평균 ${Math.round(e1 / 100)}배 느려진다`, "81배");
c.has("0.999 × 100 ns + 0.001 × 8,000,000 ns = 8,099.9 ns", "예측 해설");
const lim = 10 / (8e6 - 100);
c.near(lim, 1.25e-6, 5e-10, "1.25e-6"); c.ok(c.html.includes("7{,}999{,}900") && c.html.includes("1.25 \\times 10^{-6}"), "수식의 숫자");
c.near(1 / lim, 8e5, 20, "약 80만 번"); c.has("약 80만 번에 한 번", "80만");
const e2 = OS.faultEat(0.001, 100, 8e4);
c.near(e2, 179.9, 1e-9, "SSD 179.9"); c.has("179.9 ns, 약 1.8배", "SSD"); c.near(1 / (10 / (8e4 - 100)), 8000, 15, "SSD 8,000번"); c.has("약 8,000번에 한 번", "SSD 한계");
c.ok(OS.faultEat(1e-6, 100, 8e6) / 100 < 1.1 && OS.faultEat(1e-5, 100, 8e6) / 100 > 1.5, "100만 분의 1 부근에서 1배 근처");
{ const p = 20 / (1e5 - 100); c.near(1 / p, 5000, 10, "퀴즈: 5,000번"); c.has("p ≤ 20 ÷ 99,900 ≈ 2.0 × 10⁻⁴", "퀴즈 식"); }

// 교과서 참조열
const C = FIGS.C;
const r = { fifo: OS.pageReplace(C, 3, "fifo"), lru: OS.pageReplace(C, 3, "lru"), opt: OS.pageReplace(C, 3, "opt"), clock: OS.pageReplace(C, 3, "clock") };
c.has(`폴트는 FIFO ${r.fifo.faults}번, LRU ${r.lru.faults}번, OPT ${r.opt.faults}번이다`, "그림 13-2 설명");
c.has(`(FIFO ${r.fifo.faults}, LRU ${r.lru.faults}, 클럭 ${r.clock.faults}, OPT ${r.opt.faults})`, "시뮬레이터 안내");
c.has(`클럭의 폴트는 ${r.clock.faults}번으로, FIFO(${r.fifo.faults}번)와 LRU(${r.lru.faults}번) 사이`, "클럭 절");
c.ok(r.fifo.steps[5].victim === 0 && r.lru.steps[5].victim === 1 && r.opt.steps[5].victim === 1 && r.fifo.steps[4].frames.slice().sort().join() === "0,1,2" && r.lru.steps[4].frames.join() === r.fifo.steps[4].frames.join(), "여섯 번째 참조에서 갈림");
c.ok(r.fifo.steps.slice(0, 3).every((s) => !s.hit), "강제 폴트 세 번");
// 벨라디
const B = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5], fb = OS.faultCurve(B, 7, "fifo");
c.ok(fb[2] === 9 && fb[3] === 10 && fb[4] === 5, "벨라디 9 → 10, 5개에서 5번");
c.has("프레임 3개일 때 폴트가 9번, 4개일 때 10번", "본문"); c.has("프레임 3 → 4에서 FIFO 폴트가 9 → 10으로", "그림");
{ const lr = OS.faultCurve(B, 7, "lru"); c.ok(lr.every((v, i) => !i || v <= lr[i - 1]), "LRU는 늘지 않는다"); }
// 반복 참조열: 프레임 3개면 LRU 매번 폴트, 4개면 처음 네 번만
{ const L = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3]; c.ok(OS.pageReplace(L, 3, "lru").faults === L.length && OS.pageReplace(L, 4, "lru").faults === 4, "반복 예"); }

// 장의 함수
const parseRefs = c.fn("parseRefs");
c.eq(parseRefs("7, 0 1;12 x 100 3"), [7, 0, 1, 12, 3], "parseRefs"); c.ok(parseRefs("1 ".repeat(60)).length === 40, "최대 40개");
const optHits = c.fn("optHits");
{
  const g = OS.rng(21);
  for (let s = 0; s < 400; s++) { const R = OS.range(5 + g.int(30), () => g.int(8)), n = 1 + g.int(5); c.eq(optHits(R, n), OS.pageReplace(R, n, "opt").steps.map((x) => x.hit), "optHits = OS.pageReplace opt"); }
}
const loopHit = c.fn("loopHit", ["optHits"]);
{
  c.ok(loopHit(9, 8, "lru", 1) === 0 && loopHit(9, 8, "fifo", 1) === 0 && loopHit(9, 8, "clock", 1) === 0, "LRU·FIFO·클럭 0%");
  c.ok(loopHit(8, 8, "lru", 1) === 1, "프레임 수 이하면 100%");
  c.near(loopHit(9, 8, "random", 1), 0.8, 0.01, "무작위 약 80%");
  c.near(loopHit(9, 8, "opt", 1), 7 / 8, 0.005, "OPT 87.5%"); c.has("(8 − 1) ÷ (9 − 1) = 87.5%", "OPT 식");
  for (const [L, F] of [[10, 8], [12, 6], [20, 10]]) c.near(loopHit(L, F, "opt", 1), (F - 1) / (L - 1), 0.03, `OPT 근사 L=${L} F=${F}`);
  // 무작위 적중률의 평균도 80% 부근(시드 1이 우연히 맞은 것이 아님)
  c.near(OS.mean(OS.range(30, (k) => loopHit(9, 8, "random", k + 1))), 0.8, 0.02, "무작위 평균");
}
const localRefs = c.fn("localRefs");
{ const R = localRefs(40, 10, 1); c.ok(R.length === 40 && R.every((v) => v >= 0 && v < 10) && localRefs(40, 10, 1).join() === R.join(), "localRefs");
  // LRU가 OPT에 꽤 가깝다: 프레임 3~5개에서 평균 비율
  const ratio = OS.mean(OS.range(50, (k) => { const q = localRefs(40, 10, k + 1); return OS.pageReplace(q, 4, "lru").faults / OS.pageReplace(q, 4, "opt").faults; })); c.ok(ratio < 1.4, `지역성 참조열의 LRU/OPT ${ratio}`); }
const anomalies = c.fn("anomalies"), findAnomaly = c.fn("findAnomaly", ["anomalies"]);
c.eq(anomalies(fb), [3], "anomalies"); 
{ const f = findAnomaly(1, 20000); c.ok(f && anomalies(OS.faultCurve(f.refs, 6, "fifo")).length > 0 && f.refs.length === 30 && f.refs.every((v) => v < 6), "모순 찾기");
  let tot = 0, seed = 1; for (let k = 0; k < 20; k++) { const g = findAnomaly(seed, 20000); c.ok(!!g, "20,000개 안에 찾는다"); tot += g.tried; seed = g.seed + 1; } c.ok(tot / 20 > 100 && tot / 20 < 3000, `찾기에 든 평균 개수 ${tot / 20}`); }

// 스래싱 모형
const thrashSim = c.fn("thrashSim");
{
  const u = OS.range(12, (i) => thrashSim(i + 1, 64, 12, 1, 20000));
  c.has(`이용률이 ${Math.round(u[0].util * 100)}%에서 ${Math.round(u[4].util * 100)}%까지 오른다`, "5개까지");
  c.has(`8개에서는 이용률이 ${Math.round(u[7].util * 100)}%로 떨어진다`, "8개");
  c.ok(u.slice(0, 5).every((o) => o.faults === 0) && u[5].disk > 0.9 && u.slice(0, 5).every((o, i) => !i || o.util > u[i - 1].util), "작업 집합이 들어가면 폴트 없음, 넘으면 디스크 포화");
  c.has("작업 집합의 합(72)이 프레임 수를 넘는 6개부터", "72"); c.ok(6 * 12 === 72 && 72 > 64 && 5 * 12 <= 64, "72 > 64");
  c.ok(u[4].util > u[7].util * 2, "무너진다");
  // 프레임을 늘리면 무너지는 지점이 오른쪽으로
  const v = OS.range(12, (i) => thrashSim(i + 1, 96, 12, 1, 20000)); c.ok(v[7].util > 0.9 && v[8].faults > 0, "프레임 96개: 8개까지 버틴다");
  // 하나만 돌 때 이용률은 이론값 (평균 50번 참조) ÷ (50 + 200) = 20% 근처
  c.near(u[0].util, 50 / 250, 0.02, "프로세스 1개의 이론값");
  c.ok(u.every((o) => Number.isFinite(o.util) && o.util >= 0 && o.util <= 1), "범위");
  c.ok(thrashSim(12, 32, 24, 1, 20000).util < 0.05, "극단값에서도 계산된다");
}
c.done();
