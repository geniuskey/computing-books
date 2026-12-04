/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("paging");
const K = 1024, M = K * K, G = M * K, T = G * K, n = (v) => v.toLocaleString("en-US");

// 페이지 번호와 오프셋 (그림 12-1)
{
  const s = OS.split(0x12345678, 12);
  c.ok(s.page === 0x12345 && s.offset === 0x678, "0x12345678 → VPN 0x12345, 오프셋 0x678");
  c.has("아래 세 자리 0x678이 오프셋, 위 다섯 자리 0x12345가 VPN", "본문 분해");
  const pa = 0x0a3c1 * 4096 + 0x678; c.ok(pa === 0x0a3c1678, "PFN 0x0A3C1 → 0x0A3C1678");
  c.has("물리 주소는 0x0A3C1678", "본문 물리 주소"); c.has("= 0x0A3C1678", "그림 12-1");
  c.ok(32 - 12 === 20, "VPN 20비트"); c.has("VPN 0x12345 (20비트) 오프셋 0x678 (12비트)", "그림 12-1 비트 수");
}
// 장난감 기계: 16비트 가상 주소, 18비트 물리 주소
{
  const tbl = c.fn("toyTable"), tr = c.fn("toyTranslate");
  [[10, 1], [12, 4], [14, 16]].forEach(([ob, kib]) => {
    const pages = 2 ** (16 - ob), frames = 2 ** (18 - ob); c.ok(2 ** ob === kib * K, `${kib} KiB = 2^${ob}`);
    for (let seed = 1; seed <= 30; seed++) {
      const t = tbl(pages, frames, seed);
      c.ok(t.length === pages && !t[0].valid, `0번 페이지는 무효 (${kib} KiB, 시드 ${seed})`);
      const pf = t.map((e) => e.pfn); c.ok(new Set(pf).size === pages && pf.every((p) => p >= 0 && p < frames), "PFN이 겹치지 않고 범위 안");
      for (let va = 0; va < 65536; va += 97) { const r = tr(va, ob, t); c.ok(r.vpn === va >> ob && r.off === (va & (2 ** ob - 1)), "분해"); if (r.ok) c.ok(r.pa < 2 ** 18 && (r.pa & (2 ** ob - 1)) === r.off && r.pa >> ob === r.pfn, "물리 주소 = PFN·오프셋"); }
    }
  });
  c.ok(2 ** (16 - 10) === 64 && 2 ** (16 - 14) === 4 && 256 * K === 2 ** 18, "줄 수 64 → 4, 256 KiB = 18비트");
  c.has("페이지 번호 6비트·오프셋 10비트에서 2비트·14비트로", "본문"); c.has("64개에서 4개로", "본문 줄 수");
}

// 선형 페이지 테이블의 크기
c.ok(2 ** 20 * 4 === 4 * M && 100 * 4 === 400, "4 MiB, 100개면 400 MiB"); c.has("2²⁰ × 4바이트 = 4 MiB", "본문"); c.has("400 MiB", "100개");
c.ok(2 ** (48 - 12) * 8 === 2 ** 39 && 2 ** 39 === 512 * G, "512 GiB"); c.has("2⁴⁸⁻¹² = 2³⁶개의 항목이 8바이트씩이니 2³⁹바이트 = 512 GiB", "whatif");
c.ok(2 ** (32 - 12) * 4 === 4 * M && 2 ** 20 === 1048576, "퀴즈 2: 4 MiB, 항목 약 100만 개"); c.has("2³²⁻¹² = 2²⁰개(약 100만 개)이고 4바이트씩이니 4 MiB", "퀴즈 2 해설");

