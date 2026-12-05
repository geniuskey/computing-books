/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 9장 페이지와 버퍼 풀: 본문 숫자, 그림 9-1~9-3, 장 안의 계산 함수(직접 해보기 판정 포함)를 다시 확인한다.
   node database/scripts/check-storage.cjs --print   그림 SVG 안쪽을 출력한다 */
const { DB, check } = require("./lib/chapter.cjs");
const c = check("storage");
const fn = (n, d) => c.fn(n, d);
const F = {
  latencyRows: fn("latencyRows"), pageNew: fn("pageNew"), pageStats: fn("pageStats"), pageCompact: fn("pageCompact"),
  pageOp: fn("pageOp", ["pageStats", "pageCompact", "josa"]), utf8Len: fn("utf8Len"), encodeRecord: fn("encodeRecord", ["utf8Len"]),
  clockVictim: fn("clockVictim"), judgeClock: fn("judgeClock", ["clockVictim", "josa"]), windowRates: fn("windowRates"), rowColPages: fn("rowColPages"),
};
function makeFigs(F, DB) {
  const r1 = (v) => +v.toFixed(1);
  const human = (s) => (s < 120 ? `${Math.round(s)}초` : s < 3600 ? `${Math.round(s / 60)}분` : `${Math.round(s / 3600)}시간`);
  const tfmt = (s) => (s < 1e-6 ? `${r1(s * 1e9)} ns` : s < 1e-3 ? `${r1(s * 1e6)} µs` : `${r1(s * 1e3)} ms`);
  // 그림 9-1: 지연 사다리(로그 축)
  function fig1() {
    const rows = F.latencyRows(1), x0 = 170, W = 400, lo = -8, hi = -1, X = (s) => r1(x0 + ((Math.log10(s) - lo) / (hi - lo)) * W);
    const names = { mem: "메모리 접근", ssdSeq: "SSD 순차(8 KB)", hddSeq: "HDD 순차(8 KB)", ssdRand: "SSD 임의 읽기", hddRand: "HDD 임의 읽기" };
    let s = "";
    for (let e = lo; e <= hi; e++) { const x = X(Math.pow(10, e)); s += `<line x1="${x}" y1="30" x2="${x}" y2="232" class="s-axis" stroke-dasharray="3 4"/><text x="${x}" y="250" text-anchor="middle" class="t-dim" style="font-size:11px">${["10 ns", "100 ns", "1 µs", "10 µs", "100 µs", "1 ms", "10 ms", "100 ms"][e - lo]}</text>`; }
    rows.forEach((r, i) => {
      const y = 40 + i * 40, x = X(r.per);
      s += `<text x="160" y="${y + 15}" text-anchor="end" class="t" style="font-size:13px">${names[r.key]}</text>`;
      s += `<rect x="${x0}" y="${y}" width="${r1(x - x0)}" height="22" rx="3" class="${i === 0 ? "f-ok-soft" : i < 3 ? "f-acc-soft" : "f-acc2-soft"} s-line"/>`;
      s += `<text x="${r1(x + 6)}" y="${y + 15}" class="t-mono" style="font-size:12px">${tfmt(r.per)}</text>`;
      s += `<text x="700" y="${y + 15}" text-anchor="end" class="t-acc t-mono" style="font-size:12px">${human(r.human)}</text>`;
    });
    s += `<text x="700" y="22" text-anchor="end" class="t-dim" style="font-size:11px">100 ns를 1초로 늘리면</text><text x="${x0}" y="22" class="t-dim" style="font-size:11px">페이지 하나(로그 축)</text>`;
    return { s, rows };
  }
  // 그림 9-2: 슬롯 페이지(512바이트 축소 모형)
  function fig2() {
    let pg = F.pageNew(512, 24);
    [{ type: "insert", len: 72 }, { type: "insert", len: 96 }, { type: "insert", len: 48 }, { type: "insert", len: 120 }, { type: "delete", slot: 1 }].forEach((op) => { pg = F.pageOp(pg, op).pg; });
    const st = F.pageStats(pg), x0 = 40, W = 720, X = (b) => r1(x0 + (b / pg.size) * W), y = 60, h = 56;
    const seg = (a, b, cls, label, sub) => `<rect x="${X(a)}" y="${y}" width="${r1(X(b) - X(a))}" height="${h}" class="${cls} s-line"/>` + (label ? `<text x="${r1((X(a) + X(b)) / 2)}" y="${y + 24}" text-anchor="middle" class="t" style="font-size:12px;font-weight:700">${label}</text>` : "") + (sub ? `<text x="${r1((X(a) + X(b)) / 2)}" y="${y + 42}" text-anchor="middle" class="t-dim t-mono" style="font-size:11px">${sub}</text>` : "");
    let s = seg(0, pg.hdr, "f-elev", "헤더", "") + seg(pg.hdr, st.freeStart, "f-acc2-soft", "", "");
    s += seg(st.freeStart, st.freeEnd, "f-surface", "자유 공간", `${st.contig} B`);
    const live = pg.slots.map((sl, i) => [sl, i]).filter(([sl]) => sl);
    let cur = st.freeEnd;
    live.map(([sl]) => sl).sort((a, b) => a.off - b.off).concat([{ off: pg.size, len: 0 }]).forEach((sl) => { if (sl.off > cur) s += seg(cur, sl.off, "f-bad-soft", "구멍", `${sl.off - cur} B`); cur = Math.max(cur, sl.off + sl.len); });
    live.forEach(([sl, i]) => { s += seg(sl.off, sl.off + sl.len, "f-acc-soft", `슬롯 ${i}`, `${sl.len} B`); });
    [0, pg.hdr, st.freeStart, st.freeEnd, 512].forEach((b) => { s += `<text x="${X(b)}" y="${y - 8}" text-anchor="middle" class="t-dim t-mono" style="font-size:11px">${b}</text>`; });
    // 슬롯 배열 확대
    const sy = 170;
    s += `<text x="${x0}" y="${sy + 62}" class="t-dim" style="font-size:12px">슬롯 배열(헤더 바로 뒤, 슬롯마다 4바이트: 오프셋·길이)</text>`;
    pg.slots.forEach((sl, i) => {
      const bx = x0 + i * 112;
      s += `<rect x="${bx}" y="${sy}" width="104" height="40" rx="4" class="${sl ? "f-acc2-soft" : "f-surface"} s-line"/><text x="${bx + 52}" y="${sy + 16}" text-anchor="middle" class="t" style="font-size:12px;font-weight:700">슬롯 ${i}</text><text x="${bx + 52}" y="${sy + 32}" text-anchor="middle" class="t-mono t-dim" style="font-size:11px">${sl ? `(${sl.off}, ${sl.len})` : "비어 있음"}</text>`;
      if (sl) s += `<path d="M${bx + 52} ${sy} L${r1((X(sl.off) + X(sl.off + sl.len)) / 2)} ${y + h}" class="s-acc" fill="none" stroke-width="1.4"/>`;
    });
    s += `<text x="${x0 + 470}" y="${sy + 26}" class="t-dim" style="font-size:12px">RID = (페이지 번호, 슬롯 번호)</text>`;
    return { s, pg, st };
  }
  // 그림 9-3: 가변 길이 레코드 형식(회원 2번)
  function fig3(cols, row) {
    const e = F.encodeRecord(cols, row), x0 = 30, W = 740, y = 70, h = 50, k = (W - 30 * e.parts.length) / e.size;
    const edges = [0]; e.parts.forEach((p) => edges.push(edges[edges.length - 1] + p.bytes));
    const X = (b) => { const i = edges.indexOf(b); return r1(x0 + i * 30 + b * k); };
    const cls = { bitmap: "f-warn-soft", fixed: "f-acc-soft", offsets: "f-acc2-soft", var: "f-ok-soft" };
    let s = "", at = 0;
    e.parts.forEach((p, i) => {
      const a = at, b = at + p.bytes; at = b;
      s += `<rect x="${X(a)}" y="${y}" width="${r1(X(b) - X(a))}" height="${h}" class="${cls[p.kind]} s-line"/>`;
      const lab = p.kind === "bitmap" ? "N" : p.kind === "offsets" ? "끝 위치 ×5" : p.label === "member_id" ? "id" : p.label === "joined_at" ? "가입일" : p.label;
      s += `<text x="${r1((X(a) + X(b)) / 2)}" y="${y + 21}" text-anchor="middle" class="t" style="font-size:11px">${lab}</text><text x="${r1((X(a) + X(b)) / 2)}" y="${y + 38}" text-anchor="middle" class="t-dim t-mono" style="font-size:11px">${p.bytes}</text>`;
      s += `<text x="${X(a)}" y="${y - 8}" text-anchor="middle" class="t-dim t-mono" style="font-size:10px">${a}</text>`;
    });
    s += `<text x="${X(e.size)}" y="${y - 8}" text-anchor="middle" class="t-dim t-mono" style="font-size:10px">${e.size}</text>`;
    s += `<text x="${x0}" y="${y + h + 34}" class="t-mono" style="font-size:12px">NULL 비트맵 = ${e.bits.join("")}  (열 순서: ${cols.map((c) => c.name).join(", ")})</text>`;
    s += `<text x="${x0}" y="${y + h + 56}" class="t-mono" style="font-size:12px">끝 위치 = ${e.ends.join(", ")}  → phone의 길이 = ${e.ends[2]} − ${e.ends[1]} = ${e.ends[2] - e.ends[1]}</text>`;
    s += `<text x="${x0}" y="30" class="t-dim" style="font-size:12px">N = NULL 비트맵 · 고정 길이 부분은 위치가 늘 같고, 가변 길이 부분은 끝 위치 배열로 찾는다(칸 위 숫자는 바이트 위치)</text>`;
    return { s, e };
  }
  return { fig1, fig2, fig3 };
}
const COLS = [{ name: "member_id", size: 4 }, { name: "name", max: 20 }, { name: "email", max: 50 }, { name: "phone", max: 20 }, { name: "city", max: 10 }, { name: "joined_at", size: 4 }, { name: "grade", max: 10 }];
const MEM = DB.sample().tables.members.rows;
const FIGS = makeFigs(F, DB);
if (process.argv[2] === "--print") { console.log(FIGS.fig1().s + "\n\n" + FIGS.fig2().s + "\n\n" + FIGS.fig3(COLS, MEM[1]).s); process.exit(0); }
const r1 = (x) => Math.round(x * 10) / 10;

