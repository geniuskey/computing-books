/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 11장 탐색 트리와 균형: 본문 숫자와 그림, 장 안의 계산 함수를 다시 확인한다.
   node algo/scripts/check-tree.cjs          검사
   node algo/scripts/check-tree.cjs --emit   그림 SVG 안쪽과 순회 표를 출력(본문에 붙여 넣는 원본) */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("tree");
const F = (n) => c.fn(n, ["treeClone", "treeHeight", "treeKeys", "treeMaxId", "successorOf", "insertSlot", "bstFrom"]);
const treeClone = c.fn("treeClone"), treeKeys = c.fn("treeKeys"), treeMaxId = c.fn("treeMaxId");
const treeHeight = c.fn("treeHeight"), bstFrom = c.fn("bstFrom"), bstTrace = F("bstTrace"), insertSlot = F("insertSlot");
const slotVerdict = F("slotVerdict"), successorOf = F("successorOf"), delPickVerdict = F("delPickVerdict"), travTrace = F("travTrace");
const insertOrder = F("insertOrder"), insertHeight = F("insertHeight"), heightTrials = c.fn("heightTrials", ["insertOrder", "insertHeight"]);
const avlTrace = F("avlTrace"), rbTrace = F("rbTrace"), rbCheck = F("rbCheck"), btTrace = F("btTrace"), btLevels = F("btLevels");
const levelsBinaryMin = F("levelsBinaryMin"), levelsAvlMax = F("levelsAvlMax"), levelsBtMin = F("levelsBtMin"), levelsBtMax = F("levelsBtMax");

