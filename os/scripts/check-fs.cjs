/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("fs");
const n0 = (v) => v.toLocaleString("en-US");
const KiB = 1024, MiB = KiB ** 2, GiB = KiB ** 3, TiB = KiB ** 4;

// 도입·추상화
c.ok(Math.floor(1e12 / 4096 / 1e7) === 24, "1 TB ÷ 4 KiB ≈ 2억 4천만 블록"); c.has("2억 4천만 개쯤", "블록 수");
c.eq((3 * MiB) / 512, 6144, "stat %b"); c.has("3 × 1,048,576 ÷ 512 = 6,144", "512바이트 단위"); c.has("크기=3145728 블록=6144", "stat 출력"); c.eq(3 * MiB, 3145728, "3 MiB 바이트");

// 파일 디스크립터
const fdRun = c.fn("fdRun"), L = "/srv/log.txt", SZ = { [L]: 1000 };
{
  // 그림 16-1: open, read 100, fork, 자식 read 100, 부모가 다시 open
  const st = fdRun([["open", "P1", L], ["read", "P1", 3, 100], ["fork", "P1", "P2"], ["read", "P2", 3, 100], ["open", "P1", L]], SZ);
  const last = st[st.length - 1];
  c.ok(st[3].msg.includes("100~199번째"), "예측: 자식은 100~199"); c.has("100~199번째 바이트를 받고, 오프셋은 200", "예측 해설");
  c.eq([last.files.f1.offset, last.files.f1.refs, last.files.f2.offset, last.files.f2.refs], [200, 2, 0, 1], "그림 16-1 항목");
  c.ok(c.html.includes("오프셋 200 · 참조 2") && c.html.includes("오프셋 0 · 참조 1"), "그림 16-1 글자");
  c.eq([last.procs.P1[3], last.procs.P1[4], last.procs.P2[3]], ["f1", "f2", "f1"], "그림 16-1 화살표");
  // 시뮬레이터 장면을 독립 모델로 다시 계산: 오프셋은 열린 파일 항목마다 하나
  const SC = {
    fork: [["open", "P1", L], ["read", "P1", 3, 100], ["fork", "P1", "P2"], ["read", "P2", 3, 100], ["read", "P1", 3, 100], ["close", "P2", 3], ["read", "P1", 3, 100]],
    twice: [["open", "P1", L], ["open", "P1", L], ["read", "P1", 3, 100], ["read", "P1", 4, 100], ["read", "P1", 3, 100], ["close", "P1", 3], ["read", "P1", 4, 100]],
    dup: [["open", "P1", L], ["dup", "P1", 3], ["read", "P1", 3, 100], ["read", "P1", 4, 100], ["close", "P1", 3], ["read", "P1", 4, 100]],
  };
  const expect = { fork: ["0~99", "100~199", "200~299", "300~399"], twice: ["0~99", "0~99", "100~199", "100~199"], dup: ["0~99", "100~199", "200~299"] };
  for (const k in SC) {
    const reads = fdRun(SC[k], SZ).filter((s) => s.msg.includes("read(")).map((s) => s.msg.match(/\((\d+~\d+)번째/)[1]);
    c.eq(reads, expect[k], "장면 " + k);
    // 참조 수의 합 = fd 표에서 그 항목을 가리키는 칸 수
    for (const s of fdRun(SC[k], SZ)) for (const id in s.files) { let cnt = 0; for (const p in s.procs) cnt += s.procs[p].filter((x) => x === id).length; c.eq(s.files[id].refs, cnt, `참조 수 ${k}`); }
    c.eq(SC[k].every((op) => op[0] !== "read" || op[3] === 100), true, "읽기는 100바이트");
  }
  const tw = fdRun(SC.twice, SZ); c.eq(tw[1].msg.endsWith("→ 4"), true, "가장 낮은 빈 번호");
  const fk = fdRun(SC.fork, SZ); c.ok(fk[5].files.f1.refs === 1, "자식 close 뒤에도 항목이 남는다");
  c.has("log.txt는 1,000바이트", "시뮬레이터 가정");
  const end = fdRun([["open", "P1", L], ["lseek", "P1", 3, 950], ["read", "P1", 3, 100], ["read", "P1", 3, 100]], SZ);
  c.ok(end[2].msg.includes("50바이트") && end[3].msg.includes("파일 끝"), "파일 끝 처리");
}

// inode
const inodeMap = c.fn("inodeMap"), inodeMax = c.fn("inodeMax"), metaBlocks = c.fn("metaBlocks");
{
  // 독립 구현: 블록 번호를 단계별로 나열해 비교 (작은 n)
  for (const [bs, ptr, nd] of [[16, 4, 2], [32, 4, 3], [64, 8, 12]]) {
    const n = bs / ptr, list = [];
    for (let i = 0; i < nd; i++) list.push([0, [i]]);
    for (let a = 0; a < n; a++) list.push([1, [a]]);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) list.push([2, [a, b]]);
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let d = 0; d < n; d++) list.push([3, [a, b, d]]);
    c.eq(list.length * bs, inodeMax(bs, ptr, nd), `최대 크기 ${bs}`);
    list.forEach(([lv, idx], blk) => { const m = inodeMap(blk * bs + (blk % bs), bs, ptr, nd); c.eq([m.block, m.level, m.idx, m.reads], [blk, lv, idx, lv + 1], `inodeMap ${bs}/${blk}`); });
    c.eq(inodeMap(list.length * bs, bs, ptr, nd), null, "범위 밖");
    // metaBlocks: 블록마다 거치는 간접 블록을 모아 고유한 수를 센다
    for (let blocks = 0; blocks <= list.length; blocks += Math.max(1, Math.floor(list.length / 300))) {
      const set = new Set();
      for (let b = nd; b < blocks; b++) { const [lv, idx] = list[b]; for (let k = 0; k < lv; k++) set.add(lv + ":" + idx.slice(0, k).join(",")); }
      c.eq(metaBlocks(blocks * bs, bs, ptr, nd), set.size, `metaBlocks ${bs}/${blocks}`);
    }
  }
  const B = 4096, n = 1024;
  c.eq(inodeMax(B, 4, 12), (12 + n + n * n + n ** 3) * B, "최대 크기 식"); c.eq(inodeMax(B, 4, 12), 4402345721856, "4 TiB 값");
  c.ok(c.html.includes(n0(inodeMax(B, 4, 12)).replace(/,/g, "{,}") + "\\ \\text{바이트}"), "최대 크기(TeX)"); c.ok(Math.abs(inodeMax(B, 4, 12) / TiB - 4) < 0.01, "≈ 4 TiB");
  c.eq(2 ** 32 * 512, 2 * TiB, "ext2 i_blocks 한계"); c.has("232 × 512바이트 = 2 TiB", "ext2 한계 글");
  c.eq([12 * B, n * B, n * n * B, n ** 3 * B], [48 * KiB, 4 * MiB, 4 * GiB, 4 * TiB], "그림 16-2 범위");
  for (const s of ["48 KiB", "+ 4 MiB", "+ 4 GiB", "+ 4 TiB", "1,024 × 4 KiB"]) c.ok(c.html.includes(s), "그림 16-2: " + s);
  c.has("포인터가 1,024개", "4 KiB ÷ 4");
  const m3 = inodeMap(3 * GiB, B, 4, 12);
  c.eq(3 * GiB / B, 786432, "3 GiB 블록"); c.has("3 GiB ÷ 4 KiB = 786,432", "예측 해설");
  c.eq([m3.level, m3.reads], [2, 3], "3 GiB는 이중 간접, 읽기 3");
  c.has(`단일 간접이 12~${n0(12 + n - 1)}번`, "단일 범위"); c.has(`이중 간접이 ${n0(12 + n)}번부터 ${n0(12 + n + n * n - 1)}번까지`, "이중 범위");
  c.eq((3 * MiB) / B, 768, "3 MiB 블록"); c.eq(metaBlocks(3 * MiB, B, 4, 12), 1, "사진의 간접 블록"); c.has("768블록이므로", "768");
  c.has("1/768, 약 0.13%", "메타 비율"); c.near(100 / 768, 0.13, 0.005, "0.13%");
  c.eq(metaBlocks(GiB, B, 4, 12), 257, "1 GiB 간접 블록"); c.has("간접 블록이 257개(1,028 KiB)", "257"); c.eq(257 * 4, 1028, "1,028 KiB");
  c.has("1,024블록(4 MiB)", "간접 하나가 덮는 범위");
  // 시뮬레이터: 기본 위치와 전이점
  const offOf = (v) => Math.max(0, Math.round(Math.pow(2, (v / 1000) * 42)) - 1);
  const def = +c.html.match(/id="in-off" min="0" max="1000" value="(\d+)"/)[1];
  c.ok(Math.abs(offOf(def) / GiB - 3) < 0.1 && inodeMap(offOf(def), B, 4, 12).level === 2, "기본 오프셋 ≈ 3 GiB, 이중 간접");
  c.ok(offOf(1000) < inodeMax(B, 4, 12) && offOf(1000) >= inodeMax(1024, 4, 12) && offOf(1000) >= inodeMax(2048, 4, 12), "슬라이더 끝: 4 KiB에서는 안, 1·2 KiB에서는 범위 밖");
  c.eq(inodeMap(48 * KiB - 1, B, 4, 12).level, 0, "48 KiB 직전"); c.eq(inodeMap(48 * KiB, B, 4, 12).level, 1, "48 KiB부터 단일");
  c.eq(inodeMap((12 + n) * B, B, 4, 12).level, 2, "4 MiB 남짓에서 이중"); c.ok((12 + n) * B > 4 * MiB && (12 + n) * B < 4.1 * MiB, "4 MiB 남짓");
  c.has("포인터가 256개로", "1 KiB 블록"); c.ok(inodeMax(1024, 4, 12) < inodeMax(B, 4, 12) / 200, "1 KiB 최대 크기가 크게 준다");
  // 퀴즈: 1 KiB 블록
  c.eq(inodeMap(12 * KiB, 1024, 4, 12).level, 1, "12 KiB부터 단일"); c.eq(inodeMap((12 + 256) * KiB - 1, 1024, 4, 12).level, 1, "256 KiB 끝까지 단일");
  c.eq(inodeMap((12 + 256) * KiB, 1024, 4, 12).level, 2, "그다음은 이중"); c.has("1,024 ÷ 4 = 256개", "퀴즈 해설");
}