/* 그림 */
const G1 = FIGS.fig1(), G2 = FIGS.fig2(), G3 = FIGS.fig3(COLS, MEM[1]);
[G1, G2, G3].forEach((g, i) => c.ok(c.html.includes(g.s), `그림 9-${i + 1} SVG가 계산과 같다`));
c.has("그림 9-4.", "그림 번호");

/* 1. 지연 사다리 */
{
  const L = Object.fromEntries(F.latencyRows(1).map((r) => [r.key, r]));
  c.near(L.ssdSeq.per * 1e6, 8.2, 0.01, "SSD 순차 페이지 8.2 µs"); c.has("8,192 B ÷ 1 GB/s ≈ 8.2 µs", "본문");
  c.near(L.hddSeq.per * 1e6, 82, 0.1, "HDD 순차 약 82 µs"); c.has("HDD에서 약 82 µs", "본문");
  c.near(L.ssdRand.per / L.ssdSeq.per, 12.2, 0.05, "SSD 약 12배"); c.near(L.hddRand.per / L.hddSeq.per, 122, 0.1, "HDD 약 122배");
  c.has("SSD에서 약 12배, HDD에서 약 122배", "본문 배수");
  c.eq(Math.round(L.ssdRand.human), 1000, "SSD 임의 = 메모리의 1,000배"); c.eq(Math.round(L.hddRand.human), 100000, "HDD 임의 100,000배");
  c.eq(Math.round(L.ssdRand.human / 60), 17, "사람 시간 17분"); c.eq(Math.round(L.hddRand.human / 3600), 28, "사람 시간 28시간");
  c.has("SSD 임의 읽기는 17분, HDD 임의 읽기는 28시간", "그림 9-1 설명");
  const T = Object.fromEntries(F.latencyRows(300000).map((r) => [r.key, r.total]));
  c.near(T.ssdSeq, 2.46, 0.005, "SSD 순차 2.46초"); c.near(T.hddSeq, 24.6, 0.05, "HDD 순차 24.6초"); c.near(T.ssdRand, 30, 1e-9, "SSD 임의 30초"); c.near(T.hddRand, 3000, 1e-6, "HDD 임의 3,000초");
  c.has("SSD 2.46초, HDD 24.6초", "본문"); c.has("SSD 30초, HDD 3,000초(50분)", "본문"); c.eq(3000 / 60, 50, "50분");
  c.eq(300000 * 8192, 2457600000, "약 2.46 GB"); c.has("약 2.46 GB", "본문");
  // 버퍼 풀의 평균 접근 시간
  const avg = (h) => h * 0.1 + (1 - h) * 100;
  c.near(avg(0.99), 1.1, 0.01, "적중 99% 평균 1.1 µs"); c.near(avg(0.9), 10, 0.1, "적중 90% 약 10 µs"); c.near(avg(0.9) / avg(0.99), 9.2, 0.1, "9배쯤");
  c.has("0.99 × 0.1 µs + 0.01 × 100 µs ≈ 1.1 µs", "본문"); c.has("약 10 µs로 9배쯤", "본문");
  // 퀴즈: HDD 1,000페이지
  c.eq(1000 * 10e-3, 10, "임의 10초"); c.near(1000 * L.hddSeq.per * 1000, 81.92, 1e-9, "순차 약 82 ms"); c.ok(10 / (1000 * L.hddSeq.per) > 120, "120배 넘게");
  c.has("10초와 약 82 ms", "퀴즈 보기");
}