const EX = [50, 30, 70, 20, 40, 60, 80, 35, 65];
// ---------------------------------------------------------------- 그림 생성기
const r1 = (v) => +v.toFixed(1);
function binSvg(root, x0, w, y0, dy, r, cls, extra) {
  const L = AL.layoutBinary(root, { left: "l", right: "r" }), unit = w / L.length;
  const P = L.map((s) => [r1(x0 + (s.x + 0.5) * unit), y0 + s.y * dy]);
  let s = "<g class=\"s-line\">";
  L.forEach((q, i) => { if (q.parent < 0) return; const [x, y] = P[i], [px, py] = P[q.parent], d = Math.hypot(x - px, y - py), ux = (x - px) / d, uy = (y - py) / d; s += `<path d="M${r1(px + ux * r)} ${r1(py + uy * r)}L${r1(x - ux * r)} ${r1(y - uy * r)}"/>`; });
  s += "</g>";
  L.forEach((q, i) => { const [x, y] = P[i]; s += `<circle cx="${x}" cy="${y}" r="${r}" class="${cls(q.node)}"/><text x="${x}" y="${y + 5}" class="t" text-anchor="middle">${q.node.k}</text>`; if (extra) s += extra(q.node, x, y); });
  return { s, L, P };
}
function fig1() {
  const root = bstFrom(EX), leaf = (v) => !v.l && !v.r;
  const b = binSvg(root, 90, 620, 46, 64, 17, (v) => (v.k === 50 ? "f-acc-soft" : leaf(v) ? "f-ok-soft" : "f-surface"), (v, x, y) => (leaf(v) ? `<text x="${x}" y="${y + 34}" class="t-dim" text-anchor="middle">잎</text>` : ""));
  let s = [0, 1, 2, 3].map((d) => `<text x="16" y="${46 + d * 64 + 4}" class="t-dim">깊이 ${d}</text>`).join("");
  const sub = b.L.map((q, i) => [q.node.k, b.P[i]]).filter(([k]) => k < 50).map(([, p]) => p);
  const xs = sub.map((p) => p[0]);
  s += `<rect x="${r1(Math.min(...xs) - 26)}" y="${46 + 64 - 26}" width="${r1(Math.max(...xs) - Math.min(...xs) + 52)}" height="${64 * 2 + 52 + 16}" rx="12" class="s-line" style="stroke-dasharray:5 4"/>`;
  s += "\n" + b.s;
  const [rx, ry] = b.P[0];
  s += `\n<text x="${rx + 26}" y="${ry - 6}" class="t-acc">루트</text><text x="${r1(Math.min(...xs) - 20)}" y="${46 + 64 - 32}" class="t-dim">30을 루트로 하는 서브트리</text><text x="790" y="150" class="t" text-anchor="end">트리의 높이 = ${treeHeight(root)}</text>`;
  return s;
}
function fig2() {
  const chain = bstFrom([1, 2, 3, 4, 5, 6, 7]), bal = bstFrom([4, 2, 6, 1, 3, 5, 7]);
  let s = `<text x="170" y="22" class="t" text-anchor="middle" style="font-weight:700">정렬된 순서 1, 2, …, 7: 높이 ${treeHeight(chain)}</text><text x="600" y="22" class="t" text-anchor="middle" style="font-weight:700">4, 2, 6, 1, 3, 5, 7: 높이 ${treeHeight(bal)}</text>`;
  s += "\n" + binSvg(chain, 30, 300, 46, 34, 13, () => "f-surface").s;
  s += "\n" + binSvg(bal, 420, 360, 70, 80, 17, () => "f-surface").s;
  return { s, h: [treeHeight(chain), treeHeight(bal)] };
}
function fig3() {
  const node = (x, y, t, cls) => `<circle cx="${x}" cy="${y}" r="20" class="${cls}"/><text x="${x}" y="${y + 5}" class="t" text-anchor="middle" style="font-weight:700">${t}</text>`;
  const tri = (x, y, t) => `<path d="M${x} ${y}L${x - 26} ${y + 52}H${x + 26}Z" class="f-surface"/><text x="${x}" y="${y + 38}" class="t" text-anchor="middle">${t}</text>`;
  const ln = (a, b, c2, d) => `<path d="M${a} ${b}L${c2} ${d}" class="s-line"/>`;
  let s = `<text x="190" y="24" class="t-dim" text-anchor="middle">회전 전: y가 위</text><text x="610" y="24" class="t-dim" text-anchor="middle">회전 후: x가 위</text>`;
  s += ln(206, 68, 236, 128) + ln(174, 68, 136, 108) + ln(124, 140, 96, 178) + ln(148, 140, 176, 178);
  s += node(190, 54, "y", "f-acc-soft") + node(136, 124, "x", "f-acc2-soft") + tri(96, 178, "A") + tri(176, 178, "B") + tri(236, 128, "C");
  s += `<path d="M330 120H450" class="s-line"/><path d="M450 120l-10 -6v12z" class="s-line" style="fill:var(--text-dim)"/><text x="390" y="108" class="t" text-anchor="middle">오른쪽 회전</text><text x="390" y="142" class="t-dim" text-anchor="middle">← 왼쪽 회전</text>`;
  s += ln(594, 68, 556, 108) + ln(626, 68, 664, 108) + ln(652, 140, 624, 178) + ln(676, 140, 704, 178);
  s += node(610, 54, "x", "f-acc2-soft") + tri(556, 108, "A") + node(664, 124, "y", "f-acc-soft") + tri(624, 178, "B") + tri(704, 178, "C");
  s += `<text x="400" y="250" class="t-dim" text-anchor="middle">중위 순서는 양쪽 모두 A &lt; x &lt; B &lt; y &lt; C</text>`;
  return s;
}
function fig4() {
  const t = btTrace(AL.range(20, (i) => i + 1), 4, false), KW = 28, GAP = 16, place = [];
  let cursor = 0;
  const go = (v, d) => {
    const wd = v.keys.length * KW;
    if (!v.kids.length) { const x = cursor; cursor += wd + GAP; place.push({ v, d, x, wd }); return x + wd / 2; }
    const cs = v.kids.map((k) => go(k, d + 1)), mid = (cs[0] + cs[cs.length - 1]) / 2;
    place.push({ v, d, x: mid - wd / 2, wd, cs });
    return mid;
  };
  go(t.root, 0);
  const total = cursor - GAP, ox = r1((800 - total) / 2), X = (x) => r1(ox + x), Y = (d) => 20 + d * 70;
  let s = "<g class=\"s-line\">";
  place.forEach((p) => (p.cs || []).forEach((cx) => { s += `<path d="M${X(p.x + p.wd / 2)} ${Y(p.d) + 26}L${X(cx)} ${Y(p.d + 1)}"/>`; }));
  s += "</g>";
  place.forEach((p) => {
    s += `<rect x="${X(p.x)}" y="${Y(p.d)}" width="${p.wd}" height="26" rx="5" class="f-surface"/>`;
    p.v.keys.forEach((k, i) => { s += `<text x="${X(p.x + i * KW + KW / 2)}" y="${Y(p.d) + 18}" class="t" text-anchor="middle">${k}</text>`; if (i) s += `<path d="M${X(p.x + i * KW)} ${Y(p.d)}V${Y(p.d) + 26}" class="s-line" style="stroke-width:1"/>`; });
  });
  return { s, total, t };
}
const TRAV = () => [["전위", "pre"], ["중위", "in"], ["후위", "post"], ["레벨", "level"]].map(([n, k]) => `        <tr><td>${n}</td><td>${travTrace(bstFrom(EX), k).out.join(" ")}</td></tr>`).join("\n");
if (process.argv.includes("--emit")) {
  console.log("=== fig1\n" + fig1()); console.log("=== fig2\n" + fig2().s); console.log("=== fig3\n" + fig3()); console.log("=== fig4\n" + fig4().s); console.log("=== trav\n" + TRAV());
  process.exit(0);
}

