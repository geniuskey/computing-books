/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("mmap");
const GI = 2 ** 30, MI = 2 ** 20;
const fmtInt = (v) => Math.round(v).toLocaleString("en-US");

// fork: 8 GiB 복사 대 페이지 테이블 복사
{
  const M = 8 * GI, bw = 10e9;
  c.near(M / bw, 0.86, 0.005, "8 GiB 복사 0.86초"); c.has("0.86초가 걸리고", "본문");
  const pages = M / 4096;
  c.eq(pages, 2097152, "8 GiB의 4 KiB 페이지 수"); c.has("2,097,152개", "본문");
  c.eq((pages * 8) / MI, 16, "페이지 테이블 16 MiB"); c.has("약 16 MiB", "본문");
  c.near((pages * 8) / bw * 1e3, 1.7, 0.05, "1.7 ms"); c.has("1.7 ms면 복사한다", "본문");
  c.eq(M / (pages * 8), 512, "500배쯤"); c.has("500배쯤 적다", "본문");
  c.has("페이지 2,097,152개를 가리키는 항목(8바이트씩, 약 16 MiB)", "퀴즈 해설");
}

// 쓰기 시 복사: 무작위 쓰기
{
  const cowCopied = c.fn("cowCopied");
  const pages = GI / 4096;
  c.eq(pages, 262144, "1 GiB의 페이지 수"); c.has("페이지 262,144개", "예측");
  c.near((262144 * 100) / MI, 25, 0.01, "쓴 바이트 25 MiB"); c.has("쓴 바이트는 모두 25 MiB다", "예측");
  const miss = Math.pow(1 - 1 / pages, pages);
  c.near(miss, 0.368, 5e-4, "e^-1 36.8%"); c.has("≈ e−1 ≈ 36.8%", "해설");
  c.has("나머지 63.2%의 페이지", "해설");
  const cp = cowCopied(pages, pages, 1) * 4096 / MI;
  c.near(cp, 647, 0.5, "647 MiB"); c.has("약 647 MiB가 새로 필요하다", "해설");
  c.ok(cp / 25 > 25, "25배가 넘는다"); c.has("25 MiB의 25배가 넘는다", "해설");
  c.ok(Math.abs(cp - 650) < 5, "보기 '약 650 MiB'");
  c.near(cowCopied(pages, 3 * pages, 1) / pages, 0.95, 0.001, "세 배면 95%"); c.has("세 배로 늘리면 95%가 복사된다", "시뮬레이터 안내");
  // 영역 10%: 복사량이 영역 크기에서 멈춘다
  c.ok(cowCopied(pages, 3 * pages, 0.1) <= 0.1 * pages && cowCopied(pages, 3 * pages, 0.1) > 0.099 * pages, "영역 10%에서 멈춤");
  // 2 MiB 페이지: 쓰기 몇 번으로 거의 전부
  const big = GI / (2 * MI);
  c.ok(cowCopied(big, 0.1 * pages, 1) / big > 0.9999, "큰 페이지는 ×0.1만 써도 거의 전부"); c.has("쓰기 횟수를 ×0.1로 줄여도 거의 전부가 복사된다", "안내");
  // 기댓값 공식을 몬테카를로로 확인(작은 경우)
  const r = OS.rng(7), P = 500, W = 700;
  let tot = 0;
  for (let k = 0; k < 400; k++) { const s = new Set(); for (let i = 0; i < W; i++) s.add(r.int(P)); tot += s.size; }
  c.near(tot / 400, cowCopied(P, W, 1), 3, "기댓값 공식과 모의실험");
  c.near(cowCopied(pages, pages, 1), pages * (1 - Math.exp(-1)), 1, "근사식 H(1 − e^(−w/H))"); c.ok(c.html.includes("\\approx H\\left(1 - e^{-w/H}\\right)"), "수식");
  c.has("곡선은 기댓값 영역 × (1 − (1 − 1/영역)쓰기 횟수)이다", "공식");
}

// 지연 할당 예
c.has("마이너 폴트 262,144번, RSS +1 GiB", "코드 주석");
c.has("1바이트씩 262,144번만 썼지만", "본문");