/* 2. 슬롯 페이지: 바이트 단위의 독립 모형과 맞춰 본다 */
{
  const bytesOf = (pg) => { const own = new Array(pg.size).fill(null); pg.slots.forEach((s, i) => { if (!s || !s.len) return; for (let b = s.off; b < s.off + s.len; b++) { if (own[b] !== null) throw new Error("겹침 " + JSON.stringify(pg.slots)); own[b] = i; } }); return own; };
  for (let seed = 1; seed <= 300; seed++) {
    const r = DB.rng(seed);
    let pg = F.pageNew(seed % 2 ? 512 : 1024, 24), compactedOnce = false;
    const ids = new Map();
    for (let k = 0; k < 40; k++) {
      const live = pg.slots.map((s, i) => [s, i]).filter(([s]) => s), u = r(), before = F.pageStats(pg);
      let op;
      if (!live.length || u < 0.45) op = { type: "insert", len: 8 + 4 * r.int(40) };
      else if (u < 0.7) op = { type: "delete", slot: live[r.int(live.length)][1] };
      else if (u < 0.95) op = { type: "update", slot: live[r.int(live.length)][1], len: 8 + 4 * r.int(60) };
      else op = { type: "compact" };
      const res = F.pageOp(pg, op), st = F.pageStats(res.pg), own = bytesOf(res.pg);
      // 바이트 모형: 레코드는 [freeStart, size) 안, 겹치지 않음, 구멍 = 비어 있는 바이트 - 연속 자유 공간
      c.ok(res.pg.slots.every((s) => !s || !s.len || (s.off >= st.freeStart && s.off + s.len <= res.pg.size)), "레코드는 슬롯 배열 뒤, 페이지 안");
      const emptyBytes = own.slice(st.freeStart).filter((x) => x === null).length;
      c.eq(st.free, emptyBytes, "빈 공간 = 아무 레코드도 쓰지 않은 바이트 수"); c.eq(st.free, res.pg.size - st.freeStart - st.used, "빈 공간 회계");
      c.ok(own.slice(st.freeStart, st.freeEnd).every((x) => x === null), "연속 자유 공간은 비어 있다");
      if (op.type === "insert") {
        const need = op.len + (pg.slots.some((s) => !s) ? 0 : 4);
        c.eq(res.ok, need <= before.free, "삽입 성공 ⇔ 필요한 바이트 ≤ 빈 공간");
        if (res.ok) { c.eq(res.compacted, need > before.contig, "연속 공간이 모자랄 때만 압축"); ids.set(res.slot, res.pg.slots[res.slot].id); }
      }
      if (res.compacted) { c.eq(st.holes, op.type === "update" && res.ok && !res.moved ? st.holes : 0, "압축 뒤 구멍"); compactedOnce = true; }
      if (op.type === "compact") c.eq(st.holes, 0, "압축하면 구멍이 0");
      if (op.type === "delete") { c.ok(res.pg.slots[op.slot] === null, "삭제한 슬롯은 빈칸"); ids.delete(op.slot); }
      // RID 안정성: 살아 있는 슬롯 번호의 레코드 이름은 바뀌지 않는다
      ids.forEach((id, i) => { if (res.ok) c.eq(res.pg.slots[i] && res.pg.slots[i].id, id, "RID가 가리키는 레코드는 그대로"); });
      // 압축은 내용(슬롯별 길이)을 바꾸지 않는다
      const cp = F.pageCompact(res.pg);
      c.eq(cp.slots.map((s) => s && [s.id, s.len]), res.pg.slots.map((s) => s && [s.id, s.len]), "압축은 슬롯과 길이를 보존");
      c.eq(F.pageStats(cp).holes, 0, "압축 뒤 구멍 0"); c.eq(F.pageStats(cp).free, st.free, "압축해도 빈 공간 총량은 같다");
      if (op.type === "update" && res.ok) c.eq(res.pg.slots[op.slot].len, res.moved ? 6 : op.len, "고친 길이(옮기면 전달 주소 6바이트)");
      if (op.type === "update" && res.moved) c.ok(op.len > before.free + pg.slots[op.slot].len, "페이지에 자리가 없을 때만 다른 페이지로");
      pg = res.pg;
    }
  }
  // 그림 9-2와 예측해 보기
  const st = G2.st;
  c.eq([st.contig, st.holes, st.free], [136, 96, 232], "그림 9-2: 자유 136, 구멍 96, 합 232");
  c.has("자유 공간 136바이트와 구멍 96바이트를 합하면 232바이트", "그림 설명"); c.has("136 + 96 = 232바이트", "whatif 해설");
  const w = F.pageOp(G2.pg, { type: "insert", len: 140 });
  c.ok(w.ok && w.compacted && w.slot === 1, "140바이트: 압축 뒤 슬롯 1에 들어간다");
  c.eq(w.pg.slots.map((s) => s && s.id), ["r1", "r5", "r3", "r4"], "다른 레코드의 RID는 그대로");
  c.ok(!F.pageOp(G2.pg, { type: "insert", len: 233 }).ok, "233바이트는 안 들어간다");
}

