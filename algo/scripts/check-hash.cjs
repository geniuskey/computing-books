/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 9장 숫자 검사. `node check-hash.cjs --figs`는 계산으로 만드는 그림 조각을 출력만 한다. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("hash");
const f = (n, d) => c.fn(n, d);
const hashOf = f("hashOf"), storeNames = f("storeNames"), probeSeq = f("probeSeq", ["probeAt"]), bloomIdx = f("bloomIdx", ["fnv1a", "hashOf"]);

const jong = (w) => (w.charCodeAt(w.length - 1) - 0xac00) % 28 > 0;
const FIGS = {
  f1() { // 가게 이름 → 칸 8개(다항식 해시). 서로 다른 칸 4개를 먼저 고르고, 그중 하나와 부딪히는 이름을 하나 더한다
    const names = storeNames(), pick = [], used = new Map();
    for (const s of names) { const h = hashOf("poly", s, 8); if (pick.length < 4 && !used.has(h)) { pick.push([s, h]); used.set(h, s); } }
    const col = names.find((s) => !pick.some(([p]) => p === s) && used.has(hashOf("poly", s, 8)));
    const ch = hashOf("poly", col, 8);
    const order = pick.slice(); order.splice(pick.findIndex(([, h]) => h === ch) + 1, 0, [col, ch]);
    let out = `<text x="380" y="24" class="t-dim" text-anchor="middle">h(s) = 다항식 해시(b = 31) mod 8</text>`;
    for (let i = 0; i < 8; i++) { const y = 20 + i * 38; out += `<rect x="560" y="${y + 18}" width="120" height="32" rx="4" class="${i === ch ? "f-acc-soft" : "f-surface"} s-line"/><text x="692" y="${y + 39}" class="t-dim" style="font-size:12px">${i}번</text>`; }
    order.forEach(([s, h], i) => {
      const y = 60 + i * 52, ty = 20 + h * 38 + 34, isC = h === ch;
      out += `<rect x="20" y="${y - 18}" width="150" height="34" rx="6" class="f-acc2-soft s-line"/><text x="95" y="${y + 4}" class="t" text-anchor="middle">${s}</text>`;
      out += `<path d="M170 ${y}C340 ${y} 380 ${ty} 552 ${ty}m-8 -6l8 6l-8 6" fill="none" class="${isC ? "s-acc" : "s-line"}"/>`;
    });
    const inSlot = {}; order.forEach(([s, h]) => (inSlot[h] = (inSlot[h] || []).concat(s)));
    Object.entries(inSlot).forEach(([h, ss]) => (out += `<text x="620" y="${20 + h * 38 + 39}" class="t" text-anchor="middle" style="font-size:12px">${ss.length > 1 ? "2개" : ss[0]}</text>`));
    const [a] = pick.find(([, h]) => h === ch);
    return { out, cap: `“${a}”${jong(a) ? "과" : "와"} “${col}”${jong(col) ? "은" : "는"} 둘 다 ${ch}번 칸으로 간다.`, ch, a, col };
  },
  f2() { // 체이닝과 선형 탐사, m = 11
    const ks = [10, 22, 31, 4, 15, 28, 17, 88, 59], m = 11, T = AL.range(m, () => []), L = new Array(m).fill(null), P = new Array(m).fill(0);
    let total = 0;
    ks.forEach((k) => { T[k % m].push(k); const p = probeSeq(L, k, "linear", m), s = p.seq[p.seq.length - 1]; L[s] = k; P[s] = p.seq.length; total += p.seq.length; });
    let out = `<text x="20" y="22" class="t" style="font-weight:700">체이닝</text>`;
    for (let i = 0; i < m; i++) {
      const x = 40 + i * 68;
      out += `<rect x="${x}" y="34" width="60" height="32" class="f-surface s-line"/><text x="${x + 30}" y="55" class="t-dim" text-anchor="middle" style="font-size:12px">${i}</text>`;
      T[i].forEach((k, j) => { const y = 80 + j * 34; out += `<path d="M${x + 30} ${y - 12}V${y - 2}" class="s-line"/><rect x="${x + 6}" y="${y}" width="48" height="26" rx="5" class="f-acc2-soft s-line"/><text x="${x + 30}" y="${y + 18}" class="t-mono" text-anchor="middle">${k}</text>`; });
    }
    out += `<text x="20" y="222" class="t" style="font-weight:700">선형 탐사</text>`;
    for (let i = 0; i < m; i++) {
      const x = 40 + i * 68;
      out += `<text x="${x + 30}" y="244" class="t-dim" text-anchor="middle" style="font-size:12px">${i}</text><rect x="${x}" y="252" width="60" height="38" class="${L[i] == null ? "f-surface" : P[i] > 1 ? "f-warn-soft" : "f-acc2-soft"} s-line"/>`;
      if (L[i] != null) out += `<text x="${x + 30}" y="276" class="t-mono" text-anchor="middle">${L[i]}</text><text x="${x + 30}" y="310" class="t-dim" text-anchor="middle" style="font-size:11px">탐사 ${P[i]}</text>`;
    }
    return { out, T, L, P, total };
  },
  f4() { // 블룸 필터 m = 16, k = 3: 넣은 이름 셋, 물은 이름 둘(하나는 확실히 없음, 하나는 거짓 양성)
    const names = storeNames(), m = 16, k = 3;
    for (let a = 0; a < 40; a++) for (let b = a + 1; b < 40; b++) for (let d = b + 1; d < 40; d++) {
      const ins = [names[a], names[b], names[d]], bits = new Array(m).fill(0);
      ins.forEach((s) => bloomIdx(s, k, m).forEach((i) => (bits[i] = 1)));
      const ones = bits.reduce((x, y) => x + y, 0);
      if (ones < 7 || ones > 8 || ins.some((s) => new Set(bloomIdx(s, k, m)).size < 3)) continue;
      const rest = names.filter((s) => !ins.includes(s) && new Set(bloomIdx(s, k, m)).size === 3);
      const fp = rest.find((s) => bloomIdx(s, k, m).every((i) => bits[i]));
      const neg = rest.find((s) => bloomIdx(s, k, m).filter((i) => bits[i]).length === 2);
      if (!fp || !neg) continue;
      let out = "";
      const X = (i) => 80 + i * 40 + 18;
      bits.forEach((v, i) => (out += `<rect x="${80 + i * 40}" y="130" width="36" height="36" rx="4" class="${v ? "f-acc2-soft" : "f-surface"} s-line"/><text x="${X(i)}" y="154" class="t-mono" text-anchor="middle">${v}</text><text x="${X(i)}" y="182" class="t-dim" text-anchor="middle" style="font-size:11px">${i}</text>`));
      ins.forEach((s, j) => { const x = 140 + j * 240; out += `<text x="${x}" y="34" class="t" text-anchor="middle" style="font-weight:700">${s}</text>`; bloomIdx(s, k, m).forEach((i) => (out += `<path d="M${x} 42L${X(i)} 126" class="s-line" fill="none"/>`)); });
      [[neg, 260, "확실히 없다"], [fp, 560, "있을 수 있다(거짓 양성)"]].forEach(([s, x, lab], j) => {
        out += `<text x="${x}" y="262" class="${j ? "t-acc" : "t"}" text-anchor="middle" style="font-weight:700">${s}?</text><text x="${x}" y="284" class="t-dim" text-anchor="middle" style="font-size:12px">${lab}</text>`;
        bloomIdx(s, k, m).forEach((i) => (out += `<path d="M${x} 246L${X(i)} 192" class="${j ? "s-acc" : "s-line"}" fill="none" stroke-dasharray="${bits[i] ? "0" : "4 3"}"/>`));
      });
      const zero = bloomIdx(neg, k, m).find((i) => !bits[i]);
      const cap = `넣은 이름: ${ins.join(", ")}(비트 ${ones}개가 켜짐). “${neg}”${jong(neg) ? "은" : "는"} ${zero}번 비트가 0이라 확실히 없다. “${fp}”${jong(fp) ? "은" : "는"} 넣지 않았지만 세 비트(${bloomIdx(fp, k, m).join(", ")}번)가 모두 다른 이름들이 켜 놓은 1이라 “있을 수 있다”가 나온다(거짓 양성).`;
      return { out, cap, ins, fp, neg, bits };
    }
    throw new Error("그림 9-4 예를 찾지 못했다");
  },
};
if (process.argv.includes("--figs")) { const a = FIGS.f1(), b = FIGS.f2(), d = FIGS.f4(); console.log("=== F1\n" + a.out + "\n=== F1CAP\n" + a.cap + "\n=== F2\n" + b.out + "\n=== F4\n" + d.out + "\n=== F4CAP\n" + d.cap); process.exit(0); }

