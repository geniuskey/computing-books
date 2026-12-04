/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("string");
const naiveSteps = c.fn("naiveSteps"), failSteps = c.fn("failSteps"), judgeFail = c.fn("judgeFail"), randPattern = c.fn("randPattern"), kmpSteps = c.fn("kmpSteps");
const rkSteps = c.fn("rkSteps"), bmSteps = c.fn("bmSteps"), makeCase = c.fn("makeCase"), cmpCounts = c.fn("cmpCounts", ["bmSteps", "makeCase"]);
const trieBuild = c.fn("trieBuild"), trieComplete = c.fn("trieComplete"), fakeNames = c.fn("fakeNames");
const fmt = (v) => v.toLocaleString("en-US");
// 정의대로 느린 구현
const slowFail = (p) => AL.range(p.length, (i) => { const s = p.slice(0, i + 1); for (let k = i; k > 0; k--) if (s.slice(0, k) === s.slice(s.length - k)) return k; return 0; });
const slowFind = (t, p) => (p.length ? AL.range(Math.max(0, t.length - p.length + 1)).filter((s) => t.slice(s, s + p.length) === p) : []);
// 도입: 최악
{ const t = "a".repeat(99999) + "b", p = "a".repeat(99) + "b", nv = AL.naiveSearch(t, p).cmp, km = AL.kmpSearch(t, p).cmp;
  c.ok(nv === 9990100 && km === 199900, "999만 · 20만"); c.has("9,990,100번 비교한다", "도입"); c.has("199,900번이면 끝낸다", "도입"); c.ok(bmSteps(t, p, false).cmp === 100000, "BM n"); }
// 그림 21-1
{ const r = naiveSteps("aaaaab", "aab"); c.ok(r.cmp === 12 && AL.naiveSearch("aaaaab", "aab").cmp === 12 && r.matches.join() === "3", "12번"); c.has("모두 12번이다", ""); c.ok(c.html.includes(">비교 3번 · 찾음<"), "그림 21-1"); }
// 무작위 26자
{ const r = cmpCounts("rand26", 100000, 32, 1); c.ok(r.naive === 103889 && r.bm === 5660, "무작위 26자"); c.has("비교는 103,889번", ""); c.has("비교가 5,660번뿐이다", ""); c.near(5660 / 100000, 0.06, 0.005, "6%"); c.has("본문 길이의 6%만", ""); }
// 예측 1, 2
{ const t = "a".repeat(19) + "b"; c.ok(AL.naiveSearch(t, "aaab").cmp === 68 && (20 - 4 + 1) * 4 === 68 && AL.kmpSearch(t, "aaab").cmp === 36 && kmpSteps(t, "aaab").cmp === 36, "68, 36"); c.has("17 × 4 = 68번", ""); c.has("36번 비교한다", ""); }
// 실패 함수
c.eq(AL.kmpFail("ababaca"), [0, 0, 1, 2, 3, 0, 1], "ababaca"); c.has("0, 0, 1, 2, 3, 0, 1이다", "");
c.eq(AL.kmpFail("aabaaab"), [0, 1, 0, 1, 2, 2, 3], "퀴즈 1"); c.has("0, 1, 0, 1, 2, 2, 3", "");
c.ok(c.html.includes("[0, 0, 1, 2, 3, 0, 1]"), "코드 주석");
{ const r = AL.rng(4);
  for (let k = 0; k < 400; k++) { const A = k % 2 ? "ab" : "abc", m = 1 + r.int(14); let p = ""; for (let i = 0; i < m; i++) p += A[r.int(A.length)];
    const fs = failSteps(p); c.eq(fs.fail, slowFail(p), "failSteps = 정의"); c.ok(fs.cmp <= 2 * Math.max(0, m - 1), "비교 ≤ 2(m − 1)");
    let t = ""; for (let i = 0; i < 30; i++) t += A[r.int(A.length)]; const want = slowFind(t, p);
    const ks = kmpSteps(t, p); c.eq(ks.matches, want, "KMP 찾기"); c.ok(ks.cmp <= 2 * t.length && ks.cmp === AL.kmpSearch(t, p).cmp, "KMP ≤ 2n");
    c.eq(naiveSteps(t, p).matches, want, "단순 찾기"); c.eq(bmSteps(t, p).matches, want, "BM 찾기"); c.eq(rkSteps(t, p, 256, 13, false).matches, want, "RK 찾기");
    // judgeFail: 정답만 ok
    for (let i = 1; i < m; i++) for (let v = 0; v <= i + 1; v++) c.ok(judgeFail(p, i, v).ok === (v === slowFail(p)[i]), "judgeFail"); }
  for (let s = 1; s <= 50; s++) { const p = randPattern(s); c.ok(p.length >= 7 && p.length <= 10 && /^[abc]+$/.test(p), "무작위 패턴"); } }
// 그림 21-2, KMP 예
{ const t = "abababacaba", p = "ababaca"; c.eq(AL.kmpSearch(t, p).matches, [2], "위치 2"); c.ok(AL.kmpSearch(t, p).cmp === 12 && AL.naiveSearch(t, p).cmp === 19, "12와 19"); c.has("KMP 12번, 단순 탐색 19번", "");
  c.ok(AL.kmpFail(p)[4] === 3 && 5 - 3 === 2, "두 칸"); c.eq(kmpSteps("aaaaa", "aa").matches, [0, 1, 2, 3], "겹치는 출현"); }