// 블록 할당
{
  c.eq(4096 * 8, 32768, "비트맵 블록 하나"); c.eq(32768 * 4096, 128 * MiB, "128 MiB"); c.has("32,768개 블록(4 KiB 블록이면 128 MiB)", "비트맵");
  c.eq(GiB / 4096 - 1, 262143, "FAT 홉"); c.has("262,143번", "FAT 홉 글");
  c.eq(2 ** 32 - 1, 4 * GiB - 1, "FAT32 한계"); c.has("4 GiB − 1바이트", "FAT32");
  c.eq(12 + 4 * 12, 60, "머리글 + 익스텐트 4개 = 60바이트"); c.has("익스텐트 항목은 12바이트", "12바이트"); c.has("60바이트 공간에 머리글과 함께 항목 4개", "inode 안 4개");
  c.eq(32768 * 4096, 128 * MiB, "익스텐트 하나 128 MiB"); c.has("최대 32,768개(128 MiB)", "익스텐트 길이");
  c.eq(Math.ceil(GiB / (128 * MiB)), 8, "1 GiB = 익스텐트 8개"); c.has("익스텐트 8개면 된다", "8");
  // 그림 16-3: FAT 줄과 익스텐트 줄의 칠한 칸이 글의 블록 번호와 같아야 한다
  const i3 = c.html.indexOf("그림 16-3"), svg = c.html.slice(c.html.lastIndexOf("<svg", i3), i3);
  const acc = (y) => [...svg.matchAll(new RegExp(`<g class="f-acc">((?:<rect x="\\d+" y="${y}"[^>]*/>)+)</g>`, "g"))].flatMap((m) => [...m[1].matchAll(/ x="(\d+)"/g)].map((q) => (+q[1] - 140) / 40));
  c.eq(acc(14), [3, 4, 5, 6, 7], "연속: 시작 3, 길이 5"); c.ok(svg.includes("시작 3, 길이 5"), "연속 글");
  c.eq(acc(112), [2, 5, 6, 11, 14], "FAT 칸"); c.eq(acc(220), [2, 5, 6, 11, 14], "익스텐트 칸");
  c.ok(svg.includes("[2]→5 · [5]→6 · [6]→11 · [11]→14 · [14]→끝"), "FAT 표 글");
  const ext = []; [2, 5, 6, 11, 14].forEach((b, i, a) => { if (i && b === a[i - 1] + 1) ext[ext.length - 1][1]++; else ext.push([b, 1]); });
  c.ok(svg.includes(ext.map(([s, l]) => `(${s}, ${l})`).join(" · ")), "익스텐트 목록 " + JSON.stringify(ext));
  for (const y of [14, 112, 220]) { const all = [...svg.matchAll(new RegExp(`<rect x="(\\d+)" y="${y}" width="36"`, "g"))].map((m) => (+m[1] - 140) / 40).sort((a, b) => a - b); c.eq(all, [...Array(16).keys()], "칸 16개 " + y); }

  const blockOps = c.fn("blockOps"), blockAlloc = c.fn("blockAlloc");
  const ops = blockOps(1, 40);
  c.ok(c.html.includes("blockOps(1, 40)") && c.html.includes('id="bl-n" min="0" max="40" value="40"'), "기본 작업 묶음");
  const R = {}; for (const s of ["contig", "fat", "extent"]) R[s] = blockAlloc(ops, s, 64);
  // 독립 검증: 디스크와 파일 목록이 서로 맞고 겹치지 않는다(모든 시드·모든 길이)
  for (let seed = 1; seed <= 30; seed++) {
    const os_ = blockOps(seed, 40);
    for (const s of ["contig", "fat", "extent"]) for (let k = 0; k <= 40; k += 5) {
      const r = blockAlloc(os_.slice(0, k), s, 64), seen = new Set();
      for (const f in r.files) for (const b of r.files[f]) { c.ok(!seen.has(b) && r.disk[b] === f, `겹침 없음 ${seed}/${s}/${k}`); seen.add(b); }
      c.eq(seen.size, r.used, "디스크 = 파일 목록");
      if (s === "contig") for (const f in r.files) { const bl = r.files[f]; c.ok(bl.every((b, i) => !i || b === bl[i - 1] + 1), "연속 할당은 한 조각"); }
      if (s !== "contig") c.eq(r.moved, 0, "옮겨 쓰기 없음");
      // 기대 크기: 성공한 요청만 반영된 블록 수
    }
    // FAT과 익스텐트는 빈 블록 수만 맞으면 실패하지 않는다 → 같은 사용량
    const a = blockAlloc(os_, "fat", 64), b = blockAlloc(os_, "extent", 64); c.eq([a.used, a.fails], [b.used, b.fails], "FAT·익스텐트 사용량 " + seed);
  }
  c.eq([R.contig.fails, R.contig.moved, R.contig.avgRuns, R.contig.used], [2, 45, 1, 42], "연속 seed 1");
  c.eq([R.fat.fails, R.fat.moved], [0, 0], "FAT 실패·이동 없음"); c.ok(R.fat.avgRuns > 1.5, "FAT 조각");
  c.eq([R.extent.fails, R.extent.moved], [0, 0], "익스텐트 실패·이동 없음"); c.ok(R.extent.avgRuns < R.fat.avgRuns && R.extent.avgRuns > 1, "익스텐트는 FAT보다 조각이 적다");
  // "빈 블록이 20개 넘게 남아 있는데도 요청이 실패"
  let failFree = [];
  for (let k = 1; k <= 40; k++) { const p = blockAlloc(ops.slice(0, k - 1), "contig", 64), q = blockAlloc(ops.slice(0, k), "contig", 64); if (q.fails > p.fails) failFree.push(64 - p.used); }
  c.ok(failFree.length === 2 && failFree.every((x) => x > 10), "실패할 때 빈 블록 " + failFree); c.has("빈 블록이 10개 넘게 남아 있는데도", "글");
  c.ok(R.contig.moved >= 20, "옮겨 쓴 블록 수십 개"); c.has("블록 수십 개를 다시 쓴다", "글");
  c.has("블록 64개(8 × 8), 작업은 파일 만들기·덧붙이기·지우기 40개", "시뮬레이터 가정");
}