// 그림
{ const a = FIGS.f1(); c.ok(c.html.includes(a.out) && c.html.includes(a.cap), "그림 9-1"); c.ok(hashOf("poly", a.a, 8) === hashOf("poly", a.col, 8) && a.a !== a.col, "그림 9-1 충돌");
  const b = FIGS.f2(); c.ok(c.html.includes(b.out), "그림 9-2"); c.ok(b.total === 16 && b.P[8] === 5 && b.L[8] === 59, "그림 9-2: 59는 탐사 5번에 8번 칸, 합 16"); c.has("모두 16번", "본문"); c.has("4, 5, 6, 7, 8번 칸", "본문");
  c.eq(probeSeq([22, 88, null, null, 4, 15, 28, 17, null, 31, 10], 59, "linear", 11).seq, [4, 5, 6, 7, 8], "59의 탐사 순서"); c.ok([4, 5, 6, 7, 8, 9, 10].every((i) => b.L[i] != null) && b.L[3] == null, "4~10번 덩어리");
  const d = FIGS.f4(); c.ok(c.html.includes(d.out) && c.html.includes(d.cap), "그림 9-4"); c.ok(!d.ins.includes(d.fp) && bloomIdx(d.fp, 3, 16).every((i) => d.bits[i]) && bloomIdx(d.neg, 3, 16).some((i) => !d.bits[i]), "그림 9-4 판정");
  c.ok([13, 24, 35].every((k) => hashOf("div", k, 11) === 2), "그림 9-3: 셋 다 2번 칸");
  let t = new Array(11).fill(null); [13, 24, 35].forEach((k) => { const p = probeSeq(t, k, "linear", 11); t[p.seq[p.seq.length - 1]] = k; }); c.eq(t.slice(2, 5), [13, 24, 35], "그림 9-3 배치"); }