// ---------------------------------------------------------------- 그림과 표
c.ok(c.html.includes(fig1()), "그림 11-1");
const f2 = fig2(); c.ok(c.html.includes(f2.s), "그림 11-2"); c.eq(f2.h, [6, 2], "그림 11-2 높이");
c.ok(c.html.includes(fig3()), "그림 11-3");
const f4 = fig4(); c.ok(c.html.includes(f4.s), "그림 11-4"); c.ok(f4.total <= 780, "그림 11-4 폭");
c.eq([f4.t.splits, btLevels(f4.t.root)], [12, 3], "그림 11-4 분할 12번, 3층");
c.ok(c.html.includes(TRAV()), "순회 표");
c.eq(treeHeight(bstFrom(EX)), 3, "예제 높이 3");
c.eq(treeKeys(bstFrom(EX)).filter((k, i, a) => true).length, 9, "예제 9개");

// ---------------------------------------------------------------- 본문 예
{
  const s = bstTrace(bstFrom(EX), "search", 65), last = s.steps[s.steps.length - 1];
  c.eq(last.cmp, 4, "65 탐색 비교 4번"); c.has("50 → 70 → 60 → 65로 비교 4번", "본문");
  const d = bstTrace(bstFrom(EX), "delete", 50);
  c.eq(d.tree.k, 60, "50 삭제 뒤 루트 60"); c.eq(d.tree.r.l.k, 65, "65가 60 자리로");
  c.eq(successorOf(bstFrom(EX)).k, 60, "후속자 60");
  const q = bstFrom([8, 3, 10, 1, 6, 14, 4, 7, 13]);
  c.eq(["pre", "in", "post", "level"].map((k) => travTrace(q, k).out.join(" ")), ["8 3 1 6 4 7 10 14 13", "1 3 4 6 7 8 10 13 14", "1 4 7 6 3 13 14 10 8", "8 3 10 1 6 14 4 7 13"], "퀴즈 1");
  c.eq(bstTrace(q, "delete", 3).tree.l.k, 4, "퀴즈 2: 3 자리에 4");
}
// 높이와 삽입 순서
{
  const s = insertHeight(insertOrder(1000, "sorted"));
  c.eq(s.h, 999, "정렬 1,000개 높이"); c.eq(Math.round(s.avg * 1000), 499500, "넣는 비교 합 499,500");
  c.has("1,000개를 넣으면 높이가 999", "본문"); c.has("499,500번", "본문");
  const t = heightTrials(1023, "random", 1, 1000);
  c.eq([Math.min(...t.hs), Math.max(...t.hs), AL.mean(t.hs).toFixed(1), t.avg.toFixed(2)], [17, 27, "21.2", "11.04"], "무작위 1,023개 1,000번");
  let H = 0; for (let k = 1; k <= 1023; k++) H += 1 / k;
  c.near(2 * (1 + 1 / 1023) * H - 4, 11.03, 0.005, "기대 평균 깊이");
  c.near(2 * Math.LN2, 1.39, 0.005, "2 ln 2");
  for (const x of ["17~27, 평균 21.2", "약 11.03", "11.04"]) c.has(x, "본문 높이");
  c.eq(Math.ceil(AL.log2(1024)) - 1, 9, "꽉 찬 1,023개 높이 9");
}
// AVL
{
  const ex = avlTrace([10, 20, 30, 25, 28, 27, 5, 4, 3]);
  c.eq(ex.rots.map((r) => `${r.type}(${r.key})`).join(" "), "RR(30) LR(28) RL(27) LL(5) LL(3)", "예제 회전");
  c.eq([treeHeight(ex.root), insertHeight([10, 20, 30, 25, 28, 27, 5, 4, 3]).h], [3, 5], "예제 높이 3 vs 5");
  c.eq(treeHeight(avlTrace(AL.range(1000, (i) => i + 1), false).root), 9, "정렬 1,000 AVL 9");
  const s15 = avlTrace(AL.range(15, (i) => i + 1), false);
  c.ok(treeHeight(s15.root) === 3 && s15.rots.every((r) => r.type === "RR") && insertHeight(AL.range(15, (i) => i + 1)).h === 14, "정렬 1~15");
  const q = avlTrace([30, 10, 20], false); c.ok(q.rots[0].type === "LR" && q.root.k === 20, "퀴즈 4");
  c.has("이진 탐색 트리는 높이 999, AVL은 9", "본문");
  // 무작위 입력: AVL 성질과 정렬 순서
  const r = AL.rng(11);
  for (let t = 0; t < 200; t++) {
    const keys = AL.range(1 + r.int(60), () => 1 + r.int(200)), a = avlTrace(keys, false).root;
    let ok = true; const go = (v) => { if (!v) return -1; const L = go(v.l), R = go(v.r); if (Math.abs(L - R) > 1) ok = false; return 1 + Math.max(L, R); }; go(a);
    c.ok(ok && treeKeys(a).join() === [...new Set(keys)].sort((x, y) => x - y).join(), "AVL 균형·키");
  }
  // 최악 높이 공식: N(h) = N(h−1) + N(h−2) + 1
  const N = [1, 2]; while (N.length < 40) N.push(N[N.length - 1] + N[N.length - 2] + 1);
  c.eq(levelsAvlMax(3e6), N.findIndex((v) => v > 3e6), "AVL 최악 레벨 수");
}
// 레드-블랙
{
  c.eq(treeHeight(rbTrace(AL.range(1000, (i) => i + 1), false).root), 16, "정렬 1,000 RB 16");
  const p = AL.makeArray(1000, "perm", 1);
  c.eq([insertHeight(p).h, treeHeight(avlTrace(p, false).root), treeHeight(rbTrace(p, false).root)], [22, 11, 11], "무작위 1,000: 22, 11, 11");
  const s20 = rbTrace(AL.range(20, (i) => i + 1));
  c.eq([s20.nrot, s20.nrec, treeHeight(s20.root)], [14, 12, 5], "정렬 1~20");
  c.near(2 * AL.log2(21), 8.8, 0.05, "2 log₂ 21");
  c.has("회전 14번, 색 바꾸기 12번", "본문"); c.has("높이는 16, AVL은 9", "본문"); c.has("둘 다 11, 보통의 이진 탐색 트리는 22", "본문");
  const r = AL.rng(13);
  for (let t = 0; t < 200; t++) {
    const keys = AL.range(1 + r.int(80), () => 1 + r.int(300)), x = rbTrace(keys, false), n = treeKeys(x.root).length, chk = rbCheck(x.root);
    c.ok(chk.ok && treeHeight(x.root) + 1 <= 2 * AL.log2(n + 1) && treeKeys(x.root).join() === [...new Set(keys)].sort((a, b) => a - b).join(), "RB 규칙·높이 상한");
  }
  // rbCheck가 위반을 잡는지
  const bad = { id: 0, k: 2, c: "B", l: { id: 1, k: 1, c: "R", l: { id: 2, k: 0, c: "R", l: null, r: null }, r: null }, r: null };
  c.ok(!rbCheck(bad).ok, "rbCheck 빨강 연속");
}
// B-트리
{
  c.eq(levelsBinaryMin(3e6), 22, "이진 22층"); c.ok(Math.pow(2, 22) - 1 >= 3e6 && Math.pow(2, 21) - 1 < 3e6, "2²² − 1");
  c.eq([levelsBtMin(3e6, 256), levelsBtMax(3e6, 256)], [3, 3], "B-트리 3층");
  c.eq(Math.pow(256, 3) - 1, 16777215, "256³ − 1"); c.eq(255 + 256 * 255 + 256 * 256 * 255, 16777215, "층별 합");
  c.has("1,677만", "본문");
  // 반만 채운 B-트리(t = 128): 3층에 담을 수 있는 최소 키 2·128² − 1 < 3,000,000 ≤ 최대
  c.ok(2 * 128 * 128 - 1 <= 3e6, "반만 채워도 3층 안");
  const q = btTrace([10, 20, 30, 25], 4, false).root;
  c.ok(q.keys.join() === "20" && q.kids[0].keys.join() === "10" && q.kids[1].keys.join() === "25,30", "퀴즈 6");
  const r = AL.rng(17);
  for (let t = 0; t < 150; t++) {
    const m = 3 + r.int(6), keys = AL.range(1 + r.int(80), () => 1 + r.int(500)), x = btTrace(keys, m, false).root;
    const depths = new Set(), all = []; let ok = true;
    const go = (v, d, isRoot) => { if (v.keys.length > m - 1 || (!isRoot && v.keys.length < Math.ceil(m / 2) - 1)) ok = false; if (v.kids.length && v.kids.length !== v.keys.length + 1) ok = false; if (!v.kids.length) depths.add(d); v.kids.length ? v.keys.forEach((k, i) => { go(v.kids[i], d + 1, false); all.push(k); }) : v.keys.forEach((k) => all.push(k)); if (v.kids.length) go(v.kids[v.kids.length - 1], d + 1, false); };
    go(x, 0, true);
    c.ok(ok && depths.size === 1 && all.join() === [...new Set(keys)].sort((a, b) => a - b).join(), "B-트리 불변식");
  }
}
// 직접 해보기 판정과 BST 연산을 독립적으로 확인
{
  const r = AL.rng(19), isBST = (v, lo = -Infinity, hi = Infinity) => !v || (v.k > lo && v.k < hi && isBST(v.l, lo, v.k) && isBST(v.r, v.k, hi));
  const all = (v, out = []) => { if (v) { out.push(v); all(v.l, out); all(v.r, out); } return out; };
  for (let t = 0; t < 300; t++) {
    const vals = r.sample(AL.range(99, (k) => k + 1), 2 + r.int(14)), root = bstFrom(vals.slice(1)), key = vals[0];
    // 삽입할 자리: 모든 빈 자리 중 정확히 하나가 맞고, 그것은 실제 삽입 결과의 부모와 같다
    const slots = []; all(root).forEach((v) => ["l", "r"].forEach((sd) => { if (!v[sd]) slots.push([v.id, sd]); }));
    const oks = slots.filter(([pid, sd]) => slotVerdict(root, key, pid, sd).ok);
    const ins = bstTrace(root, "insert", key).tree, nw = all(ins).find((v) => v.k === key), par = all(ins).find((v) => v.l === nw || v.r === nw);
    c.ok(oks.length === 1 && oks[0][0] === par.id && oks[0][1] === (par.l === nw ? "l" : "r") && isBST(ins), "삽입 자리 판정");
    // 삭제: 결과가 BST이고 키 집합이 하나 줄어든다
    const del = vals[1 + r.int(vals.length - 1)], d = bstTrace(root, "delete", del).tree;
    c.ok(isBST(d) && treeKeys(d).join() === treeKeys(root).filter((k) => k !== del).join(), "삭제 결과");
    // 삭제 뒤 올라올 노드: 자식 둘인 노드마다 정확히 후속자 하나만 맞다
    all(root).filter((v) => v.l && v.r).forEach((v) => {
      const good = all(root).filter((u) => delPickVerdict(root, v.id, u.id).ok);
      const succKey = treeKeys(root).find((k) => k > v.k);
      c.ok(good.length === 1 && good[0].k === succKey, "후속자 판정");
    });
    // 중위 순회 = 정렬, 레벨 순회 = 깊이 순
    c.ok(travTrace(root, "in").out.join() === AL.sorted(vals.slice(1)).join(), "중위 = 정렬");
  }
}
// 레벨 수 공식을 직접 세어 확인
{
  for (const n of [1, 2, 3, 7, 8, 100, 3e6]) c.ok(Math.pow(2, levelsBinaryMin(n)) - 1 >= n && Math.pow(2, levelsBinaryMin(n) - 1) - 1 < n, "이진 레벨");
  for (const [n, m] of [[20, 4], [3e6, 256], [100, 3]]) { const L = levelsBtMin(n, m); c.ok(Math.pow(m, L) - 1 >= n && Math.pow(m, L - 1) - 1 < n, "B-트리 최소 레벨"); }
  const bt = btTrace(AL.range(200, (i) => i + 1), 5, false).root; c.ok(btLevels(bt) >= levelsBtMin(200, 5) && btLevels(bt) <= levelsBtMax(200, 5), "실제 B-트리 레벨이 범위 안");
}
c.eq(travTrace(bstFrom([5, 3, 2, 4, 8, 7, 9]), "post").out.join(" "), "2 4 3 7 9 8 5", "종합 퀴즈 2");
c.done();