// 디렉터리와 경로
{
  const fsTree = c.fn("fsTree"), resolve = c.fn("resolve");
  const T = fsTree(), reads = (r) => r.steps.filter((s) => s.key && !s.hit).length;
  const cache = new Set(), r1 = resolve(T, "/srv/photos/2026/12/a.jpg", cache, 40), r2 = resolve(T, "/srv/photos/2026/12/a.jpg", cache, 40);
  c.eq([r1.ok, r1.ino, reads(r1), reads(r2)], [true, 51, 11, 0], "사진 경로 11번, 두 번째 0번");
  c.eq(1 + 2 * 5, 11, "1 + 2 × 5"); c.has("(디렉터리 블록 1번 + inode 1번) × 5 = 디스크 읽기 11번", "글"); c.has("디스크 읽기가 11번이다", "시뮬레이터 노트");
  const r3 = resolve(T, "/home/moa/photos/latest/b.jpg", new Set(), 40); c.eq([r3.ok, r3.ino, r3.links], [true, 52, 2], "링크 두 번");
  const r4 = resolve(T, "/srv/photos/../../etc/hosts", new Set(), 40); c.eq([r4.ok, r4.ino], [true, 61], "..");
  const r5 = resolve(T, "/tmp/loop", new Set(), 40); c.eq([r5.ok, r5.err, r5.links], [false, "ELOOP", 40], "순환");
  c.eq(resolve(T, "/tmp/loop", new Set(), 41).links, 41, "한도를 따른다");
  c.eq(resolve(T, "/etc/hosts/x", new Set(), 40).err, "ENOTDIR", "파일 속으로"); c.eq(resolve(T, "/srv/nope", new Set(), 40).err, "ENOENT", "없는 이름");
  c.eq(resolve(T, "/", new Set(), 40).ino, 2, "루트"); c.eq(resolve(T, "/srv/./photos/latest/a.jpg", new Set(), 40).ino, 51, "상대 링크");
  // 독립 구현: 링크를 펼친 정규 경로와 결과 inode가 같다
  const canon = { "/home/moa/photos/latest/b.jpg": "/srv/photos/2026/12/b.jpg", "/srv/photos/latest/a.jpg": "/srv/photos/2026/12/a.jpg", "/home/moa/photos/../../etc/hosts": "/etc/hosts" };
  const walk = (p) => p.split("/").filter(Boolean).reduce((ino, nm) => T[ino].ents[nm], 2);
  for (const p in canon) { const r = resolve(T, p, new Set(), 40); c.eq(r.ok && r.ino, walk(canon[p]), "정규 경로 " + p); }
  c.has("최대 40번까지만 따라가고", "리눅스 한도"); c.has("40번 따라간 뒤", "노트");
  c.has("(ext 계열에서는 2번)", "루트 inode");
  c.eq(Math.floor(4096 / 32), 128, "블록당 항목"); c.eq(Math.ceil(100000 / 128), 782, "782블록"); c.eq(782 / 2, 391, "평균 391블록");
  c.has("4 KiB 블록에 128개", "128"); c.has("디렉터리는 782블록", "782"); c.has("평균 391블록", "391");
  c.has("60바이트보다 짧은 링크 경로를 inode 안에", "fast symlink");
}