// 해시 함수: 정의대로 다시 계산
{ const A = (Math.sqrt(5) - 1) / 2;
  for (let k = 0; k < 3000; k += 7) { c.ok(hashOf("div", k, 61) === k % 61, "나눗셈"); const fr = k * A - Math.floor(k * A); c.ok(hashOf("mul", k, 64) === Math.floor(64 * fr), "곱셈법"); }
  const big = (s, m) => { let h = 0n; for (const ch of s) for (let i = 0; i < ch.length; i++) h = h * 31n + BigInt(ch.charCodeAt(i)); return Number(h % BigInt(m)); };
  storeNames().forEach((s) => { c.ok(hashOf("poly", s, 97) === big(s, 97) && hashOf("poly", s, 4294967291) === big(s, 4294967291), "다항식 해시(BigInt) " + s); c.ok(hashOf("sum", s, 97) === [...s].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 97, "글자 합"); });
  c.ok(hashOf("sum", "골목국수", 97) === hashOf("sum", "국수골목", 97), "글자 합: 순서만 다른 키 충돌"); c.has("“골목국수”와 “국수골목”", "본문");
  c.ok(storeNames().length === 144 && new Set(storeNames()).size === 144, "가게 이름 144개"); c.has("지어낸 이름 144개", "본문"); }

