/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("crash");

// 쓰기 세 번의 중간 상태
c.ok(2 ** 3 === 8 && 2 ** 3 - 2 === 6, "중간 상태 6가지"); c.has("중간 상태가 6가지", "본문");
{
  const cs = c.fn("crashState");
  // 정의대로: 장부가 맞으려면 inode와 비트맵이 함께 있어야 한다
  for (let m = 0; m < 8; m++) {
    const s = cs(m), D = !!(m & 1), I = !!(m & 2), B = !!(m & 4);
    c.ok(s.consistent === (I === B), `상태 ${m}: 일관성`);
    c.ok(s.read === (I ? (D ? "new" : "junk") : "old"), `상태 ${m}: 읽기`);
    c.ok(s.fsckSees === (I !== B), `상태 ${m}: fsck가 알아챔`);
    c.ok(s.after.B === s.after.I && s.after.consistent, `상태 ${m}: fsck 뒤 일관`);
  }
  c.ok(cs(6).consistent && cs(6).read === "junk" && !cs(6).fsckSees && cs(6).verdict === "bad", "I+B: 일관되지만 쓰레기");
  c.ok(cs(4).verdict === "warn" && cs(5).verdict === "warn" && cs(3).verdict === "warn", "공간 누수와 겹침");
  c.ok(cs(7).verdict === "ok" && cs(0).verdict === "ok" && cs(1).verdict === "ok" && cs(2).verdict === "bad", "판정");
  // 표의 여섯 줄: 장부가 맞는 중간 상태는 Db만, I+B 둘뿐
  c.ok([1, 2, 3, 4, 5, 6].filter((m) => cs(m).consistent).join() === "1,6", "표: 일관된 중간 상태");
}

// fsck 하한: 4 TB, inode 비율 16 KiB, inode 256 B, 150 MB/s
{
  const cap = 4e12, inodes = cap / 16384, table = inodes * 256, sec = table / 150e6;
  c.ok(inodes === 244140625, "inode 수"); c.has("약 2억 4,414만 개", "inode 수 본문");
  c.ok(table === cap / 64 && table === 62.5e9, "inode 표 = 용량/64"); c.has("62.5 GB", "inode 표");
  c.has(`약 ${Math.round(sec)}초(약 ${(sec / 60).toFixed(1)}분)`, "fsck 시간");
  const f = c.fn("fsckSeconds"), j = c.fn("journalSeconds");
  c.near(f(4, 150), sec, 1e-9, "fsckSeconds"); c.near(f(16, 150) / f(2, 150), 8, 1e-12, "퀴즈: 8배");
  c.ok(j(128, 150) < 1 && j(128, 150) > 0.85, "128 MiB 저널은 1초 미만"); c.has("1초가 채 안 걸린다", "저널 재생");
  c.ok(f(20, 150) < 20000 && j(32, 3000) > 0.01, "그래프 범위");
}

// 저널링 단계
{
  const seq = c.fn("journalSeq"), crash = c.fn("journalCrash", ["journalSeq"]), outs = c.fn("journalOutcomes", ["journalSeq", "journalCrash"]);
  const o = (m, b) => outs(m, b);
  // 장벽이 있으면 데이터·순서 모드는 언제나 옛 상태 아니면 새 상태
  for (const m of ["journal", "ordered"]) { const r = o(m, true); c.ok(r.garbage === 0 && r.corrupt === 0 && r.inconsistent === 0, `${m}: 장벽이 있으면 언제나 일관`); }
  { const r = o("journal", true); c.ok(r.old === 5 && r.new === 4 && r.total === 9, "데이터 모드: 옛 5, 새 4"); }
  { const r = o("ordered", true); c.ok(r.old === 5 && r.new === 3 && r.total === 8, "순서 모드: 옛 5, 새 3"); }
  { const r = o("writeback", true); c.ok(r.old === 4 && r.garbage === 3 && r.new === 1, "나중 쓰기: 커밋 뒤 세 시점에서 쓰레기"); c.has("커밋 뒤의 세 시점에서 쓰레기 데이터", "본문"); }
  for (const m of ["journal", "ordered", "writeback"]) c.ok(o(m, false).corrupt > 0, `${m}: 장벽이 없으면 메타데이터 손상`);
  // 커밋 블록 직후(체크포인트 전) 꺼지면 순서 모드는 새 상태(예측해 보기)
  { const w = seq("ordered", true).writes, k = w.indexOf("jE") + 1; c.ok(crash("ordered", k, true).committed && crash("ordered", k, true).out === "new" && crash("ordered", k - 1, true).out === "old", "TxE 직후 재생"); }
  // 체크포인트 도중에 꺼져도 재생으로 새 상태(멱등)
  { const w = seq("journal", true).writes; for (let k = w.indexOf("jE") + 1; k <= w.length; k++) c.ok(crash("journal", k, true).out === "new", "체크포인트 도중"); }
  // 장벽 위치: 커밋 블록 바로 앞
  for (const m of ["journal", "ordered", "writeback"]) { const s = seq(m, true); c.ok(s.bars.includes(s.writes.indexOf("jE")) && s.bars.includes(s.writes.indexOf("jE") + 1), `${m}: TxE 앞뒤의 장벽`); }
  c.ok(seq("ordered", true).writes[0] === "D" && seq("ordered", true).bars[0] === 1, "순서 모드는 데이터 먼저");
  // 비용: 데이터 256, 메타데이터 3
  const cost = c.fn("journalCost"), J = cost(256, 3, "journal"), O = cost(256, 3, "ordered");
  c.ok(J.journal === 261 && J.checkpoint === 259 && J.total === 520, "데이터 저널링 520"); c.ok(O.total === 264 && O.journal === 5 && O.checkpoint === 3, "순서 264");
  c.has("261블록", "저널"); c.has("259블록", "체크포인트"); c.has("520블록", "합계"); c.has("264블록", "순서 합계"); c.has(`약 ${(520 / 264).toFixed(2)}배`, "배수");
  c.ok(256 * 4096 === 1048576, "1 MiB = 256블록");
}