// 4단계 페이징
c.ok(9 * 4 + 12 === 48 && 2 ** 9 * 8 === 4096, "9+9+9+9+12 = 48, 표 하나 4 KiB"); c.has("9 + 9 + 9 + 9 + 12비트", "본문"); c.has("2⁹ = 512개 × 8바이트 = 4 KiB", "본문");
c.ok(2 ** 48 === 256 * T && 2 ** 47 === 128 * T && 2 ** 57 === 128 * K * T, "256 TiB, 128 TiB, 128 PiB"); c.has("48비트 주소 공간은 256 TiB", "본문"); c.has("128 TiB", "사용자 공간"); c.has("5단계 페이징(57비트, 128 PiB)", "5단계");
{ // 그림 12-2
  const va = 0x7f3a1c2b5e10, idx = [39, 30, 21, 12].map((sh) => Math.floor(va / 2 ** sh) % 512), off = va % 4096;
  c.eq(idx, [254, 232, 225, 181], "인덱스 254·232·225·181"); c.ok(off === 0xe10, "오프셋 0xE10");
  c.ok(va < 2 ** 47, "사용자 공간 주소");
  idx.forEach((i) => c.ok(c.html.includes(`>${i.toString(2).padStart(9, "0")}</text>`) && c.html.includes(`>${i}</text>`), `그림 12-2의 ${i} 2진수`));
  c.ok(c.html.includes(`>${OS.bin(off, 12, 4)}</text>`), "오프셋 2진수"); c.has("1110 0001 0000 0xE10", "그림 12-2 오프셋");
  c.has("(254·232·225·181)", "캡션");
}
// 다단계 표가 아끼는 양: 코드 2 MiB, 힙 64 MiB, 스택 8 MiB
{
  const tables = c.fn("ptTables"), regs = [[0x400000, 2 * M], [0x10000000, 64 * M], [2 ** 47 - 8 * M, 8 * M]], t = tables(regs);
  c.ok(t.pt === 37 && t.pd === 2 && t.pdpt === 2 && t.pml4 === 1 && t.pages === 42, "37 + 2 + 2 + 1 = 42");
  c.ok(512 * 4 * K === 2 * M && 512 * 2 * M === G, "아래 표 하나가 2 MiB, 그 위가 1 GiB를 덮는다");
  c.has("코드에 1개, 힙에 32개, 스택에 4개, 모두 37개", "본문"); c.has("37 + 2 + 2 + 1 = 42쪽, 168 KiB", "본문 합계"); c.ok(42 * 4 === 168, "168 KiB");
  const ratio = (512 * G) / (168 * K); c.ok(ratio > 3.0e6 && ratio < 3.5e6, `약 300만분의 1 (${Math.round(ratio)})`); c.has("약 300만분의 1", "본문 비율");
  // 정의대로 다시 세기: 매핑한 페이지마다 그 페이지를 덮는 각 단계의 표 번호를 모은다
  const brute = (rs) => { const s = [new Set(), new Set(), new Set()]; rs.forEach(([a, len]) => { for (let p = a; p < a + len; p += 4096) { s[0].add(Math.floor(p / 2 ** 21)); s[1].add(Math.floor(p / 2 ** 30)); s[2].add(Math.floor(p / 2 ** 39)); } }); return [s[0].size, s[1].size, s[2].size]; };
  c.eq(brute(regs), [37, 2, 2], "페이지를 하나씩 센 결과");
  const reg = c.fn("ptRegions");
  for (let seed = 1; seed <= 6; seed++) for (const sz of [4 * K, 64 * K, M]) {
    const rs = reg(12, sz, true, seed), r = tables(rs);
    c.ok(rs.every(([a]) => a % 4096 === 0 && a + sz <= 2 ** 47), "흩어진 영역: 4 KiB 경계, 128 TiB 안");
    c.eq([r.pt, r.pd, r.pdpt], brute(rs), `흩어진 영역의 표 개수 (시드 ${seed}, ${sz})`);
  }
  // 시뮬레이터 노트 ①: 64개 × 4 KiB를 흩으면 표가 데이터(256 KiB)보다 크다
  for (let seed = 1; seed <= 10; seed++) { const r = tables(reg(64, 4 * K, true, seed)); c.ok(r.pages * 4 * K > 256 * K, `흩어진 64개 × 4 KiB의 표 ${r.pages}쪽 > 256 KiB (시드 ${seed})`); }
  c.ok(64 * 4 * K === 256 * K, "256 KiB"); c.has("데이터는 256 KiB인데 페이지 테이블이 그보다 커진다", "노트 ①");
  { const r = tables(reg(64, 4 * K, false, 1)); c.ok(r.pages <= 4, `붙어 있으면 몇 쪽 (${r.pages})`); }
  // 노트 ③: 1 GiB 영역이면 8/4096 ≈ 0.2%로 수렴
  { const r = tables(reg(16, G, false, 1)), frac = (r.pages * 4096) / (16 * G); c.ok(Math.abs(frac - 8 / 4096) / (8 / 4096) < 0.01, `1 GiB 영역 ${(frac * 100).toFixed(3)}%`); }
  { const r = tables(reg(16, G, true, 1)), frac = (r.pages * 4096) / (16 * G); c.ok(Math.abs(frac - 8 / 4096) / (8 / 4096) < 0.02, "흩어도 1 GiB 영역은 0.2%"); }
  c.ok((8 / 4096 * 100).toFixed(1) === "0.2", "8/4,096 ≈ 0.2%"); c.has("8/4,096 ≈ 0.2%", "본문");
}

