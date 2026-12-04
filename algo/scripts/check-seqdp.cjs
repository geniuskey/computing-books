/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("seqdp");
const NAMES = ["lcsTrace", "editSources", "alignRows", "diffLines", "lisDP", "lisTails", "matChain", "parseList", "suggest", "lisDPSteps", "fmtBytes"];
const F = {}; NAMES.forEach((n) => { F[n] = c.fn(n, NAMES.filter((m) => m !== n)); });
const html = c.html;
// ---------------------------------------------------------------- 그림(계산으로 다시 만들어 본문 SVG와 비교)
const FIGS = (function () {
  function fig1() {
    const a = "ABCBDAB", b = "BDCABA", T = AL.lcs(a, b).table, W = 52, H = 32, x0 = 100, y0 = 50, m = a.length, n = b.length;
    const on = {}; let i = m, j = n;
    while (i > 0 && j > 0) { if (a[i - 1] === b[j - 1]) { on[i + "," + j] = "↖"; i--; j--; } else if (T[i - 1][j] >= T[i][j - 1]) { on[i + "," + j] = "↑"; i--; } else { on[i + "," + j] = "←"; j--; } }
    let s = `<g class="t-mono" text-anchor="middle" style="font-weight:700">` + [...b].map((c, k) => `<text x="${x0 + (k + 1) * W + W / 2}" y="${y0 - 12}">${c}</text>`).join("") + [...a].map((c, k) => `<text x="${x0 - 16}" y="${y0 + (k + 1) * H + H / 2 + 5}">${c}</text>`).join("") + `</g>`;
    for (let r = 0; r <= m; r++) {
      s += "\n";
      for (let c = 0; c <= n; c++) {
        const t = on[r + "," + c], x = x0 + c * W, y = y0 + r * H, cls = t === "↖" ? "f-ok-soft" : t ? "f-acc-soft" : "f-surface";
        s += `<rect x="${x + 1}" y="${y + 1}" width="${W - 3}" height="${H - 3}" rx="4" class="${cls}"/><text x="${x + W / 2 + 4}" y="${y + H / 2 + 5}" class="t-mono" text-anchor="middle"${t === "↖" ? ' style="font-weight:700"' : ""}>${T[r][c]}</text>`;
        if (t) s += `<text x="${x + 10}" y="${y + 13}" class="t-dim" style="font-size:10px">${t}</text>`;
      }
    }
    return s;
  }
  function fig2() {
    const ops = AL.editDistance("kitten", "sitting").ops, x0 = 30, W = 50, name = { keep: "유지", sub: "대체", ins: "삽입", del: "삭제" }, col = { sub: "var(--c3)", ins: "var(--c2)", del: "var(--c1)" };
    let s = "";
    ops.forEach((o, k) => {
      const x = x0 + k * W, top = o[0] === "ins" ? "–" : o[1], bot = o[0] === "ins" ? o[1] : o[0] === "del" ? "–" : o[2];
      const st = o[0] === "keep" ? ` class="f-surface s-line"` : ` style="fill:${col[o[0]]};fill-opacity:.22;stroke:${col[o[0]]}"`;
      s += `<rect x="${x}" y="40" width="${W - 6}" height="36" rx="5"${st}/><text x="${x + (W - 6) / 2}" y="64" class="t-mono" text-anchor="middle" style="font-weight:700">${top}</text>`;
      s += `<text x="${x + (W - 6) / 2}" y="104" class="t-dim" text-anchor="middle" style="font-size:12px">${name[o[0]]}</text>`;
      s += `<rect x="${x}" y="118" width="${W - 6}" height="36" rx="5"${st}/><text x="${x + (W - 6) / 2}" y="142" class="t-mono" text-anchor="middle" style="font-weight:700">${bot}</text>\n`;
    });
    const cnt = (k) => ops.filter((o) => o[0] === k).length;
    s += `<text x="${x0}" y="190" class="t">대체 ${cnt("sub")}번 + 삽입 ${cnt("ins")}번 + 삭제 ${cnt("del")}번 = 비용 ${AL.editDistance("kitten", "sitting").d}</text>`;
    return s;
  }
  function pileRun(a) {
    const piles = [], tops = [], place = [];
    a.forEach((x, i) => { let lo = 0, hi = tops.length; while (lo < hi) { const m = (lo + hi) >> 1; if (tops[m] < x) lo = m + 1; else hi = m; } tops[lo] = x; (piles[lo] = piles[lo] || []).push({ x, i }); place.push(lo); });
    return { piles, tops, place };
  }
  function fig3() {
    const a = [5, 2, 8, 6, 3, 6, 9, 7], r = pileRun(a);
    let s = `<text x="30" y="36" class="t" style="font-weight:700">들어오는 카드</text>` + a.map((x, i) => `<rect x="${170 + i * 46}" y="16" width="38" height="34" rx="5" class="f-surface s-line"/><text x="${189 + i * 46}" y="39" class="t-mono" text-anchor="middle" style="font-weight:700">${x}</text><text x="${189 + i * 46}" y="66" class="t-dim" text-anchor="middle" style="font-size:10px">${i + 1}번째</text>`).join("");
    r.piles.forEach((p, k) => {
      const x = 170 + k * 120;
      s += `\n<text x="${x + 30}" y="100" class="t-dim" text-anchor="middle">더미 ${k + 1}</text>`;
      p.forEach((c, h) => { const y = 112 + h * 40, top = h === p.length - 1; s += `<rect x="${x}" y="${y}" width="60" height="34" rx="5" class="${top ? "f-acc-soft" : "f-surface"} s-line"/><text x="${x + 24}" y="${y + 23}" class="t-mono" text-anchor="middle" style="font-weight:700">${c.x}</text><text x="${x + 50}" y="${y + 22}" class="t-dim" text-anchor="middle" style="font-size:10px">${c.i + 1}</text>`; });
    });
    s += `\n<text x="30" y="132" class="t-dim">맨 위 카드</text><text x="30" y="150" class="t-dim">(색칠한 칸)</text>`;
    s += `<text x="170" y="262" class="t">더미 ${r.piles.length}개 = LIS 길이 ${AL.lis(a).len} · 맨 위 카드를 왼쪽부터 읽은 tails = [${r.tops.join(", ")}]</text>`;
    return s;
  }
  return { fig1, fig2, fig3, pileRun };
})();