// 쓰기 시 복사: 높이 4 이진 트리
{
  const nodes = 2 ** 5 - 1, path = 5;
  c.ok(nodes === 31 && 1 + 14 + 16 === 31 && nodes - path === 26, "노드 31, 경로 5, 공유 26");
  c.has("노드 31개", "그림"); c.has("새로 쓴 노드 5개, 옛 트리와 공유하는 노드 26개", "그림");
  // 그림 좌표: 잎 x = x0 + 15 + 22i, 부모는 자식의 가운데, 층마다 44px
  for (const x0 of [20, 420]) { const leaf = (i) => x0 + 15 + i * 22; let xs = OS.range(16, leaf); const lv = [xs]; for (let l = 0; l < 4; l++) { xs = OS.range(xs.length / 2, (i) => (xs[2 * i] + xs[2 * i + 1]) / 2); lv.unshift(xs); }
    [[0, 0], [1, 1], [2, 2], [3, 5]].forEach(([l, i]) => c.ok(c.html.includes(`cx="${lv[l][i].toFixed(1)}" cy="${70 + l * 44}"`), `그림 17-3 노드 ${l},${i}`));
    c.ok(c.html.includes(`<rect x="${(leaf(11) - 7).toFixed(1)}" y="239"`), "그림 17-3 바뀐 잎"); }
}

// fsync와 rename
{
  const out = c.fn("replaceOutcomes", ["replaceOps"]), ops = c.fn("replaceOps"), S = (a) => a.join(",");
  // 덮어쓰기: 순서 모드도 빈 파일이 남는다. 나중 쓰기는 쓰레기까지
  c.ok(S(out("trunc", true, true)[2]) === "old,new,empty" && S(out("trunc", false, true)[2]) === "old,new,empty,junk", "덮어쓰기");
  c.ok(S(out("truncsync", true, true)[3]) === "new" && S(out("truncsync", true, true)[2]) === "old,new,empty", "fsync 뒤에만 안전");
  // 임시 파일 + rename: 지연 할당이면 빈 파일(예측해 보기), 지연 할당이 없는 순서 모드면 옛/새
  const r = out("rename", true, true); c.ok(S(r[r.length - 1]) === "old,new,empty", "rename + 지연 할당");
  const r2 = out("rename", true, false); c.ok(S(r2[r2.length - 1]) === "old,new" && r2.every((x) => !x.includes("empty") && !x.includes("junk")), "rename, 지연 할당 없음, 순서 모드");
  const r3 = out("rename", false, false); c.ok(r3[r3.length - 1].includes("junk"), "rename, 나중 쓰기");
  // 표준 순서: 어느 설정에서도 망가지지 않고, 끝나면 새 내용뿐
  for (const ordered of [true, false]) for (const delayed of [true, false]) { const s = out("safe", ordered, delayed); c.ok(s.every((x) => !x.includes("empty") && !x.includes("junk")) && S(s[s.length - 1]) === "new", "표준 순서는 언제나 안전"); }
  c.ok(ops("safe").filter((o) => o.sync).length === 2 && ops("trunc").filter((o) => o.sync).length === 0, "fsync 횟수");
  // 느린 정의로 다시 확인: 덮어쓰기에서 write 뒤 가능한 세계를 손으로 나열
  // 메타데이터 [자르기, 할당], 데이터 [b2] → (없음,old) (자르기,empty) (둘 다+b2,new) (둘 다,junk); b2만 → old
  c.ok(S(out("trunc", false, false)[2]) === "old,new,empty,junk", "손으로 나열한 덮어쓰기");
  c.has("2009년 초 ext4", "역사"); c.has("2018년 PostgreSQL", "fsync 실패");
}