// 실효 접근 시간
c.ok(OS.eat(0, 100, 4) === 500 && Math.abs(OS.eat(0.99, 100, 4) - 104) < 1e-9 && Math.abs(OS.eat(0.98, 100, 4) - 108) < 1e-9 && Math.abs(OS.eat(0.9, 100, 4) - 140) < 1e-9, "500, 104, 108, 140");
c.has("0.99 × 100 + 0.01 × 500 = 104 ns, 98%면 108 ns, 90%면 140 ns", "본문"); c.has("접근 한 번에 500 ns", "TLB 없음");
c.near(OS.eat(0.98, 100, 4) - OS.eat(0.99, 100, 4), 4, 1e-9, "1%포인트 = 4 ns = 메모리 접근의 4%"); c.has("적중률 1%포인트가 4%의 속도 차이", "본문");
c.ok(Math.abs(OS.eat(0.99, 100, 4) / 100 - 1.04) < 1e-9 && Math.abs(OS.eat(0.9, 100, 4) / 100 - 1.4) < 1e-9, "1.04배, 1.4배"); c.has("1.04배, 90%면 1.4배", "핵심 정리");
c.ok(OS.eat(1, 100, 4, 0) === 100 && Math.abs(OS.eat(0.5, 100, 4, 10) - (0.5 * 110 + 0.5 * 510)) < 1e-9, "식의 t 항");
c.ok(4096 / 4 === 1024 && (1 - 1 / 1024) * 100 > 99.9 && (1 - 1 / 1024) * 100 < 99.95, "1 − 1/1,024 ≈ 99.9%"); c.has("1 − 1/1,024 ≈ 99.9%", "본문");
c.ok(Math.abs(OS.eat(0.95, 100, 4) - 120) < 1e-9 && Math.abs(0.95 * 100 + 0.05 * 200 - 105) < 1e-9, "퀴즈: 120 ns, 오답 105 ns"); c.has("0.95 × 100 + 0.05 × (4 + 1) × 100 = 95 + 25 = 120 ns", "퀴즈 해설");
{ const s = OS.split(0x00403abc, 12); c.ok(s.page === 0x403 && s.offset === 0xabc, "퀴즈: VPN 0x403, 오프셋 0xABC"); c.ok(2 ** 8 === 256 && 2 ** 16 === 64 * K, "두 자리 256바이트, 네 자리 64 KiB"); }

// 접근 패턴과 TLB (시뮬레이터 sim-tlb와 예측)
{
  const run = c.fn("tlbRun"), pat = c.fn("tlbPattern"), N = 65536, hit = (kind, pg, e) => run(pat(kind, N, pg, 1), e).hits / N;
  { const r = run([1, 2, 3, 1, 4, 2], 3); c.ok(r.hits === 1 && Array.from(r.flags).join("") === "000100", "LRU 손 계산"); }
  c.ok(Math.abs(hit("seq", 4096, 64) - (1 - 1 / 1024)) < 1e-12, "순서대로: 1 − 1/1,024");
  c.ok(hit("col", 4096, 64) === 0 && hit("col", 4096, 512) === 0, "열 순서, 항목 64개(512개도): 모두 실패"); c.ok(hit("col", 4096, 1024) >= 0.98, "1,024개 이상이면 98% 이상"); c.has("항목이 1,024개 이상이면", "whatif 해설");
  { const h = hit("col", 4096, 1536); c.ok(h >= 0.98 && Math.abs(h - (1 - 1024 / N)) < 1e-12, `열 순서, 1,536개: ${(h * 100).toFixed(3)}%`); }
  c.ok(new Set(pat("col", N, 4096, 1)).size === 1024, "열 순서가 건드리는 페이지 1,024쪽");
  c.has("1,024쪽이 다 들어가는 순간 적중률이 0%에서 98%로", "노트 ①"); c.has("98% 이상으로", "whatif 해설");
  { const h = hit("rand", 4096, 64); c.ok(Math.abs(h * 100 - 0.4) < 0.05 && Math.abs(h - 64 / 16384) < 0.001, `무작위 64개 ${(h * 100).toFixed(3)}%`); }
  { const h = hit("rand", 4096, 1536); c.ok(h > 0.09 && h < 0.1, `무작위 1,536개 ${(h * 100).toFixed(2)}%`); }
  c.has("항목 64개로 0.4%, 1,536개로도 9% 남짓", "노트 ②");
  c.ok(64 * M / (2 * M) === 32, "64 MiB = 2 MiB × 32"); c.ok(hit("rand", 2 * M, 64) > 0.999 && hit("col", 2 * M, 64) > 0.999, "2 MiB면 거의 모두 적중");
  { const h = hit("hot", 4096, 64); c.ok(Math.abs(h - 0.9) < 0.01, `90%는 작은 영역 ${(h * 100).toFixed(2)}%`); c.ok(32768 * 4 === 128 * K, "128 KiB"); }
  c.has("90%가 128 KiB 안에", "노트 ③");
  c.ok(1024 * 1024 * 4 === 4 * M && 1024 * 4 === 4096, "행렬 4 MiB, 한 행 4 KiB");
}