// 분포: 예측 문제와 시뮬레이터 안내
const keySet = f("keySet", ["storeNames"]), bucketStats = f("bucketStats", ["hashOf"]);
{ const k8 = keySet("mul8", 500, 1); c.ok(k8[0] === 8 && k8[499] === 4000, "8, 16, …, 4,000"); c.has("8, 16, 24, …, 4,000(500개)", "본문");
  const used = (keys, me, m) => m - bucketStats(keys, me, m).empty;
  c.ok(used(k8, "div", 64) === 8 && used(k8, "div", 61) === 61 && used(k8, "mul", 64) === 64, "8칸 / 61칸 / 64칸");
  c.ok(Math.max(...bucketStats(k8, "div", 64).cnt) === 63 && Math.min(...bucketStats(k8, "div", 64).cnt.filter((x) => x)) === 62, "62~63개씩"); c.has("62~63개씩", "본문");
  c.ok(used(keySet("seq", 500, 1), "sum", 128) === 22, "연속 번호 + 글자 합 → 22칸"); c.has("m = 128에서 22칸만", "본문");
  const sq = bucketStats(keySet("seq", 500, 1), "div", 64); c.ok(sq.pairs < sq.expPairs, "연속 번호 나눗셈은 무작위보다 고르다");
  // 기대값 공식 검사: 무작위 키로 실험
  const r = AL.rng(3); let e = 0, p = 0; const T = 400; for (let t = 0; t < T; t++) { const keys = AL.range(200, () => r.int(1e9)); const S = bucketStats(keys, "div", 97); e += S.empty; p += S.pairs; }
  const S0 = bucketStats(AL.range(200, (i) => i), "div", 97); c.near(e / T, S0.expEmpty, 0.4, "빈 칸 기대값"); c.near(p / T, S0.expPairs, 6, "같은 칸 쌍 기대값");
  c.ok(new Set(AL.range(300, (i) => (16 * (i + 1)) % 64)).size === 4, "퀴즈: 16의 배수 → 4칸"); }

// 생일 문제
const birthdayP = f("birthdayP"), birthdayN = f("birthdayN"), birthdaySim = f("birthdaySim");
{ c.near(birthdayP(23, 365), 0.507, 5e-4, "23명 50.7%"); c.has("50.7%", "본문"); c.near(birthdayP(50, 365), 0.970, 5e-4, "50명 97.0%"); c.has("97.0%", "본문");
  c.ok(23 / 365 > 0.06 && 23 / 365 < 0.065, "6%"); c.has("6%만 채웠는데도", "본문");
  // 곱셈 정의대로 다시
  const slow = (n, m) => { let q = 1; for (let i = 0; i < n; i++) q *= (m - i) / m; return 1 - q; };
  for (const m of [10, 365, 1000]) for (let n = 1; n < 80; n++) c.near(birthdayP(n, m), slow(n, m), 1e-9, "생일 확률");
  c.ok(birthdayN(365, 0.5) === 23 && birthdayN(1e6, 0.5) === 1178 && birthdayP(1177, 1e6) < 0.5 && birthdayP(1178, 1e6) >= 0.5, "1,178개"); c.has("1,178개", "본문");
  c.ok(1178 / 1e6 < 0.0012 + 1e-9 && 1178 / 1e6 > 0.00115, "0.12%"); c.has("0.12%", "본문");
  c.near(Math.sqrt(2 * Math.LN2 * 1e6), 1177, 0.5, "√(2 ln 2 m)"); c.has("√(2 ln 2 · 1,000,000) ≈ 1,177", "본문"); c.near(Math.sqrt(2 * Math.LN2), 1.18, 0.005, "1.18");
  c.ok(birthdayN(1e4, 0.5) === 119 && birthdayP(118, 1e4) < 0.5, "퀴즈: 칸 10,000개"); c.near(birthdayP(118, 1e4) * 100, 49.99, 0.005, "49.99%"); c.near(birthdayP(119, 1e4) * 100, 50.6, 0.05, "50.6%"); c.has("118개에서 49.99%, 119개에서 50.6%", "퀴즈");
  // 실험이 이론 근처
  for (const [n, m] of [[23, 365], [40, 1000], [118, 1e4]]) c.near(birthdaySim(n, m, 20000, 9), birthdayP(n, m), 0.015, "생일 실험 " + n); }