c.ok(html.includes(FIGS.fig1()), "그림 19-1"); c.ok(html.includes(FIGS.fig2()), "그림 19-2"); c.ok(html.includes(FIGS.fig3()), "그림 19-3");
{ const p = FIGS.pileRun([5, 2, 8, 6, 3, 6, 9, 7]); c.ok(p.piles.length === 4 && p.tops.join() === "2,3,6,7" && p.piles[1].map((q) => q.x).join() === "8,6,3" && p.piles[3].map((q) => q.x).join() === "9,7", "그림 19-3 더미"); }
c.has("더미는 4개이고 꼬리 배열은 [2, 3, 6, 7]");
// ---------------------------------------------------------------- 본문 숫자
{ const r = AL.lcs("ABCBDAB", "BDCABA"), t = F.lcsTrace("ABCBDAB", "BDCABA"); c.ok(r.len === 4 && r.seq === "BCBA" && t.seq.join("") === "BCBA" && t.len === 4, "LCS 4, BCBA");
  const isSub = (s, w) => { let k = 0; for (const ch of w) if (ch === s[k]) k++; return k === s.length; };
  c.ok(isSub("BDAB", "ABCBDAB") && isSub("BDAB", "BDCABA") && isSub("ACDB", "ABCBDAB"), "BDAB도 LCS, ACDB는 부분 수열"); }