// read와 mmap
{
  const readCost = c.fn("readCost"), mmapCost = c.fn("mmapCost"), F = GI, ms = (s) => s * 1e3;
  const r4 = readCost(F, 4096, true), r1 = readCost(F, MI, true), m1 = mmapCost(F, 1, true), m16 = mmapCost(F, 16, true);
  c.near(ms(r4.sys), 52.4, 0.05, "시스템 콜 52.4 ms"); c.near(ms(r4.copy), 107.4, 0.05, "복사 107.4 ms"); c.near(ms(r4.total), 159.8, 0.05, "159.8 ms");
  c.has("시스템 콜 52.4 ms에 복사 107.4 ms로 159.8 ms", "본문");
  c.near(ms(r1.total), 107.6, 0.05, "1 MiB 버퍼 107.6 ms"); c.has("1 MiB 버퍼로 하면 107.6 ms", "본문");
  c.near(ms(m1.total), 131.1, 0.05, "mmap 1페이지 131.1 ms"); c.has("페이지마다 폴트가 나면 131.1 ms", "본문");
  c.near(ms(m16.total), 20.5, 0.05, "mmap 16페이지 20.5 ms"); c.has("16페이지씩 매핑하면 20.5 ms", "본문");
  c.near(ms(readCost(F, 4096, false).disk), 536.9, 0.05, "디스크 536.9 ms"); c.has("디스크 시간 536.9 ms", "본문");
  c.near(ms(mmapCost(F, 16, false).disk), 536.9, 0.05, "mmap도 같은 디스크 시간");
  // 독립 계산
  c.near(r4.sys, (F / 4096) * 0.2e-6, 1e-12, "시스템 콜 수 × 0.2 µs");
  c.near(m16.fault, (F / 4096 / 16) * (0.5e-6 + 15 * 0.05e-6), 1e-12, "폴트 16,384번 × 1.25 µs");
  c.ok(r4.copy === r1.copy, "버퍼를 키워도 복사량은 그대로");
  // 시뮬레이터 범위: 파일 크기 목록과 버퍼 목록
  c.ok(c.html.includes('id="rm-f" min="0" max="6" value="4"') && c.html.includes("const FS = [64 * MI, 256 * MI, 512 * MI, GI / 2 * 1.5, GI, 2 * GI, 4 * GI]"), "기본 파일 1 GiB");
}

// RSS와 PSS
{
  const rssPss = c.fn("rssPss");
  const o = rssPss(20, 70, 60);
  c.eq([o.rssSum, o.pssSum, o.pss], [2600, 1270, 63.5], "웹 서버 20개");
  c.has("70 + 20 × 60 = 1,270 MiB", "해설"); c.has("RSS를 더한 2,600 MiB", "해설"); c.has("60 + 70 ÷ 20 = 63.5 MiB", "해설");
  c.has("RSS를 더하면 2,600 MiB인데", "도입");
  c.ok(o.pssSum / o.rssSum > 0.45 && o.pssSum / o.rssSum < 0.55, "그 절반쯤");
  c.ok(c.html.includes('id="sh-n" min="1" max="32" value="20"') && c.html.includes('id="sh-s" min="10" max="200" step="10" value="70"') && c.html.includes('id="sh-p" min="10" max="200" step="10" value="60"'), "시뮬레이터 기본값");
  // 그림 14-3: 자기만 10·20·30, 공유 30, 1 MiB = 6 px
  const own = [10, 20, 30], S = 30;
  own.forEach((p, i) => {
    c.has(`RSS ${p + S} MiB · PSS ${p + S / 3} MiB`, "그림 14-3 숫자");
    c.ok(c.html.includes(`<rect x="150" y="${48 + i * 60}" width="${p * 6}" height="28" rx="4"/>`), "그림 14-3 자기 막대");
    c.ok(c.html.includes(`<rect x="${150 + p * 6 + 2}" y="${48 + i * 60}" width="${S * 6}" height="28" rx="4"/>`), "그림 14-3 공유 막대");
  });
  c.has(`RSS를 더하면 ${own.reduce((s, p) => s + p + S, 0)} MiB, PSS를 더하면 ${own.reduce((s, p) => s + p + S / 3, 0)} MiB`, "그림 14-3 합");
  c.eq(own.reduce((s, p) => s + p, 0) + S, 90, "실제 90 MiB"); c.has("10 + 20 + 30 + 30 = 90 MiB", "그림 14-3");
  // 퀴즈: 10개, RSS 200, 공유 150
  const q = rssPss(10, 150, 50);
  c.eq([200 - 150, q.pss, q.rssSum / 10], [50, 65, 200], "퀴즈 50·65·200 MiB");
  c.has("200 − 150 = 50 MiB", "퀴즈"); c.has("PSS(50 + 150 ÷ 10)", "퀴즈");
}

