/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 5장 기본 정렬: 본문 숫자와 장 안의 계산 함수를 다시 확인한다. */
const { AL, check } = require("./lib/chapter.cjs");
const c = check("sort");
const T = (a, al, o = {}) => AL.sortTrace(a, al, Object.assign({ record: false }, o));
const f = (v) => v.toLocaleString("en-US");
const invBrute = (a) => { let k = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i] > a[j]) k++; return k; };

// 도입과 마지막 절의 어림
c.eq((200000 * 200000) / 4, 1e10, "200,000건 n²/4 = 100억"); c.has("약 100억 번을 옮겨야", "도입");
c.near(200000 * Math.log2(200000), 3.52e6, 0.01e6, "n log₂ n ≈ 350만"); c.has("약 350만 번 비교", "마지막 절");
// 그림 5-1
{
  const b = [5, 2, 4, 6, 1, 3], rows = [b.join(" ")], x = b.slice();
  for (let i = 1; i < 6; i++) { for (let j = i; j > 0 && x[j - 1] > x[j]; j--) [x[j - 1], x[j]] = [x[j], x[j - 1]]; rows.push(x.join(" ")); }
  c.eq(rows, ["5 2 4 6 1 3", "2 5 4 6 1 3", "2 4 5 6 1 3", "2 4 5 6 1 3", "1 2 4 5 6 3", "1 2 3 4 5 6"], "그림 5-1 단계");
  c.eq(T(b, "insertion").swaps, 9, "교환 9번"); c.ok(c.html.includes("교환 9번"), "그림 5-1 글자"); c.has("이웃 교환은 모두 9번이다", "캡션");
}
// 예측: 역순 6개
c.eq(["selection", "insertion", "bubble"].map((al) => [T([6, 5, 4, 3, 2, 1], al).cmp, T([6, 5, 4, 3, 2, 1], al).swaps]), [[15, 3], [15, 15], [15, 15]], "역순 6개");
c.has("선택 정렬(3번)", "예측 보기"); c.has("둘 다 15번 교환한다", "예측 해설");
// n = 1,000 표
{
  const p = AL.makeArray(1000, "perm", 1);
  for (const al of ["selection", "insertion", "bubble"]) { const t = T(p, al); c.ok(c.html.includes(`<td class="num">${f(t.cmp)}</td><td class="num">${f(t.swaps)}</td>`), "표 " + al); }
  c.eq(T(p, "insertion").swaps, AL.inversions(p), "교환 = 역순쌍"); c.eq(T(p, "bubble").swaps, AL.inversions(p), "버블 교환 = 역순쌍");
  c.eq([(1000 * 999) / 2, (1000 * 999) / 4], [499500, 249750], "기준값"); c.has("n = 1,000이면 249,750이다", "기댓값");
}
// 그림 5-2와 역순쌍
c.eq(invBrute([3, 1, 4, 2]), 3, "[3,1,4,2]"); c.eq(T([3, 1, 4, 2], "insertion").swaps, 3, "세 번의 교환"); c.ok(c.html.includes("역순쌍 3개"), "그림 5-2");
// 교환 = 역순쌍, 비교 ≤ I + n − 1을 무작위 배열로
{
  const r = AL.rng(4);
  for (let t = 0; t < 2000; t++) { const n = r.int(12), a = AL.range(n, () => r.int(6)), I = invBrute(a), s = T(a, "insertion");
    if (s.swaps !== I || s.cmp < I || s.cmp > I + Math.max(0, n - 1) || T(a, "bubble").swaps !== I || AL.inversions(a) !== I) c.ok(false, "역순쌍 관계 " + a); }
  c.ok(true, "교환 = I, I ≤ 비교 ≤ I + n − 1 (2,000개)");
  // 평균 n(n−1)/4: n = 6 모든 순열
  const perms = (a) => (a.length <= 1 ? [a] : [].concat(...a.map((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((q) => [x].concat(q)))));
  const all = perms([1, 2, 3, 4, 5, 6]); c.near(AL.mean(all.map(invBrute)), (6 * 5) / 4, 1e-12, "역순쌍 평균 = n(n−1)/4");
}
// 직접 해보기의 판정
{
  const moves = c.fn("insertionMoves"), judge = c.fn("judgeInsertion");
  const r = AL.rng(9);
  for (let t = 0; t < 300; t++) {
    const a = r.shuffle(AL.range(9, (i) => i + 1)).slice(0, 8), mv = moves(a), b = a.slice();
    c.ok(mv.length === AL.inversions(a), "교환 수"); let ptr = 0;
    while (ptr < mv.length) {
      const goods = AL.range(8).filter((j) => judge(b, mv, ptr, j).ok);
      if (goods.length !== 1 || goods[0] !== mv[ptr].j || !(b[mv[ptr].j - 1] > b[mv[ptr].j])) c.ok(false, "판정은 정확히 한 칸");
      const j = mv[ptr].j; [b[j - 1], b[j]] = [b[j], b[j - 1]]; ptr++;
    }
    if (!AL.isSorted(b) || b.join() !== AL.sortTrace(a, "insertion").out.join()) c.ok(false, "정답만 따르면 정렬");
  }
  c.ok(true, "judgeInsertion: 다음 교환 칸만 정답, 따르면 삽입 정렬과 같은 결과");
}
// 거의 정렬된 주문
{
  const run = c.fn("nearlyRun", ["nearlyOrders"]), orders = c.fn("nearlyOrders");
  const far = run(2000, 20, true, 1), near = run(2000, 20, false, 1);
  c.has(`역순쌍이 ${f(far.inv)}개가 되고, 삽입 정렬은 ${f(far.insertion)}번 비교한다`, "아무 데나");
  c.has(`같은 입력에서 ${f(far.bubble)}번을 비교한다`, "버블"); c.ok(far.bubble > 100 * far.insertion, "100배 이상");
  c.has(`I는 ${f(near.inv)}개뿐이고, 삽입 정렬은 ${f(near.insertion)}번 비교로 끝난다`, "가까이");
  c.ok(near.insertion < near.merge && far.selection === 1999000, "가까이에서 삽입 < 병합, 선택 1,999,000"); c.eq((2000 * 1999) / 4, 999500, "n²/4");
  const z = run(2000, 0, true, 1); c.ok(z.insertion === 1999 && z.bubble === 1999, "m = 0이면 1,999번");
  for (let s = 1; s < 20; s++) { const a = orders(300, 10, s % 2 === 0, s); if (a.slice().sort((p, q) => p - q).join() !== AL.range(300, (i) => i + 1).join()) c.ok(false, "순열"); }
}
// 그림 5-3과 안정성
{
  const ts = ["11:05", "11:10", "11:20", "11:30", "11:40", "11:50"], st = "BCBACA";
  const o = st.split("").map((s, i) => ({ v: s.charCodeAt(0) - 64, st: s, t: ts[i] }));
  c.eq(T(o, "insertion").out.map((x) => x.st + x.t).join(" "), "A11:30 A11:50 B11:05 B11:20 C11:10 C11:40", "안정");
  c.eq(T(o, "selection").out.map((x) => x.st + x.t).join(" "), "A11:30 A11:50 B11:20 B11:05 C11:40 C11:10", "불안정");
  const run = c.fn("stableRun"), mk = c.fn("stableOrders");
  let selBad = 0, shellBad = 0;
  for (let s = 1; s <= 200; s++) {
    const ord = mk(12, s);
    if (!ord.every((x, i) => !i || x.min > ord[i - 1].min)) c.ok(false, "시각순");
    for (const al of ["insertion", "bubble"]) if (run(ord, al, "store").bad.some(Boolean)) c.ok(false, al + " 안정");
    for (const al of ["selection", "shell", "insertion"]) { const r = run(ord, al, "both"); if (r.bad.some(Boolean) || !r.out.every((x, i) => !i || x.store >= r.out[i - 1].store)) c.ok(false, "두 키"); }
    selBad += run(ord, "selection", "store").bad.some(Boolean); shellBad += run(ord, "shell", "store").bad.some(Boolean);
    // bad 판정을 정의대로 다시: 같은 가게끼리 시각이 증가하는가
    const r = run(ord, "selection", "store"), want = r.out.map((x, i) => r.out.slice(0, i).filter((y) => y.store === x.store).some((y) => y.min > x.min));
    if (r.bad.some((b, i) => b && !want[i])) c.ok(false, "bad 판정");
  }
  c.ok(selBad > 0 && shellBad > 0, `선택(${selBad})·셸(${shellBad})은 불안정한 경우가 있다`);
}
// 셸 정렬
{
  const a = [9, 4, 12, 1, 7, 11, 2, 10, 5, 3, 8, 6], b = a.slice();
  for (let i = 4; i < 12; i++) for (let j = i; j >= 4 && b[j - 4] > b[j]; j -= 4) [b[j - 4], b[j]] = [b[j], b[j - 4]];
  c.eq([invBrute(a), invBrute(b)], [36, 12], "그림 5-4 역순쌍"); c.has("36개에서 12개로", "캡션"); c.eq(T(b, "insertion").swaps, 12, "마지막 12번");
  c.ok(c.html.includes("역순쌍 36개") && c.html.includes("역순쌍 12개"), "그림 5-4 글자"); c.eq(b.slice(0, 9).filter((_, i) => i % 4 === 0), [5, 7, 9], "5, 7, 9");
  c.eq(AL.shellGaps(1000, "ciura").reverse(), [1, 4, 10, 23, 57, 132, 301, 701], "치우라 수열");
  const p = AL.makeArray(1000, "perm", 1), ins = T(p, "insertion").cmp, sh = ["shell", "knuth", "ciura"].map((g) => T(p, "shell", { gaps: g }).cmp);
  c.ok(ins > 240000 && sh.every((v) => v > 12000 && v < 16000), "약 25만 → 1만 5천 안팎");
  for (const g of ["shell", "knuth", "ciura"]) { const r = AL.rng(2); for (let t = 0; t < 200; t++) { const x = AL.range(r.int(40), () => r.int(9)); if (!AL.isSorted(T(x, "shell", { gaps: g }).out)) c.ok(false, "셸 정렬 결과"); } }
}
// 퀴즈
c.eq(invBrute([4, 1, 3, 2]), 4, "퀴즈 1"); c.eq([T(AL.range(10000, (i) => i), "insertion").cmp, T(AL.range(10000, (i) => i), "bubble").cmp, (10000 * 9999) / 2], [9999, 9999, 49995000], "퀴즈 2");
c.eq((2000 * 1999) / 4, 999500, "퀴즈 3");
c.done();