c.has("LCS는 길이 4이고, BCBA가 그 하나다(BDAB도 된다)"); c.has("초록 칸의 글자를 거꾸로 읽으면 BCBA다");
c.ok(AL.lcs("DYNAMIC", "PROGRAMMING").len === 3 && AL.lcs("DYNAMIC", "PROGRAMMING").seq === "AMI", "DYNAMIC/PROGRAMMING 3");
c.ok(AL.editDistance("kitten", "sitting").d === 3, "kitten 3"); c.has("kitten을 sitting으로 바꾸는 최소 비용은 3이다");
{ const ops = AL.editDistance("kitten", "sitting").ops; c.ok(ops.filter((o) => o[0] === "sub").length === 2 && ops.filter((o) => o[0] === "ins").length === 1, "대체 2 삽입 1"); }
c.ok(AL.editDistance("intention", "execution").d === 5, "intention 5");
{ // 해설의 연산 열: i 삭제, n→e, t→x, e 유지, c 삽입, n→u, tion 유지
  let s = "intention".split(""); s.splice(0, 1); s[0] = "e"; s[1] = "x"; s.splice(3, 0, "c"); s[4] = "u"; c.ok(s.join("") === "execution", "intention 해설의 연산이 맞다"); }
c.ok(3e4 * 100 === 3e6, "300만 칸"); c.has("약 3만 × 100 = 300만 칸");
// 검색어 교정
{ const D = ["떡볶이", "뽁뽁이", "떡국", "떡갈비", "볶음밥", "떡방앗간", "라볶이", "칼국수", "김밥", "순대국", "만두", "쫄면"];
  c.ok(html.includes(JSON.stringify(D).replace(/,/g, ", ")), "사전 열두 개가 본문 코드와 같다");
  const r = F.suggest("떡뽁이", D, { ins: 1, del: 1, sub: 1 }); c.ok(r[0].name === "떡볶이" && r[0].d === 1 && r[1].name === "뽁뽁이" && r[1].d === 1 && r[2].d === 2, "떡뽁이: 동점 1");
  const e3 = AL.editDistance("떡뽁이", "떡볶이", { ins: 1, del: 1, sub: 3 }); c.ok(e3.d === 2 && e3.ops.every((o) => o[0] !== "sub"), "대체 3이면 삭제+삽입");
  const g = AL.rng(19);
  for (let t = 0; t < 300; t++) { const a = AL.range(g.int(6), () => "ab"[g.int(2)]).join(""), b = AL.range(g.int(6), () => "abc"[g.int(3)]).join(""), ins = 1 + g.int(3), del = 1 + g.int(3), sub = ins + del + 1 + g.int(2), e = AL.editDistance(a, b, { ins, del, sub }); c.ok(e.ops.every((o) => o[0] !== "sub"), "대체 > 삽입 + 삭제면 대체를 안 쓴다"); } }
