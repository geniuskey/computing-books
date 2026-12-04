/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
const { OS, check } = require("./lib/chapter.cjs");
const c = check("security");

// 모드 문자열과 8진수: 각 자리를 4·2·1로 직접 더해 확인한다
{
  const ms = c.fn("modeString");
  const byHand = (str) => [1, 4, 7].map((i) => (str[i] !== "-" ? 4 : 0) + (str[i + 1] !== "-" ? 2 : 0) + (/[xst]/.test(str[i + 2]) ? 1 : 0)).join("");
  c.eq(ms(0o640, "-"), "-rw-r-----", "0640"); c.eq(byHand("-rw-r-----"), "640", "0640 손으로");
  c.has("-rw-r-----는 8진수 0640", "그림 18-2 설명");
  c.eq(ms(0o047, "-"), "----r--rwx", "0047"); c.has("0047(----r--rwx)", "whatif 0047");
  c.eq(ms(0o4755, "-"), "-rwsr-xr-x", "setuid 4755"); c.has("-rwsr-xr-x, 4755", "passwd");
  c.eq(ms(0o1777, "d"), "drwxrwxrwt", "sticky 1777"); c.has("모드 1777(drwxrwxrwt)", "/tmp");
  c.eq(ms(0o733, "d"), "drwx-wx-wx", "퀴즈 0733"); c.has("0733(drwx-wx-wx)", "퀴즈 0733");
  c.eq(ms(0o4644, "-"), "-rwSr--r--", "실행 비트 없는 setuid는 S");
}

// 권한 검사: 처음 맞는 부류의 칸만 본다
{
  const pc = c.fn("permCheck");
  const ref = (mode, cls, op) => { const sh = { owner: 6, group: 3, other: 0 }[cls]; return ((mode >> sh) & { r: 4, w: 2, x: 1 }[op]) !== 0; };
  for (const mode of [0o640, 0o644, 0o750, 0o600, 0o047, 0o604])
    for (const [who, cls] of [["alice", "owner"], ["bob", "group"], ["carol", "other"]])
      for (const op of ["r", "w", "x"]) c.ok(pc(mode, who, op).allowed === ref(mode, cls, op) && pc(mode, who, op).cls === cls, `${mode.toString(8)} ${who} ${op}`);
  c.ok(!pc(0o047, "alice", "r").allowed && pc(0o047, "bob", "r").allowed && !pc(0o047, "bob", "w").allowed && pc(0o047, "carol", "x").allowed, "whatif: 0047");
  c.ok(!pc(0o604, "bob", "r").allowed && pc(0o604, "carol", "r").allowed && pc(0o604, "alice", "r").allowed, "퀴즈: 0604");
  c.ok(pc(0o000, "root", "r").allowed && pc(0o000, "root", "w").allowed && !pc(0o600, "root", "x").allowed && pc(0o700, "root", "x").allowed, "root 규칙");
}

// umask: 비트 지우기
{
  const um = c.fn("umaskApply");
  const cases = [[0o022, 0o644, 0o755], [0o027, 0o640, 0o750], [0o077, 0o600, 0o700]];
  for (const [m, f, d] of cases) { c.eq(um(0o666, m), f, `umask ${m.toString(8)} 파일`); c.eq(um(0o777, m), d, `umask ${m.toString(8)} 디렉터리`); c.ok((0o666 - m) === f || m === 0o027 || m === 0o077, "빼기와 비교"); }
  c.has("umask 022이면 파일 0666 → 0644, 디렉터리 0777 → 0755", "umask 022");
  c.has("umask 027이면 0640과 0750, 077이면 0600과 0700", "umask 027·077");
  c.eq(um(0o644, 0o022), 0o644, "0644 & ~022 = 0644"); c.ok(0o644 - 0o022 === 0o622, "빼기라면 0622"); c.has("0622가 되지 않고 0644 그대로", "비트 지우기");
}

// capabilities
{
  const cr = c.fn("capsReach");
  const root = cr("root", []), drop = cr("drop", []), none = cr("caps", []), bind = cr("caps", ["CAP_NET_BIND_SERVICE"]);
  c.ok(root.works && root.reach === 6 && root.rootEq, "root: 6곳");
  c.ok(drop.works && drop.reach === 1, "내려놓기: 1곳"); c.ok(!none.works, "조각 없음: 포트 불가"); c.ok(bind.works && bind.reach === 1 && !bind.rootEq, "NET_BIND만: 1곳");
  for (const cap of ["CAP_DAC_OVERRIDE", "CAP_SYS_PTRACE", "CAP_SYS_ADMIN"]) c.ok(cr("caps", ["CAP_NET_BIND_SERVICE", cap]).reach === 6, `${cap}: 다시 6곳`);
  c.ok(cr("caps", ["CAP_NET_BIND_SERVICE", "CAP_DAC_READ_SEARCH"]).reach === 2 && cr("caps", ["CAP_NET_BIND_SERVICE", "CAP_KILL", "CAP_NET_RAW"]).reach === 3, "위험 조각");
  c.ok(cr("root", ["CAP_KILL"]).reach === 6 && cr("drop", ["CAP_SYS_ADMIN"]).reach === 1, "모드 밖 조각은 무시");
  c.ok(OS.range(128).every((m) => cr("caps", ["CAP_NET_BIND_SERVICE", "CAP_DAC_READ_SEARCH", "CAP_KILL", "CAP_NET_RAW", "CAP_DAC_OVERRIDE", "CAP_SYS_PTRACE", "CAP_SYS_ADMIN"].filter((_, i) => m & (1 << i))).goals[0]), "사진 줄은 언제나 닿음");
}