// RAID
{
  const info = c.fn("raidInfo", ["raidUsed"]), alive = c.fn("raidAlive", ["raidUsed"]), block = c.fn("raidBlock", ["raidUsed"]), reb = c.fn("rebuildOK", ["raidUsed", "raidAlive"]);
  c.ok(info(5, 4, 4).capacity === 12 && info(6, 4, 4).capacity === 8 && info(1, 3, 4).capacity === 4 && info(0, 4, 4).capacity === 16 && info(10, 5, 4).capacity === 8, "용량");
  c.ok(info(5, 5, 1).smallWrite === 4 && info(6, 5, 1).smallWrite === 6 && info(1, 2, 1).smallWrite === 2, "작은 쓰기");
  c.ok(alive(5, 4, [1]) && !alive(5, 4, [1, 2]) && alive(6, 4, [0, 3]) && !alive(6, 4, [0, 1, 2]) && alive(10, 4, [0, 2]) && !alive(10, 4, [2, 3]) && !alive(0, 3, [0]) && alive(1, 3, [0, 2]), "고장 견디기");
  // XOR 패리티 예
  const D0 = 0b1011, D1 = 0b0110, D2 = 0b1100, P = D0 ^ D1 ^ D2, D1n = 0b0011, Pn = P ^ D1 ^ D1n;
  c.ok(P === 0b0001 && (D0 ^ D2 ^ P) === D1 && Pn === 0b0100 && Pn === (D0 ^ D1n ^ D2), "XOR 패리티");
  c.has("1011 \\oplus 0110 \\oplus 1100 = 0001", "패리티 식"); c.has("P' = 0001 \\oplus 0110 \\oplus 0011 = 0100", "새 패리티");
  // 그림 17-4: 줄마다 패리티 위치가 돈다
  c.ok([0, 1, 2, 3].map((s) => [0, 1, 2, 3].findIndex((d) => block(5, 4, s, d).kind === "parity")).join() === "3,2,1,0", "패리티 회전");
  c.ok(block(5, 4, 1, 3).label === "D5" && block(5, 4, 3, 1).label === "D9" && block(5, 4, 2, 0).label === "D6", "그림 17-4 블록 번호");
  // 모든 블록 번호가 한 번씩
  for (const [lv, n] of [[0, 5], [5, 5], [6, 6], [5, 3]]) { const lab = []; for (let s = 0; s < n; s++) for (let d = 0; d < n; d++) { const b = block(lv, n, s, d); if (b.kind === "data") lab.push(+b.label.slice(1)); } c.ok(OS.sorted(lab).join() === OS.range(lab.length).join(), `RAID ${lv}: 데이터 번호`); }
  // 큰 디스크의 재구축: 4 TB × 4, 하나 고장
  const bits = 3 * 4 * 8e12; c.ok(bits === 9.6e13, "읽을 비트"); c.ok(1e14 / 8 / 1e12 === 12.5, "10¹⁴비트 = 12.5 TB");
  const p14 = reb(5, 4, 4, 14, [0]), p15 = reb(5, 4, 4, 15, [0]);
  c.near(p14, Math.exp(-0.96), 1e-6, "e^−0.96"); c.has(`\\approx ${(p14 * 100).toFixed(1)}\\%`, "38.3%"); c.has(`약 ${(p15 * 100).toFixed(1)}%`, "90.8%");
  { // 독립 확인: log(1 − p)의 급수 전개 −p − p²/2로 다시 계산(1 − 10⁻¹⁴를 직접 쓰면 부동소수점 반올림이 크다)
    const q = Math.exp(9.6e13 * (-1e-14 - 1e-28 / 2)); c.near(q, p14, 1e-9, "급수로 다시 계산"); }
  c.ok(reb(6, 4, 4, 14, [0]) === 1 && reb(6, 4, 4, 14, [0, 1]) < reb(5, 4, 4, 14, [0]) + 0.2 && reb(5, 4, 4, 14, []) === null && reb(5, 4, 4, 14, [0, 1]) === null, "RAID 6, 경계");
  c.has("1988년 패터슨, 깁슨, 카츠", "RAID 출처");
}
c.done();