c.has("대체 비용이 삽입 + 삭제보다 크면 대체는 쓰이지 않는다");
// LIS
{ const a = [5, 2, 8, 6, 3, 6, 9, 7], d = F.lisDP(a), t = F.lisTails(a);
  c.ok(d.len === 4 && AL.lis(a).len === 4 && d.cmp === 28 && t.len === 4 && t.cmp === 11, "LIS 4, 비교 28 · 11");
  c.ok(d.seq.join() === "2,3,6,9", "2,3,6,9"); c.has("2, 3, 6, 9(또는 2, 3, 6, 7)로 길이 4다"); c.has("n = 8이면 28번이다");
  c.ok(F.lisDPSteps(a).length === 1 + 8 + 28 && F.lisDPSteps(a).slice(-1)[0].cmp === 28, "LIS 단계 수"); }
{ const n = 1e5; c.ok(n * (n - 1) / 2 === 4999950000 && Math.abs(n * Math.log2(n) - 1.66e6) < 1e4, "50억 vs 170만"); c.has("약 50억 번 비교"); c.has("약 170만 번(n log₂ n)"); }
{ const q = [3, 1, 4, 1, 5, 9, 2, 6], t = F.lisTails(q); c.ok(t.len === 4 && t.ev.map((e) => "[" + e.tails.join(", ") + "]").join(" → ") === "[3] → [1] → [1, 4] → [1, 4] → [1, 4, 5] → [1, 4, 5, 9] → [1, 2, 5, 9] → [1, 2, 5, 6]", "퀴즈 꼬리 배열 과정");
  c.has("[3] → [1] → [1, 4] → [1, 4] → [1, 4, 5] → [1, 4, 5, 9] → [1, 2, 5, 9] → [1, 2, 5, 6]"); }
{ const t = [2, 5, 7]; let lo = 0, hi = 3; while (lo < hi) { const m = (lo + hi) >> 1; if (t[m] < 6) lo = m + 1; else hi = m; } t[lo] = 6; c.ok(t.join() === "2,5,6", "퀴즈 [2, 5, 6]"); }
// LIS 무작위 검사: DP = 꼬리 = AL.lis = 전수
{ const g = AL.rng(4);
  for (let t = 0; t < 400; t++) { const a = AL.range(1 + g.int(10), () => 1 + g.int(12)); let best = 0;
    for (let m = 1; m < 1 << a.length; m++) { const s = a.filter((_, i) => m >> i & 1); if (s.every((x, i) => !i || s[i - 1] < x)) best = Math.max(best, s.length); }
    const d = F.lisDP(a), tl = F.lisTails(a); c.ok(d.len === best && tl.len === best && AL.lis(a).len === best, "LIS = 전수");
    c.ok(d.seq.length === best && d.seq.every((x, i) => !i || d.seq[i - 1] < x), "복원한 LIS가 증가");
    c.ok(d.cmp === a.length * (a.length - 1) / 2 && tl.cmp <= a.length * Math.ceil(Math.log2(a.length + 1)), "비교 횟수"); } }
// LCS · 편집 거리 무작위 검사
{ const g = AL.rng(7);
  for (let t = 0; t < 300; t++) { const a = AL.range(g.int(8), () => "ABC"[g.int(3)]).join(""), b = AL.range(g.int(8), () => "ABC"[g.int(3)]).join(""), tr = F.lcsTrace(a, b);
    let best = 0; for (let m = 0; m < 1 << a.length; m++) { const s = [...a].filter((_, i) => m >> i & 1).join(""); let k = 0; for (const ch of b) if (ch === s[k]) k++; if (k === s.length) best = Math.max(best, s.length); }
    c.ok(tr.len === best && AL.lcs(a, b).len === best && tr.seq.join("") === AL.lcs(a, b).seq, "LCS = 전수");
    c.ok(tr.ev.filter((e) => e.type === "cell").length === a.length * b.length && tr.path.length <= a.length + b.length, "칸 mn, 역추적 m+n 이하");
    const e = AL.editDistance(a, b), T = e.table;
    c.ok(e.d === T[a.length][b.length] && e.d >= Math.abs(a.length - b.length) && e.d <= Math.max(a.length, b.length), "편집 거리 범위");
    c.ok(e.d <= a.length + b.length - 2 * best, "편집 거리 ≤ 삽입·삭제만 쓴 거리");
    for (let i = 0; i <= a.length; i++) for (let j = 0; j <= b.length; j++) if (i || j) c.ok(F.editSources(T, a, b, i, j, { ins: 1, del: 1, sub: 1 }).length >= 1, "모든 칸에 출처가 있다");
    const al = F.alignRows(e.ops); c.ok(al.top.filter((x) => x !== "-").join("") === a && al.bot.filter((x) => x !== "-").join("") === b, "정렬이 두 문자열을 복원");
    const A = a.split(""), B = b.split(""), df = F.diffLines(A, B);
    c.ok(df.filter((x) => x[0] !== "+").map((x) => x[1]).join("") === a && df.filter((x) => x[0] !== "-").map((x) => x[1]).join("") === b && df.filter((x) => x[0] === " ").length === best, "diff = LCS"); } }