// TLB 도달 범위
c.ok(64 * 4 * K === 256 * K && 1536 * 4 * K === 6 * M && 1536 * 2 * M === 3 * G && (2 * M) / (4 * K) === 512, "256 KiB, 6 MiB, 3 GiB, 512배");
c.has("64 × 4 KiB = 256 KiB, 1,536 × 4 KiB = 6 MiB", "본문"); c.has("도달 범위는 3 GiB", "본문"); c.has("64 × 4 KiB = 256 KiB 1,536 × 4 KiB = 6 MiB 1,536 × 2 MiB = 3 GiB", "그림 12-4 라벨"); c.has("512배", "캡션");
[256 * K, 6 * M, 3 * G].forEach((reach) => { const w = +(30 * Math.log2(reach / (64 * K))).toFixed(1); c.ok(c.html.includes(`<rect x="170" y="${reach === 256 * K ? 50 : reach === 6 * M ? 94 : 138}" width="${w}" height="26"`), `그림 12-4 막대 ${OS.bytes(reach)}: 폭 ${w}`); });
[["64K", 64 * K], ["1M", M], ["16M", 16 * M], ["256M", 256 * M], ["4G", 4 * G], ["64G", 64 * G]].forEach(([lab, b]) => c.ok(c.html.includes(`<text x="${170 + 30 * Math.log2(b / (64 * K))}" y="214">${lab}</text>`), `그림 12-4 눈금 ${lab}`));
{
  const rh = c.fn("reachHit"), pages = G / (4 * K), h4 = rh(G, 4096, 1536), h2 = rh(G, 2 * M, 1536);
  c.ok(pages === 262144 && Math.abs(h4 * 100 - 0.6) < 0.05, `1 GiB: 262,144쪽, ${(h4 * 100).toFixed(3)}%`); c.has("1 GiB가 262,144쪽이라 TLB가 1,536/262,144 ≈ 0.6%만", "whatif 해설");
  c.ok(Math.round(OS.eat(h4, 100, 4)) === 498, `약 498 ns (${OS.eat(h4, 100, 4).toFixed(2)})`); c.has("약 498 ns와 100 ns", "whatif 보기"); c.has("약 498 ns가 든다", "whatif 해설");
  c.ok(G / (2 * M) === 512 && h2 === 1 && OS.eat(h2, 100, 3) === 100, "2 MiB: 512쪽, 100 ns"); c.has("512쪽뿐이라 모두 TLB에 들어가고 접근 한 번에 100 ns", "whatif 해설");
  c.ok(rh(6 * M, 4096, 1536) === 1 && rh(12 * M, 4096, 1536) === 0.5, "도달 범위 안이면 100%, 넘으면 도달 범위 ÷ 작업 집합");
}

// 문맥 교환과 ASID
c.ok(2 ** 12 === 4096, "PCID 12비트 = 4,096"); c.has("12비트, 즉 4,096개의 값", "본문");
{
  const run = c.fn("asidRun"), f = (w, q, a) => run(64, w, q, a, 40000, 1);
  const fl = f(24, 100, false), as = f(24, 100, true);
  c.ok(Math.abs(fl - 0.76) < 0.01 && as > 0.99, `기본: 비우기 ${(fl * 100).toFixed(1)}%, ASID ${(as * 100).toFixed(1)}%`); c.has("적중률이 76% 근처에 머문다", "노트 ①"); c.has("48쪽이 함께 들어가 거의 100%", "노트 ①");
  c.ok(24 * 2 === 48 && 48 <= 64, "48쪽 ≤ 64칸");
  c.ok(f(24, 1000, true) - f(24, 1000, false) < (as - fl) / 3, "전환 간격 1,000이면 차이가 준다");
  c.ok(f(48, 100, true) - f(48, 100, false) < 0.1 && f(48, 100, true) < 0.7, "48쪽이면 ASID도 크게 돕지 못한다");
  for (const w of [48, 56, 64]) c.ok(f(w, 100, true) < 0.7, `${w}쪽: ASID ${(f(w, 100, true) * 100).toFixed(1)}%`);
}

c.done();