// 버퍼 넘침: 칸 배치에서 직접 계산
{
  const or = c.fn("overflowResult", ["stackLayout"]);
  c.ok(or(15, false, false, false).kind === "ok" && or(16, false, false, false).kind === "fp", "16글자부터 넘침(끝의 0)");
  c.ok(or(16, true, false, false).kind === "abort" && or(48, true, false, false).kind === "abort" && or(15, true, true, true).kind === "ok", "카나리");
  c.ok(or(23, false, false, false).kind === "fp" && or(24, false, false, false).kind === "partial" && or(30, false, false, false).kind === "partial", "프레임 포인터·반환 주소 일부");
  c.ok(or(31, false, false, false).kind === "inject" && or(31, false, true, false).kind === "reuse" && or(31, false, true, true).kind === "guess" && or(31, false, false, true).kind === "guess", "31글자: 반환 주소 전체");
  c.ok(16 + 8 + 8 === 32 && 32 - 1 === 31, "반환 주소 끝 = 32바이트 = 31글자 + 0"); c.has("31글자 이상이면 반환 주소 8바이트가 모두", "본문");
  c.has("16글자부터 넘친다", "본문"); c.has("16글자부터 바로", "카나리 본문");
}

// ASLR
{
  const succ = c.fn("aslrSuccess"), half = c.fn("aslrHalf");
  const brute = (n) => { let p = 1, k = 0; while (1 - p < 0.5) { p *= 1 - 1 / n; k++; } return k; };
  c.eq(half(8, "rerand"), brute(256), "8비트 다시 섞기"); c.eq(half(8, "rerand"), 178, "178"); c.eq(half(8, "fixed"), 128, "128");
  c.has("A 178번, B 128번", "whatif"); c.has("178번 대 128번", "핵심 정리"); c.has("50% 지점이 178번과 128번", "sim-note");
  c.has("\\ln(255/256) \\rceil = 178", "whatif 해설");
  c.near(succ(8, 178, "rerand"), 1 - Math.pow(255 / 256, 178), 1e-12, "식"); c.ok(succ(8, 177, "rerand") < 0.5 && succ(8, 178, "rerand") >= 0.5, "경계");
  c.ok(succ(8, 128, "fixed") === 0.5 && succ(8, 1000, "fixed") === 1, "고정");
  c.near(Math.log(0.5) / Math.log(1 - 1 / 256) / 256, 0.693, 0.005, "0.693 × 2ⁿ"); c.near(Math.LN2, 0.693, 5e-4, "ln 2");
  // 28비트, 초당 1,000번
  const h28 = half(28, "rerand"), hours = h28 / 1000 / 3600;
  c.near(h28, Math.LN2 * 2 ** 28, 2, "28비트 50%"); c.has(`약 ${hours.toFixed(1)}시간`, "28비트 시간");
  c.ok(half(28, "fixed") === 2 ** 27, "28비트 고정");
  for (let b = 4; b <= 32; b++) c.ok(half(b, "rerand") > half(b, "fixed") && (b < 10 || b === 32 || Math.abs(half(b + 1, "rerand") / half(b, "rerand") - 2) < 0.01), `${b}비트: 다시 섞기가 더 오래, 한 비트에 두 배`);
}

// 캐시 타이밍: 이론값(적분)을 몬테카를로로 독립 확인
{
  const P = c.fn("sideP"), noise = c.fn("sideNoise"), gap = c.fn("sideGap"), meas = c.fn("sideMeasure");
  const mc = (g, sd, r, trials, seed) => { const rng = OS.rng(seed), s = sd / Math.sqrt(r); let hit = 0; for (let t = 0; t < trials; t++) { const sec = -g + rng.n(0, s); let ok = true; for (let i = 0; i < 15 && ok; i++) if (rng.n(0, s) <= sec) ok = false; if (ok) hit++; } return hit / trials; };
  for (const r of [1, 300, 1000]) c.near(mc(80, 800, r, 40000, 11 + r), P(80, 800, r, 16), 0.012, `몬테카를로 r=${r}`);
  const p1 = P(80, 800, 1, 16), p300 = P(80, 800, 300, 16), p1000 = P(80, 800, 1000, 16);
  c.has(`약 ${Math.round(p1000 * 100)}% 확률로 맞힌다`, "whatif 89%"); c.has(`${ST1(p1)}%로`, "반복 한 번");
  c.has(`${Math.round(p300 * 100)}%, ${Math.round(p1000 * 100)}%로 오른다`, "sim-note 50%, 89%");
  c.near(800 / Math.sqrt(1000), 25.3, 0.05, "√1000"); c.near(Math.sqrt(1000), 31.6, 0.05, "31.6"); c.has("800/31.6 \\approx 25.3", "whatif 해설");
  c.near(noise(800, "timer") ** 2 / 800 ** 2, 10, 1e-9, "거친 타이머 = √10배");
  const pt = P(gap("timer"), noise(800, "timer"), 1000, 16);
  c.near(pt, P(80, 800, 100, 16), 1e-6, "타이머: 반복 10배 필요"); c.has(`${Math.round(pt * 100)}%로 떨어지지만 10,000번이면 다시 ${Math.round(P(80, noise(800, "timer"), 10000, 16) * 100)}%`, "타이머 본문");
  c.ok(P(gap("kpti"), 800, 1e5, 16) === 1 / 16, "신호 없음 = 1/16"); c.has("1/16 = 6.25%", "6.25%");
  const mcK = meas(0, 800, 1, 3); c.ok(mcK.vals.length === 16 && mcK.secret >= 0 && mcK.secret < 16, "측정");
  let right = 0; for (let s = 1; s <= 2000; s++) { const m = meas(80, 800, 1000, s); if (m.guess === m.secret) right++; } c.near(right / 2000, p1000, 0.03, "시뮬레이터 측정 빈도");
  function ST1(p) { return (p * 100).toFixed(1); }
}

c.done();