/* 3. 레코드 형식 */
{
  const ind = (v) => { // 독립 계산: Buffer로 바이트 수를 센다
    const n = COLS.length, fixed = COLS.filter((c2) => c2.size).reduce((t, c2) => t + c2.size, 0), nv = COLS.filter((c2) => !c2.size).length;
    const data = COLS.reduce((t, c2, i) => t + (!c2.size && v[i] != null ? Buffer.byteLength(String(v[i]), "utf8") : 0), 0);
    return Math.ceil(n / 8) + fixed + 2 * nv + data;
  };
  MEM.forEach((row) => { const e = F.encodeRecord(COLS, row); c.eq(e.size, ind(row), "레코드 크기 = 독립 계산"); c.eq(e.bits, row.map((x) => (x == null ? 1 : 0)), "NULL 비트맵"); c.eq(e.parts.reduce((t, p) => t + p.bytes, 0), e.size, "부분의 합"); c.eq(e.ends[e.ends.length - 1], e.size, "마지막 끝 위치 = 크기"); });
  ["김하늘", "abc", "😀", "é"].forEach((s) => c.eq(F.utf8Len(s), Buffer.byteLength(s, "utf8"), "utf8Len"));
  const e1 = F.encodeRecord(COLS, MEM[0]), e2 = G3.e;
  c.eq(e1.size, 71, "회원 1번 71바이트"); c.eq(e2.size, 57, "회원 2번 57바이트"); c.eq(e1.maxFixed, 448, "고정 길이 448바이트");
  c.eq(4 + 4 + (20 + 50 + 20 + 10 + 10) * 4, 448, "448 식"); c.has("4 + 4 + (20 + 50 + 20 + 10 + 10) × 4 = 448바이트", "본문");
  c.has("비트맵 1 + 고정 8 + 끝 위치 10 + 데이터 9 + 18 + 13 + 6 + 6 = 71바이트", "본문 71"); c.eq(1 + 8 + 10 + 9 + 18 + 13 + 6 + 6, 71, "71 식");
  c.eq([3, 18, 13, 6, 6].map((x, i) => [MEM[0][1], MEM[0][2], MEM[0][3], MEM[0][4], MEM[0][6]][i]).map((s) => Buffer.byteLength(s)), [9, 18, 13, 6, 6], "회원 1번 값의 바이트");
  c.has("전화번호가 NULL인 회원 2번은 57바이트", "본문 57"); c.ok(MEM[1][3] === null, "회원 2번 전화 NULL");
  c.eq(e2.bits.join(""), "0001000", "그림 9-3 비트맵"); c.ok(e1.size * 6 < 448, "6분의 1도 안 된다");
  c.eq(Math.floor(8168 / (24 + 71 + 4)), 82, "회원 1번 페이지당 82행");
  // 페이지당 행 수
  c.eq(Math.floor(8168 / 102), 80, "주문 80행"); c.eq(24e6 / 80, 300000, "300,000페이지"); c.has("⌊8,168 / 102⌋ = 80행", "본문");
  c.ok(c.html.includes("\\left\\lfloor \\frac{8192 - 24}{r + 4} \\right\\rfloor"), "수식");
  c.eq(Math.floor(8168 / 200), 40, "퀴즈 1: 40행"); c.eq(Math.floor(8168 / 196), 41, "퀴즈 1: 슬롯을 빼면 41"); c.near(8168 / 200, 40.84, 0.001, "40.84"); c.eq(8192 / 256, 32, "32");
  c.has("⌊(8,192 − 24) / 200⌋ = ⌊40.84⌋ = 40", "퀴즈 해설");
}