// 체이닝
const chainTrace = f("chainTrace", ["hashOf"]);
{ const st = chainTrace(7, [15, 8, 23, 42, 4, 16, 30, 11, 27], 30), last = st[st.length - 1];
  c.ok(last.found && last.key === 30, "30을 찾음"); c.ok(Math.max(...last.T.map((l) => l.length)) === 3, "리스트는 길어야 3"); c.has("α ≈ 1.29", "본문"); c.near(9 / 7, 1.29, 0.005, "9/7");
  c.has("리스트는 길어야 3", "본문");
  const atk = chainTrace(7, AL.range(16, (i) => 7 * (i + 1))); c.ok(atk[atk.length - 1].cmp === 120 && atk[atk.length - 1].T[0].length === 16, "공격 16개 120번"); c.has("0 + 1 + ⋯ + 15 = 120번", "본문");
  // 무작위 키로 리스트 모형과 비교
  const g = AL.rng(4); for (let t = 0; t < 200; t++) { const m = 2 + g.int(12), keys = AL.range(g.int(20), () => g.int(60)), st2 = chainTrace(m, keys, keys.length ? keys[0] : 5), T = st2.length ? st2[st2.length - 1].T : AL.range(m, () => []);
    const ref = AL.range(m, () => []); keys.forEach((k) => { if (!ref[k % m].includes(k)) ref[k % m].push(k); }); c.eq(T, ref, "체이닝 결과"); }
  // 성공 탐색 1 + (n−1)/(2m): 전수(모든 배치)로 작은 경우를 확인
  const m = 3, n = 3; let tot = 0, cnt = 0; for (let a = 0; a < 27; a++) { const hs = [a % 3, Math.floor(a / 3) % 3, Math.floor(a / 9)]; for (let i = 0; i < n; i++) { let pos = 1; for (let j = 0; j < i; j++) if (hs[j] === hs[i]) pos++; tot += pos; cnt++; } }
  c.near(tot / cnt, 1 + (n - 1) / (2 * m), 1e-12, "성공 탐색 기대값(전수)"); }

// 개방 주소법
const probeAt = f("probeAt"), oaBuild = f("oaBuild", ["probeAt"]), oaStats = f("oaStats", ["probeAt"]), oaHashes = f("oaHashes");
{ for (const m of [8, 16, 64, 128]) for (let h = 0; h < m; h++) c.ok(new Set(AL.range(m, (i) => probeAt("quad", h, 1, i, m))).size === m, "이차(삼각수) 탐사는 m = 2ᵖ에서 모든 칸");
  for (let h2 = 1; h2 <= 11; h2++) c.ok(new Set(AL.range(13, (i) => probeAt("double", 3, h2, i, 13))).size === 13, "m = 13 이중 해싱 모든 칸");
  c.ok(new Set(AL.range(12, (i) => probeAt("double", 5, 4, i, 12))).size === 3, "퀴즈: m = 12, h₂ = 4 → 3칸");
  // probeSeq를 정의대로 다시: 빈 칸이나 같은 키에서 멈춘다
  const g = AL.rng(5); for (let t = 0; t < 300; t++) { const M = 13, tab = new Array(M).fill(null); const n = g.int(12); for (let j = 0; j < n; j++) { const k = 10 + g.int(90); const p = probeSeq(tab, k, j % 2 ? "linear" : "double", M); tab[p.seq[p.seq.length - 1]] = k; }
    const k = 10 + g.int(90); for (const me of ["linear", "double"]) { const p = probeSeq(tab, k, me, M), h2 = 1 + (k % 11); const exp = []; for (let i = 0; i < M; i++) { const s = me === "linear" ? (k % 13 + i) % 13 : (k % 13 + i * h2) % 13; exp.push(s); if (tab[s] == null || tab[s] === k) break; } c.eq(p.seq, exp, "탐사 순서 " + me); } }
  // oaStats의 실패 평균을 느린 방법(모든 (h1, h2)에 대해 하나씩)으로
  for (const me of ["linear", "quad", "double"]) { const m = 32, hs = oaHashes(24, m, 7), B = oaBuild(hs, m, me), S = oaStats(B.T, B.probes, m, me);
    let tot = 0, cnt = 0; for (let h1 = 0; h1 < m; h1++) for (const h2 of me === "double" ? AL.range(m / 2, (j) => 2 * j + 1) : [1]) { let i = 0; while (B.T[probeAt(me, h1, h2, i, m)] >= 0) i++; tot += i + 1; cnt++; }
    c.near(S.fail, tot / cnt, 1e-12, "실패 평균 " + me); c.ok(B.T.filter((x) => x >= 0).length === 24, "24개 들어감"); }
  // α = 0.8에서 선형 탐사가 가장 긴 덩어리
  let lin = 0, dbl = 0; for (let s = 1; s <= 20; s++) { const hs = oaHashes(102, 128, s); lin += oaStats(oaBuild(hs, 128, "linear").T, oaBuild(hs, 128, "linear").probes, 128, "linear").longest; dbl += oaStats(oaBuild(hs, 128, "double").T, oaBuild(hs, 128, "double").probes, 128, "double").longest; }
  c.ok(lin > 1.5 * dbl, "선형 탐사 덩어리가 더 길다"); }