// 링크
{
  const linkRun = c.fn("linkRun");
  const hard = linkRun([["create", "a.txt", 1, "안녕"], ["ln", "a.txt", "b.txt"], ["rm", "a.txt"], ["cat", "b.txt"], ["rm", "b.txt"]]);
  c.eq(hard[3].out, "안녕", "하드 링크로 읽기"); c.eq(hard[1].inodes[100].links, 2, "링크 수 2"); c.ok(!hard[2].inodes[100].freed && hard[4].inodes[100].freed, "마지막 이름에서 해제");
  c.eq([hard[3].df, hard[4].df], [1, 0], "하드 링크 df");
  const sym = linkRun([["create", "a.txt", 1, "안녕"], ["sym", "a.txt", "s.txt"], ["cat", "s.txt"], ["rm", "a.txt"], ["cat", "s.txt"], ["create", "a.txt", 1, "새 내용"], ["cat", "s.txt"]]);
  c.eq([sym[2].out, sym[4].out, sym[6].out], ["안녕", "ENOENT", "새 내용"], "심볼릭 링크");
  c.eq(sym[5].dir["a.txt"].ino, 102, "새 inode"); c.ok(sym[5].dir["a.txt"].ino !== sym[0].dir["a.txt"].ino, "inode 번호가 바뀐다");
  const op = linkRun([["create", "app.log", 800, "로그…"], ["open", "app.log", "h"], ["rm", "app.log"], ["close", "h"]]);
  c.eq(op.map((s) => [s.df, s.du]), [[800, 800], [800, 800], [800, 0], [0, 0]], "열린 파일 지우기 df/du");
  c.has("800 MiB짜리 로그 파일", "예측"); c.has("lsof +L1", "lsof");
  // 독립 모델: 블록은 (링크 0, 열림 0)일 때만 해제
  for (const s of [...hard, ...sym, ...op]) for (const k in s.inodes) { const n = s.inodes[k]; if (n.sym == null) c.eq(!!n.freed, n.links === 0 && n.open === 0, "해제 규칙"); }
}

// VFS 표·퀴즈
{
  c.eq(2 ** 32 * 4096, 16 * TiB, "ext4 16 TiB(32비트 논리 블록 번호 × 4 KiB)");
  c.has("ext4 익스텐트 트리 16 TiB", "표"); c.has("ext2·ext3 직접·간접 블록 2 TiB", "표"); c.has("FAT32 FAT 연결 목록 4 GiB − 1바이트", "표");
  const pos = [...c.html.slice(c.html.indexOf('id="quiz"')).matchAll(/<div class="quiz-q">[\s\S]*?<\/div><div class="quiz-exp">/g)].map((m) => [...m[0].matchAll(/<button class="opt"( data-correct)?>/g)].findIndex((q) => q[1]));
  c.eq(pos.length, 7, "퀴즈 7문항"); c.ok(new Set(pos).size >= 3, "정답 위치 " + pos);
}
c.done();
