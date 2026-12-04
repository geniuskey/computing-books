/* ==========================================================================
   OSBook 계산 — 전역 객체 OS (Node에서는 scripts/lib/os.cjs로 불러온다)
   여러 장의 시뮬레이터와 본문 예제 검사(scripts/*.cjs)가 이 파일 하나를 함께 쓴다.
   모든 무작위는 OS.rng(seed)에서만 나온다. 같은 시드는 항상 같은 결과를 낸다.
   한 장에서만 쓰는 계산은 그 장의 스크립트에 둔다(CONTRIBUTING.md).
   Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.
   ========================================================================== */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.OS = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const S = {};
  const EPS = 1e-9;

  /* ------------------------------------------------------------ 난수 */
  /**
   * 시드가 있는 난수 생성기(sfc32, 시드는 splitmix32로 섞는다). StatBook의 Stats.rng와 같다.
   *   const r = OS.rng(7);  r() → [0,1)
   *   r.n(mu, sd) 정규 · r.exp(mean) 지수 · r.lognormal(mu, s) · r.gamma(shape, scale) · r.beta(a, b) · r.t(df)
   *   r.binom(n, p) 이항 · r.pois(lambda) 포아송 · r.int(k) 0..k-1 · r.bern(p) 0/1
   *   r.shuffle(배열) 새 배열 · r.sample(배열, k) 비복원 · r.boot(배열, k) 복원
   */
  S.rng = function (seed) {
    let h = (seed == null ? 1 : seed) >>> 0;
    const mix = () => { h = (h + 0x9e3779b9) >>> 0; let z = h; z = Math.imul(z ^ (z >>> 16), 0x21f0aaad); z = Math.imul(z ^ (z >>> 15), 0x735a2d97); return (z ^ (z >>> 15)) >>> 0; };
    let a = mix(), b = mix(), c = mix(), d = 1;
    const r = function () {
      const t = (((a + b) >>> 0) + d) >>> 0;
      d = (d + 1) >>> 0; a = b ^ (b >>> 9); b = (c + (c << 3)) >>> 0; c = ((c << 21) | (c >>> 11)) >>> 0; c = (c + t) >>> 0;
      return t / 4294967296;
    };
    for (let i = 0; i < 12; i++) r();
    let spare = null;
    const z = () => {
      if (spare != null) { const v = spare; spare = null; return v; }
      let u, v, s;
      do { u = 2 * r() - 1; v = 2 * r() - 1; s = u * u + v * v; } while (s >= 1 || s === 0);
      const m = Math.sqrt((-2 * Math.log(s)) / s);
      spare = v * m;
      return u * m;
    };
    r.n = (mu = 0, sd = 1) => mu + sd * z();
    r.exp = (mean = 1) => -mean * Math.log(1 - r());
    r.lognormal = (mu = 0, s = 1) => Math.exp(mu + s * z());
    r.int = (k) => Math.floor(r() * k);
    r.bern = (p) => (r() < p ? 1 : 0);
    r.gamma = function (shape, scale = 1) { // Marsaglia–Tsang
      if (shape < 1) return r.gamma(shape + 1, scale) * Math.pow(1 - r(), 1 / shape);
      const dd = shape - 1 / 3, cc = 1 / Math.sqrt(9 * dd);
      for (;;) {
        const x = z(), v = Math.pow(1 + cc * x, 3);
        if (v <= 0) continue;
        if (Math.log(1 - r()) < 0.5 * x * x + dd - dd * v + dd * Math.log(v)) return dd * v * scale;
      }
    };
    r.beta = (p, q) => { const x = r.gamma(p), y = r.gamma(q); return x / (x + y); };
    r.t = (df) => z() / Math.sqrt(r.gamma(df / 2, 2) / df);
    r.pois = function (lambda) {
      let k = 0;
      // 큰 평균은 감마 분포로 나눠 내려간다(Ahrens–Dieter). 근사가 아니라 정확한 표본이다.
      while (lambda > 30) { const m = Math.floor((7 * lambda) / 8), x = r.gamma(m); if (x > lambda) return k + r.binom(m - 1, lambda / x); k += m; lambda -= x; }
      const L = Math.exp(-lambda); let p = r(), n = 0;
      while (p > L) { n++; p *= r(); }
      return k + n;
    };
    r.binom = function (n, p) {
      if (p <= 0 || n <= 0) return 0;
      if (p >= 1) return n;
      if (p > 0.5) return n - r.binom(n, 1 - p);
      let k = 0;
      while (n > 40) { // 순서통계량으로 절반씩 줄이는 정확한 방법
        const i = 1 + Math.floor(n / 2), x = r.beta(i, n + 1 - i);
        if (x >= p) { n = i - 1; p = p / x; } else { k += i; n = n - i; p = (p - x) / (1 - x); }
      }
      for (let i = 0; i < n; i++) if (r() < p) k++;
      return k;
    };
    r.shuffle = function (arr) { const o = arr.slice(); for (let i = o.length - 1; i > 0; i--) { const j = r.int(i + 1), t = o[i]; o[i] = o[j]; o[j] = t; } return o; };
    r.sample = function (arr, k) { const o = arr.slice(); k = Math.min(k, o.length); for (let i = 0; i < k; i++) { const j = i + r.int(o.length - i), t = o[i]; o[i] = o[j]; o[j] = t; } return o.slice(0, k); };
    r.boot = function (arr, k) { const n = k == null ? arr.length : k, o = new Array(n); for (let i = 0; i < n; i++) o[i] = arr[r.int(arr.length)]; return o; };
    return r;
  };

  /* ------------------------------------------------------------ 요약 */
  const asc = (x) => x.slice().sort((p, q) => p - q);
  S.sorted = asc;
  S.range = (n, f) => Array.from({ length: n }, (_, i) => (f ? f(i) : i));
  S.linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
  S.sum = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i]; return s; };
  S.mean = (x) => S.sum(x) / x.length;
  S.max = (x) => x.reduce((m, v) => (v > m ? v : m), -Infinity);
  S.min = (x) => x.reduce((m, v) => (v < m ? v : m), Infinity);
  /** 분위수(선형 보간: NumPy 기본값과 같다). p는 0~1. 꼬리 지연 p99는 quantile(x, 0.99) */
  S.quantile = function (x, p) { const s = asc(x), h = (s.length - 1) * p, i = Math.floor(h); return i + 1 < s.length ? s[i] + (h - i) * (s[i + 1] - s[i]) : s[s.length - 1]; };
  S.median = (x) => S.quantile(x, 0.5);
  /** 히스토그램: 구간 [x0, x1) (마지막 구간만 오른쪽 끝 포함). 반환 [{x0, x1, n, density}] */
  S.histogram = function (x, opts = {}) {
    let lo = opts.min == null ? S.min(x) : opts.min, hi = opts.max == null ? S.max(x) : opts.max;
    if (lo === hi) { lo -= 0.5; hi += 0.5; }
    const k = opts.bins || Math.max(1, Math.ceil(Math.log2(x.length) + 1)), w = (hi - lo) / k;
    const out = S.range(k, (i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, n: 0, density: 0 }));
    x.forEach((v) => { if (v < lo || v > hi) return; out[Math.min(k - 1, Math.floor((v - lo) / w))].n++; });
    out.forEach((b) => { b.density = b.n / (x.length * w); });
    return out;
  };

  /* ------------------------------------------------------------ 표기 */
  /** 바이트 수 → 이진 단위: OS.bytes(4096) → "4 KiB", OS.bytes(1536, 1) → "1.5 KiB" */
  S.bytes = function (n, digits = 0) {
    if (!isFinite(n)) return "—";
    const u = ["B", "KiB", "MiB", "GiB", "TiB", "PiB"]; let i = 0, v = n;
    while (Math.abs(v) >= 1024 && i < u.length - 1) { v /= 1024; i++; }
    return (i === 0 ? String(Math.round(v)) : Number(v.toFixed(digits)).toLocaleString("en-US")) + " " + u[i];
  };
  /** 초 → 읽기 쉬운 시간: OS.dur(0.0000034) → "3.4 µs", OS.dur(0.25) → "250 ms" */
  S.dur = function (sec, digits = 3) {
    if (!isFinite(sec)) return "—";
    const a = Math.abs(sec), f = (v, u) => Number(v.toPrecision(digits)).toLocaleString("en-US") + " " + u;
    if (a === 0) return "0";
    if (a < 1e-6) return f(sec * 1e9, "ns");
    if (a < 1e-3) return f(sec * 1e6, "µs");
    if (a < 1) return f(sec * 1e3, "ms");
    return f(sec, "s");
  };
  /** 16진수: OS.hex(48879, 4) → "0xBEEF". digits만큼 0으로 채운다 */
  S.hex = (n, digits = 0) => "0x" + Math.floor(n).toString(16).toUpperCase().padStart(digits, "0");
  /** 2진수: OS.bin(5, 8) → "00000101", group=4 → "0000 0101" */
  S.bin = function (n, bits, group = 0) {
    const s = Math.floor(n).toString(2).padStart(bits || 1, "0");
    return group ? s.replace(new RegExp(`(?=(?:.{${group}})+$)`, "g"), " ").trim() : s;
  };
  /** 가상 주소를 페이지 번호와 오프셋으로: OS.split(0x12345, 12) → {page: 0x12, offset: 0x345} */
  S.split = (addr, offsetBits) => ({ page: Math.floor(addr / 2 ** offsetBits), offset: addr % 2 ** offsetBits });

  /* ------------------------------------------------------------ 공식 */
  /** 다중 프로그래밍의 CPU 이용률: 각 프로세스가 독립적으로 I/O를 기다리는 비율이 p일 때 1 − pⁿ */
  S.multiprog = (p, n) => 1 - Math.pow(p, n);
  /** 암달의 법칙: 병렬화할 수 있는 비율 p, 코어 n개일 때 속도 향상 */
  S.amdahl = (p, n) => 1 / (1 - p + p / n);
  /** 구스타프슨의 법칙: 코어 수에 맞춰 문제를 키울 때의 속도 향상 */
  S.gustafson = (p, n) => 1 - p + p * n;
  /**
   * M/M/1 대기열: 도착률 lambda, 서비스율 mu(같은 시간 단위).
   * 반환 {rho 이용률, L 시스템 안의 평균 개수, Lq 대기열의 평균 개수, W 평균 체류 시간, Wq 평균 대기 시간}. rho ≥ 1이면 Infinity.
   */
  S.mm1 = function (lambda, mu) {
    const rho = lambda / mu;
    if (rho >= 1) return { rho, L: Infinity, Lq: Infinity, W: Infinity, Wq: Infinity };
    return { rho, L: rho / (1 - rho), Lq: (rho * rho) / (1 - rho), W: 1 / (mu - lambda), Wq: rho / (mu - lambda) };
  };
  /** M/M/1의 체류 시간 분위수: 체류 시간은 평균 1/(mu − lambda)인 지수분포다 */
  S.mm1Quantile = (lambda, mu, p) => (lambda >= mu ? Infinity : -Math.log(1 - p) / (mu - lambda));
  /**
   * 실효 메모리 접근 시간. hit: TLB 적중률, mem: 메모리 접근 한 번(ns), levels: 페이지 테이블 단계 수, tlb: TLB 조회 시간(ns, 기본 0)
   * 적중: tlb + mem, 실패: tlb + levels × mem(페이지 테이블 걷기) + mem
   */
  S.eat = (hit, mem, levels = 1, tlb = 0) => hit * (tlb + mem) + (1 - hit) * (tlb + (levels + 1) * mem);
  /** 페이지 폴트가 있을 때의 실효 접근 시간: 폴트 비율 p, 메모리 접근 mem, 폴트 처리 fault(같은 단위) */
  S.faultEat = (p, mem, fault) => (1 - p) * mem + p * fault;

  /* ------------------------------------------------------------ CPU 스케줄링 */
  /**
   * 단일 CPU 스케줄링 시뮬레이션.
   *   OS.schedule([{id:"A", arrive:0, burst:24, prio:1}, …], "rr", {quantum:4, switchCost:0})
   * 정책: "fcfs" 선착순 · "sjf" 최단 작업 우선(비선점) · "srtf" 최단 잔여 시간 우선(선점)
   *       "rr" 라운드 로빈 · "prio" 우선순위(비선점) · "pprio" 우선순위(선점). prio는 작을수록 먼저.
   * 규칙: 동점이면 먼저 도착한 작업, 그다음 입력 순서. 라운드 로빈에서 타임 슬라이스가 끝나는 순간 도착한 작업은
   *       선점된 작업보다 대기열 앞에 선다. 선점형 정책에서 잔여 시간(우선순위)이 같으면 실행 중인 작업이 계속 달린다.
   *       문맥 교환 비용 switchCost는 실행하던 작업과 다른 작업을 올릴 때마다 든다(CPU가 쉬다가 올릴 때는 들지 않는다).
   * 반환 { timeline:[{id, start, end}] (id: 작업 id, null = 쉼, "cs" = 문맥 교환), jobs:[{id, arrive, burst, first, finish,
   *        turnaround, wait, response}], avg:{turnaround, wait, response}, switches, end, util }
   */
  S.schedule = function (input, policy = "fcfs", o = {}) {
    const q = o.quantum == null ? 4 : o.quantum, cs = o.switchCost || 0;
    const J = input.map((j, i) => ({ id: j.id == null ? String.fromCharCode(65 + i) : j.id, i, arrive: +j.arrive || 0, burst: +j.burst, prio: j.prio == null ? 0 : +j.prio, rem: +j.burst, first: null, finish: null, cur: false }));
    const byArr = J.slice().sort((a, b) => a.arrive - b.arrive || a.i - b.i);
    const ready = [], tl = [];
    let t = byArr.length ? Math.min(0, byArr[0].arrive) : 0, k = 0, done = 0, last = null, switches = 0;
    const admit = (upto) => { while (k < byArr.length && byArr[k].arrive <= upto + EPS) ready.push(byArr[k++]); };
    const put = (id, s, e) => { if (e - s <= EPS) return; const L = tl[tl.length - 1]; if (L && L.id === id && Math.abs(L.end - s) < EPS) L.end = e; else tl.push({ id, start: s, end: e }); };
    const key = { sjf: "rem", srtf: "rem", prio: "prio", pprio: "prio" }[policy];
    const preempt = policy === "srtf" || policy === "pprio";
    if (!key && policy !== "fcfs" && policy !== "rr") throw new Error("unknown policy " + policy);
    while (done < J.length) {
      admit(t);
      if (!ready.length) { const nt = byArr[k].arrive; put(null, t, nt); t = nt; last = null; continue; }
      let pick = 0;
      if (key) for (let i = 1; i < ready.length; i++) {
        const a = ready[i], b = ready[pick];
        if (a[key] < b[key] - EPS || (Math.abs(a[key] - b[key]) <= EPS && ((a.cur && !b.cur) || (a.cur === b.cur && (a.arrive < b.arrive - EPS || (Math.abs(a.arrive - b.arrive) <= EPS && a.i < b.i)))))) pick = i;
      }
      const job = ready.splice(pick, 1)[0];
      J.forEach((j) => { j.cur = false; });
      if (last && last !== job) { switches++; if (cs > 0) { put("cs", t, t + cs); t += cs; admit(t); } }
      if (job.first == null) job.first = t;
      let run = job.rem;
      if (policy === "rr") run = Math.min(q, job.rem);
      if (preempt && k < byArr.length && byArr[k].arrive < t + run - EPS) run = Math.max(0, byArr[k].arrive - t);
      put(job.id, t, t + run); t += run; job.rem -= run;
      if (job.rem <= EPS) { job.rem = 0; job.finish = t; done++; }
      else { admit(t); job.cur = true; ready.push(job); }
      last = job;
    }
    const jobs = J.map((j) => ({ id: j.id, arrive: j.arrive, burst: j.burst, prio: j.prio, first: j.first, finish: j.finish, turnaround: j.finish - j.arrive, wait: j.finish - j.arrive - j.burst, response: j.first - j.arrive }));
    const avg = (f) => (jobs.length ? S.mean(jobs.map((j) => j[f])) : 0);
    const start = byArr.length ? byArr[0].arrive : 0, busy = S.sum(J.map((j) => j.burst));
    return { timeline: tl, jobs, avg: { turnaround: avg("turnaround"), wait: avg("wait"), response: avg("response") }, switches, end: t, util: t > start ? busy / (t - start) : 0 };
  };

  /* ------------------------------------------------------------ 페이지 교체 */
  /**
   * 페이지 교체 시뮬레이션. refs: 참조하는 페이지 번호 배열, n: 프레임 수
   * 정책: "fifo" · "lru" · "opt"(앞으로 가장 늦게 쓸 페이지) · "clock"(참조 비트와 시곗바늘) · "random"(o.seed)
   * 프레임은 칸 번호가 고정된 표처럼 다룬다. 빈 칸이 있으면 앞 칸부터 채운다. OPT의 동점은 먼저 들어온 페이지를 내보낸다.
   * clock: 적재·적중하면 참조 비트를 1로. 교체할 때 바늘이 가리키는 칸의 비트가 1이면 0으로 바꾸고 다음 칸으로, 0이면 그 칸을 교체하고 바늘을 한 칸 넘긴다.
   * 반환 { faults, hits, steps:[{ref, hit, victim(내보낸 페이지 또는 null), slot, frames:[칸별 페이지 또는 null], bits?, hand?}] }
   */
  S.pageReplace = function (refs, n, policy = "fifo", o = {}) {
    const frames = new Array(n).fill(null), loaded = new Array(n).fill(-1), used = new Array(n).fill(-1), bits = new Array(n).fill(0);
    const r = policy === "random" ? S.rng(o.seed == null ? 1 : o.seed) : null;
    let hand = 0, faults = 0;
    const steps = [];
    refs.forEach((p, t) => {
      let slot = frames.indexOf(p), victim = null;
      const hit = slot >= 0;
      if (hit) { used[slot] = t; bits[slot] = 1; }
      else {
        faults++;
        slot = frames.indexOf(null);
        if (slot < 0) {
          if (policy === "fifo") slot = loaded.indexOf(S.min(loaded));
          else if (policy === "lru") slot = used.indexOf(S.min(used));
          else if (policy === "opt") {
            let best = -1, far = -1;
            for (let s = 0; s < n; s++) {
              let nx = refs.indexOf(frames[s], t + 1); if (nx < 0) nx = Infinity;
              if (nx > far || (nx === far && loaded[s] < loaded[best])) { far = nx; best = s; }
            }
            slot = best;
          } else if (policy === "clock") {
            while (bits[hand]) { bits[hand] = 0; hand = (hand + 1) % n; }
            slot = hand; hand = (hand + 1) % n;
          } else if (policy === "random") slot = r.int(n);
          else throw new Error("unknown policy " + policy);
          victim = frames[slot];
        }
        frames[slot] = p; loaded[slot] = t; used[slot] = t; bits[slot] = 1;
      }
      const st = { ref: p, hit, victim, slot, frames: frames.slice() };
      if (policy === "clock") { st.bits = bits.slice(); st.hand = hand; }
      steps.push(st);
    });
    return { faults, hits: refs.length - faults, steps };
  };
  /** 프레임 수 1..maxFrames에 대한 페이지 폴트 수 배열(인덱스 0 = 프레임 1개) */
  S.faultCurve = (refs, maxFrames, policy = "fifo", o = {}) => S.range(maxFrames, (i) => S.pageReplace(refs, i + 1, policy, o).faults);

  /* ------------------------------------------------------------ 디스크 스케줄링 */
  /**
   * 디스크 헤드 스케줄링. reqs: 실린더 번호 배열, head: 시작 위치
   * 정책: "fcfs" · "sstf"(가장 가까운 것, 동점이면 작은 번호) · "scan"(엘리베이터: 끝까지 갔다가 돌아옴)
   *       "cscan"(한 방향으로만 처리, 끝에서 반대쪽 끝으로 돌아감) · "look" · "clook"(끝 대신 마지막 요청까지만)
   * o: { min:0, max:199, dir:"up" | "down", countReturn:true }. countReturn=false면 C-SCAN·C-LOOK의 되돌아가는 이동을 거리에서 뺀다.
   * scan은 반대쪽에 남은 요청이 있을 때만 끝까지 간다.
   * 반환 { order:[처리 순서], path:[헤드가 지나간 위치(끝 포함)], distance }
   */
  S.diskSchedule = function (reqs, head, policy = "fcfs", o = {}) {
    const min = o.min == null ? 0 : o.min, max = o.max == null ? 199 : o.max, up = (o.dir || "up") === "up", countReturn = o.countReturn !== false;
    let order = [], path = [head], ret = 0;
    const lo = asc(reqs.filter((c) => c < head)), hi = asc(reqs.filter((c) => c >= head));
    if (policy === "fcfs") order = reqs.slice();
    else if (policy === "sstf") {
      const left = reqs.slice(); let pos = head;
      while (left.length) { let b = 0; for (let i = 1; i < left.length; i++) { const d = Math.abs(left[i] - pos), db = Math.abs(left[b] - pos); if (d < db || (d === db && left[i] < left[b])) b = i; } pos = left.splice(b, 1)[0]; order.push(pos); }
    } else if (policy === "scan" || policy === "look") {
      const first = up ? hi : lo.slice().reverse(), second = up ? lo.slice().reverse() : hi;
      order = first.concat(second);
      path = path.concat(first);
      if (second.length && policy === "scan") path.push(up ? max : min);
      path = path.concat(second);
    } else if (policy === "cscan" || policy === "clook") {
      const first = up ? hi : lo.slice().reverse(), second = up ? lo : hi.slice().reverse();
      order = first.concat(second);
      path = path.concat(first);
      if (second.length) {
        if (policy === "cscan") { path.push(up ? max : min, up ? min : max); ret = max - min; }
        else ret = Math.abs(second[0] - (first.length ? first[first.length - 1] : head));
      }
      path = path.concat(second);
    } else throw new Error("unknown policy " + policy);
    if (policy === "fcfs" || policy === "sstf") path = [head].concat(order);
    const dedup = path.filter((v, i) => i === 0 || v !== path[i - 1]);
    let distance = 0; for (let i = 1; i < dedup.length; i++) distance += Math.abs(dedup[i] - dedup[i - 1]);
    if (!countReturn) distance -= ret;
    return { order, path: dedup, distance };
  };

  /* ------------------------------------------------------------ 메모리 할당 */
  /**
   * 가변 크기 할당 시뮬레이션(빈 공간 목록). size: 힙 크기, ops: [["a", id, 크기] | ["f", id]]
   * 정책: "first" 최초 적합 · "best" 최적 적합 · "worst" 최악 적합 · "next" 다음 적합(마지막으로 할당한 자리부터 찾는다)
   * 해제하면 이웃한 빈 블록과 합친다. 동점이면 주소가 작은 블록.
   * 반환 { blocks:[{start, size, id(null = 빈 공간)}], steps:[{op, id, ok, start, blocks}], fails, free, largest, extFrag }
   *   extFrag = 1 − 가장 큰 빈 블록 ÷ 전체 빈 공간(빈 공간이 없으면 0)
   */
  S.allocSim = function (size, ops, policy = "first") {
    let blocks = [{ start: 0, size, id: null }], rover = 0, fails = 0;
    const steps = [];
    const snap = () => blocks.map((b) => ({ start: b.start, size: b.size, id: b.id }));
    for (const op of ops) {
      let ok = true, at = null;
      if (op[0] === "a") {
        const need = op[2], cand = blocks.map((b, i) => [b, i]).filter(([b]) => b.id == null && b.size >= need);
        let ch = null;
        if (cand.length) {
          if (policy === "first") ch = cand[0];
          else if (policy === "best") ch = cand.reduce((m, c) => (c[0].size < m[0].size ? c : m));
          else if (policy === "worst") ch = cand.reduce((m, c) => (c[0].size > m[0].size ? c : m));
          else if (policy === "next") ch = cand.find(([b]) => b.start + b.size > rover) || cand[0];
          else throw new Error("unknown policy " + policy);
        }
        if (!ch) { ok = false; fails++; }
        else {
          const [b, i] = ch; at = b.start;
          const parts = [{ start: b.start, size: need, id: op[1] }];
          if (b.size > need) parts.push({ start: b.start + need, size: b.size - need, id: null });
          blocks.splice(i, 1, ...parts);
          rover = b.start + need;
        }
      } else {
        const i = blocks.findIndex((b) => b.id === op[1]);
        if (i < 0) ok = false;
        else {
          at = blocks[i].start; blocks[i].id = null;
          const merged = [];
          blocks.forEach((b) => { const L = merged[merged.length - 1]; if (L && L.id == null && b.id == null) L.size += b.size; else merged.push({ ...b }); });
          blocks = merged;
        }
      }
      steps.push({ op: op[0], id: op[1], ok, start: at, blocks: snap() });
    }
    const frees = blocks.filter((b) => b.id == null).map((b) => b.size), free = S.sum(frees), largest = frees.length ? S.max(frees) : 0;
    return { blocks: snap(), steps, fails, free, largest, extFrag: free ? 1 - largest / free : 0 };
  };

  return S;
});