// 적재율 표와 실험
const theoryProbes = f("theoryProbes"), alphaSim = f("alphaSim", ["probeAt", "oaBuild"]);
{ const T = (s, k, a) => theoryProbes(s, k, a);
  c.near(T("chain", "succ", 0.5), 1.25, 1e-12, ""); c.near(T("chain", "succ", 0.9), 1.45, 1e-12, ""); c.near(T("double", "succ", 0.5), 1.39, 0.005, ""); c.near(T("double", "succ", 0.9), 2.56, 0.005, ""); c.near(T("double", "fail", 0.5), 2, 1e-12, ""); c.near(T("double", "fail", 0.9), 10, 1e-9, "");
  c.near(T("linear", "succ", 0.5), 1.5, 1e-12, ""); c.near(T("linear", "fail", 0.5), 2.5, 1e-12, ""); c.near(T("linear", "succ", 0.9), 5.5, 1e-9, ""); c.near(T("linear", "fail", 0.9), 50.5, 1e-9, ""); c.near(T("linear", "fail", 0.75), 8.5, 1e-12, "8.5");
  ["1.25 / 0.5", "1.45 / 0.9", "1.39 / 2", "2.56 / 10", "1.5 / 2.5", "5.5 / 50.5", "α = 0.75에서 8.5번", "50.5칸", "50.5)"].forEach((s) => c.has(s, "표"));
  // 실험: m = 4,096에서 이론과 비교(여러 시드 평균)
  const sim = (s, k, a, m, S) => AL.mean(AL.range(S, (i) => alphaSim(s, k, a, m, 100 + i)));
  for (const a of [0.5, 0.75]) for (const s of ["chain", "linear", "double"]) for (const k of ["succ", "fail"]) { const th = T(s, k, a), v = sim(s, k, a, 4096, 3); c.ok(Math.abs(v - th) <= 0.06 * th + 0.02, `실험 ${s} ${k} ${a}: ${v} vs ${th}`); }
  const v9 = sim("linear", "fail", 0.9, 4096, 6); c.ok(v9 > 43 && v9 < 58, "α = 0.9 선형 실패 ≈ 50: " + v9); c.has("칸 4,096개로 실험하면 50 근처", "본문");
  const d9 = sim("double", "fail", 0.9, 4096, 4); c.ok(Math.abs(d9 - 10) < 1, "이중 해싱 실패 ≈ 10");
  // 크누스의 선형 탐사 식을 작은 m의 정확한 평균(모든 해시 배치 전수)과 비교하지는 못하므로, 큰 m에서 수렴하는지 본다
  const v256 = sim("linear", "fail", 0.9, 256, 6); c.ok(v256 < v9, "작은 m에서는 이론보다 작다"); }

// 재해싱
const rehashSim = f("rehashSim");
{ const R = rehashSim(1000, 0.75, 8); c.ok(R.moves === 1530 && Math.max(...R.cost) === 769, "1,530개, 769"); c.near(R.total / 1000, 2.53, 0.005, "2.53"); c.has("모두 1,530개, 넣기 하나에 평균 2.53번", "본문"); c.has("키 768개를 옮기느라 769번", "본문");
  // 느린 방법: 실제 키 배열로 재해싱 흉내
  for (const tau of [0.5, 0.6, 0.75, 0.9]) { let m = 8, keys = [], mv = 0; for (let i = 0; i < 3000; i++) { if ((keys.length + 1) / m > tau) { mv += keys.length; m *= 2; } keys.push(i); } const R2 = rehashSim(3000, tau, 8); c.ok(R2.moves === mv && R2.total / 3000 < 3, "재해싱 평균 < 3 " + tau); }
  c.has("평균은 3 아래에", "시뮬레이터 안내"); }