c.ok(JSON.stringify(F.diffLines(["a", "b", "c", "d"], ["a", "c", "d", "e"])) === JSON.stringify([[" ", "a"], ["-", "b"], [" ", "c"], [" ", "d"], ["+", "e"]]), "diff 예");
c.ok(40 - 35 === 5 && 45 - 35 === 10, "퀴즈 diff 5, 10");
// 퀴즈 · 연습 단어
c.ok(AL.lcs("ABAB", "BABA").len === 3, "ABAB/BABA 3");
c.ok(Math.min(2 + 1, 3 + 1, 1 + 1) === 2, "편집 거리 퀴즈 2");
[["CAT", "CART", 1], ["HORSE", "ROS", 3], ["떡뽁이", "떡볶이", 1], ["BOOK", "BACK", 2], ["LOVE", "MOVIE", 2], ["ABC", "CBA", 2]].forEach(([a, b, d]) => c.ok(AL.editDistance(a, b).d === d && html.includes(`["${a}", "${b}"]`), "연습 " + a));
// 행렬 곱셈
{ const r = F.matChain([30, 35, 15, 5, 10, 20, 25]); c.ok(r.best === 15125 && r.worst === 58000 && r.paren === "((A1 (A2 A3)) ((A4 A5) A6))", "CLRS 15125 / 58000"); c.ok(Math.abs(58000 / 15125 - 3.8) < 0.05, "3.8배");
  c.has("15,125번, 가장 나쁜 순서는 58,000번이다"); c.has("58,000번으로 약 3.8배다"); }
{ const r = F.matChain([10, 100, 5, 50]); c.ok(r.best === 7500 && r.worst === 75000 && 10 * 100 * 5 === 5000 && 10 * 5 * 50 === 2500 && 100 * 5 * 50 === 25000 && 10 * 100 * 50 === 50000, "7,500 vs 75,000"); c.has("(AB)C는 10·100·5 + 10·5·50 = 7,500번, A(BC)는 100·5·50 + 10·100·50 = 75,000번으로 10배"); }
{ const r = F.matChain([5, 10, 2, 20]); c.ok(r.best === 300 && r.worst === 1400, "퀴즈 300 / 1,400"); }
{ const g = AL.rng(3);
  for (let t = 0; t < 200; t++) { const d = AL.range(2 + g.int(6), () => 1 + g.int(30)), r = F.matChain(d), n = d.length - 1;
    const all = (i, j) => { if (i === j) return [0]; const out = []; for (let k = i; k < j; k++) for (const x of all(i, k)) for (const y of all(k + 1, j)) out.push(x + y + d[i] * d[k + 1] * d[j + 1]); return out; };
    const v = all(0, n - 1); c.ok(r.best === Math.min(...v) && r.worst === Math.max(...v), "행렬 순서 = 전수");
    c.ok(r.ev.length === n * (n - 1) / 2, "구간 수 n(n−1)/2");
    const cost = (p) => { const st = []; const tok = p.match(/\(|\)|A\d+/g); for (const x of tok) { if (x === ")") { const b = st.pop(), a = st.pop(); st.pop(); st.push({ r: a.r, c: b.c, cost: a.cost + b.cost + a.r * a.c * b.c }); } else if (x === "(") st.push(x); else { const i = +x.slice(1); st.push({ r: d[i - 1], c: d[i], cost: 0 }); } } return st[0].cost; };
    c.ok(cost(r.paren) === r.best && cost(r.worstParen) === r.worst, "괄호가 그 비용"); } }
// 공간
{ const n = 1e5; c.ok((n * n * 4) / 1e9 === 40 && F.fmtBytes((n + 1) * (n + 1) * 4) === "40.0 GB" && F.fmtBytes(2 * (n + 1) * 4) === "800 KB", "40 GB vs 0.8 MB"); c.has("칸당 4바이트면 40 GB다"); c.has("80만 바이트(약 0.8 MB)"); }
c.ok(F.parseList("5, 2, x8 0 100", 16, 99).join() === "5,2,8", "parseList");
c.ok(AL.lcs("AXBY", "ABXY").len === 3 && F.lisTails([3, 4, 1]).ev.slice(-1)[0].tails.join() === "1,4", "부분 퀴즈 3, [1, 4]");
c.done();