/* 4. 버퍼 풀 */
{
  const parse = (s) => s.split(" ").map((t) => ({ p: +t.replace(/\D/g, ""), dirty: t.includes("*"), pin: t.includes("+"), unpin: t.includes("-") }));
  const R = DB.bufferSim(parse("1 2 3 1 4 2* 5 1 2 6 3 1"), 3, "lru");
  c.eq([R.hits, R.misses, R.writes], [2, 10, 1], "기본 참조열");
  const last = R.trace[11]; c.eq([last.ref, last.evicted, last.dirtyEvict], [1, 2, true], "마지막 요청 1이 더티 페이지 2를 내보낸다"); c.eq(R.trace.filter((t) => t.dirtyEvict).length, 1, "쓰기는 그때 한 번");
  const q = DB.bufferSim([1, 2, 3, 1, 4, 2], 3, "lru"); c.eq(q.hits, 1, "퀴즈: LRU 적중 1번"); c.eq(q.trace[4].evicted, 2, "4가 2를 내보낸다");
  c.eq(DB.bufferSim([1, 2, 3, 1, 4, 2], 3, "fifo").trace[5].hit, true, "FIFO면 마지막 2가 적중");
  const pinned = DB.bufferSim(parse("1+ 2+ 3+ 4"), 3, "lru"); c.eq(pinned.failed, 1, "모두 고정되면 실을 곳이 없다");
  const pin1 = DB.bufferSim(parse("1+ 2 3 4 5"), 3, "lru"); c.ok(pin1.trace.every((t) => t.evicted !== 1), "고정한 페이지 1은 나가지 않는다");
  // 모든 비트가 1이면 바늘 자리의 프레임(퀴즈)
  for (let F0 = 2; F0 <= 6; F0++) for (let h = 0; h < F0; h++) c.eq(F.clockVictim(DB.range(F0), new Array(F0).fill(1), h).victim, h, "모든 비트 1 → 바늘 자리");
}