// 묘비
const tombSim = f("tombSim");
{ const k = tombSim("keep", 256, 128, 2000, 1), u = tombSim("reuse", 256, 128, 2000, 1), r = tombSim("rehash", 256, 128, 2000, 1), e = tombSim("empty", 256, 128, 2000, 1);
  c.ok(k.series[k.series.length - 1] === 257 && u.series[u.series.length - 1] === 257, "묘비만으로는 257에 닿는다"); c.has("257칸(테이블 전체 + 1)", "본문");
  c.ok(tombSim("reuse", 256, 128, 300, 1).series.at(-1) < tombSim("keep", 256, 128, 300, 1).series.at(-1), "다시 쓰기는 늦춘다");
  c.ok(Math.max(...r.series) < 3 * r.series[0] && r.rehashes > 0, "재해싱은 처음 수준"); c.ok(e.lost > 0, "그냥 비우기는 못 찾는 키"); c.has("묘비가 32개를 넘으면", "본문"); c.ok(256 / 8 === 32, "m/8 = 32"); }

// 해시 공격, 두 수의 합, 블룸 필터
{ c.ok((10000 * 9999) / 2 === 49995000, "49,995,000"); c.has("49,995,000번", "본문"); c.near((10000 * 9999) / (2 * 10000), 5000, 1, "약 5,000번"); c.has("약 5,000번", "본문");
  c.near((1e6 * (1e6 - 1)) / 2, 5e11, 1e6, "5,000억"); c.has("약 5,000억 번", "본문");
  const twoSum = (a, t) => { const s = new Set(); for (const x of a) { if (s.has(t - x)) return [t - x, x]; s.add(x); } return null; };
  c.eq(twoSum([3, 9, 14, 5, 11], 16), [5, 11], "두 수의 합"); c.has("[3, 9, 14, 5, 11]에서 t = 16", "본문");
  const g = AL.rng(6); for (let t = 0; t < 300; t++) { const a = AL.range(g.int(12), () => g.int(20)), T = g.int(30), r = twoSum(a, T); let brute = false; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] + a[j] === T) brute = true; c.ok(!!r === brute && (!r || r[0] + r[1] === T), "두 수의 합 전수"); } }
const bloomTheory = f("bloomTheory"), bloomExp = f("bloomExp", ["fnv1a", "hashOf", "bloomIdx"]), fnv1a = f("fnv1a");
{ c.ok(fnv1a("") === 2166136261 && fnv1a("a") === 0xe40c292c && fnv1a("foobar") === 0xbf9cf968, "FNV-1a 알려진 값");
  c.near(bloomTheory(1000, 10000, 7) * 100, 0.82, 0.005, "0.82%"); c.has("0.82%", "본문"); c.near(10 * Math.LN2, 6.93, 0.005, "6.93"); c.has("최적 k는 6.93", "본문");
  c.near(-Math.log(0.01) / Math.LN2 ** 2, 9.6, 0.05, "9.6비트"); c.has("약 9.6비트", "본문"); c.near((9.585 * 1e6) / 8 / 1e6, 1.2, 0.01, "1.2MB"); c.has("약 1.2MB", "본문");
  c.near(Math.pow(0.5, Math.LN2), 0.6185, 5e-5, "0.6185"); c.has("0.6185^(m/n)", "본문");
  // 최적 k: 이론식을 k로 훑어 최소
  for (const b of [4, 8, 10, 16]) { let best = 1; for (let k = 1; k <= 20; k += 0.01) if (bloomTheory(100, 100 * b, k) < bloomTheory(100, 100 * b, best)) best = k; c.near(best, b * Math.LN2, 0.02, "최적 k " + b); }
  // 실험이 이론 근처, 넣은 키는 언제나 있음
  for (const [n, b, k] of [[1000, 10, 7], [1000, 8, 3], [500, 4, 2]]) { const E = bloomExp(n, n * b, k, 20000), th = bloomTheory(n, n * b, k); c.ok(Math.abs(E.fp - th) < 4 * Math.sqrt(th / 20000) + 0.002, `블룸 실험 ${n},${b},${k}: ${E.fp} vs ${th}`); c.near(E.fill, 1 - Math.exp((-k * n) / (n * b)), 0.02, "켜진 비트 비율"); }
  const bits = new Uint8Array(1000); for (let i = 0; i < 100; i++) bloomIdx("가게-" + i, 5, 1000).forEach((x) => (bits[x] = 1)); c.ok(AL.range(100, (i) => bloomIdx("가게-" + i, 5, 1000).every((x) => bits[x])).every(Boolean), "거짓 음성 없음"); }
c.done();