// free와 그림 14-4
{
  const used = 5.2, cache = 10.2, free = 0.6, avail = 10.1, px = 45, x0 = 40;
  c.near(used + cache + free, 16, 1e-9, "합 16 GiB");
  c.near(free + cache, 10.8, 1e-9, "free + buff/cache"); c.has("free + buff/cache(10.8 GiB)", "그림 14-4 설명");
  c.ok(avail < free + cache, "available < free + cache");
  c.ok(c.html.includes(`<rect x="${x0}" y="60" width="${Math.round(used * px)}" height="44"`), "used 막대 234");
  c.ok(c.html.includes(`<rect x="${x0 + used * px + 2}" y="60" width="${Math.round(cache * px) - 2}" height="44"`), "cache 막대");
  c.ok(c.html.includes(`<rect x="${x0 + 16 * px - Math.round(free * px) + 2}" y="60" width="${Math.round(free * px) - 2}" height="44"`), "free 막대");
  const bx = x0 + 16 * px - avail * px;
  c.near(bx, 305.5, 1e-9, "available 괄호 시작"); c.ok(c.html.includes(`<path d="M${bx} 124V134H${x0 + 16 * px}V124"`), "available 괄호");
  c.near(532.8, (bx + x0 + 16 * px) / 2, 0.05, "available 글자 가운데"); c.ok(c.html.includes(`x="532.8" y="156"`), "available 글자 위치");
  c.has("used 5.2 GiB", "그림"); c.has("buff/cache 10.2 GiB", "그림"); c.has("available 10.1 GiB", "그림");
  c.has("Mem: 16Gi 5.2Gi 0.6Gi 0.2Gi 10Gi 10Gi", "free -h 출력");
}

// 페이지 캐시와 반복 읽기
{
  const cacheHit = c.fn("cacheHit"), CH = 16, C = 16 - 4 - 0.5, Cc = Math.floor(C * CH);
  c.near(C, 11.5, 0, "캐시 11.5 GiB"); c.has("페이지 캐시로 쓸 수 있는 메모리는 11.5 GiB다", "예측");
  c.eq(cacheHit(12 * CH, Cc, "seq", 1), 0, "반복 읽기 0%");
  c.eq(cacheHit(10 * CH, Cc, "seq", 1), 1, "캐시보다 작으면 100%");
  const rnd = cacheHit(12 * CH, Cc, "rand", 1);
  c.near(rnd, C / 12, 0.02, "무작위 ≈ 캐시 ÷ 파일"); c.near(C / 12, 0.96, 0.005, "약 96%"); c.has("약 96%에 가깝다", "해설");
  c.ok(cacheHit(8, 4, "seq", 3) === 0 && cacheHit(4, 4, "seq", 3) === 1, "작은 경우의 반복 읽기");
  c.ok([1, 4, 8, 11].every((f) => cacheHit(f * CH, Cc, "rand", 1) > 0.995), "캐시보다 작은 파일은 무작위로 읽어도 거의 100%");
  c.ok([16, 20, 24].every((f) => Math.abs(cacheHit(f * CH, Cc, "rand", 1) - C / f) < 0.02), "캐시보다 큰 파일은 캐시 ÷ 파일");
  c.has("캐시를 데우는 앞의 여섯 번 분량을 뺀 적중률", "모형");
  c.eq(1024 / CH, 64, "64 MiB 단위"); c.has("64 MiB 단위의 LRU", "모형");
}

// 과다 할당과 OOM
{
  const oom = c.fn("oomModel");
  const d = oom(13, 1, 0, false);
  c.ok(d.ok && d.killed.length === 1 && d.killed[0] === "배치 작업" && !d.panic, "기본값: 배치 작업 종료");
  c.ok(13 + 3 + 1 > 15 && 10 + 3 + 1 <= 15, "13 GiB여야 OOM이 난다");
  c.has("배치 작업 하나가 13 GiB를 달라고 하면", "시뮬레이터 제목");
  const h = oom(13, 0.5, 0, false);
  c.ok(h.ok && h.killed.length === 0, "50%면 아무 일도 없다");
  c.ok(oom(2, 1, 2, false).ok && !oom(3, 1, 2, false).ok && oom(3, 1, 2, false).limit === 8, "모드 2: 한도 8, 2 GiB보다 크면 거절");
  c.ok(16 * 0.5 - (4 + 2) === 2, "8 − 6 = 2 GiB");
  const p = oom(13, 1, 0, true);
  c.ok(p.killed.length === 1 && p.killed[0] === "DB" && !p.panic, "보호하면 DB 종료");
  c.ok(oom(16, 1, 0, true).panic, "모두 보호되고 부족하면 패닉");
  c.ok(!oom(17, 1, 0, false).ok && oom(17, 1, 1, false).ok, "모드 0은 RAM보다 큰 요청 거절, 모드 1은 허용");
  c.ok(c.html.includes('id="oom-m" min="0" max="24" value="13"') && c.html.includes('id="oom-t" min="0" max="100" step="5" value="100"'), "시뮬레이터 기본값");
  // 퀴즈: 커밋 한도
  c.eq(4 + 32 * 0.5, 20, "커밋 한도 20 GiB"); c.has("4 + 16 = 20 GiB", "퀴즈");
}

// 퀴즈 정답 위치
{
  const ans = [...c.html.matchAll(/<div class="quiz-q"><p>[\s\S]*?<\/div><div class="quiz-exp">/g)].map((m) => [...m[0].matchAll(/<button class="opt"( data-correct)?>/g)].findIndex((b) => b[1]));
  c.eq(ans, [1, 3, 0, 2, 1, 3, 2], "퀴즈 정답 위치");
}
c.has("그림 14-4.", "그림 번호");
c.done();