/* 5. 교체 정책 */
{
  const scan = DB.refString("scan", 1010, 1, { pages: 101 });
  const lru = DB.bufferSim(scan, 100, "lru", { maxTrace: 0 }), mru = DB.bufferSim(scan, 100, "mru", { maxTrace: 0 });
  c.eq(lru.hits, 0, "101페이지 반복 스캔, LRU 0%"); c.eq(mru.hits, 900, "MRU 900번"); c.eq(r1(mru.hitRate * 100), 89.1, "89.1%");
  c.has("900번(89.1%) 적중", "whatif 해설"); c.eq(scan.length, 1010, "1,010번"); c.has("1,010번 모두 실패", "본문");
  const z = DB.refString("zipf", 4000, 1, { pages: 100 }), hr = (p, F0, refs) => DB.bufferSim(refs, F0, p, { maxTrace: 0 });
  const v = Object.fromEntries(["lru", "clock", "lru2", "mru"].map((p) => [p, hr(p, 30, z)]));
  c.eq(v.lru2.hits, 2862, "LRU-2 2,862번(71.55%)");
  c.has(`LRU ${r1(v.lru.hitRate * 100)}%, 클럭 ${r1(v.clock.hitRate * 100)}%, LRU-2 ${r1(v.lru2.hitRate * 100)}%, MRU ${r1(v.mru.hitRate * 100)}%`, "지프 30프레임 본문");
  c.eq([r1(v.lru.hitRate * 100), r1(v.clock.hitRate * 100), r1(v.lru2.hitRate * 100), r1(v.mru.hitRate * 100)], [67.1, 65.1, 71.6, 36.8], "지프 값");
  const FS = [1, 2].concat(DB.range(20, (i) => 5 * (i + 1))), sc = DB.refString("scan", 4000, 1, { pages: 100 }), un = DB.refString("uniform", 4000, 1, { pages: 100 });
  FS.forEach((F0) => {
    if (F0 < 100) ["lru", "clock", "lru2"].forEach((p) => c.eq(hr(p, F0, sc).hits, 0, `반복 스캔 ${p} ${F0}프레임 0%`));
    c.eq(hr("mru", F0, sc).hits, hr("opt", F0, sc).hits, "반복 스캔에서 MRU = OPT");
    ["lru", "clock", "mru", "lru2"].forEach((p) => c.ok(Math.abs(hr(p, F0, un).hitRate - F0 / 100) < 0.06, "고른 무작위는 대각선 근처"));
    ["lru", "clock", "mru", "lru2"].forEach((p) => c.ok(hr(p, F0, z).hits <= hr("opt", F0, z).hits, "OPT가 상한"));
  });
}