// 라빈-카프
{ const r = rkSteps("2359023141526739921", "31415", 10, 13, true);
  c.ok(r.hp === 7 && 31415 % 13 === 7 && 67399 % 13 === 7, "해시 7"); c.eq(r.wins.filter((w) => w.hit).map((w) => w.s), [6, 12], "6과 12"); c.ok(r.matches.join() === "6" && r.spurious === 1 && r.cmp === 6 && r.wins.length === 15, "1번, 6번, 15개");
  c.has("31415 mod 13 = 7이다", ""); c.has("67399 mod 13 = 7이라", ""); c.has("모두 6번이다", "");
  r.wins.forEach((w) => c.ok(w.h === Number("2359023141526739921".slice(w.s, w.s + 5)) % 13, "롤링 = 직접 계산"));
  const g = AL.rabinKarp("abracadabra", "abra", { base: 256, mod: 101 }), mine = rkSteps("abracadabra", "abra", 256, 101, false); c.ok(g.matches.join() === mine.matches.join() && g.spurious === mine.spurious && g.hashes.join() === mine.wins.map((w) => w.h).join(), "AL.rabinKarp와 같다");
  const rr = AL.rng(3); let tx = ""; for (let i = 0; i < 20000; i++) tx += "abcdefghijklmnopqrstuvwxyz"[rr.int(26)]; const pp = tx.slice(10000, 10006);
  const sp = (q) => rkSteps(tx, pp, 256, q, false).spurious, v = { 13: sp(13), 101: sp(101), 1009: sp(1009), 10007: sp(10007) };
  c.ok(v[13] > v[101] && v[101] > v[1009] && v[1009] >= v[10007], "q가 크면 준다");
  c.has(`q = 13에서 ${fmt(v[13])}번, q = 101에서 ${v[101]}번, q = 1,009에서 ${v[1009]}번, q = 10,007에서 ${v[10007]}번`, "본문 거짓 일치");
  c.has(`1,522번`, ""); c.ok(v[13] === 1522, "1,522"); c.has(`세면 ${v[101]}번`, ""); c.near(19995 / 101, 198, 0.5, "≈ 198"); c.near(101 / 13, 7.8, 0.05, "7.8배"); }
// 보이어-무어
{ const r = bmSteps("here is a simple example", "example"); c.ok(r.cmp === 15 && r.shifts === 5 && r.matches.join() === "17", "15번, 다섯 번, 17"); c.ok(AL.naiveSearch("here is a simple example", "example").cmp === 27 && AL.kmpSearch("here is a simple example", "example").cmp === 27, "27번");
  const sh = r.steps.filter((e) => e.ln === 5); c.ok(sh[0].d === 7 && sh[0].c === "s" && sh[1].d === 2 && sh[1].l === 4, "7칸, 2칸"); c.has("비교는 15번으로, 단순 탐색과 KMP의 27번보다", "");
  const a = cmpCounts("aaa", 100000, 32, 1); c.ok(a.bm === a.naive, "모두 a에서 BM = 단순"); }
// 트라이
{ const t5 = trieBuild(["한강카페", "한강치킨", "한강국밥", "행복분식", "행복김밥"]); c.ok(t5.nodes.length === 15 && t5.chars === 20, "그림 21-4"); c.has("글자를 다 합치면 20개", ""); c.has("루트를 포함해 15개다", "");
  const q = trieBuild(["car", "cart", "care", "cat", "dog"]); c.ok(q.nodes.length - 1 === 9 && q.chars === 17, "퀴즈 트라이");
  const fn = fakeNames(30000, 1), big = trieBuild(fn); c.ok(new Set(fn).size === 30000 && big.nodes.length === 83769 && big.chars === 143948, "30,000개"); c.has("143,948개인데 트라이의 노드는 83,769개", ""); c.near(83769 / 143948, 0.58, 0.005, "58%");
  // 독립: 서로 다른 접두사의 수 + 1 = 노드 수
  const pre = new Set(); fn.forEach((w) => { const a = [...w]; for (let i = 1; i <= a.length; i++) pre.add(a.slice(0, i).join("")); }); c.ok(pre.size + 1 === big.nodes.length, "노드 = 서로 다른 접두사 + 1");
  const D = ["행복분식", "행복김밥", "행복베이커리", "한강치킨", "한강카페", "한강국밥", "바다횟집", "바다분식", "별빛카페", "별빛떡집", "골목분식", "골목카페"], td = trieBuild(D);
  c.eq(trieComplete(td, "행복", 8).words, ["행복김밥", "행복베이커리", "행복분식"], "행복");
  ["", "한", "한강", "한강카", "별", "없음", "골목카페"].forEach((p) => { const r = trieComplete(td, p, 100); c.eq(r.words, D.filter((w) => w.startsWith(p)).sort(), "자동 완성 = 필터"); }); }
// 퀴즈 2
c.ok(AL.naiveSearch("a".repeat(1000), "a".repeat(10)).cmp === 9910, "9,910"); c.has("991 × 10 = 9,910번", "");
c.done();