/* 6. 클럭 희생자(직접 해보기): DB.bufferSim과 같은지 */
{
  let n = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const r = DB.rng(seed), F0 = 2 + r.int(5), U = F0 + 1 + r.int(5);
    const refs = DB.range(60, () => { const p = r.int(U), u = r(); return { p, dirty: false, pin: seed % 3 === 0 && u < 0.08, unpin: seed % 3 === 0 && u > 0.85 }; });
    const tr = DB.bufferSim(refs, F0, "clock", { maxTrace: 100 }).trace;
    for (let i = 1; i < tr.length; i++) {
      const pre = tr[i - 1];
      if (tr[i].hit || !pre.frames.every((p) => p != null)) continue;
      const cv = F.clockVictim(pre.frames, pre.refBits, pre.hand, pre.pins);
      c.eq(cv.victim, tr[i].frame, "clockVictim = DB.bufferSim의 희생 프레임"); n++;
      if (cv.victim >= 0) { c.eq(cv.hand, tr[i].hand, "바늘 위치"); c.eq(cv.bits.filter((b, f) => f !== cv.victim), tr[i].refBits.filter((b, f) => f !== cv.victim), "지나간 참조 비트");
        const st = { pages: pre.frames, refBits: pre.refBits, hand: pre.hand, pins: pre.pins };
        for (let f = 0; f < F0; f++) { const j = F.judgeClock(st, f); c.eq(j.ok, f === cv.victim, "judgeClock 정답 판정"); c.ok(j.ok || j.why.length > 10, "judgeClock 이유"); c.eq(j.want, cv.victim, "judgeClock 정답"); } }
    }
  }
  c.ok(n > 500, "클럭 비교 사례 수");
  c.eq(F.clockVictim([1, 2, 3], [1, 0, 1], 2, [0, 0, 0]).victim, 1, "손 예: 바늘 2 → 3을 0으로 → 0을 0으로 → 1");
  c.eq(F.clockVictim([1, 2, 3], [0, 0, 0], 0, [1, 1, 1]).victim, -1, "모두 고정이면 −1");
}

/* 7. 순차 넘침 */
{
  const H = 20, hot = (L, F0, p) => { const refs = DB.refString("mixed", 3000, 1, { hot: H, scanLen: L, scanEvery: 200 }), r = DB.bufferSim(refs, F0, p, { maxTrace: 3000 }), t = r.trace.filter((x) => x.ref < H); return { rate: t.filter((x) => x.hit).length / t.length, trace: r.trace }; };
  const v = Object.fromEntries(["lru", "clock", "mru", "lru2"].map((p) => [p, r1(hot(100, 30, p).rate * 100)]));
  c.eq(v, { lru: 90, clock: 90, mru: 99, lru2: 99 }, "스캔 100, 프레임 30");
  c.has("LRU-2는 스캔 페이지를 먼저 내보내 99.0%를 지킨다", "whatif 해설"); c.has("180 ÷ 200 = 90%", "whatif 해설");
  ["lru", "clock", "mru", "lru2"].forEach((p) => c.ok(hot(0, 30, p).rate > 0.99, "스캔 0이면 99% 근처"));
  c.ok(hot(10, 30, "lru").rate > 0.99 && hot(20, 30, "lru").rate < 0.92, "프레임 30: 스캔 10은 버티고 20에서 무너진다");
  c.ok(hot(40, 60, "lru").rate > 0.99 && hot(50, 60, "lru").rate < 0.92, "프레임 60: 스캔 40까지 버틴다");
  // windowRates = 직접 센 값
  const tr = hot(100, 30, "lru").trace, wr = F.windowRates(tr, (x) => x < H, 100);
  wr.forEach(([x, y], i) => { const part = tr.slice(i * 100, i * 100 + 100).filter((t) => t.ref < H); c.eq(y, part.length ? part.filter((t) => t.hit).length / part.length : null, "windowRates"); c.eq(x, i * 100 + 50, "창 가운데"); });
}

/* 8. 행 저장 vs 열 저장 */
{
  const COL8 = [{ n: "order_id", w: 8 }, { n: "member_id", w: 8 }, { n: "ordered_at", w: 4 }, { n: "status", w: 8 }, { n: "total_price", w: 8 }, { n: "ship_city", w: 12 }, { n: "coupon_id", w: 8 }, { n: "memo", w: 18 }];
  const sel = (...ix) => COL8.map((x, i) => ix.includes(i));
  const two = F.rowColPages(24e6, COL8, sel(2, 4)), one = F.rowColPages(24e6, COL8, sel(4)), all = F.rowColPages(24e6, COL8, sel(0, 1, 2, 3, 4, 5, 6, 7));
  c.eq([two.rowBytes, two.perPage, two.rowPages], [98, 80, 300000], "행 저장 98바이트, 80행, 300,000페이지");
  c.eq(two.colPages[4], 23507, "total_price 23,507페이지"); c.eq(two.colPages[2], 11754, "ordered_at 11,754페이지"); c.eq(two.colTotal, 35261, "합 35,261");
  c.eq([Math.floor(8168 / 8), Math.floor(8168 / 4)], [1021, 2042], "페이지당 값 수");
  c.has("⌊8,168 / 8⌋ = 1,021개씩 23,507페이지, ordered_at이 2,042개씩 11,754페이지로, 합쳐 35,261페이지", "본문");
  c.eq(r1(two.rowPages / two.colTotal), 8.5, "8.5분의 1"); c.has("8.5분의 1", "본문"); c.eq(r1(one.rowPages / one.colTotal), 12.8, "12.8분의 1"); c.has("약 12.8분의 1", "whatif 해설");
  c.eq(Math.round(one.rowPages / one.colTotal), 13, "약 13분의 1");
  c.ok(all.colTotal < all.rowPages, "열을 모두 골라도 조금 적다"); c.eq(r1(all.rowPages / all.colTotal), 1.4, "약 1.4배"); c.has("약 1.4배 적은 까닭은", "본문"); c.eq(all.pointCol, 8, "한 행은 8페이지"); c.eq(all.pointRow, 1, "행 저장 1페이지");
  c.eq(8 + 8 + 4 + 8 + 8 + 12 + 8 + 18 + 24, 98, "행 98바이트"); c.eq(4 + 8, 12, "두 열 12바이트"); c.has("2개(12바이트)", "본문");
  c.has("300,000페이지 대 23,507페이지", "핵심 정리");
  const z = F.rowColPages(0, COL8, sel(4)); c.eq([z.rowPages, z.colTotal, z.pointRow, z.pointCol], [0, 0, 0, 0], "행 0개");
}
c.done();
