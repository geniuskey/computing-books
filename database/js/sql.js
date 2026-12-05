/* ==========================================================================
   DatabaseBook SQL 엔진과 예제 데이터 — js/db.js가 만든 전역 DB에 붙는다.
   Node에서는 scripts/lib/db.cjs가 new Function("DB", src)(DB)로 불러온다.
   Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.

   ── API ───────────────────────────────────────────────────────────────────
   DB.sql(text, db, {trace, maxRows, params}) → 결과(던지지 않는다)
       성공 {ok:true, columns, types, rows, rowCount, message?, stats, stages?, plan}
       실패 {ok:false, error:"한국어 메시지", pos:글자 위치, results?}
       ;로 나눈 여러 문장은 차례로 실행하고 마지막 결과에 results(문장별 결과 배열)를 붙인다.
       stats = {rowsScanned: 기본 테이블에서 읽은 행 수,
                joinPairs: 조인이 실제로 비교한 (왼쪽, 오른쪽) 쌍의 수(등호 조인은 해시로 찾으므로 같은 키 버킷의 쌍만 센다),
                nlPairs: 같은 조인을 단순 중첩 루프로 했다면 비교했을 쌍의 수(|L|×|R|의 합),
                subqueryEvals: 서브쿼리를 실행한 횟수(상관 서브쿼리는 바깥 행마다, 상관 없는 것은 한 번),
                recursion: 마지막 재귀 CTE의 단계별 새 행 수 [비재귀 항, 1단계, 2단계, …]}
       trace:true이면 SELECT 한 블록의 논리적 처리 단계를 stages로 돌려준다:
         [{step:"FROM"|"WHERE"|"GROUP BY"|"HAVING"|"SELECT"|"DISTINCT"|"ORDER BY"|"LIMIT", columns, rows, rowCount, note, skipped?}]
         GROUP BY 단계에는 groups:[{key, count}], groupOf:[행마다 그룹 번호], keyColumns가 더 있다(rows는 그룹 순서로 모은 WHERE 결과).
         trace일 때는 WHERE 조건을 조인 아래로 내려 보내지 않는다(FROM 단계가 진짜 카티션 곱·조인 결과가 되게).
       maxRows: 돌려줄 행 수 상한(rowCount는 진짜 행 수). params: $1, $2…에 넣을 값 배열.
   DB.explain(text, db) → 논리 계획 트리 {op, detail, children, estRows, actualRows, loops}
       op: Seq Scan · Index Scan · Subquery Scan · CTE Scan · Function Scan · Values · Result · Filter · Join · Aggregate · Window ·
           Project · Distinct · Sort · Limit · SetOp · Recursive Union · With · CTE · SubPlan
       질의를 실제로 실행해 actualRows(모든 실행의 합)와 loops(실행 횟수)를 채운다. estRows는 교과서식 추정
       (등호 1/고유값 수, 범위는 최솟값~최댓값 균등 분포, AND는 독립 가정, 등호 조인 |L|·|R|/max(고유값 수)).
       Index Scan은 이름표일 뿐이다: CREATE INDEX(또는 기본 키·UNIQUE)의 첫 열에 등호·범위 조건이 걸린 스캔에 붙이고,
       실제 실행과 rowsScanned는 전체 스캔과 같다. EXPLAIN [ANALYZE] SELECT …는 같은 트리를 글자로 돌려준다.
   DB.planText(plan) → EXPLAIN 꼴 여러 줄 문자열
   DB.createDB() → 빈 db {tables:{}, views:{}, indexes:[]}      DB.cloneDB(db) → 깊은 복사(시뮬레이터 초기화용)
   DB.ddl(db, table) → CREATE TABLE 문
   DB.sample(name = "mini", opts) → 새 db.  "mini" 책다락 미니, "bank" 계좌, "big" 생성한 큰 책다락({seed, members, books, orders})
   DB.sampleInfo → {표 이름: {desc, columns: {열: 한국어 뜻}}}
   DB.sampleCases → "mini"에 일부러 넣은 교육용 사례의 id(NULL 이메일, 주문 없는 회원, 가격 동점, 관리자 사슬 …)
   DB.renderResult(result, {maxRows = 50, highlight: Set(행 번호), nullText = "NULL"}) → HTML 문자열
   DB.sameResult(mine, answer, {ordered}) → {ok, reason}  열 이름은 무시하고 열 수·행 다중 집합(ordered면 순서까지)을 비교
   DB.ra … 관계 대수(아래 ‘관계 대수’ 절의 주석)
   DB.sqlValueText(v) → SQL 리터럴 꼴 글자, DB.sqlParse(text) → 파스 트리(디버깅용)

   ── db 객체 ───────────────────────────────────────────────────────────────
   {tables: {name: {name, columns: [{name, type, notNull, pk, unique, check?, default?}], rows: [[…]], pk: [열],
                    fks: [{name, cols, refTable, refCols, onDelete: "restrict"|"cascade"|"set null"|"no action"}],
                    uniques: [[열…]], checks: [{name, expr: "식 글자", col?}]}},
    views: {name: {name, sql, cols?}}, indexes: [{name, table, cols, unique}]}
   값: 수(INTEGER·NUMERIC·REAL), 문자열(TEXT·VARCHAR, DATE는 'YYYY-MM-DD' 글자), true/false, NULL은 null.
   엔진은 행 배열을 제자리에서 고치지 않고 늘 새 배열로 바꿔 끼운다.

   ── 지원하는 SQL(PostgreSQL 의미) ─────────────────────────────────────────
   SELECT [DISTINCT] … FROM … WHERE … GROUP BY …(ROLLUP·CUBE·GROUPING SETS, GROUPING()) HAVING … WINDOW …
     ORDER BY … [ASC|DESC] [NULLS FIRST|LAST] LIMIT n OFFSET m · FETCH FIRST n ROWS ONLY
   FROM: 테이블·뷰·CTE·파생 테이블 (SELECT …) AS x(a, b) · (VALUES …) AS v(a, b) · generate_series(a, b[, step])
     쉼표, [INNER] JOIN … ON/USING, NATURAL JOIN, LEFT/RIGHT/FULL [OUTER] JOIN, CROSS JOIN
   식: 산술(정수끼리 나누면 0 쪽으로 버림), ||, 비교, AND/OR/NOT(3값 논리), IS [NOT] NULL/TRUE/FALSE/UNKNOWN,
     IS [NOT] DISTINCT FROM, [NOT] IN (목록|서브쿼리), [NOT] BETWEEN, [NOT] LIKE/ILIKE, [NOT] EXISTS, = ANY/ALL (서브쿼리),
     스칼라·상관 서브쿼리, CASE, CAST(x AS t)와 x::t, DATE 'YYYY-MM-DD', 날짜 ± 정수(일), 날짜 − 날짜(일 수)
   함수: COALESCE NULLIF GREATEST LEAST UPPER LOWER LENGTH SUBSTR/SUBSTRING TRIM LTRIM RTRIM REPLACE CONCAT LEFT RIGHT
     POSITION STRPOS ROUND TRUNC ABS FLOOR CEIL MOD POWER SQRT SIGN EXTRACT(YEAR|MONTH|DAY|DOW|QUARTER FROM d) DATE_PART
     DATE_TRUNC('year'|'month'|'day', d) TO_CHAR(d, 'YYYY-MM-DD' 꼴) MAKE_DATE
   집계: COUNT(*) COUNT([DISTINCT] x) SUM AVG MIN MAX STRING_AGG BOOL_AND BOOL_OR, FILTER (WHERE …)
   윈도: ROW_NUMBER RANK DENSE_RANK PERCENT_RANK CUME_DIST NTILE LAG LEAD FIRST_VALUE LAST_VALUE NTH_VALUE와 집계 OVER (…)
     PARTITION BY, ORDER BY, ROWS/RANGE BETWEEN …(RANGE의 n PRECEDING/FOLLOWING은 수 정렬 키 하나일 때만),
     ORDER BY가 있으면 기본 프레임은 RANGE BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW(동점 행까지 포함)
   집합: UNION [ALL], INTERSECT [ALL], EXCEPT [ALL] (INTERSECT가 먼저 묶인다), WITH [RECURSIVE] (재귀는 1000단계 상한)
   INSERT INTO t [(열)] VALUES …|SELECT … [RETURNING], UPDATE t SET … [WHERE] [RETURNING], DELETE FROM t [WHERE] [RETURNING]
   CREATE TABLE [IF NOT EXISTS] (열 제약 PRIMARY KEY·NOT NULL·UNIQUE·REFERENCES·CHECK·DEFAULT, 표 제약) · CREATE TABLE t AS SELECT
   CREATE [OR REPLACE] VIEW, CREATE [UNIQUE] INDEX, DROP TABLE|VIEW|INDEX [IF EXISTS] [CASCADE],
   ALTER TABLE t ADD [COLUMN] … | DROP [COLUMN] c | ADD [CONSTRAINT n] 표 제약, BEGIN/COMMIT/ROLLBACK, EXPLAIN [ANALYZE]
   제약 위반·오류는 그 문장 전체를 없던 일로 한다(문장 원자성). 트랜잭션 안에서 오류가 나면 PostgreSQL처럼 ROLLBACK 전까지 막힌다.
   지원하지 않는 것: DISTINCT ON, LATERAL, 행 값 비교 (a, b) IN …, INTERVAL, 시각 함수(NOW, CURRENT_DATE), ON CONFLICT,
     UPDATE … FROM, ON UPDATE CASCADE(받아 적기만 하고 RESTRICT처럼 동작), SAVEPOINT, 동시 세션(단일 세션 모형).
     NUMERIC은 JS 배정밀도 수다(0.1 + 0.2 같은 소수 오차가 있을 수 있다). 문자열 비교는 코드 단위 순서(C 정렬)다.
   ========================================================================== */
(function (DB) {
  "use strict";

  /* ------------------------------------------------------------ 오류와 글자 도우미 */
  function SqlError(message, pos) { this.message = message; this.pos = pos == null ? -1 : pos; }
  const fail = (msg, pos) => { throw new SqlError(msg, pos); };
  const MAX_ROWS = 2000000;     // 중간 결과 상한(브라우저가 멈추지 않게)
  const REC_CAP = 1000;         // 재귀 CTE 단계 상한

  // 받침에 맞는 조사(이/가, 을/를, 은/는, 과/와). 영어 낱말은 SQL 키워드의 한국어 읽기로 어림한다.
  const JOSA_YES = new Set(["from", "on", "in", "join", "group", "column", "table", "null", "not", "limit", "offset", "select", "union", "all", "set", "then", "when", "having", "from", "insert", "count", "sum", "min", "num", "int", "integer", "boolean", "bool", "between", "like", "ilike", "exists", "is", "with", "recursive", "partition", "begin", "commit", "rollback", "distinct", "except", "intersect", "check", "unique", "references", "foreign", "primary", "default", "window", "over", "cast", "extract"]);
  const JOSA_NO = new Set(["by", "where", "order", "as", "and", "or", "values", "into", "update", "delete", "create", "drop", "key", "case", "else", "end", "asc", "desc", "nulls", "rows", "range", "text", "date", "max", "avg", "using", "natural", "outer", "inner", "left", "right", "full", "cross", "index", "view", "alter", "true", "false"]);
  function hasBatchim(word) {
    const s = String(word).replace(/[\s'"()[\].,;:*]+$/g, "");
    if (!s) return false;
    const ch = s.charAt(s.length - 1), code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    if (/[0-9]/.test(ch)) return "013678".includes(ch);
    const w = s.toLowerCase().replace(/^.*[^a-z_]/, "");
    if (JOSA_YES.has(w)) return true;
    if (JOSA_NO.has(w)) return false;
    if (w.length === 1) return "lmnr".includes(w);   // 글자 하나는 이름으로 읽는다(엘·엠·엔·알만 받침)
    return /(?:[lmn]|ng|ck|[bkp])$/.test(w) || /[lmn]e$/.test(w);
  }
  function josa(word, pair) { const [a, b] = pair.split("/"); return word + (hasBatchim(word) ? a : b); }
  function lineCol(src, pos) {
    let line = 1, col = 1;
    for (let i = 0; i < pos && i < src.length; i++) { if (src[i] === "\n") { line++; col = 1; } else col++; }
    return line + "행 " + col + "열";
  }
  // 편집 거리(이웃한 두 글자 맞바꿈도 한 번으로 센다)
  function levenshtein(a, b) {
    const m = a.length, n = b.length, d = [];
    for (let i = 0; i <= m; i++) { d.push(new Array(n + 1).fill(0)); d[i][0] = i; }
    for (let j = 0; j <= n; j++) d[0][j] = j;
    for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[m][n];
  }
  function suggest(name, cands) {
    let best = null, bd = Infinity;
    for (const c of cands) { const d = levenshtein(name, c); if (d < bd) { bd = d; best = c; } }
    return best != null && bd <= Math.max(1, Math.min(3, Math.floor(name.length / 3))) && best !== name ? best : null;
  }
  const hint = (name, cands) => { const s = suggest(name, cands); return s ? ` 혹시 "${s}"${hasBatchim(s) ? "을" : "를"} 쓰려던 것인가?` : ""; };

  /* ------------------------------------------------------------ 값 */
  // 내부 자료형: int · num · text · date · bool · unknown(따옴표 리터럴: 상대에 맞춰 바뀐다) · null · any
  const TYPE_NAMES = { int: "integer", num: "numeric", text: "text", date: "date", bool: "boolean", unknown: "text", null: "unknown", any: "unknown" };
  function typeClass(sqlType) {
    const t = String(sqlType || "").toLowerCase().replace(/\(.*$/, "").trim();
    if (/^(int|integer|int4|int8|int2|bigint|smallint|serial|bigserial)$/.test(t)) return "int";
    if (/^(numeric|decimal|real|float|float4|float8|double precision|double)$/.test(t)) return "num";
    if (/^(text|varchar|character varying|char|character|string)$/.test(t)) return "text";
    if (/^(date|timestamp|timestamptz|timestamp without time zone)$/.test(t)) return "date";
    if (/^(bool|boolean)$/.test(t)) return "bool";
    return null;
  }
  const isNumT = (t) => t === "int" || t === "num";
  function valType(v) { return v === null ? "null" : typeof v === "number" ? (Number.isInteger(v) ? "int" : "num") : typeof v === "boolean" ? "bool" : "text"; }
  function keyPart(v) {
    if (v === null || v === undefined) return "\u0000";
    if (typeof v === "number") return "n" + (v === 0 ? 0 : v);
    if (typeof v === "boolean") return v ? "bt" : "bf";
    return "s" + v;
  }
  function rowKey(row) { let s = ""; for (let i = 0; i < row.length; i++) s += keyPart(row[i]) + "\u0001"; return s; }
  // 두 비 NULL 값 비교(-1, 0, 1). 수와 수, 글자와 글자(날짜는 글자 비교), 수와 수 꼴 글자는 수로.
  function cmpVals(a, b) {
    const ta = typeof a, tb = typeof b;
    if (ta === tb) return a < b ? -1 : a > b ? 1 : 0;
    if (ta === "number" && tb === "string" && b.trim() !== "" && !isNaN(+b)) return cmpVals(a, +b);
    if (tb === "number" && ta === "string" && a.trim() !== "" && !isNaN(+a)) return cmpVals(+a, b);
    const sa = String(a), sb = String(b);
    return sa < sb ? -1 : sa > sb ? 1 : 0;
  }
  function sortCmp(a, b, desc, nullsFirst) {
    if (a === null || b === null) {
      if (a === b) return 0;
      const nf = nullsFirst == null ? desc : nullsFirst;  // PostgreSQL: NULL은 가장 큰 값으로 본다
      return (a === null) === nf ? -1 : 1;
    }
    const c = cmpVals(a, b);
    return desc ? -c : c;
  }
  function sqlValueText(v) {
    if (v === null || v === undefined) return "NULL";
    if (typeof v === "number") return fmtNum(v);
    if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
    return "'" + String(v).replace(/'/g, "''") + "'";
  }
  function fmtNum(v) {
    if (!Number.isFinite(v)) return String(v);
    if (Number.isInteger(v)) return String(v);
    const s = String(+v.toFixed(10));
    return s;
  }
  const rowText = (row, max = 6) => "(" + row.slice(0, max).map(sqlValueText).join(", ") + (row.length > max ? ", …" : "") + ")";

  /* ------------------------------------------------------------ 날짜 */
  const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/;
  function dateDays(s) { const m = DATE_RE.exec(s); if (!m) return null; return Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000; }
  function daysDate(d) { const t = new Date(d * 86400000); return t.toISOString().slice(0, 10); }
  function checkDate(s, pos) {
    const m = DATE_RE.exec(String(s).trim());
    if (!m) fail(`날짜 형식이 아니다: '${s}' (YYYY-MM-DD로 쓴다)`, pos);
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) fail(`없는 날짜다: '${s}'`, pos);
    return String(s).trim();
  }

  /* ------------------------------------------------------------ 토큰 */
  const KEYWORDS = new Set(("select from where group by having order limit offset union intersect except all distinct as on join inner left right full outer cross natural " +
    "using and or not null is in between like ilike exists case when then else end with recursive values insert into update set delete create table drop " +
    "primary foreign references unique check default constraint asc desc nulls fetch window over partition true false cast any some returning lateral only").split(" "));
  const OP2 = ["<=", ">=", "<>", "!=", "::", "||"];
  const OP1 = "=<>+-*/%(),.;[]";
  const UNI = { "≤": "<=", "≥": ">=", "≠": "<>", "−": "−", "×": "×", "÷": "÷", "∪": "∪", "∩": "∩", "⋈": "⋈", "⋉": "⋉", "⋊": "⋊", "▷": "▷", "⟕": "⟕", "⟖": "⟖", "⟗": "⟗" };
  const UNI_KW = { "∧": "and", "∨": "or", "¬": "not" };
  function tokenize(src, ra) {
    const toks = [], n = src.length; let i = 0;
    while (i < n) {
      const c = src[i];
      if (c === " " || c === "\t" || c === "\n" || c === "\r" || c === " " || c === "　") { i++; continue; }
      if (c === "-" && src[i + 1] === "-") { while (i < n && src[i] !== "\n") i++; continue; }
      if (c === "/" && src[i + 1] === "*") { const j = src.indexOf("*/", i + 2); if (j < 0) fail("주석 /*가 닫히지 않았다", i); i = j + 2; continue; }
      const st = i;
      if ((c >= "0" && c <= "9") || (c === "." && src[i + 1] >= "0" && src[i + 1] <= "9")) {
        while (i < n && src[i] >= "0" && src[i] <= "9") i++;
        let isInt = true;
        if (src[i] === "." && src[i + 1] !== ".") { isInt = false; i++; while (i < n && src[i] >= "0" && src[i] <= "9") i++; }
        if ((src[i] === "e" || src[i] === "E") && /[0-9]/.test(src[i + 1] === "+" || src[i + 1] === "-" ? src[i + 2] || "" : src[i + 1] || "")) {
          isInt = false; i += 2; while (i < n && src[i] >= "0" && src[i] <= "9") i++;
        }
        toks.push({ t: "num", v: Number(src.slice(st, i)), int: isInt, pos: st, end: i });
        continue;
      }
      if (c === "'") {
        let s = ""; i++;
        for (;;) {
          if (i >= n) fail("작은따옴표 문자열이 닫히지 않았다", st);
          if (src[i] === "'") { if (src[i + 1] === "'") { s += "'"; i += 2; continue; } i++; break; }
          s += src[i++];
        }
        toks.push({ t: "str", v: s, pos: st, end: i });
        continue;
      }
      if (c === '"') {
        let s = ""; i++;
        for (;;) {
          if (i >= n) fail("큰따옴표 이름이 닫히지 않았다", st);
          if (src[i] === '"') { if (src[i + 1] === '"') { s += '"'; i += 2; continue; } i++; break; }
          s += src[i++];
        }
        if (!s) fail("빈 이름 \"\"은 쓸 수 없다", st);
        toks.push({ t: "id", v: s, raw: '"' + s + '"', q: true, pos: st, end: i });
        continue;
      }
      if (c === "$" && /[0-9]/.test(src[i + 1] || "")) {
        i++; while (i < n && /[0-9]/.test(src[i])) i++;
        toks.push({ t: "param", v: +src.slice(st + 1, i), pos: st, end: i });
        continue;
      }
      if (ra && (c === "σ" || c === "π" || c === "ρ")) { toks.push({ t: "op", v: c, pos: st, end: ++i }); continue; }
      if (/[\p{L}_]/u.test(c)) {
        i++;
        while (i < n && /[\p{L}\p{N}_$]/u.test(src[i]) && !(ra && "σπρ".includes(src[i]))) i++;
        const raw = src.slice(st, i);
        toks.push({ t: "id", v: raw.toLowerCase(), raw, pos: st, end: i });
        continue;
      }
      const two = src.substr(i, 2);
      if (OP2.includes(two)) { toks.push({ t: "op", v: two === "!=" ? "<>" : two, pos: st, end: i + 2 }); i += 2; continue; }
      if (OP1.includes(c)) { toks.push({ t: "op", v: c, pos: st, end: ++i }); continue; }
      if (UNI[c]) { toks.push({ t: "op", v: UNI[c], pos: st, end: ++i }); continue; }
      if (UNI_KW[c]) { toks.push({ t: "id", v: UNI_KW[c], raw: c, pos: st, end: ++i }); continue; }
      fail(`알 수 없는 글자 '${c}'`, st);
    }
    toks.push({ t: "eof", v: "", pos: n, end: n });
    return toks;
  }

  /* ------------------------------------------------------------ 파서(재귀 하강) */
  function Parser(src, ra) { this.src = src; this.toks = tokenize(src, ra); this.i = 0; }
  const P = Parser.prototype;
  P.peek = function (k = 0) { return this.toks[Math.min(this.i + k, this.toks.length - 1)]; };
  P.next = function () { const t = this.toks[this.i]; if (this.i < this.toks.length - 1) this.i++; return t; };
  P.prevEnd = function () { return this.toks[Math.max(0, this.i - 1)].end; };
  P.isKw = function (w, k = 0) { const t = this.peek(k); return t.t === "id" && !t.q && t.v === w; };
  P.acceptKw = function (...ws) {
    for (let k = 0; k < ws.length; k++) if (!this.isKw(ws[k], k)) return false;
    this.i += ws.length; return true;
  };
  P.isOp = function (o, k = 0) { const t = this.peek(k); return t.t === "op" && t.v === o; };
  P.acceptOp = function (o) { if (this.isOp(o)) { this.i++; return true; } return false; };
  P.desc = function (t) {
    if (t.t === "eof") return null;
    if (t.t === "str") return "'" + t.v + "'";
    return "'" + (t.raw || String(t.v)) + "'";
  };
  P.err = function (what, t) {
    t = t || this.peek();
    const d = this.desc(t);
    fail(d ? `${josa(what, "이/가")} 필요한데 ${josa(d, "이/가")} 왔다` : `${josa(what, "이/가")} 필요한데 문장이 끝났다`, t.pos);
  };
  P.expectKw = function (w) { if (!this.acceptKw(w)) this.err(w.toUpperCase()); };
  P.expectOp = function (o) { if (!this.acceptOp(o)) this.err("'" + o + "'"); };
  P.isName = function (k = 0) { const t = this.peek(k); return t.t === "id" && (t.q || !KEYWORDS.has(t.v)); };
  P.ident = function (what = "이름") {
    const t = this.peek();
    if (t.t === "id" && (t.q || !KEYWORDS.has(t.v))) { this.i++; return t.v; }
    if (t.t === "id") fail(`${josa("'" + t.raw + "'", "은/는")} 예약어라 ${what}으로 쓸 수 없다(큰따옴표로 감싼다)`, t.pos);
    return this.err(what);
  };
  P.anyIdent = function (what = "이름") { const t = this.peek(); if (t.t === "id") { this.i++; return t.v; } return this.err(what); };

  P.statements = function () {
    const list = [];
    for (;;) {
      while (this.acceptOp(";"));
      if (this.peek().t === "eof") break;
      const pos = this.peek().pos;
      const st = this.statement();
      st.pos = pos; st.end = this.prevEnd(); st.text = this.src.slice(pos, st.end);
      list.push(st);
      if (this.peek().t !== "eof" && !this.isOp(";")) {
        const t = this.peek(), prev = this.toks[this.i - 1];
        // 'SELECT name FORM members'처럼 키워드 철자가 틀리면 별칭으로 읽힌다. 바로 앞 낱말이 키워드와 한 글자 차이면 그것을 알린다.
        const near = (tk) => tk && tk.t === "id" && !tk.q && tk.v.length >= 3 && ["from", "where", "group", "order", "having", "limit", "join", "select", "union", "offset", "values", "set"].find((k) => k !== tk.v && levenshtein(k, tk.v) <= (tk.v.length >= 4 ? 2 : 1) && k[0] === tk.v[0]);
        for (const tk of [t, t.t === "id" ? prev : null]) {
          const kw = near(tk);
          if (kw) fail(`${josa(kw.toUpperCase(), "이/가")} 필요한데 ${josa("'" + tk.raw + "'", "이/가")} 왔다`, tk.pos);
        }
        fail(`문장이 끝나야 하는데 ${josa(this.desc(t), "이/가")} 왔다`, t.pos);
      }
    }
    return list;
  };
  P.statement = function () {
    const t = this.peek();
    if (this.isKw("select") || this.isKw("with") || this.isKw("values") || this.isOp("(")) return { k: "select", q: this.query() };
    if (this.isKw("explain")) { this.next(); const analyze = this.acceptKw("analyze"); return { k: "explain", analyze, q: this.query() }; }
    if (this.isKw("insert")) return this.insertStmt();
    if (this.isKw("update")) return this.updateStmt();
    if (this.isKw("delete")) return this.deleteStmt();
    if (this.isKw("create")) return this.createStmt();
    if (this.isKw("drop")) return this.dropStmt();
    if (this.isKw("alter")) return this.alterStmt();
    if (this.acceptKw("begin") || this.acceptKw("start", "transaction")) { this.acceptKw("transaction") || this.acceptKw("work"); return { k: "begin" }; }
    if (this.acceptKw("commit") || this.acceptKw("end")) { this.acceptKw("transaction") || this.acceptKw("work"); return { k: "commit" }; }
    if (this.acceptKw("rollback") || this.acceptKw("abort")) { this.acceptKw("transaction") || this.acceptKw("work"); return { k: "rollback" }; }
    if (t.t === "id") fail(`${josa("'" + (t.raw || t.v) + "'", "은/는")} 이 엔진이 모르는 문장이다(SELECT, INSERT, UPDATE, DELETE, CREATE, DROP, ALTER, BEGIN, COMMIT, ROLLBACK, EXPLAIN)`, t.pos);
    return this.err("SQL 문장");
  };

  /* 질의: [WITH …] 본체 [ORDER BY] [LIMIT/OFFSET/FETCH] */
  P.query = function () {
    const pos = this.peek().pos;
    let w = null;
    if (this.acceptKw("with")) {
      const recursive = this.acceptKw("recursive"), ctes = [];
      do {
        const cpos = this.peek().pos, name = this.ident("CTE 이름");
        let cols = null;
        if (this.acceptOp("(")) { cols = []; do cols.push(this.ident("열 이름")); while (this.acceptOp(",")); this.expectOp(")"); }
        this.expectKw("as");
        this.acceptKw("not", "materialized") || this.acceptKw("materialized");
        this.expectOp("(");
        const q = this.query();
        this.expectOp(")");
        ctes.push({ name, cols, q, pos: cpos });
      } while (this.acceptOp(","));
      w = { recursive, ctes };
    }
    const body = this.setExpr();
    let orderBy = null, limit = null, offset = null;
    if (this.acceptKw("order")) { this.expectKw("by"); orderBy = this.orderList(); }
    for (;;) {
      if (this.acceptKw("limit")) { if (this.acceptKw("all")) limit = null; else limit = this.expr(); continue; }
      if (this.acceptKw("offset")) { offset = this.expr(); this.acceptKw("rows") || this.acceptKw("row"); continue; }
      if (this.acceptKw("fetch")) {
        if (!this.acceptKw("first")) this.expectKw("next");
        limit = this.isKw("rows") || this.isKw("row") ? { k: "lit", v: 1, t: "int" } : this.primary();
        this.acceptKw("rows") || this.expectKw("row");
        this.expectKw("only");
        continue;
      }
      break;
    }
    return { k: "query", with: w, body, orderBy, limit, offset, pos };
  };
  P.setExpr = function () {
    let l = this.setTerm();
    while (this.isKw("union") || this.isKw("except")) {
      const pos = this.peek().pos, op = this.next().v, all = this.acceptKw("all");
      if (!all) this.acceptKw("distinct");
      l = { k: "setop", op, all, l, r: this.setTerm(), pos };
    }
    return l;
  };
  P.setTerm = function () {
    let l = this.setPrimary();
    while (this.isKw("intersect")) {
      const pos = this.next().pos, all = this.acceptKw("all");
      if (!all) this.acceptKw("distinct");
      l = { k: "setop", op: "intersect", all, l, r: this.setPrimary(), pos };
    }
    return l;
  };
  P.setPrimary = function () {
    if (this.acceptOp("(")) { const q = this.query(); this.expectOp(")"); return q; }
    if (this.isKw("select")) return this.core();
    if (this.isKw("values")) return this.valuesBody(false);
    return this.err("SELECT");
  };
  P.valuesBody = function (allowDefault) {
    const pos = this.next().pos, rows = [];
    do {
      this.expectOp("(");
      const row = [];
      do {
        if (allowDefault && this.isKw("default")) { row.push({ k: "default", pos: this.next().pos }); continue; }
        row.push(this.expr());
      } while (this.acceptOp(","));
      this.expectOp(")");
      if (rows.length && row.length !== rows[0].length) fail("VALUES의 각 행은 값 개수가 같아야 한다", pos);
      rows.push(row);
    } while (this.acceptOp(","));
    return { k: "values", rows, pos };
  };
  P.core = function () {
    const pos = this.next().pos;
    let distinct = false;
    if (this.acceptKw("distinct")) {
      if (this.isKw("on")) fail("DISTINCT ON은 이 엔진이 지원하지 않는다(ROW_NUMBER() 윈도 함수로 바꿔 쓴다)", this.peek().pos);
      distinct = true;
    } else this.acceptKw("all");
    const cols = this.selectList();
    let from = null, where = null, groupBy = null, having = null, windows = null;
    if (this.acceptKw("from")) from = this.fromList();
    else if (this.isName() && this.peek().v === "form") fail(`FROM이 필요한데 ${josa(this.desc(this.peek()), "이/가")} 왔다`, this.peek().pos);
    if (this.acceptKw("where")) where = this.expr();
    if (this.acceptKw("group")) { this.expectKw("by"); groupBy = this.groupList(); }
    if (this.acceptKw("having")) having = this.expr();
    if (this.acceptKw("window")) {
      windows = {};
      do { const name = this.ident("윈도 이름"); this.expectKw("as"); windows[name] = this.windowSpec(); } while (this.acceptOp(","));
    }
    return { k: "core", distinct, cols, from, where, groupBy, having, windows, pos, end: this.prevEnd() };
  };
  P.selectList = function () {
    const items = [];
    do {
      const pos = this.peek().pos;
      if (this.acceptOp("*")) { items.push({ star: true, pos }); continue; }
      if (this.peek().t === "id" && this.isOp(".", 1) && this.isOp("*", 2)) {
        const table = this.next().v; this.next(); this.next();
        items.push({ star: true, table, pos }); continue;
      }
      if (this.isKw("from")) this.err("선택할 열");
      const e = this.expr();
      let alias = null;
      if (this.acceptKw("as")) alias = this.anyIdent("별칭");
      else if (this.isName()) alias = this.next().v;
      items.push({ e, alias, pos, text: this.src.slice(pos, this.prevEnd()) });
    } while (this.acceptOp(","));
    return items;
  };
  P.groupList = function () {
    const items = [];
    do {
      if (this.isKw("rollup") || this.isKw("cube")) {
        const kind = this.next().v; this.expectOp("(");
        const es = []; do es.push(this.expr()); while (this.acceptOp(","));
        this.expectOp(")"); items.push({ k: kind, es });
      } else if (this.acceptKw("grouping", "sets")) {
        this.expectOp("(");
        const sets = [];
        do {
          if (this.acceptOp("(")) { const s = []; if (!this.isOp(")")) do s.push(this.expr()); while (this.acceptOp(",")); this.expectOp(")"); sets.push(s); }
          else sets.push([this.expr()]);
        } while (this.acceptOp(","));
        this.expectOp(")"); items.push({ k: "sets", sets });
      } else if (this.isOp("(") && this.isOp(")", 1)) { this.next(); this.next(); items.push({ k: "sets", sets: [[]] }); }
      else items.push({ k: "expr", e: this.expr() });
    } while (this.acceptOp(","));
    return items;
  };
  P.orderList = function () {
    const items = [];
    do {
      const e = this.expr();
      let desc = false, nullsFirst = null;
      if (this.acceptKw("desc")) desc = true; else this.acceptKw("asc");
      if (this.acceptKw("nulls")) { if (this.acceptKw("first")) nullsFirst = true; else { this.expectKw("last"); nullsFirst = false; } }
      items.push({ e, desc, nullsFirst });
    } while (this.acceptOp(","));
    return items;
  };
  P.fromList = function () {
    let l = this.joinChain();
    while (this.isOp(",")) { const pos = this.next().pos; l = { k: "join", jt: "cross", comma: true, l, r: this.joinChain(), pos }; }
    return l;
  };
  P.joinChain = function () {
    let l = this.fromPrimary();
    for (;;) {
      const pos = this.peek().pos;
      if (this.acceptKw("cross", "join")) { l = { k: "join", jt: "cross", l, r: this.fromPrimary(), pos }; continue; }
      const natural = this.acceptKw("natural");
      let jt = null;
      if (this.acceptKw("join") || this.acceptKw("inner", "join")) jt = "inner";
      else for (const kind of ["left", "right", "full"]) if (this.isKw(kind)) { this.next(); this.acceptKw("outer"); this.expectKw("join"); jt = kind; break; }
      if (!jt) { if (natural) this.err("JOIN"); break; }
      const r = this.fromPrimary();
      const node = { k: "join", jt, natural, l, r, pos };
      if (!natural) {
        if (this.acceptKw("on")) node.on = this.expr();
        else if (this.acceptKw("using")) {
          this.expectOp("("); node.using = []; do node.using.push(this.ident("열 이름")); while (this.acceptOp(",")); this.expectOp(")");
        } else fail("JOIN 뒤에는 ON 조건이나 USING (열)이 필요하다(조건 없이 모든 쌍을 원하면 CROSS JOIN)", this.peek().pos);
      }
      l = node;
    }
    return l;
  };
  P.aliasClause = function (node) {
    if (this.acceptKw("as")) node.alias = this.ident("별칭");
    else if (this.isName() && !this.isKw("natural") && !(this.peek().v === "form")) node.alias = this.next().v;
    if (node.alias && this.isOp("(")) { this.next(); node.colAliases = []; do node.colAliases.push(this.ident("열 이름")); while (this.acceptOp(",")); this.expectOp(")"); }
    return node;
  };
  P.fromPrimary = function () {
    const pos = this.peek().pos;
    if (this.isKw("lateral")) fail("LATERAL은 이 엔진이 지원하지 않는다", pos);
    if (this.acceptOp("(")) {
      if (this.isKw("select") || this.isKw("with") || this.isKw("values") || (this.isOp("(") && (this.isKw("select", 1) || this.isKw("values", 1)))) {
        const q = this.query(); this.expectOp(")");
        return this.aliasClause({ k: "subquery", q, pos });
      }
      const j = this.fromList(); this.expectOp(")");
      return j;
    }
    const name = this.ident("테이블 이름");
    if (this.isOp("(")) {
      this.next(); const args = [];
      if (!this.isOp(")")) do args.push(this.expr()); while (this.acceptOp(","));
      this.expectOp(")");
      return this.aliasClause({ k: "func", name, args, pos });
    }
    if (this.isOp(".")) { this.next(); const n2 = this.ident("테이블 이름"); if (name !== "public") fail(`스키마 "${name}"는 없다`, pos); return this.aliasClause({ k: "table", name: n2, pos }); }
    return this.aliasClause({ k: "table", name, pos });
  };

  /* 식: OR < AND < NOT < 비교·IS·IN·BETWEEN·LIKE < || < + - < * / % < 단항 < :: */
  P.expr = function () { return this.orExpr(); };
  P.orExpr = function () {
    let l = this.andExpr();
    while (this.isKw("or")) { const pos = this.next().pos; l = { k: "bin", op: "or", l, r: this.andExpr(), pos }; }
    return l;
  };
  P.andExpr = function () {
    let l = this.notExpr();
    while (this.isKw("and")) { const pos = this.next().pos; l = { k: "bin", op: "and", l, r: this.notExpr(), pos }; }
    return l;
  };
  P.notExpr = function () {
    if (this.isKw("not") && !this.isKw("exists", 1)) { const pos = this.next().pos; return { k: "not", e: this.notExpr(), pos }; }
    return this.predicate();
  };
  const CMP = new Set(["=", "<>", "<", ">", "<=", ">="]);
  P.predicate = function () {
    let l = this.concatExpr();
    for (;;) {
      const t = this.peek();
      if (t.t === "op" && CMP.has(t.v)) {
        this.next();
        if ((this.isKw("any") || this.isKw("some") || this.isKw("all")) && this.isOp("(", 1)) {
          const q = this.next().v === "all" ? "all" : "any";
          this.expectOp("(");
          if (!(this.isKw("select") || this.isKw("with") || this.isKw("values"))) fail(`${q.toUpperCase()} 뒤에는 서브쿼리가 와야 한다`, this.peek().pos);
          const sub = this.query(); this.expectOp(")");
          l = { k: "quant", op: t.v, q, e: l, sub, pos: t.pos };
          continue;
        }
        l = { k: "bin", op: t.v, l, r: this.concatExpr(), pos: t.pos };
        continue;
      }
      if (this.isKw("is")) {
        const pos = this.next().pos, not = this.acceptKw("not");
        if (this.acceptKw("null")) l = { k: "isnull", e: l, not, pos };
        else if (this.acceptKw("true")) l = { k: "istruth", e: l, v: true, not, pos };
        else if (this.acceptKw("false")) l = { k: "istruth", e: l, v: false, not, pos };
        else if (this.acceptKw("unknown")) l = { k: "istruth", e: l, v: null, not, pos };
        else if (this.acceptKw("distinct")) { this.expectKw("from"); l = { k: "distinctfrom", l, r: this.concatExpr(), not, pos }; }
        else this.err("NULL");
        continue;
      }
      if (this.isKw("isnull") || this.isKw("notnull")) { const tk = this.next(); l = { k: "isnull", e: l, not: tk.v === "notnull", pos: tk.pos }; continue; }
      let not = false, k = 0;
      if (this.isKw("not") && (this.isKw("in", 1) || this.isKw("between", 1) || this.isKw("like", 1) || this.isKw("ilike", 1))) { not = true; k = 1; }
      if (this.isKw("in", k)) {
        const pos = this.peek(k).pos; this.i += k + 1;
        this.expectOp("(");
        if (this.isKw("select") || this.isKw("with") || this.isKw("values")) { const sub = this.query(); this.expectOp(")"); l = { k: "insub", e: l, sub, not, pos }; }
        else { const list = []; do list.push(this.expr()); while (this.acceptOp(",")); this.expectOp(")"); l = { k: "inlist", e: l, list, not, pos }; }
        continue;
      }
      if (this.isKw("between", k)) {
        const pos = this.peek(k).pos; this.i += k + 1;
        this.acceptKw("symmetric");
        const lo = this.concatExpr(); this.expectKw("and"); const hi = this.concatExpr();
        l = { k: "between", e: l, lo, hi, not, pos };
        continue;
      }
      if (this.isKw("like", k) || this.isKw("ilike", k)) {
        const pos = this.peek(k).pos, ci = this.peek(k).v === "ilike"; this.i += k + 1;
        const pat = this.concatExpr();
        let esc = null;
        if (this.acceptKw("escape")) esc = this.concatExpr();
        l = { k: "like", e: l, pat, esc, not, ci, pos };
        continue;
      }
      break;
    }
    return l;
  };
  P.concatExpr = function () {
    let l = this.addExpr();
    while (this.isOp("||")) { const pos = this.next().pos; l = { k: "bin", op: "||", l, r: this.addExpr(), pos }; }
    return l;
  };
  P.addExpr = function () {
    let l = this.mulExpr();
    while (this.isOp("+") || this.isOp("-")) { const t = this.next(); l = { k: "bin", op: t.v, l, r: this.mulExpr(), pos: t.pos }; }
    return l;
  };
  P.mulExpr = function () {
    let l = this.unary();
    while (this.isOp("*") || this.isOp("/") || this.isOp("%")) { const t = this.next(); l = { k: "bin", op: t.v, l, r: this.unary(), pos: t.pos }; }
    return l;
  };
  P.unary = function () {
    if (this.isOp("-") || this.isOp("+")) {
      const t = this.next(), e = this.unary();
      if (t.v === "-" && e.k === "lit" && typeof e.v === "number") return { k: "lit", v: -e.v, t: e.t, pos: t.pos };
      return t.v === "-" ? { k: "neg", e, pos: t.pos } : e;
    }
    return this.postfix();
  };
  P.postfix = function () {
    let e = this.primary();
    while (this.isOp("::")) { const pos = this.next().pos; e = { k: "cast", e, type: this.typeName(), pos }; }
    return e;
  };
  P.typeName = function () {
    const t = this.peek(), pos = t.pos;
    let name = this.anyIdent("자료형");
    if (name === "double" && this.acceptKw("precision")) name = "double precision";
    if ((name === "character" || name === "char") && this.acceptKw("varying")) name = "varchar";
    if (name === "timestamp" && this.acceptKw("without")) { this.expectKw("time"); this.expectKw("zone"); }
    let args = null;
    if (this.acceptOp("(")) { args = []; do { const n = this.next(); if (n.t !== "num") this.err("숫자", n); args.push(n.v); } while (this.acceptOp(",")); this.expectOp(")"); }
    const cls = typeClass(name);
    if (!cls) fail(`모르는 자료형 "${name}"(INTEGER, NUMERIC, REAL, TEXT, VARCHAR(n), DATE, BOOLEAN을 쓴다)`, pos);
    return { name: name.toUpperCase() + (args ? "(" + args.join(",") + ")" : ""), cls, len: cls === "text" && args ? args[0] : null, scale: cls === "num" && args && args.length > 1 ? args[1] : null, serial: /serial/.test(name) };
  };
  P.primary = function () {
    const t = this.peek(), pos = t.pos;
    if (t.t === "num") { this.next(); return { k: "lit", v: t.v, t: t.int ? "int" : "num", pos }; }
    if (t.t === "str") { this.next(); return { k: "lit", v: t.v, t: "unknown", pos }; }
    if (t.t === "param") { this.next(); return { k: "param", n: t.v, pos }; }
    if (this.acceptOp("(")) {
      if (this.isKw("select") || this.isKw("with") || this.isKw("values")) { const sub = this.query(); this.expectOp(")"); return { k: "subq", sub, pos }; }
      const e = this.expr();
      if (this.isOp(",")) fail("행 값 (a, b, …)은 이 엔진이 지원하지 않는다", this.peek().pos);
      this.expectOp(")");
      return { k: "paren", e, pos };
    }
    if (t.t !== "id") return this.err("식");
    if (!t.q) {
      switch (t.v) {
        case "null": this.next(); return { k: "lit", v: null, t: "null", pos };
        case "true": this.next(); return { k: "lit", v: true, t: "bool", pos };
        case "false": this.next(); return { k: "lit", v: false, t: "bool", pos };
        case "case": return this.caseExpr();
        case "cast": {
          this.next(); this.expectOp("("); const e = this.expr(); this.expectKw("as"); const type = this.typeName(); this.expectOp(")");
          return { k: "cast", e, type, pos };
        }
        case "exists": { this.next(); this.expectOp("("); const sub = this.query(); this.expectOp(")"); return { k: "exists", sub, not: false, pos }; }
        case "not":
          if (this.isKw("exists", 1)) { this.next(); this.next(); this.expectOp("("); const sub = this.query(); this.expectOp(")"); return { k: "exists", sub, not: true, pos }; }
          break;
        case "date": case "timestamp":
          if (this.peek(1).t === "str") { this.next(); const s = this.next(); return { k: "lit", v: checkDate(s.v, s.pos), t: "date", pos }; }
          break;
        case "interval": fail("INTERVAL은 이 엔진이 지원하지 않는다(날짜 + 정수 일 수를 쓴다)", pos); break;
        case "current_date": case "current_timestamp": case "now":
          fail("현재 시각 함수는 결과가 매번 달라져 이 엔진이 지원하지 않는다(DATE '2025-06-30'처럼 날짜를 적는다)", pos); break;
        case "extract": {
          this.next(); this.expectOp("(");
          const f = this.anyIdent("YEAR·MONTH·DAY"); this.expectKw("from"); const e = this.expr(); this.expectOp(")");
          return { k: "fn", name: "date_part", args: [{ k: "lit", v: f, t: "unknown", pos }, e], pos, display: "extract" };
        }
        case "substring": case "trim": case "position":
          if (this.isOp("(", 1)) return this.specialFn();
          break;
        default: break;
      }
      if (KEYWORDS.has(t.v) && !(this.isOp("(", 1) && (t.v === "left" || t.v === "right"))) fail(`${josa("'" + t.raw + "'", "이/가")} 올 자리가 아니다(식이 필요하다)`, pos);
    }
    this.next();
    if (this.isOp("(")) return this.funcCall(t);
    if (this.isOp(".")) {
      this.next();
      const c = this.peek();
      if (c.t !== "id") return this.err("열 이름");
      this.next();
      return { k: "col", table: t.v, name: c.v, pos, end: c.end };
    }
    return { k: "col", table: null, name: t.v, pos, end: t.end };
  };
  P.specialFn = function () {
    const t = this.next(), pos = t.pos; this.expectOp("(");
    if (t.v === "substring") {
      const s = this.expr(); const args = [s];
      if (this.acceptKw("from")) { args.push(this.expr()); if (this.acceptKw("for")) args.push(this.expr()); }
      else if (this.acceptKw("for")) { args.push({ k: "lit", v: 1, t: "int", pos }); args.push(this.expr()); }
      else while (this.acceptOp(",")) args.push(this.expr());
      this.expectOp(")");
      return { k: "fn", name: "substr", args, pos, display: "substring" };
    }
    if (t.v === "position") {
      const a = this.concatExpr(); this.expectKw("in"); const b = this.concatExpr(); this.expectOp(")");
      return { k: "fn", name: "strpos", args: [b, a], pos, display: "position" };
    }
    // TRIM([LEADING|TRAILING|BOTH] [chars] FROM s) 또는 TRIM(s)
    let mode = "btrim";
    if (this.acceptKw("leading")) mode = "ltrim"; else if (this.acceptKw("trailing")) mode = "rtrim"; else this.acceptKw("both");
    let chars = null, s;
    if (this.acceptKw("from")) s = this.expr();
    else { const a = this.expr(); if (this.acceptKw("from")) { chars = a; s = this.expr(); } else s = a; }
    this.expectOp(")");
    return { k: "fn", name: mode, args: chars ? [s, chars] : [s], pos, display: "trim" };
  };
  P.funcCall = function (t) {
    const pos = t.pos, name = t.v;
    this.expectOp("(");
    const node = { k: "fn", name, args: [], pos, distinct: false, star: false };
    if (this.acceptOp("*")) node.star = true;
    else if (!this.isOp(")")) {
      if (this.acceptKw("distinct")) node.distinct = true; else this.acceptKw("all");
      do node.args.push(this.expr()); while (this.acceptOp(","));
      if (this.isKw("order")) fail("집계 함수 안의 ORDER BY는 이 엔진이 지원하지 않는다", this.peek().pos);
    }
    this.expectOp(")");
    if (this.acceptKw("filter")) { this.expectOp("("); this.expectKw("where"); node.filter = this.expr(); this.expectOp(")"); }
    if (this.acceptKw("over")) {
      if (this.isOp("(")) node.over = this.windowSpec();
      else node.over = { ref: this.ident("윈도 이름"), partition: [], order: null, frame: null };
    }
    node.end = this.prevEnd();
    return node;
  };
  P.windowSpec = function () {
    this.expectOp("(");
    const w = { ref: null, partition: [], order: null, frame: null };
    if (this.isName() && !this.isKw("partition") && !this.isKw("order") && !this.isKw("rows") && !this.isKw("range") && !this.isKw("groups")) w.ref = this.next().v;
    if (this.acceptKw("partition")) { this.expectKw("by"); do w.partition.push(this.expr()); while (this.acceptOp(",")); }
    if (this.acceptKw("order")) { this.expectKw("by"); w.order = this.orderList(); }
    if (this.isKw("rows") || this.isKw("range") || this.isKw("groups")) {
      const mt = this.next();
      if (mt.v === "groups") fail("GROUPS 프레임은 이 엔진이 지원하지 않는다(ROWS나 RANGE를 쓴다)", mt.pos);
      const frame = { mode: mt.v, pos: mt.pos };
      if (this.acceptKw("between")) { frame.start = this.frameBound(); this.expectKw("and"); frame.end = this.frameBound(); }
      else { frame.start = this.frameBound(); frame.end = { kind: "current" }; }
      if (frame.start.kind === "ufollowing") fail("프레임 시작은 UNBOUNDED FOLLOWING일 수 없다", mt.pos);
      if (frame.end.kind === "upreceding") fail("프레임 끝은 UNBOUNDED PRECEDING일 수 없다", mt.pos);
      if (this.isKw("exclude")) fail("EXCLUDE는 이 엔진이 지원하지 않는다", this.peek().pos);
      w.frame = frame;
    }
    this.expectOp(")");
    return w;
  };
  P.frameBound = function () {
    if (this.acceptKw("unbounded")) { if (this.acceptKw("preceding")) return { kind: "upreceding" }; this.expectKw("following"); return { kind: "ufollowing" }; }
    if (this.acceptKw("current")) { this.expectKw("row"); return { kind: "current" }; }
    const e = this.concatExpr();
    if (this.acceptKw("preceding")) return { kind: "preceding", e };
    this.expectKw("following"); return { kind: "following", e };
  };
  P.caseExpr = function () {
    const pos = this.next().pos;
    let base = null;
    if (!this.isKw("when")) base = this.expr();
    const whens = [];
    while (this.acceptKw("when")) { const c = this.expr(); this.expectKw("then"); whens.push([c, this.expr()]); }
    if (!whens.length) this.err("WHEN");
    let els = null;
    if (this.acceptKw("else")) els = this.expr();
    this.expectKw("end");
    return { k: "case", base, whens, els, pos };
  };

  /* DML·DDL 문장 */
  P.tableRef = function () {
    const pos = this.peek().pos, name = this.ident("테이블 이름");
    let alias = null;
    if (this.acceptKw("as")) alias = this.ident("별칭");
    else if (this.isName() && !["set", "where", "values", "default", "returning"].includes(this.peek().v)) alias = this.next().v;
    return { name, alias, pos };
  };
  P.returning = function () { return this.acceptKw("returning") ? this.selectList() : null; };
  P.insertStmt = function () {
    this.next(); this.expectKw("into");
    const tr = this.tableRef();
    let cols = null;
    if (this.isOp("(") && !(this.isKw("select", 1) || this.isKw("with", 1) || this.isKw("values", 1))) {
      this.next(); cols = []; do cols.push({ name: this.ident("열 이름"), pos: this.toks[this.i - 1].pos }); while (this.acceptOp(",")); this.expectOp(")");
    }
    let values = null, q = null;
    if (this.acceptKw("default", "values")) values = { k: "values", rows: [[]], defaultsOnly: true };
    else if (this.isKw("values")) values = this.valuesBody(true);
    else if (this.isKw("select") || this.isKw("with") || this.isOp("(")) q = this.query();
    else this.err("VALUES");
    if (this.isKw("on") && this.isKw("conflict", 1)) fail("ON CONFLICT는 이 엔진이 지원하지 않는다", this.peek().pos);
    return { k: "insert", table: tr, cols, values, q, returning: this.returning() };
  };
  P.updateStmt = function () {
    this.next();
    const tr = this.tableRef();
    this.expectKw("set");
    const sets = [];
    do {
      const pos = this.peek().pos, col = this.ident("열 이름");
      if (this.isOp(".")) fail("SET의 열 이름에는 테이블 이름을 붙이지 않는다", pos);
      this.expectOp("=");
      if (this.isKw("default")) { this.next(); sets.push({ col, pos, def: true }); }
      else sets.push({ col, pos, e: this.expr() });
    } while (this.acceptOp(","));
    if (this.isKw("from")) fail("UPDATE … FROM은 이 엔진이 지원하지 않는다(서브쿼리를 쓴다)", this.peek().pos);
    const where = this.acceptKw("where") ? this.expr() : null;
    return { k: "update", table: tr, sets, where, returning: this.returning() };
  };
  P.deleteStmt = function () {
    this.next(); this.expectKw("from");
    const tr = this.tableRef();
    if (this.isKw("using")) fail("DELETE … USING은 이 엔진이 지원하지 않는다(서브쿼리를 쓴다)", this.peek().pos);
    const where = this.acceptKw("where") ? this.expr() : null;
    return { k: "delete", table: tr, where, returning: this.returning() };
  };
  P.exprText = function (startTok) { return this.src.slice(startTok, this.prevEnd()); };
  P.refAction = function () {
    if (this.acceptKw("cascade")) return "cascade";
    if (this.acceptKw("restrict")) return "restrict";
    if (this.acceptKw("no", "action")) return "no action";
    if (this.acceptKw("set", "null")) return "set null";
    if (this.isKw("set") && this.isKw("default", 1)) fail("ON DELETE SET DEFAULT는 이 엔진이 지원하지 않는다", this.peek().pos);
    return this.err("CASCADE·SET NULL·RESTRICT·NO ACTION");
  };
  P.references = function (fk) {
    fk.refTable = this.ident("테이블 이름");
    if (this.acceptOp("(")) { fk.refCols = []; do fk.refCols.push(this.ident("열 이름")); while (this.acceptOp(",")); this.expectOp(")"); }
    fk.onDelete = "no action"; fk.onUpdate = "no action";
    for (;;) {
      if (this.acceptKw("on", "delete")) fk.onDelete = this.refAction();
      else if (this.acceptKw("on", "update")) fk.onUpdate = this.refAction();
      else break;
    }
    return fk;
  };
  P.columnDef = function () {
    const pos = this.peek().pos, name = this.ident("열 이름"), type = this.typeName();
    const col = { name, type, pos, cons: [] };
    for (;;) {
      let cname = null;
      if (this.acceptKw("constraint")) cname = this.ident("제약 이름");
      const cpos = this.peek().pos;
      if (this.acceptKw("primary", "key")) col.cons.push({ k: "pk", name: cname, pos: cpos });
      else if (this.acceptKw("not", "null")) col.cons.push({ k: "notnull", pos: cpos });
      else if (this.acceptKw("null")) { /* 기본 */ }
      else if (this.acceptKw("unique")) col.cons.push({ k: "unique", name: cname, pos: cpos });
      else if (this.acceptKw("references")) col.cons.push(this.references({ k: "fk", name: cname, pos: cpos }));
      else if (this.acceptKw("check")) { this.expectOp("("); const st = this.peek().pos, e = this.expr(); const text = this.exprText(st); this.expectOp(")"); col.cons.push({ k: "check", name: cname, e, text, pos: cpos }); }
      else if (this.acceptKw("default")) { const st = this.peek().pos, e = this.concatExpr(); col.cons.push({ k: "default", e, text: this.exprText(st), pos: cpos }); }
      else { if (cname) this.err("제약"); break; }
    }
    return col;
  };
  P.tableConstraint = function () {
    let cname = null;
    if (this.acceptKw("constraint")) cname = this.ident("제약 이름");
    const pos = this.peek().pos;
    const colList = () => { this.expectOp("("); const cs = []; do cs.push(this.ident("열 이름")); while (this.acceptOp(",")); this.expectOp(")"); return cs; };
    if (this.acceptKw("primary", "key")) return { k: "pk", cols: colList(), name: cname, pos };
    if (this.acceptKw("unique")) return { k: "unique", cols: colList(), name: cname, pos };
    if (this.acceptKw("foreign", "key")) { const cols = colList(); this.expectKw("references"); return this.references({ k: "fk", cols, name: cname, pos }); }
    if (this.acceptKw("check")) { this.expectOp("("); const st = this.peek().pos, e = this.expr(); const text = this.exprText(st); this.expectOp(")"); return { k: "check", e, text, name: cname, pos }; }
    return this.err("PRIMARY KEY·UNIQUE·FOREIGN KEY·CHECK");
  };
  P.isTableConstraint = function () { return ["constraint", "primary", "unique", "foreign", "check"].some((w) => this.isKw(w)); };
  P.createStmt = function () {
    this.next();
    const orReplace = this.acceptKw("or", "replace");
    if (this.acceptKw("table")) {
      const ifNot = this.acceptKw("if", "not", "exists");
      const pos = this.peek().pos, name = this.ident("테이블 이름");
      if (this.acceptKw("as")) return { k: "createTableAs", name, ifNot, q: this.query(), pos };
      this.expectOp("(");
      const cols = [], cons = [];
      do { if (this.isTableConstraint()) cons.push(this.tableConstraint()); else cols.push(this.columnDef()); } while (this.acceptOp(","));
      this.expectOp(")");
      return { k: "createTable", name, ifNot, cols, cons, pos };
    }
    if (this.acceptKw("view")) {
      const pos = this.peek().pos, name = this.ident("뷰 이름");
      let cols = null;
      if (this.acceptOp("(")) { cols = []; do cols.push(this.ident("열 이름")); while (this.acceptOp(",")); this.expectOp(")"); }
      this.expectKw("as");
      const st = this.peek().pos, q = this.query();
      return { k: "createView", name, cols, q, sql: this.src.slice(st, this.prevEnd()), orReplace, pos };
    }
    const unique = this.acceptKw("unique");
    if (this.acceptKw("index")) {
      const ifNot = this.acceptKw("if", "not", "exists");
      let name = null;
      if (!this.isKw("on")) name = this.ident("인덱스 이름");
      this.expectKw("on");
      const tpos = this.peek().pos, table = this.ident("테이블 이름");
      let method = null;
      if (this.acceptKw("using")) method = this.anyIdent("인덱스 종류");
      this.expectOp("(");
      const cols = [];
      do { const st = this.peek().pos, e = this.expr(); this.acceptKw("asc") || this.acceptKw("desc"); cols.push({ e, text: this.src.slice(st, this.prevEnd()) }); } while (this.acceptOp(","));
      this.expectOp(")");
      let where = null;
      if (this.acceptKw("where")) { const st = this.peek().pos; this.expr(); where = this.src.slice(st, this.prevEnd()); }
      return { k: "createIndex", name, table, cols, unique, method, ifNot, where, pos: tpos };
    }
    return this.err("TABLE·VIEW·INDEX");
  };
  P.dropStmt = function () {
    this.next();
    const kind = this.isKw("table") ? "table" : this.isKw("view") ? "view" : this.isKw("index") ? "index" : null;
    if (!kind) this.err("TABLE·VIEW·INDEX");
    this.next();
    const ifExists = this.acceptKw("if", "exists");
    const names = [];
    do names.push({ name: this.ident("이름"), pos: this.toks[this.i - 1].pos }); while (this.acceptOp(","));
    const cascade = this.acceptKw("cascade"); if (!cascade) this.acceptKw("restrict");
    return { k: "drop", kind, names, ifExists, cascade };
  };
  P.alterStmt = function () {
    this.next(); this.expectKw("table");
    const pos = this.peek().pos, name = this.ident("테이블 이름");
    if (this.acceptKw("add")) {
      if (this.isTableConstraint()) return { k: "alter", name, pos, action: "addConstraint", con: this.tableConstraint() };
      this.acceptKw("column");
      return { k: "alter", name, pos, action: "addColumn", col: this.columnDef() };
    }
    if (this.acceptKw("drop")) {
      if (this.acceptKw("constraint")) return { k: "alter", name, pos, action: "dropConstraint", cname: this.ident("제약 이름") };
      this.acceptKw("column");
      const cpos = this.peek().pos;
      return { k: "alter", name, pos, action: "dropColumn", col: this.ident("열 이름"), cpos };
    }
    if (this.acceptKw("rename")) {
      if (this.acceptKw("to")) return { k: "alter", name, pos, action: "renameTable", to: this.ident("이름") };
      this.acceptKw("column");
      const from = this.ident("열 이름"); this.expectKw("to");
      return { k: "alter", name, pos, action: "renameColumn", from, to: this.ident("열 이름") };
    }
    return this.err("ADD·DROP·RENAME");
  };

  function parseSQL(text) { const p = new Parser(text); return p.statements(); }

  /* ------------------------------------------------------------ 파스 트리 도우미 */
  const AGG = new Set(["count", "sum", "avg", "min", "max", "string_agg", "bool_and", "bool_or", "every"]);
  const WIN_ONLY = new Set(["row_number", "rank", "dense_rank", "percent_rank", "cume_dist", "ntile", "lag", "lead", "first_value", "last_value", "nth_value"]);
  const SUB_KINDS = new Set(["subq", "exists", "insub", "quant"]);
  function kids(n) {
    const out = [];
    for (const k in n) {
      if (k === "sub" || k === "pos" || k === "end") continue;
      const v = n[k];
      if (!v || typeof v !== "object") continue;
      if (Array.isArray(v)) {
        for (const x of v) {
          if (!x || typeof x !== "object") continue;
          if (Array.isArray(x)) { for (const y of x) if (y && typeof y === "object") out.push(y); } else out.push(x);
        }
      } else out.push(v);
    }
    return out;
  }
  const hasAgg = (n) => !!n && typeof n === "object" && ((n.k === "fn" && AGG.has(n.name) && !n.over) || kids(n).some(hasAgg));
  const hasWin = (n) => !!n && typeof n === "object" && ((n.k === "fn" && !!n.over) || kids(n).some(hasWin));
  const hasSub = (n) => !!n && typeof n === "object" && (SUB_KINDS.has(n.k) || kids(n).some(hasSub));
  function refsTable(n, name) {
    if (!n || typeof n !== "object") return false;
    if (Array.isArray(n)) return n.some((x) => refsTable(x, name));
    if (n.k === "table" && n.name === name) return true;
    for (const k in n) if (k !== "pos" && n[k] && typeof n[k] === "object" && refsTable(n[k], name)) return true;
    return false;
  }
  function collectCols(n, out) {
    if (!n || typeof n !== "object") return out;
    if (n.k === "col") out.push(n);
    for (const c of kids(n)) collectCols(c, out);
    return out;
  }
  function splitAnd(e) {
    if (!e) return [];
    if (e.k === "bin" && e.op === "and") return splitAnd(e.l).concat(splitAnd(e.r));
    if (e.k === "paren") { const s = splitAnd(e.e); return s.length > 1 ? s : [e]; }
    return [e];
  }
  const andAll = (list) => list.reduce((a, b) => (a ? { k: "bin", op: "and", l: a, r: b, pos: b.pos } : b), null);

  /* 식을 SQL 글자로(계획의 설명, 오류, 관계 대수의 SQL 변환에 쓴다) */
  const PREC = { or: 1, and: 2, not: 3, "=": 4, "<>": 4, "<": 4, ">": 4, "<=": 4, ">=": 4, "||": 5, "+": 6, "-": 6, "*": 7, "/": 7, "%": 7 };
  function precOf(n) {
    if (n.k === "bin") return PREC[n.op];
    if (n.k === "not") return 3;
    if (["isnull", "istruth", "inlist", "insub", "between", "like", "quant", "distinctfrom"].includes(n.k)) return 4;
    if (n.k === "neg") return 8;
    return 9;
  }
  function unparse(n) {
    if (!n) return "";
    const wrap = (c, p) => (precOf(c) < p ? "(" + unparse(c) + ")" : unparse(c));
    const NOT = (b) => (b ? "NOT " : "");
    switch (n.k) {
      case "lit": return n.t === "date" ? "DATE " + sqlValueText(n.v) : sqlValueText(n.v);
      case "param": return "$" + n.n;
      case "col": return n.table ? n.table + "." + n.name : n.name;
      case "colidx": return n.name;
      case "paren": return "(" + unparse(n.e) + ")";
      case "bin": { const p = PREC[n.op]; return wrap(n.l, p) + " " + (n.op === "and" || n.op === "or" ? n.op.toUpperCase() : n.op) + " " + wrap(n.r, p + 1); }
      case "not": return "NOT " + wrap(n.e, 3);
      case "neg": return "-" + wrap(n.e, 8);
      case "isnull": return wrap(n.e, 5) + " IS " + NOT(n.not) + "NULL";
      case "istruth": return wrap(n.e, 5) + " IS " + NOT(n.not) + (n.v === null ? "UNKNOWN" : n.v ? "TRUE" : "FALSE");
      case "distinctfrom": return wrap(n.l, 5) + " IS " + NOT(n.not) + "DISTINCT FROM " + wrap(n.r, 5);
      case "inlist": return wrap(n.e, 5) + " " + NOT(n.not) + "IN (" + n.list.map(unparse).join(", ") + ")";
      case "insub": return wrap(n.e, 5) + " " + NOT(n.not) + "IN (" + queryText(n.sub) + ")";
      case "quant": return wrap(n.e, 5) + " " + n.op + " " + n.q.toUpperCase() + " (" + queryText(n.sub) + ")";
      case "exists": return NOT(n.not) + "EXISTS (" + queryText(n.sub) + ")";
      case "subq": return "(" + queryText(n.sub) + ")";
      case "between": return wrap(n.e, 5) + " " + NOT(n.not) + "BETWEEN " + wrap(n.lo, 5) + " AND " + wrap(n.hi, 5);
      case "like": return wrap(n.e, 5) + " " + NOT(n.not) + (n.ci ? "ILIKE " : "LIKE ") + wrap(n.pat, 5);
      case "cast": return "CAST(" + unparse(n.e) + " AS " + n.type.name + ")";
      case "case": return "CASE" + (n.base ? " " + unparse(n.base) : "") + n.whens.map(([c, v]) => " WHEN " + unparse(c) + " THEN " + unparse(v)).join("") + (n.els ? " ELSE " + unparse(n.els) : "") + " END";
      case "fn": {
        let s;
        if (n.display === "extract") s = "EXTRACT(" + String(n.args[0].v).toUpperCase() + " FROM " + unparse(n.args[1]) + ")";
        else s = (n.display || n.name).toUpperCase() + "(" + (n.star ? "*" : (n.distinct ? "DISTINCT " : "") + n.args.map(unparse).join(", ")) + ")";
        if (n.filter) s += " FILTER (WHERE " + unparse(n.filter) + ")";
        if (n.over) s += " OVER " + (n.over.ref && !n.over.partition.length && !n.over.order && !n.over.frame ? n.over.ref : "(" + windowText(n.over) + ")");
        return s;
      }
      case "default": return "DEFAULT";
      default: return "?";
    }
  }
  const orderText = (items) => items.map((o) => unparse(o.e) + (o.desc ? " DESC" : "") + (o.nullsFirst === true ? " NULLS FIRST" : o.nullsFirst === false ? " NULLS LAST" : "")).join(", ");
  function windowText(w) {
    const parts = [];
    if (w.ref) parts.push(w.ref);
    if (w.partition.length) parts.push("PARTITION BY " + w.partition.map(unparse).join(", "));
    if (w.order) parts.push("ORDER BY " + orderText(w.order));
    if (w.frame) {
      const b = (x) => ({ upreceding: "UNBOUNDED PRECEDING", ufollowing: "UNBOUNDED FOLLOWING", current: "CURRENT ROW" }[x.kind] || unparse(x.e) + " " + x.kind.toUpperCase());
      parts.push(w.frame.mode.toUpperCase() + " BETWEEN " + b(w.frame.start) + " AND " + b(w.frame.end));
    }
    return parts.join(" ");
  }
  function fromText(f) {
    if (!f) return "";
    if (f.k === "join") {
      if (f.comma) return fromText(f.l) + ", " + fromText(f.r);
      const kw = (f.natural ? "NATURAL " : "") + (f.jt === "inner" ? "JOIN" : f.jt.toUpperCase() + " JOIN");
      return fromText(f.l) + " " + kw + " " + fromText(f.r) + (f.on ? " ON " + unparse(f.on) : f.using ? " USING (" + f.using.join(", ") + ")" : "");
    }
    const al = f.alias ? " AS " + f.alias + (f.colAliases ? "(" + f.colAliases.join(", ") + ")" : "") : "";
    if (f.k === "table") return f.name + al;
    if (f.k === "func") return f.name + "(" + f.args.map(unparse).join(", ") + ")" + al;
    return "(" + queryText(f.q) + ")" + al;
  }
  function bodyText(b) {
    if (b.k === "query") return "(" + queryText(b) + ")";
    if (b.k === "values") return "VALUES " + b.rows.map((r) => "(" + r.map(unparse).join(", ") + ")").join(", ");
    if (b.k === "setop") return bodyText(b.l) + " " + b.op.toUpperCase() + (b.all ? " ALL " : " ") + bodyText(b.r);
    let s = "SELECT " + (b.distinct ? "DISTINCT " : "") + b.cols.map((c) => (c.star ? (c.table ? c.table + ".*" : "*") : unparse(c.e) + (c.alias ? " AS " + c.alias : ""))).join(", ");
    if (b.from) s += " FROM " + fromText(b.from);
    if (b.where) s += " WHERE " + unparse(b.where);
    if (b.groupBy) s += " GROUP BY " + b.groupBy.map((g) => (g.k === "expr" ? unparse(g.e) : g.k === "sets" ? "GROUPING SETS (" + g.sets.map((x) => "(" + x.map(unparse).join(", ") + ")").join(", ") + ")" : g.k.toUpperCase() + "(" + g.es.map(unparse).join(", ") + ")")).join(", ");
    if (b.having) s += " HAVING " + unparse(b.having);
    return s;
  }
  function queryText(q) {
    if (!q) return "";
    if (q.k !== "query") return bodyText(q);
    let s = "";
    if (q.with) s += "WITH " + (q.with.recursive ? "RECURSIVE " : "") + q.with.ctes.map((c) => c.name + (c.cols ? "(" + c.cols.join(", ") + ")" : "") + " AS (" + queryText(c.q) + ")").join(", ") + " ";
    s += bodyText(q.body);
    if (q.orderBy) s += " ORDER BY " + orderText(q.orderBy);
    if (q.limit) s += " LIMIT " + unparse(q.limit);
    if (q.offset) s += " OFFSET " + unparse(q.offset);
    return s;
  }
  const short = (s, n = 60) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

  /* ------------------------------------------------------------ 이름 범위와 열 찾기 */
  // 열: {table, name, type, hidden(USING으로 합쳐진 원래 열: 이름만으로는 안 보인다), leaf, merged, base, baseCol}
  function Scope(cols, outer) { this.cols = cols; this.outer = outer || null; this.group = null; this.base = null; }
  function lookup(scope, table, name) {
    const cols = scope.cols;
    let idx = -1, count = 0, tableSeen = false;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (table) { if (c.table !== table) continue; tableSeen = true; if (c.name === name) { if (idx < 0) idx = i; count++; } }
      else if (!c.hidden && c.name === name) { if (idx < 0) idx = i; count++; }
    }
    return { idx, count, tableSeen };
  }
  const colDisp = (table, name) => (table ? table + "." + name : name);
  function resolve(scope, table, name, pos, ctx) {
    let s = scope, d = 0;
    const marks = ctx ? ctx.subStack : [];
    const crossed = [];
    while (s) {
      for (const m of marks) if (m.boundary === s) crossed.push(m);
      const r = lookup(s, table, name);
      if (r.count > 1) fail(`열 이름 ${josa('"' + colDisp(table, name) + '"', "이/가")} 모호하다(여러 테이블에 있다. 테이블 이름이나 별칭을 붙여 m.${name}처럼 쓴다)`, pos);
      if (r.count === 1) { for (const m of crossed) m.correlated = true; return { s, i: r.idx, d }; }
      if (table && r.tableSeen) {
        const names = s.cols.filter((c) => c.table === table).map((c) => c.name);
        fail(`열 ${josa(table + "." + name, "이/가")} 없다.${hint(name, names)}`, pos);
      }
      s = s.outer; d++;
    }
    const all = [], tables = [];
    for (let t = scope; t; t = t.outer) for (const c of t.cols) { if (!c.hidden || table) all.push(c.name); if (c.table) tables.push(c.table); }
    if (table) fail(`FROM 절에 테이블 ${josa('"' + table + '"', "이/가")} 없다.${hint(table, [...new Set(tables)])}`, pos);
    fail(`열 ${josa('"' + name + '"', "이/가")} 없다.${hint(name, [...new Set(all)])}`, pos);
  }
  // 같은 범위 안에서만(조용히) 찾는다: GROUP BY 식 비교, 조건 내려 보내기에 쓴다.
  function exprKey(n, scope) {
    if (!n || typeof n !== "object") return String(n);
    switch (n.k) {
      case "col": {
        let s = scope, d = 0;
        while (s) { const r = lookup(s, n.table, n.name); if (r.count === 1) return "#c" + d + ":" + r.idx; if (r.count > 1 || (n.table && r.tableSeen)) return "#bad" + Math.random(); s = s.outer; d++; }
        return "#bad" + Math.random();
      }
      case "colidx": return "#c0:" + n.i;
      case "paren": return exprKey(n.e, scope);
      case "lit": return "L" + keyPart(n.v) + n.t;
      case "subq": case "exists": case "insub": case "quant": return "#sub" + Math.random();
      default: {
        let s = n.k + "(";
        for (const k in n) {
          if (k === "pos" || k === "end" || k === "k" || k === "display") continue;
          const v = n[k];
          if (v && typeof v === "object") s += k + ":" + (Array.isArray(v) ? "[" + v.map((x) => (Array.isArray(x) ? x.map((y) => exprKey(y, scope)).join(";") : exprKey(x, scope))).join(",") + "]" : exprKey(v, scope)) + ",";
          else s += k + "=" + v + ",";
        }
        return s + ")";
      }
    }
  }

  /* ------------------------------------------------------------ 값 변환 */
  function textOf(v) { return typeof v === "number" ? fmtNum(v) : typeof v === "boolean" ? (v ? "true" : "false") : String(v); }
  function roundHalfAway(x, d = 0) {
    if (!Number.isFinite(x)) return x;
    const s = Math.sign(x), a = Math.abs(x);
    const r = Number(Math.round(Number(a + "e" + d)) + "e" + -d);
    return s * r || 0;
  }
  function castValue(v, cls, pos, len) {
    if (v === null) return null;
    switch (cls) {
      case "int":
        if (typeof v === "number") return roundHalfAway(v);
        if (typeof v === "boolean") return v ? 1 : 0;
        if (/^\s*[-+]?\d+\s*$/.test(v)) return Number(v);
        return fail(`정수로 바꿀 수 없는 값: ${sqlValueText(v)}`, pos);
      case "num":
        if (typeof v === "number") return v;
        if (typeof v === "string" && v.trim() !== "" && !isNaN(+v)) return Number(v);
        return fail(`수로 바꿀 수 없는 값: ${sqlValueText(v)}`, pos);
      case "text": { const s = textOf(v); return len != null && s.length > len ? s.slice(0, len) : s; }
      case "date":
        if (typeof v !== "string") return fail(`날짜로 바꿀 수 없는 값: ${sqlValueText(v)}`, pos);
        return checkDate(v, pos);
      case "bool":
        if (typeof v === "boolean") return v;
        if (typeof v === "number") return v !== 0;
        { const s = v.trim().toLowerCase();
          if (["t", "true", "yes", "y", "on", "1"].includes(s)) return true;
          if (["f", "false", "no", "n", "off", "0"].includes(s)) return false; }
        return fail(`boolean으로 바꿀 수 없는 값: ${sqlValueText(v)}`, pos);
      default: return v;
    }
  }
  // 열에 넣을 때의 변환(PostgreSQL의 대입 변환): 정수 열에 2.5를 넣으면 3, 글자 열의 길이 제한 검사
  function assignValue(v, col, tname, pos) {
    if (v === null) return null;
    const cls = typeClass(col.type);
    if (cls === "text" && typeof v === "boolean") return v ? "true" : "false";
    if ((cls === "int" || cls === "num") && typeof v === "string" && (v.trim() === "" || isNaN(+v))) fail(`${tname}.${col.name}은(는) ${col.type} 열이라 ${sqlValueText(v)}를 넣을 수 없다`, pos);
    if ((cls === "int" || cls === "num") && typeof v === "boolean") fail(`${tname}.${col.name}은(는) ${col.type} 열이라 ${v}를 넣을 수 없다`, pos);
    if (cls === "date" && typeof v === "number") fail(`${tname}.${col.name}은(는) DATE 열이라 수 ${v}를 넣을 수 없다`, pos);
    const out = castValue(v, cls, pos, null);
    const m = /\((\d+)\)/.exec(col.type);
    if (cls === "text" && m && out.length > +m[1]) fail(`${tname}.${col.name}은(는) ${col.type}라 ${out.length}글자 값 ${sqlValueText(out)}을(를) 넣을 수 없다`, pos);
    return out;
  }
  function unifyTypes(ts, what, pos) {
    let t = "null";
    for (const x of ts) {
      if (x === "null" || x === "any") continue;
      if (t === "null") { t = x; continue; }
      if (t === x) continue;
      if (t === "unknown") { t = x; continue; }
      if (x === "unknown") continue;
      if (isNumT(t) && isNumT(x)) { t = "num"; continue; }
      if ((t === "text" && x === "date") || (t === "date" && x === "text")) { t = "text"; continue; }
      fail(`${what}의 자료형이 맞지 않는다(${TYPE_NAMES[t]}와 ${TYPE_NAMES[x]})`, pos);
    }
    return t === "unknown" ? "text" : t;
  }
  function compatible(a, b) {
    if (a === b || a === "null" || b === "null" || a === "any" || b === "any" || a === "unknown" || b === "unknown") return true;
    if (isNumT(a) && isNumT(b)) return true;
    if ((a === "text" || a === "date") && (b === "text" || b === "date")) return true;
    return false;
  }
  // 따옴표 리터럴('…')을 상대 자료형에 맞춘다
  function coerceTo(X, t, pos) {
    if (X.t !== "unknown" || !X.lit) return X;
    if (t === "int" || t === "num") { const v = castValue(X.v, "num", pos); return { f: () => v, t: Number.isInteger(v) ? "int" : "num", name: X.name, lit: true, v }; }
    if (t === "date") { const v = checkDate(X.v, pos); return { f: () => v, t: "date", name: X.name, lit: true, v }; }
    if (t === "bool") { const v = castValue(X.v, "bool", pos); return { f: () => v, t: "bool", name: X.name, lit: true, v }; }
    return X;
  }

  /* ------------------------------------------------------------ 식 컴파일: 식 → (env) => 값 */
  // env = {row, outer, keys, aggs, wins, gmask}: 범위 사슬과 같은 모양의 사슬이다.
  const up = (d, get) => (d === 0 ? get : d === 1 ? (e) => get(e.outer) : (e) => { for (let k = 0; k < d; k++) e = e.outer; return get(e); });
  function boolCheck(X, what, pos) {
    if (!["bool", "null", "any", "unknown"].includes(X.t)) fail(`${what}에는 참·거짓 조건이 와야 하는데 ${TYPE_NAMES[X.t]} 값이 왔다`, pos);
  }
  function compile(n, C) {
    const sc = C.scope;
    if (sc.group && !C.inAgg && n.k !== "lit" && n.k !== "param" && n.k !== "paren") {
      const j = sc.group.exprKeys.get(exprKey(n, sc.base));
      if (j !== undefined) return { f: (e) => e.keys[j], t: sc.group.keyTypes[j], name: deriveName(n) };
    }
    switch (n.k) {
      case "lit": { const v = n.v; return { f: () => v, t: n.t, name: "?column?", lit: true, v }; }
      case "param": {
        const ps = C.ctx.params || [];
        if (n.n < 1 || n.n > ps.length) fail(`$${n.n}에 넣을 값이 없다(params 배열을 확인한다)`, n.pos);
        const v = ps[n.n - 1] === undefined ? null : ps[n.n - 1];
        return { f: () => v, t: valType(v), name: "?column?", lit: true, v };
      }
      case "paren": return compile(n.e, C);
      case "default": return fail("DEFAULT는 INSERT의 VALUES나 UPDATE SET에서만 쓴다", n.pos);
      case "col": return colAccess(resolve(sc, n.table, n.name, n.pos, C.ctx), n, C);
      case "colidx": return colAccess({ s: sc, i: n.i, d: 0 }, n, C);
      case "not": {
        const X = compile(n.e, C); boolCheck(X, "NOT", n.pos);
        const f = X.f;
        return { f: (e) => { const v = f(e); return v === null ? null : !v; }, t: "bool", name: "?column?" };
      }
      case "neg": {
        const X = compile(n.e, C);
        if (!["int", "num", "null", "any"].includes(X.t)) fail(`-${TYPE_NAMES[X.t]} 연산자가 없다`, n.pos);
        const f = X.f;
        return { f: (e) => { const v = f(e); return v === null ? null : -v; }, t: X.t, name: "?column?" };
      }
      case "bin": return compileBin(n, C);
      case "isnull": { const f = compile(n.e, C).f, not = n.not; return { f: (e) => (f(e) === null) !== not, t: "bool", name: "?column?" }; }
      case "istruth": {
        const X = compile(n.e, C); boolCheck(X, "IS " + (n.v === null ? "UNKNOWN" : String(n.v).toUpperCase()), n.pos);
        const f = X.f, want = n.v, not = n.not;
        return { f: (e) => (f(e) === want) !== not, t: "bool", name: "?column?" };
      }
      case "distinctfrom": {
        let L = compile(n.l, C), R = compile(n.r, C);
        L = coerceTo(L, R.t, n.pos); R = coerceTo(R, L.t, n.pos);
        if (!compatible(L.t, R.t)) fail(`${TYPE_NAMES[L.t]}와 ${TYPE_NAMES[R.t]}는 비교할 수 없다`, n.pos);
        const a = L.f, b = R.f, not = n.not;
        return { f: (e) => { const x = a(e), y = b(e); const dist = x === null || y === null ? x !== y : cmpVals(x, y) !== 0; return dist !== not; }, t: "bool", name: "?column?" };
      }
      case "between": {
        const E = compile(n.e, C);
        const lo = coerceTo(compile(n.lo, C), E.t, n.pos), hi = coerceTo(compile(n.hi, C), E.t, n.pos);
        for (const X of [lo, hi]) if (!compatible(E.t, X.t)) fail(`${TYPE_NAMES[E.t]}와 ${TYPE_NAMES[X.t]}는 비교할 수 없다(BETWEEN)`, n.pos);
        const e0 = E.f, l0 = lo.f, h0 = hi.f, not = n.not;
        return {
          f: (e) => {
            const v = e0(e), a = l0(e), b = h0(e);
            const c1 = v === null || a === null ? null : cmpVals(v, a) >= 0;
            const c2 = v === null || b === null ? null : cmpVals(v, b) <= 0;
            const r = c1 === false || c2 === false ? false : c1 === null || c2 === null ? null : true;
            return r === null ? null : r !== not;
          }, t: "bool", name: "?column?",
        };
      }
      case "inlist": {
        const E = compile(n.e, C);
        const items = n.list.map((x) => { const X = coerceTo(compile(x, C), E.t, x.pos); if (!compatible(E.t, X.t)) fail(`${TYPE_NAMES[E.t]}와 ${TYPE_NAMES[X.t]}는 비교할 수 없다(IN)`, x.pos); return X.f; });
        const e0 = E.f, not = n.not;
        return {
          f: (e) => {
            const v = e0(e);
            if (v === null) return null;
            let sawNull = false;
            for (const it of items) { const w = it(e); if (w === null) sawNull = true; else if (cmpVals(v, w) === 0) return !not; }
            return sawNull ? null : not;
          }, t: "bool", name: "?column?",
        };
      }
      case "insub": {
        const E = compile(n.e, C), S = subplan(n.sub, C, "IN");
        if (S.cols.length !== 1) fail(`IN 뒤의 서브쿼리는 열을 하나만 돌려줘야 한다(${S.cols.length}개)`, n.pos);
        if (!compatible(E.t, S.cols[0].type)) fail(`${TYPE_NAMES[E.t]}와 ${TYPE_NAMES[S.cols[0].type]}는 비교할 수 없다(IN)`, n.pos);
        const e0 = E.f, not = n.not;
        return {
          f: (e) => {
            const rows = S.rows(e);
            if (!rows.length) return not;
            const v = e0(e);
            if (v === null) return null;
            if (S.memo) {
              let m = S.memo.get(rows);
              if (!m) { m = { set: new Set(), hasNull: false }; for (const r of rows) { if (r[0] === null) m.hasNull = true; else m.set.add(keyPart(r[0])); } S.memo.set(rows, m); }
              if (m.set.has(keyPart(v))) return !not;
              if (typeof v === "string" || typeof v === "number") { for (const r of rows) if (r[0] !== null && cmpVals(v, r[0]) === 0) return !not; }
              return m.hasNull ? null : not;
            }
            let sawNull = false;
            for (const r of rows) { if (r[0] === null) sawNull = true; else if (cmpVals(v, r[0]) === 0) return !not; }
            return sawNull ? null : not;
          }, t: "bool", name: "?column?",
        };
      }
      case "quant": {
        const E = compile(n.e, C), S = subplan(n.sub, C, n.q.toUpperCase());
        if (S.cols.length !== 1) fail(`${n.q.toUpperCase()} 뒤의 서브쿼리는 열을 하나만 돌려줘야 한다`, n.pos);
        const cmp = CMP_FN[n.op], e0 = E.f, all = n.q === "all";
        return {
          f: (e) => {
            const rows = S.rows(e);
            if (!rows.length) return all;
            const v = e0(e);
            let sawNull = false;
            for (const r of rows) {
              const c = v === null || r[0] === null ? null : cmp(cmpVals(v, r[0]));
              if (c === null) sawNull = true;
              else if (all && !c) return false;
              else if (!all && c) return true;
            }
            return sawNull ? null : all;
          }, t: "bool", name: "?column?",
        };
      }
      case "exists": {
        const S = subplan(n.sub, C, "EXISTS"), not = n.not;
        return { f: (e) => (S.rows(e).length > 0) !== not, t: "bool", name: "exists" };
      }
      case "subq": {
        const S = subplan(n.sub, C, "스칼라");
        if (S.cols.length !== 1) fail(`값 자리에 쓴 서브쿼리는 열을 하나만 돌려줘야 한다(${S.cols.length}개)`, n.pos);
        const pos = n.pos;
        return {
          f: (e) => {
            const rows = S.rows(e);
            if (rows.length > 1) fail(`값 자리에 쓴 서브쿼리(스칼라 서브쿼리)가 ${rows.length}행을 돌려주었다(1행 이하여야 한다)`, pos);
            return rows.length ? rows[0][0] : null;
          }, t: S.cols[0].type, name: S.cols[0].name,
        };
      }
      case "like": {
        const E = compile(n.e, C), Pt = compile(n.pat, C);
        if (!["text", "unknown", "date", "null", "any"].includes(E.t)) fail(`LIKE는 문자열에 쓴다(${TYPE_NAMES[E.t]} 값이 왔다)`, n.pos);
        const esc = n.esc ? compile(n.esc, C) : null;
        const escCh = esc && esc.lit ? esc.v : "\\";
        const e0 = E.f, p0 = Pt.f, not = n.not, ci = n.ci;
        if (Pt.lit && Pt.v === null) return { f: () => null, t: "bool", name: "?column?" };
        const fixed = Pt.lit ? likeRegex(Pt.v, escCh, ci) : null;
        return {
          f: (e) => {
            const v = e0(e); if (v === null) return null;
            let re = fixed;
            if (!re) { const p = p0(e); if (p === null) return null; re = likeRegex(p, escCh, ci); }
            return re.test(String(v)) !== not;
          }, t: "bool", name: "?column?",
        };
      }
      case "cast": {
        const X = compile(n.e, C), cls = n.type.cls, len = n.type.len, pos = n.pos, sc = n.type.scale;
        const f = sc == null ? X.f : (e) => { const v = X.f(e); return typeof v === "number" ? roundHalfAway(v, sc) : v; };
        if (X.lit && X.v !== null) { const v = castValue(sc == null || typeof X.v !== "number" ? X.v : roundHalfAway(X.v, sc), cls, pos, len); return { f: () => v, t: cls, name: X.name === "?column?" ? n.type.name.toLowerCase().replace(/\(.*/, "") : X.name, lit: true, v }; }
        return { f: (e) => castValue(f(e), cls, pos, len), t: cls, name: X.name === "?column?" ? n.type.name.toLowerCase().replace(/\(.*/, "") : X.name };
      }
      case "case": return compileCase(n, C);
      case "fn": return compileFn(n, C);
      default: return fail("이 식은 여기에 쓸 수 없다", n.pos);
    }
  }
  function colAccess(r, n, C) {
    const { s, i, d } = r, meta = s.cols[i];
    if (s.group && !C.inAgg) {
      const g = s.group, j = g.colKey.get(i);
      if (j !== undefined) return { f: up(d, (e) => e.keys[j]), t: meta.type, name: meta.name };
      if (!g.fdLeaves.has(meta.leaf) || meta.leaf == null) {
        const disp = colDisp(n.k === "col" ? n.table || (meta.merged ? null : meta.table) : meta.table, meta.name);
        fail(`열 ${josa('"' + disp + '"', "은/는")} GROUP BY 절에 있거나 집계 함수 안에서 쓰여야 한다`, n.pos);
      }
    }
    return { f: up(d, (e) => e.row[i]), t: meta.type, name: meta.name };
  }
  const CMP_FN = { "=": (c) => c === 0, "<>": (c) => c !== 0, "<": (c) => c < 0, ">": (c) => c > 0, "<=": (c) => c <= 0, ">=": (c) => c >= 0 };
  function compileBin(n, C) {
    const op = n.op;
    if (op === "and" || op === "or") {
      const L = compile(n.l, C), R = compile(n.r, C);
      boolCheck(L, op.toUpperCase(), n.pos); boolCheck(R, op.toUpperCase(), n.pos);
      const l = L.f, r = R.f;
      const f = op === "and"
        ? (e) => { const a = l(e); if (a === false) return false; const b = r(e); if (b === false) return false; return a === null || b === null ? null : true; }
        : (e) => { const a = l(e); if (a === true) return true; const b = r(e); if (b === true) return true; return a === null || b === null ? null : false; };
      return { f, t: "bool", name: "?column?" };
    }
    let L = compile(n.l, C), R = compile(n.r, C);
    const pos = n.pos;
    if (CMP_FN[op]) {
      L = coerceTo(L, R.t, pos); R = coerceTo(R, L.t, pos);
      if (!compatible(L.t, R.t)) fail(`${TYPE_NAMES[L.t]}와 ${TYPE_NAMES[R.t]}는 비교할 수 없다(${op})`, pos);
      const a = L.f, b = R.f;
      switch (op) {
        case "=": return { f: (e) => { const x = a(e); if (x === null) return null; const y = b(e); if (y === null) return null; return x === y || cmpVals(x, y) === 0; }, t: "bool", name: "?column?" };
        case "<>": return { f: (e) => { const x = a(e); if (x === null) return null; const y = b(e); if (y === null) return null; return cmpVals(x, y) !== 0; }, t: "bool", name: "?column?" };
        case "<": return { f: (e) => { const x = a(e); if (x === null) return null; const y = b(e); if (y === null) return null; return cmpVals(x, y) < 0; }, t: "bool", name: "?column?" };
        case ">": return { f: (e) => { const x = a(e); if (x === null) return null; const y = b(e); if (y === null) return null; return cmpVals(x, y) > 0; }, t: "bool", name: "?column?" };
        case "<=": return { f: (e) => { const x = a(e); if (x === null) return null; const y = b(e); if (y === null) return null; return cmpVals(x, y) <= 0; }, t: "bool", name: "?column?" };
        default: return { f: (e) => { const x = a(e); if (x === null) return null; const y = b(e); if (y === null) return null; return cmpVals(x, y) >= 0; }, t: "bool", name: "?column?" };
      }
    }
    if (op === "||") {
      const a = L.f, b = R.f;
      return { f: (e) => { const x = a(e); if (x === null) return null; const y = b(e); if (y === null) return null; return textOf(x) + textOf(y); }, t: "text", name: "?column?" };
    }
    // 산술
    if (L.t === "unknown") L = coerceTo(L, isNumT(R.t) ? "num" : R.t === "date" ? (op === "-" ? "date" : "num") : "num", pos);
    if (R.t === "unknown") R = coerceTo(R, isNumT(L.t) ? "num" : L.t === "date" ? (op === "-" ? "num" : "num") : "num", pos);
    if (L.t === "unknown") L = coerceTo(L, "num", pos);
    const tl = L.t, tr = R.t, a = L.f, b = R.f;
    const numish = (t) => t === "int" || t === "num" || t === "null" || t === "any";
    if (tl === "date" || tr === "date") {
      if (op === "+" && tl === "date" && numish(tr)) return { f: (e) => { const x = a(e), y = b(e); return x === null || y === null ? null : daysDate(dateDays(x) + Math.trunc(y)); }, t: "date", name: "?column?" };
      if (op === "+" && tr === "date" && numish(tl)) return { f: (e) => { const x = a(e), y = b(e); return x === null || y === null ? null : daysDate(dateDays(y) + Math.trunc(x)); }, t: "date", name: "?column?" };
      if (op === "-" && tl === "date" && numish(tr)) return { f: (e) => { const x = a(e), y = b(e); return x === null || y === null ? null : daysDate(dateDays(x) - Math.trunc(y)); }, t: "date", name: "?column?" };
      if (op === "-" && tl === "date" && tr === "date") return { f: (e) => { const x = a(e), y = b(e); return x === null || y === null ? null : dateDays(x) - dateDays(y); }, t: "int", name: "?column?" };
      fail(`${TYPE_NAMES[tl]} ${op} ${TYPE_NAMES[tr]} 연산자가 없다(날짜에는 정수 일 수를 더하거나 뺀다)`, pos);
    }
    if (!numish(tl) || !numish(tr)) fail(`${TYPE_NAMES[tl]} ${op} ${TYPE_NAMES[tr]} 연산자가 없다(수끼리만 계산한다. 문자열을 이으려면 ||를 쓴다)`, pos);
    const intRes = (tl === "int" || tl === "null") && (tr === "int" || tr === "null");
    const anyT = tl === "any" || tr === "any";
    const t = intRes ? "int" : "num";
    const chk = (v) => { if (typeof v !== "number") fail(`수가 아닌 값 ${sqlValueText(v)}로 계산할 수 없다`, pos); return v; };
    switch (op) {
      case "+": return { f: anyT ? (e) => { const x = a(e), y = b(e); return x === null || y === null ? null : chk(x) + chk(y); } : (e) => { const x = a(e); if (x === null) return null; const y = b(e); return y === null ? null : x + y; }, t, name: "?column?" };
      case "-": return { f: anyT ? (e) => { const x = a(e), y = b(e); return x === null || y === null ? null : chk(x) - chk(y); } : (e) => { const x = a(e); if (x === null) return null; const y = b(e); return y === null ? null : x - y; }, t, name: "?column?" };
      case "*": return { f: anyT ? (e) => { const x = a(e), y = b(e); return x === null || y === null ? null : chk(x) * chk(y); } : (e) => { const x = a(e); if (x === null) return null; const y = b(e); return y === null ? null : x * y; }, t, name: "?column?" };
      case "/": return {
        f: (e) => {
          const x = a(e), y = b(e);
          if (x === null || y === null) return null;
          chk(x); chk(y);
          if (y === 0) fail("0으로 나눌 수 없다", pos);
          return intRes || (anyT && Number.isInteger(x) && Number.isInteger(y)) ? Math.trunc(x / y) : x / y;
        }, t, name: "?column?",
      };
      default: return {
        f: (e) => {
          const x = a(e), y = b(e);
          if (x === null || y === null) return null;
          chk(x); chk(y);
          if (y === 0) fail("0으로 나눌 수 없다(%)", pos);
          return x % y;
        }, t, name: "?column?",
      };
    }
  }
  function likeRegex(p, esc, ci) {
    let s = "^";
    const chars = Array.from(String(p));
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      if (esc && c === esc && i + 1 < chars.length) { s += chars[++i].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); continue; }
      if (c === "%") s += "[\\s\\S]*";
      else if (c === "_") s += "[\\s\\S]";
      else s += c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    }
    return new RegExp(s + "$", ci ? "iu" : "u");
  }
  function compileCase(n, C) {
    const base = n.base ? compile(n.base, C) : null;
    const whens = n.whens.map(([c, v]) => {
      let W = compile(c, C);
      if (base) { W = coerceTo(W, base.t, c.pos); if (!compatible(base.t, W.t)) fail(`CASE ${TYPE_NAMES[base.t]}와 WHEN ${TYPE_NAMES[W.t]}는 비교할 수 없다`, c.pos); }
      else boolCheck(W, "WHEN", c.pos);
      return [W, compile(v, C), v];
    });
    const els = n.els ? compile(n.els, C) : null;
    const results = whens.map((w) => w[1]).concat(els ? [els] : []);
    const t = unifyTypes(results.map((r) => r.t), "CASE 결과", n.pos);
    const fs = results.map((r) => (r.t === "unknown" ? coerceTo(r, t, n.pos) : r).f);
    const conds = whens.map((w) => w[0].f), m = conds.length, ef = els ? fs[m] : null;
    if (base) {
      const b = base.f;
      return { f: (e) => { const v = b(e); if (v !== null) for (let i = 0; i < m; i++) { const w = conds[i](e); if (w !== null && cmpVals(v, w) === 0) return fs[i](e); } return ef ? ef(e) : null; }, t, name: "case" };
    }
    return { f: (e) => { for (let i = 0; i < m; i++) if (conds[i](e) === true) return fs[i](e); return ef ? ef(e) : null; }, t, name: "case" };
  }
  function deriveName(n) {
    switch (n.k) {
      case "col": return n.name;
      case "colidx": return n.name;
      case "paren": return deriveName(n.e);
      case "fn": return n.display || n.name;
      case "cast": { const d = deriveName(n.e); return d === "?column?" ? n.type.name.toLowerCase().replace(/\(.*/, "") : d; }
      case "case": return "case";
      case "exists": return "exists";
      default: return "?column?";
    }
  }

  /* 스칼라 함수 */
  const numArg = (v, name, pos) => { if (typeof v !== "number") fail(`${name.toUpperCase()}의 인수는 수여야 한다(${sqlValueText(v)})`, pos); return v; };
  const strArg = (v) => textOf(v);
  const dateArg = (v, name, pos) => { if (typeof v !== "string" || dateDays(v) === null) fail(`${name.toUpperCase()}의 인수는 날짜여야 한다(${sqlValueText(v)})`, pos); return v; };
  function datePart(field, d, pos) {
    const m = DATE_RE.exec(d);
    switch (String(field).toLowerCase()) {
      case "year": return +m[1];
      case "month": return +m[2];
      case "day": return +m[3];
      case "quarter": return Math.floor((+m[2] - 1) / 3) + 1;
      case "dow": return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay();
      case "isodow": return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay() || 7;
      case "doy": return dateDays(d.slice(0, 10)) - dateDays(m[1] + "-01-01") + 1;
      case "hour": return m[4] ? +m[4] : 0;
      case "minute": return m[5] ? +m[5] : 0;
      case "epoch": return dateDays(d.slice(0, 10)) * 86400;
      default: return fail(`EXTRACT·DATE_PART가 모르는 필드 '${field}'(YEAR, MONTH, DAY, QUARTER, DOW, DOY)`, pos);
    }
  }
  const SCALAR = {
    upper: [1, 1, () => "text", (a) => strArg(a[0]).toUpperCase()],
    lower: [1, 1, () => "text", (a) => strArg(a[0]).toLowerCase()],
    length: [1, 1, () => "int", (a) => Array.from(strArg(a[0])).length],
    char_length: [1, 1, () => "int", (a) => Array.from(strArg(a[0])).length],
    substr: [2, 3, () => "text", (a, pos) => {
      const cs = Array.from(strArg(a[0])), st = numArg(a[1], "substr", pos);
      if (a.length > 2 && numArg(a[2], "substr", pos) < 0) fail("SUBSTR의 길이는 음수일 수 없다", pos);
      const end = a.length > 2 ? st + a[2] : Infinity;
      return cs.slice(Math.max(st, 1) - 1, Math.max(Math.min(end, cs.length + 1), 1) - 1).join("");
    }],
    btrim: [1, 2, () => "text", (a) => trimWith(strArg(a[0]), a.length > 1 ? strArg(a[1]) : " ", true, true)],
    ltrim: [1, 2, () => "text", (a) => trimWith(strArg(a[0]), a.length > 1 ? strArg(a[1]) : " ", true, false)],
    rtrim: [1, 2, () => "text", (a) => trimWith(strArg(a[0]), a.length > 1 ? strArg(a[1]) : " ", false, true)],
    replace: [3, 3, () => "text", (a) => strArg(a[0]).split(strArg(a[1])).join(strArg(a[2]))],
    left: [2, 2, () => "text", (a, pos) => { const cs = Array.from(strArg(a[0])), k = numArg(a[1], "left", pos); return (k >= 0 ? cs.slice(0, k) : cs.slice(0, Math.max(0, cs.length + k))).join(""); }],
    right: [2, 2, () => "text", (a, pos) => { const cs = Array.from(strArg(a[0])), k = numArg(a[1], "right", pos); return (k >= 0 ? cs.slice(Math.max(0, cs.length - k)) : cs.slice(-k)).join(""); }],
    strpos: [2, 2, () => "int", (a) => { const s = strArg(a[0]), i = s.indexOf(strArg(a[1])); return i < 0 ? 0 : Array.from(s.slice(0, i)).length + 1; }],
    repeat: [2, 2, () => "text", (a, pos) => strArg(a[0]).repeat(Math.max(0, Math.min(10000, numArg(a[1], "repeat", pos))))],
    lpad: [2, 3, () => "text", (a, pos) => pad(strArg(a[0]), numArg(a[1], "lpad", pos), a.length > 2 ? strArg(a[2]) : " ", true)],
    rpad: [2, 3, () => "text", (a, pos) => pad(strArg(a[0]), numArg(a[1], "rpad", pos), a.length > 2 ? strArg(a[2]) : " ", false)],
    round: [1, 2, (t) => (t[1] === undefined && t[0] === "int" ? "int" : "num"), (a, pos) => roundHalfAway(numArg(a[0], "round", pos), a.length > 1 ? numArg(a[1], "round", pos) : 0)],
    trunc: [1, 2, (t) => (t[1] === undefined && t[0] === "int" ? "int" : "num"), (a, pos) => { const p = Math.pow(10, a.length > 1 ? numArg(a[1], "trunc", pos) : 0); return Math.trunc(numArg(a[0], "trunc", pos) * p) / p; }],
    abs: [1, 1, (t) => (t[0] === "int" ? "int" : "num"), (a, pos) => Math.abs(numArg(a[0], "abs", pos))],
    floor: [1, 1, (t) => (t[0] === "int" ? "int" : "num"), (a, pos) => Math.floor(numArg(a[0], "floor", pos))],
    ceil: [1, 1, (t) => (t[0] === "int" ? "int" : "num"), (a, pos) => Math.ceil(numArg(a[0], "ceil", pos))],
    ceiling: [1, 1, (t) => (t[0] === "int" ? "int" : "num"), (a, pos) => Math.ceil(numArg(a[0], "ceiling", pos))],
    sign: [1, 1, (t) => (t[0] === "int" ? "int" : "num"), (a, pos) => Math.sign(numArg(a[0], "sign", pos))],
    mod: [2, 2, (t) => (t[0] === "int" && t[1] === "int" ? "int" : "num"), (a, pos) => { const y = numArg(a[1], "mod", pos); if (y === 0) fail("0으로 나눌 수 없다(MOD)", pos); return numArg(a[0], "mod", pos) % y; }],
    power: [2, 2, () => "num", (a, pos) => Math.pow(numArg(a[0], "power", pos), numArg(a[1], "power", pos))],
    sqrt: [1, 1, () => "num", (a, pos) => { const x = numArg(a[0], "sqrt", pos); if (x < 0) fail("음수의 제곱근은 구할 수 없다", pos); return Math.sqrt(x); }],
    ln: [1, 1, () => "num", (a, pos) => { const x = numArg(a[0], "ln", pos); if (x <= 0) fail("0 이하의 로그는 구할 수 없다", pos); return Math.log(x); }],
    log: [1, 2, () => "num", (a, pos) => { const x = numArg(a[a.length - 1], "log", pos), b = a.length > 1 ? numArg(a[0], "log", pos) : 10; if (x <= 0) fail("0 이하의 로그는 구할 수 없다", pos); return Math.log(x) / Math.log(b); }],
    date_part: [2, 2, () => "int", (a, pos) => datePart(a[0], dateArg(a[1], "extract", pos), pos)],
    date_trunc: [2, 2, () => "date", (a, pos) => {
      const d = dateArg(a[1], "date_trunc", pos), f = String(a[0]).toLowerCase();
      if (f === "year") return d.slice(0, 4) + "-01-01";
      if (f === "quarter") { const m = +d.slice(5, 7); return d.slice(0, 5) + String(m - ((m - 1) % 3)).padStart(2, "0") + "-01"; }
      if (f === "month") return d.slice(0, 7) + "-01";
      if (f === "week") { const k = dateDays(d.slice(0, 10)), dow = (new Date(k * 86400000).getUTCDay() + 6) % 7; return daysDate(k - dow); }
      if (f === "day") return d.slice(0, 10);
      return fail(`DATE_TRUNC가 모르는 단위 '${a[0]}'(year, quarter, month, week, day)`, pos);
    }],
    to_char: [2, 2, () => "text", (a, pos) => {
      if (typeof a[0] === "number") return fmtNum(a[0]);
      const d = dateArg(a[0], "to_char", pos), m = DATE_RE.exec(d);
      return String(a[1]).replace(/YYYY|YY|MM|DD|Q/g, (k) => (k === "YYYY" ? m[1] : k === "YY" ? m[1].slice(2) : k === "MM" ? m[2] : k === "DD" ? m[3] : String(Math.floor((+m[2] - 1) / 3) + 1)));
    }],
    make_date: [3, 3, () => "date", (a, pos) => checkDate(String(numArg(a[0], "make_date", pos)).padStart(4, "0") + "-" + String(a[1]).padStart(2, "0") + "-" + String(a[2]).padStart(2, "0"), pos)],
  };
  function trimWith(s, chars, l, r) {
    const set = new Set(Array.from(chars)), cs = Array.from(s);
    let i = 0, j = cs.length;
    if (l) while (i < j && set.has(cs[i])) i++;
    if (r) while (j > i && set.has(cs[j - 1])) j--;
    return cs.slice(i, j).join("");
  }
  function pad(s, n, fill, left) {
    const cs = Array.from(s);
    if (n <= cs.length) return cs.slice(0, Math.max(0, n)).join("");
    if (!fill) return s;
    let p = ""; while (Array.from(p).length < n - cs.length) p += fill;
    p = Array.from(p).slice(0, n - cs.length).join("");
    return left ? p + s : s + p;
  }
  function compileFn(n, C) {
    const name = n.name, pos = n.pos;
    if (n.over) return compileWindow(n, C);
    if (AGG.has(name)) return compileAgg(n, C);
    if (WIN_ONLY.has(name)) fail(`${name.toUpperCase()}()는 윈도 함수라 OVER (…)와 함께 써야 한다`, pos);
    if (n.filter) fail("FILTER는 집계 함수에만 쓸 수 있다", pos);
    if (n.star || n.distinct) fail(`${name.toUpperCase()}에는 ${n.star ? "*" : "DISTINCT"}를 쓸 수 없다`, pos);
    if (name === "grouping") {
      const sc = C.scope;
      if (!sc.group) fail("GROUPING()은 GROUP BY가 있는 질의에서만 쓴다", pos);
      const idx = n.args.map((a) => { const j = sc.group.exprKeys.get(exprKey(a, sc.base)); if (j === undefined) fail("GROUPING()의 인수는 GROUP BY 식이어야 한다", a.pos); return j; });
      return { f: (e) => idx.reduce((acc, j) => acc * 2 + ((e.gmask >> j) & 1 ? 0 : 1), 0), t: "int", name: "grouping" };
    }
    const args = n.args.map((a) => compile(a, C));
    const fs = args.map((a) => a.f);
    if (name === "coalesce" || name === "greatest" || name === "least") {
      if (!args.length) fail(`${name.toUpperCase()}에는 인수가 하나 이상 필요하다`, pos);
      const t = unifyTypes(args.map((a) => a.t), name.toUpperCase(), pos);
      const gs = args.map((a) => coerceTo(a, t, pos).f);
      if (name === "coalesce") return { f: (e) => { for (const g of gs) { const v = g(e); if (v !== null) return v; } return null; }, t, name };
      const sgn = name === "greatest" ? 1 : -1;
      return { f: (e) => { let best = null; for (const g of gs) { const v = g(e); if (v !== null && (best === null || sgn * cmpVals(v, best) > 0)) best = v; } return best; }, t, name };
    }
    if (name === "nullif") {
      if (args.length !== 2) fail("NULLIF에는 인수가 2개 필요하다", pos);
      const a = args[0].f, b = coerceTo(args[1], args[0].t, pos).f;
      return { f: (e) => { const x = a(e); if (x === null) return null; const y = b(e); return y !== null && cmpVals(x, y) === 0 ? null : x; }, t: args[0].t === "unknown" ? "text" : args[0].t, name };
    }
    if (name === "concat") return { f: (e) => fs.map((g) => g(e)).filter((v) => v !== null).map(textOf).join(""), t: "text", name };
    if (name === "concat_ws") return { f: (e) => { const vs = fs.map((g) => g(e)); if (vs[0] === null) return null; return vs.slice(1).filter((v) => v !== null).map(textOf).join(textOf(vs[0])); }, t: "text", name };
    const spec = SCALAR[name === "substring" ? "substr" : name === "trim" ? "btrim" : name === "position" ? "strpos" : name];
    if (!spec) {
      if (name === "generate_series") fail("generate_series는 FROM 절에 쓴다", pos);
      fail(`함수 ${josa(name.toUpperCase() + "()", "이/가")} 없다.${hint(name, Object.keys(SCALAR).concat(["coalesce", "nullif", "greatest", "least", "concat", ...AGG]))}`, pos);
    }
    const [mn, mx, tf, impl] = spec;
    if (args.length < mn || args.length > mx) fail(`${name.toUpperCase()}에는 인수가 ${mn === mx ? mn : mn + "~" + mx}개 필요하다(${args.length}개가 왔다)`, pos);
    const types = args.map((a) => a.t);
    const t = tf(types);
    const k = fs.length;
    return {
      f: (e) => {
        const vals = new Array(k);
        for (let i = 0; i < k; i++) { const v = fs[i](e); if (v === null) return null; vals[i] = v; }
        return impl(vals, pos);
      }, t, name: n.display || name,
    };
  }

  /* 집계 함수 */
  function compileAgg(n, C) {
    const name = n.name, pos = n.pos;
    if (C.inAgg) fail("집계 함수 안에 집계 함수를 넣을 수 없다", pos);
    if (!C.aggs) fail(`집계 함수 ${name.toUpperCase()}는 ${C.clause}에 쓸 수 없다${C.clause === "WHERE" ? "(그룹 조건은 HAVING에 쓴다)" : ""}`, pos);
    const AC = Object.assign({}, C, { scope: C.aggScope, inAgg: true, wins: null, clause: "집계 함수의 인수" });
    if (n.star && name !== "count") fail(`${name.toUpperCase()}(*)는 없다(COUNT(*)만 있다)`, pos);
    if (!n.star && !n.args.length) fail(`${name.toUpperCase()}에는 인수가 필요하다`, pos);
    const want = name === "string_agg" ? 2 : 1;
    if (!n.star && n.args.length !== want) fail(`${name.toUpperCase()}에는 인수가 ${want}개 필요하다`, pos);
    const args = n.star ? [] : n.args.map((a) => compile(a, AC));
    const at = args.length ? args[0].t : "int";
    if ((name === "sum" || name === "avg") && !["int", "num", "null", "any", "unknown"].includes(at)) fail(`${name.toUpperCase()}는 수에만 쓸 수 있다(${TYPE_NAMES[at]} 열이 왔다)`, pos);
    if ((name === "bool_and" || name === "bool_or" || name === "every") && !["bool", "null", "any"].includes(at)) fail(`${name.toUpperCase()}는 boolean에만 쓸 수 있다`, pos);
    const filter = n.filter ? compile(n.filter, AC).f : null;
    const t = name === "count" ? "int" : name === "avg" ? "num" : name === "sum" ? (at === "int" ? "int" : "num") : name === "string_agg" ? "text" : name.startsWith("bool") || name === "every" ? "bool" : at === "unknown" ? "text" : at;
    const spec = { name, star: n.star, distinct: n.distinct, args: args.map((a) => a.f), filter, t, text: unparse(n) };
    let idx = C.aggs.findIndex((a) => a.text === spec.text);   // 같은 집계는 한 번만 계산한다
    if (idx < 0) idx = C.aggs.push(spec) - 1;
    return { f: (e) => e.aggs[idx], t, name: name };
  }
  function makeAcc(name, distinct) {
    let acc;
    switch (name) {
      case "count": acc = { n: 0, add(v) { if (v !== null) this.n++; }, res() { return this.n; } }; break;
      case "sum": acc = { s: null, add(v) { if (v !== null) this.s = this.s === null ? v : this.s + v; }, res() { return this.s; } }; break;
      case "avg": acc = { s: 0, n: 0, add(v) { if (v !== null) { this.s += v; this.n++; } }, res() { return this.n ? this.s / this.n : null; } }; break;
      case "min": acc = { m: null, add(v) { if (v !== null && (this.m === null || cmpVals(v, this.m) < 0)) this.m = v; }, res() { return this.m; } }; break;
      case "max": acc = { m: null, add(v) { if (v !== null && (this.m === null || cmpVals(v, this.m) > 0)) this.m = v; }, res() { return this.m; } }; break;
      case "string_agg": acc = { p: null, add(v, sep) { if (v === null) return; this.p = this.p === null ? textOf(v) : this.p + (sep === null || sep === undefined ? "" : textOf(sep)) + textOf(v); }, res() { return this.p; } }; break;
      case "bool_and": case "every": acc = { b: null, add(v) { if (v !== null) this.b = this.b === null ? v : this.b && v; }, res() { return this.b; } }; break;
      case "bool_or": acc = { b: null, add(v) { if (v !== null) this.b = this.b === null ? v : this.b || v; }, res() { return this.b; } }; break;
      default: acc = { add() {}, res() { return null; } };
    }
    if (!distinct) return acc;
    const seen = new Set(), inner = acc;
    return { add(v, x) { if (v === null) return; const k = keyPart(v); if (seen.has(k)) return; seen.add(k); inner.add(v, x); }, res() { return inner.res(); } };
  }

  /* 윈도 함수 */
  function compileWindow(n, C) {
    const name = n.name, pos = n.pos;
    if (!C.wins) fail(`윈도 함수 ${name.toUpperCase()}는 ${C.clause}에 쓸 수 없다${C.clause === "WHERE" ? "(윈도 결과로 거르려면 서브쿼리나 CTE로 감싼 뒤 바깥 WHERE에 쓴다)" : ""}`, pos);
    if (!AGG.has(name) && !WIN_ONLY.has(name)) fail(`${name.toUpperCase()}는 윈도 함수가 아니다`, pos);
    if (n.distinct) fail("윈도 함수에는 DISTINCT를 쓸 수 없다", pos);
    let w = n.over;
    if (w.ref) {
      const def = C.windowDefs && C.windowDefs[w.ref];
      if (!def) fail(`윈도 ${josa('"' + w.ref + '"', "이/가")} 없다(WINDOW 절에 정의한다)`, pos);
      w = { partition: def.partition.length ? def.partition : w.partition, order: w.order || def.order, frame: w.frame || def.frame };
    }
    const WC = Object.assign({}, C, { wins: null, clause: "윈도 함수의 인수" });
    const partition = w.partition.map((e) => compile(e, WC).f);
    const order = w.order ? w.order.map((o) => ({ f: compile(o.e, WC).f, desc: o.desc, nullsFirst: o.nullsFirst })) : null;
    let frame = null;
    if (w.frame) {
      const cb = (b) => {
        if (b.kind !== "preceding" && b.kind !== "following") return { kind: b.kind };
        const X = compile(b.e, Object.assign({}, WC, { aggs: null, clause: "프레임 오프셋" }));
        const v = X.f({ row: [], outer: null });
        if (typeof v !== "number" || v < 0) fail("프레임 오프셋은 0 이상의 수여야 한다", w.frame.pos);
        return { kind: b.kind, n: v };
      };
      frame = { mode: w.frame.mode, start: cb(w.frame.start), end: cb(w.frame.end) };
      if (frame.mode === "range" && (frame.start.n != null || frame.end.n != null) && (!order || order.length !== 1)) fail("RANGE에 n PRECEDING/FOLLOWING을 쓰려면 ORDER BY 열이 하나여야 한다", w.frame.pos);
    }
    if (n.star && name !== "count") fail(`${name.toUpperCase()}(*)는 없다`, pos);
    const args = n.args.map((a) => compile(a, WC));
    const need = { row_number: [0, 0], rank: [0, 0], dense_rank: [0, 0], percent_rank: [0, 0], cume_dist: [0, 0], ntile: [1, 1], lag: [1, 3], lead: [1, 3], first_value: [1, 1], last_value: [1, 1], nth_value: [2, 2] }[name] || (n.star ? [0, 0] : name === "string_agg" ? [2, 2] : [1, 1]);
    if (args.length < need[0] || args.length > need[1]) fail(`${name.toUpperCase()}에는 인수가 ${need[0] === need[1] ? need[0] : need[0] + "~" + need[1]}개 필요하다`, pos);
    if (name === "lag" || name === "lead") { if (args[2]) args[2] = coerceTo(args[2], args[0].t, pos); }
    const at = args.length ? args[0].t : "int";
    if ((name === "sum" || name === "avg") && !["int", "num", "null", "any", "unknown"].includes(at)) fail(`${name.toUpperCase()}는 수에만 쓸 수 있다`, pos);
    const t = { row_number: "int", rank: "int", dense_rank: "int", ntile: "int", percent_rank: "num", cume_dist: "num", count: "int", avg: "num", string_agg: "text" }[name] || (name === "sum" ? (at === "int" ? "int" : "num") : at === "unknown" ? "text" : at);
    const filter = n.filter ? compile(n.filter, WC).f : null;
    const spec = { name, star: n.star, args: args.map((a) => a.f), partition, order, frame, filter, t, text: unparse(n), pos };
    const idx = C.wins.push(spec) - 1;
    return { f: (e) => e.wins[idx], t, name };
  }
  function computeWindows(envs, specs) {
    const N = envs.length;
    for (const e of envs) e.wins = new Array(specs.length);
    specs.forEach((w, wi) => {
      const parts = new Map();
      for (let i = 0; i < N; i++) {
        const k = w.partition.length ? w.partition.map((f) => keyPart(f(envs[i]))).join("\u0001") : "";
        let p = parts.get(k); if (!p) { p = []; parts.set(k, p); } p.push(i);
      }
      for (let P of parts.values()) {
        const m = P.length;
        let ok = null;
        if (w.order) {
          const keys = new Map();
          for (const i of P) keys.set(i, w.order.map((o) => o.f(envs[i])));
          P = P.slice().sort((a, b) => {
            const ka = keys.get(a), kb = keys.get(b);
            for (let j = 0; j < w.order.length; j++) { const c = sortCmp(ka[j], kb[j], w.order[j].desc, w.order[j].nullsFirst); if (c) return c; }
            return a - b;
          });
          ok = P.map((i) => keys.get(i));
        }
        const same = (a, b) => { if (!ok) return true; for (let j = 0; j < ok[a].length; j++) { const x = ok[a][j], y = ok[b][j]; if (x === null || y === null) { if (x !== y) return false; } else if (cmpVals(x, y) !== 0) return false; } return true; };
        const ps = new Int32Array(m), pe = new Int32Array(m), gn = new Int32Array(m);
        for (let p = 0; p < m; p++) { if (p > 0 && same(p - 1, p)) { ps[p] = ps[p - 1]; gn[p] = gn[p - 1]; } else { ps[p] = p; gn[p] = p ? gn[p - 1] + 1 : 0; } }
        for (let p = m - 1; p >= 0; p--) pe[p] = p < m - 1 && ps[p + 1] === ps[p] ? pe[p + 1] : p;
        const E = P.map((i) => envs[i]);
        const vals = windowValues(w, E, m, ps, pe, gn, ok);
        for (let p = 0; p < m; p++) E[p].wins[wi] = vals[p];
      }
    });
  }
  function frameOf(w, p, m, ps, pe, ok) {
    const fr = w.frame || { mode: "range", start: { kind: "upreceding" }, end: { kind: "current" } };
    const rows = fr.mode === "rows";
    const desc = w.order && w.order[0] && w.order[0].desc;
    const kv = (q) => { const v = ok ? ok[q][0] : null; return v === null ? null : desc ? -v : v; };
    const bound = (b, isStart) => {
      switch (b.kind) {
        case "upreceding": return 0;
        case "ufollowing": return m - 1;
        case "current": return rows ? p : isStart ? ps[p] : pe[p];
        default: {
          const off = b.kind === "preceding" ? -b.n : b.n;
          if (rows) return p + off;
          const cur = kv(p);
          if (cur === null) return isStart ? ps[p] : pe[p];
          if (typeof cur !== "number") fail("RANGE의 n PRECEDING/FOLLOWING은 수 정렬 키에만 쓸 수 있다", w.pos);
          const target = cur + off;
          if (isStart) { for (let q = 0; q < m; q++) { const v = kv(q); if (v !== null && v >= target) return q; } return m; }
          for (let q = m - 1; q >= 0; q--) { const v = kv(q); if (v !== null && v <= target) return q; }
          return -1;
        }
      }
    };
    return [Math.max(0, bound(fr.start, true)), Math.min(m - 1, bound(fr.end, false))];
  }
  function windowValues(w, E, m, ps, pe, gn, ok) {
    const out = new Array(m), a0 = w.args[0];
    switch (w.name) {
      case "row_number": for (let p = 0; p < m; p++) out[p] = p + 1; return out;
      case "rank": for (let p = 0; p < m; p++) out[p] = ps[p] + 1; return out;
      case "dense_rank": for (let p = 0; p < m; p++) out[p] = gn[p] + 1; return out;
      case "percent_rank": for (let p = 0; p < m; p++) out[p] = m > 1 ? ps[p] / (m - 1) : 0; return out;
      case "cume_dist": for (let p = 0; p < m; p++) out[p] = (pe[p] + 1) / m; return out;
      case "ntile": {
        for (let p = 0; p < m; p++) {
          const k = a0(E[p]);
          if (k === null) { out[p] = null; continue; }
          if (typeof k !== "number" || k <= 0) fail("NTILE의 인수는 양의 정수여야 한다", w.pos);
          const q = Math.floor(m / k), r = m % k;
          out[p] = q === 0 ? p + 1 : p < r * (q + 1) ? Math.floor(p / (q + 1)) + 1 : r + Math.floor((p - r * (q + 1)) / q) + 1;
        }
        return out;
      }
      case "lag": case "lead": {
        const sgn = w.name === "lag" ? -1 : 1;
        for (let p = 0; p < m; p++) {
          const k = w.args[1] ? w.args[1](E[p]) : 1;
          if (k === null) { out[p] = null; continue; }
          const q = p + sgn * k;
          out[p] = q >= 0 && q < m ? a0(E[q]) : w.args[2] ? w.args[2](E[p]) : null;
        }
        return out;
      }
      case "first_value": case "last_value": case "nth_value": {
        for (let p = 0; p < m; p++) {
          const [s, e] = frameOf(w, p, m, ps, pe, ok);
          let q = w.name === "first_value" ? s : w.name === "last_value" ? e : -1;
          if (w.name === "nth_value") { const k = w.args[1](E[p]); if (typeof k !== "number" || k <= 0) fail("NTH_VALUE의 n은 양의 정수여야 한다", w.pos); q = s + k - 1; }
          out[p] = s <= e && q >= s && q <= e ? a0(E[q]) : null;
        }
        return out;
      }
      default: {
        // 집계 OVER (…): 프레임 안의 행을 모은다. 시작이 UNBOUNDED PRECEDING이면 앞에서부터 이어서 더한다.
        const vals = new Array(m), seps = new Array(m), use = new Array(m);
        for (let p = 0; p < m; p++) {
          use[p] = !w.filter || w.filter(E[p]) === true;
          vals[p] = w.star ? 1 : a0(E[p]);
          if (w.args[1]) seps[p] = w.args[1](E[p]);
        }
        const fr = w.frame || { start: { kind: "upreceding" } };
        if (fr.start.kind === "upreceding") {
          const acc = makeAcc(w.name, false);
          let cur = -1;
          for (let p = 0; p < m; p++) {
            const [, e] = frameOf(w, p, m, ps, pe, ok);
            while (cur < e) { cur++; if (use[cur]) acc.add(vals[cur], seps[cur]); }
            out[p] = acc.res();
          }
          return out;
        }
        for (let p = 0; p < m; p++) {
          const [s, e] = frameOf(w, p, m, ps, pe, ok);
          const acc = makeAcc(w.name, false);
          for (let q = s; q <= e; q++) if (use[q]) acc.add(vals[q], seps[q]);
          out[p] = acc.res();
        }
        return out;
      }
    }
  }

  /* ------------------------------------------------------------ 서브쿼리 */
  function subplan(sub, C, kind) {
    const ctx = C.ctx;
    const mark = { boundary: C.scope, correlated: false };
    ctx.subStack.push(mark);
    let P;
    try { P = prepareQuery(sub, ctx, C.scope); } finally { ctx.subStack.pop(); }
    const node = mkPlan("SubPlan", `${kind} 서브쿼리${mark.correlated ? " (상관: 바깥 행마다 실행)" : " (한 번 실행)"}`, [P.plan]);
    node.correlated = mark.correlated;
    if (C.subplans) C.subplans.push(node);
    let cache = null;
    return {
      cols: P.cols, memo: new WeakMap(),
      rows(env) {
        if (!mark.correlated && cache) return cache;
        ctx.stats.subqueryEvals++;
        const r = P.run(env);
        node.loops++; node.actualRows += r.length;
        if (!mark.correlated) cache = r;
        return r;
      },
    };
  }

  /* ------------------------------------------------------------ 계획 노드 */
  function mkPlan(op, detail, children, extra) {
    const n = { op, detail: detail || "", children: children || [], estRows: null, actualRows: 0, loops: 0 };
    if (extra) Object.assign(n, extra);
    return n;
  }
  const count = (node, rows) => { node.loops++; node.actualRows += rows.length; return rows; };

  /* ------------------------------------------------------------ 통계와 추정(EXPLAIN의 estRows) */
  const STATS = new WeakMap();
  function colStats(rows, idx) {
    let m = STATS.get(rows);
    if (!m) { m = new Map(); STATS.set(rows, m); }
    let s = m.get(idx);
    if (s) return s;
    const seen = new Set(); let nulls = 0, min = null, max = null;
    for (const r of rows) {
      const v = r[idx];
      if (v === null) { nulls++; continue; }
      seen.add(keyPart(v));
      const x = typeof v === "number" ? v : typeof v === "string" ? dateDays(v) : null;
      if (x !== null) { if (min === null || x < min) min = x; if (max === null || x > max) max = x; }
    }
    s = { n: rows.length, ndv: Math.max(1, seen.size), nullFrac: rows.length ? nulls / rows.length : 0, min, max };
    m.set(idx, s);
    return s;
  }
  function constVal(n, ctx) {
    if (!n) return undefined;
    if (n.k === "paren") return constVal(n.e, ctx);
    if (n.k === "lit") return n.t === "unknown" && n.v !== null && !isNaN(+n.v) && n.v.trim() !== "" ? +n.v : n.v;
    if (n.k === "param") return ctx && ctx.params ? ctx.params[n.n - 1] : undefined;
    if (n.k === "neg") { const v = constVal(n.e, ctx); return typeof v === "number" ? -v : undefined; }
    return undefined;
  }
  function baseColOf(n, scope, db) {
    if (!n) return null;
    if (n.k === "paren") return baseColOf(n.e, scope, db);
    if (n.k !== "col") return null;
    const r = lookup(scope, n.table, n.name);
    if (r.count !== 1) return null;
    const c = scope.cols[r.idx];
    if (!c.base || !db.tables[c.base]) return null;
    const t = db.tables[c.base], i = t.columns.findIndex((x) => x.name === c.baseCol);
    return i < 0 ? null : { t, i, name: c.baseCol, leaf: c.leaf };
  }
  function selectivity(e, scope, ctx) {
    const db = ctx.db;
    if (!e) return 1;
    if (e.k === "paren") return selectivity(e.e, scope, ctx);
    if (e.k === "bin" && e.op === "and") return selectivity(e.l, scope, ctx) * selectivity(e.r, scope, ctx);
    if (e.k === "bin" && e.op === "or") { const a = selectivity(e.l, scope, ctx), b = selectivity(e.r, scope, ctx); return a + b - a * b; }
    if (e.k === "not") return 1 - selectivity(e.e, scope, ctx);
    const frac = (st, v) => {
      const x = typeof v === "number" ? v : typeof v === "string" ? dateDays(v) : null;
      if (x === null || st.min === null || st.max === null) return null;
      if (st.max === st.min) return x >= st.max ? 1 : 0;
      return Math.min(1, Math.max(0, (x - st.min) / (st.max - st.min)));
    };
    if (e.k === "bin" && CMP_FN[e.op]) {
      let c = baseColOf(e.l, scope, db), v = constVal(e.r, ctx), op = e.op;
      if (!c || v === undefined) { c = baseColOf(e.r, scope, db); v = constVal(e.l, ctx); op = { "<": ">", ">": "<", "<=": ">=", ">=": "<=" }[op] || op; }
      if (c && v !== undefined) {
        const st = colStats(c.t.rows, c.i), nn = 1 - st.nullFrac;
        if (v === null) return 0;
        if (op === "=") return nn / st.ndv;
        if (op === "<>") return nn * (1 - 1 / st.ndv);
        const f = frac(st, v);
        if (f === null) return 1 / 3;
        return nn * (op === "<" || op === "<=" ? f : 1 - f);
      }
      const a = baseColOf(e.l, scope, db), b = baseColOf(e.r, scope, db);
      if (a && b && e.op === "=") return 1 / Math.max(colStats(a.t.rows, a.i).ndv, colStats(b.t.rows, b.i).ndv);
      return e.op === "=" ? 0.005 : 1 / 3;
    }
    if (e.k === "between") {
      const c = baseColOf(e.e, scope, db), lo = constVal(e.lo, ctx), hi = constVal(e.hi, ctx);
      if (c && lo !== undefined && hi !== undefined) {
        const st = colStats(c.t.rows, c.i), a = frac(st, lo), b = frac(st, hi);
        const s = a === null || b === null ? 1 / 9 : Math.max(0, b - a) * (1 - st.nullFrac);
        return e.not ? 1 - s : s;
      }
      return 1 / 9;
    }
    if (e.k === "inlist") {
      const c = baseColOf(e.e, scope, db);
      const s = c ? Math.min(1, e.list.length / colStats(c.t.rows, c.i).ndv) : Math.min(1, e.list.length * 0.005);
      return e.not ? 1 - s : s;
    }
    if (e.k === "isnull") { const c = baseColOf(e.e, scope, db); const s = c ? colStats(c.t.rows, c.i).nullFrac : 0.005; return e.not ? 1 - s : s; }
    if (e.k === "like") { const p = constVal(e.pat, ctx); const s = typeof p === "string" && !/^[%_]/.test(p) ? 0.05 : 0.1; return e.not ? 1 - s : s; }
    return 1 / 3;
  }
  // 이름표용 인덱스 찾기: CREATE INDEX(첫 열), 기본 키, UNIQUE
  function indexOn(db, table, col) {
    for (const ix of db.indexes || []) if (ix.table === table && ix.cols[0] === col) return ix.name;
    const t = db.tables[table];
    if (t && t.pk && t.pk[0] === col) return table + "_pkey";
    if (t) for (const u of t.uniques || []) if (u[0] === col) return table + "_" + u.join("_") + "_key";
    return null;
  }
  function indexCond(e, scope, db) {
    if (e.k === "paren") return indexCond(e.e, scope, db);
    const constish = (x) => x && !collectCols(x, []).length && !hasSub(x);
    let c = null;
    if (e.k === "bin" && CMP_FN[e.op] && e.op !== "<>") c = (constish(e.r) && baseColOf(e.l, scope, db)) || (constish(e.l) && baseColOf(e.r, scope, db));
    else if (e.k === "between" && !e.not && constish(e.lo) && constish(e.hi)) c = baseColOf(e.e, scope, db);
    else if (e.k === "inlist" && !e.not && e.list.every(constish)) c = baseColOf(e.e, scope, db);
    if (!c) return null;
    const name = indexOn(db, c.t.name, c.name);
    return name ? { name, text: unparse(e) } : null;
  }

  /* ------------------------------------------------------------ FROM: 스캔과 조인 */
  function renameCols(cols, aliases, pos, what) {
    if (!aliases) return cols;
    if (aliases.length > cols.length) fail(`${what}에는 열이 ${cols.length}개뿐인데 별칭이 ${aliases.length}개다`, pos);
    return cols.map((c, i) => (i < aliases.length ? Object.assign({}, c, { name: aliases[i] }) : c));
  }
  const viewCache = new Map();
  function makeLeaf(node, ctx, outer) {
    const db = ctx.db;
    if (node.k === "subquery") {
      const P = prepareQuery(node.q, ctx, outer);
      const alias = node.alias || "subquery";
      const cols = renameCols(P.cols.map((c) => ({ name: c.name, type: c.type })), node.colAliases, node.pos, "파생 테이블");
      const plan = mkPlan(node.q.body.k === "values" && !node.q.orderBy ? "Values" : "Subquery Scan", alias, [P.plan]);
      return { alias, cols, plan, produce: (env) => P.run(env) };
    }
    if (node.k === "func") {
      if (node.name !== "generate_series") fail(`FROM에 쓸 수 있는 함수는 generate_series뿐이다(${node.name})`, node.pos);
      if (node.args.length < 2 || node.args.length > 3) fail("generate_series(시작, 끝[, 간격])", node.pos);
      const C = { scope: new Scope([], outer), aggs: null, wins: null, clause: "FROM의 함수", ctx, subplans: [] };
      const fs = node.args.map((a) => compile(a, C));
      const isDate = fs[0].t === "date";
      const alias = node.alias || "generate_series";
      const cols = renameCols([{ name: alias, type: isDate ? "date" : fs.some((x) => x.t === "num") ? "num" : "int" }], node.colAliases, node.pos, "generate_series");
      const plan = mkPlan("Function Scan", "generate_series" + (alias !== "generate_series" ? " AS " + alias : ""), []);
      return {
        alias, cols, plan,
        produce: (env) => {
          const ev = { row: [], outer: env };
          let a = fs[0].f(ev), b = fs[1].f(ev);
          const st = fs[2] ? fs[2].f(ev) : 1;
          if (a === null || b === null || st === null) return [];
          if (typeof st !== "number" || st === 0) fail("generate_series의 간격은 0이 아닌 수여야 한다", node.pos);
          if (isDate) { a = dateDays(a); b = dateDays(b); }
          const out = [];
          for (let x = a; st > 0 ? x <= b : x >= b; x += st) { out.push([isDate ? daysDate(x) : x]); if (out.length > MAX_ROWS) fail("generate_series가 너무 많은 행을 만든다", node.pos); }
          return out;
        },
      };
    }
    const name = node.name, alias = node.alias || name;
    for (let i = ctx.ctes.length - 1; i >= 0; i--) {
      const info = ctx.ctes[i].get(name);
      if (!info) continue;
      const cols = renameCols(info.cols.map((c) => ({ name: c.name, type: c.type })), node.colAliases, node.pos, "CTE " + name);
      const plan = mkPlan("CTE Scan", name + (alias !== name ? " AS " + alias : ""), []);
      info.refs++;
      return { alias, cols, plan, produce: (env) => (info.working ? info.working : info.get(env)) };
    }
    if (db.views && db.views[name]) {
      const v = db.views[name];
      if (ctx.viewDepth > 20) fail("뷰가 자기 자신을 참조한다", node.pos);
      let q = viewCache.get(v.sql);
      if (!q) { q = new Parser(v.sql).query(); viewCache.set(v.sql, q); }
      ctx.viewDepth = (ctx.viewDepth || 0) + 1;
      const savedCtes = ctx.ctes; ctx.ctes = [];
      let P;
      try { P = prepareQuery(q, ctx, null); } finally { ctx.ctes = savedCtes; ctx.viewDepth--; }
      let cols = P.cols.map((c) => ({ name: c.name, type: c.type }));
      if (v.cols) cols = renameCols(cols, v.cols, node.pos, "뷰 " + name);
      cols = renameCols(cols, node.colAliases, node.pos, "뷰 " + name);
      const plan = mkPlan("Subquery Scan", "뷰 " + name + (alias !== name ? " AS " + alias : ""), [P.plan]);
      return { alias, cols, plan, produce: (env) => P.run(env) };
    }
    const t = db.tables[name];
    if (!t) fail(`테이블 ${josa('"' + name + '"', "이/가")} 없다.${hint(name, Object.keys(db.tables).concat(Object.keys(db.views || {})))}`, node.pos);
    const cols = renameCols(t.columns.map((c) => ({ name: c.name, type: typeClass(c.type) || "any", base: t.name, baseCol: c.name })), node.colAliases, node.pos, "테이블 " + name);
    const plan = mkPlan("Seq Scan", name + (alias !== name ? " AS " + alias : ""), [], { table: name });
    plan.estRows = t.rows.length;
    return { alias, cols, plan, table: t, produce: () => { ctx.stats.rowsScanned += t.rows.length; return t.rows; } };
  }
  function visibleIdx(cols, name) {
    let idx = -1, n = 0;
    cols.forEach((c, i) => { if (!c.hidden && c.name === name) { idx = i; n++; } });
    return n > 1 ? -2 : idx;
  }
  function compileCond(e, scope, clause, ctx, subs) {
    const X = compile(e, { scope, aggs: null, wins: null, clause, ctx, subplans: subs });
    boolCheck(X, clause, e.pos);
    return X.f;
  }
  const andF = (fs) => (fs.length === 1 ? fs[0] : (e) => { let u = false; for (const f of fs) { const v = f(e); if (v === false) return false; if (v === null) u = true; } return u ? null : true; });
  function prepareFrom(ast, ctx, outer, conj) {
    const leaves = [], aliasSeen = new Set();
    function build(node) {
      if (node.k === "join") return buildJoin(node, build(node.l), build(node.r));
      const leaf = makeLeaf(node, ctx, outer);
      leaf.id = leaves.length; leaves.push(leaf);
      if (aliasSeen.has(leaf.alias)) fail(`테이블 이름 ${josa('"' + leaf.alias + '"', "이/가")} FROM에 두 번 나온다(같은 테이블을 두 번 쓰려면 별칭을 다르게 준다)`, node.pos);
      aliasSeen.add(leaf.alias);
      leaf.cols = leaf.cols.map((c) => Object.assign({}, c, { table: leaf.alias, leaf: leaf.id }));
      return { kind: "leaf", leaf, cols: leaf.cols, leafIds: [leaf.id], conds: [], pushed: [] };
    }
    function buildJoin(node, l, r) {
      let using = node.using || null;
      if (node.natural) {
        using = [];
        for (const c of l.cols) if (!c.hidden && r.cols.some((d) => !d.hidden && d.name === c.name) && !using.includes(c.name)) using.push(c.name);
      }
      const merged = [], lHide = new Set(), rHide = new Set(), usingKeys = [];
      if (using) for (const name of using) {
        const li = visibleIdx(l.cols, name), ri = visibleIdx(r.cols, name);
        if (li === -1 || ri === -1) fail(`USING의 열 ${josa('"' + name + '"', "이/가")} ${li === -1 ? "왼쪽" : "오른쪽"} 테이블에 없다`, node.pos);
        if (li === -2 || ri === -2) fail(`USING의 열 ${josa('"' + name + '"', "이/가")} 모호하다`, node.pos);
        if (!compatible(l.cols[li].type, r.cols[ri].type)) fail(`USING 열 ${name}의 자료형이 맞지 않는다`, node.pos);
        lHide.add(li); rHide.add(ri); usingKeys.push([li, ri]);
        merged.push({ table: null, name, type: unifyTypes([l.cols[li].type, r.cols[ri].type], "USING 열", node.pos), leaf: null, merged: true, src: [li, ri] });
      }
      const cols = merged.concat(l.cols.map((c, i) => (lHide.has(i) ? Object.assign({}, c, { hidden: true }) : c)), r.cols.map((c, i) => (rHide.has(i) ? Object.assign({}, c, { hidden: true }) : c)));
      const jt = node.natural && !using.length && node.jt === "inner" ? "cross" : node.jt;
      return { kind: "join", node, jt, l, r, cols, merged, usingKeys, using, leafIds: l.leafIds.concat(r.leafIds), conds: node.on ? splitAnd(node.on).map((e) => ({ e, clause: "JOIN 조건(ON)" })) : [], pushed: [] };
    }
    const root = build(ast);
    let residual = null;
    if (conj) {
      residual = [];
      for (const c of conj) { const t = pushTarget(root, c); if (t) t.pushed.push(c); else residual.push(c); }
    }
    compileNode(root, ctx, outer);
    return { cols: root.cols, run: root.run, plan: root.plan, leaves, residual, root };
  }
  function pushTarget(root, c) {
    if (hasSub(c) || hasAgg(c) || hasWin(c)) return null;
    const refs = collectCols(c, []), S = new Set(), sc = new Scope(root.cols, null);
    for (const ref of refs) {
      const r = lookup(sc, ref.table, ref.name);
      if (r.count > 1) return null;
      if (r.count === 0) { if (ref.table && r.tableSeen) return null; continue; }
      const col = root.cols[r.idx];
      if (col.merged) return null;
      S.add(col.leaf);
    }
    if (!S.size) return null;
    let node = root;
    for (;;) {
      if (node.kind === "leaf") return node;
      const ids = [...S], inL = ids.every((id) => node.l.leafIds.includes(id)), inR = ids.every((id) => node.r.leafIds.includes(id));
      const jt = node.jt;
      if (inL && (jt === "inner" || jt === "cross" || jt === "left")) { node = node.l; continue; }
      if (inR && (jt === "inner" || jt === "cross" || jt === "right")) { node = node.r; continue; }
      if (!inL && !inR && (jt === "inner" || jt === "cross")) return node;
      return null;
    }
  }
  function hashable(a, b) { return (isNumT(a) && isNumT(b)) || ((a === "text" || a === "date") && (b === "text" || b === "date")); }
  function compileNode(node, ctx, outer) {
    const subs = [];
    if (node.kind === "leaf") {
      const leaf = node.leaf, plan = leaf.plan, sc = new Scope(node.cols, outer);
      const fs = node.pushed.map((e) => compileCond(e, sc, "WHERE", ctx, subs));
      const F = fs.length ? andF(fs) : null;
      if (node.pushed.length) {
        plan.filter = node.pushed.map(unparse).join(" AND ");
        const ic = leaf.table ? node.pushed.map((e) => indexCond(e, sc, ctx.db)).find(Boolean) : null;
        if (ic) { plan.op = "Index Scan"; plan.index = ic.name; plan.indexCond = ic.text; plan.detail += " · 인덱스 " + ic.name; }
        plan.detail += " · 조건 " + short(plan.filter, 80);
        if (plan.estRows != null) plan.estRows = Math.max(1, Math.round(plan.estRows * node.pushed.reduce((p, e) => p * selectivity(e, sc, ctx), 1)));
      }
      plan.children = plan.children.concat(subs);
      const produce = leaf.produce;
      node.plan = plan;
      node.run = (env) => {
        let rows = produce(env);
        if (F) {
          const ev = { row: null, outer: env }, out = [];
          for (let i = 0; i < rows.length; i++) { ev.row = rows[i]; if (F(ev) === true) out.push(rows[i]); }
          rows = out;
        }
        return count(plan, rows);
      };
      return;
    }
    compileNode(node.l, ctx, outer);
    compileNode(node.r, ctx, outer);
    const { l, r, jt, merged } = node;
    const sc = new Scope(node.cols, outer), m = merged.length, nl = l.cols.length, nr = r.cols.length;
    const keys = node.usingKeys.slice(), keyTexts = node.using && node.using.length ? [(node.node.natural ? "NATURAL " : "USING ") + "(" + node.using.join(", ") + ")"] : [];
    const residual = [];
    let estSel = 1;
    for (const c of node.conds.concat(node.pushed.map((e) => ({ e, clause: "WHERE" })))) {
      let e = c.e; while (e.k === "paren") e = e.e;
      let key = null;
      if (e.k === "bin" && e.op === "=" && e.l.k === "col" && e.r.k === "col") {
        const a = lookup(sc, e.l.table, e.l.name), b = lookup(sc, e.r.table, e.r.name);
        if (a.count === 1 && b.count === 1) {
          const side = (i) => (i >= m && i < m + nl ? "l" : i >= m + nl ? "r" : null);
          let li = a.idx, ri = b.idx;
          if (side(li) === "r" && side(ri) === "l") { const t = li; li = ri; ri = t; }
          if (side(li) === "l" && side(ri) === "r" && hashable(node.cols[li].type, node.cols[ri].type)) key = [li - m, ri - m - nl];
        }
      }
      if (key) { compileCond(c.e, sc, c.clause, ctx, subs); keys.push(key); keyTexts.push(unparse(c.e)); estSel *= selectivity(c.e, sc, ctx); }
      else { residual.push(c); estSel *= selectivity(c.e, sc, ctx); }
    }
    for (const [li, ri] of node.usingKeys) {
      const a = l.cols[li], b = r.cols[ri];
      const ta = a.base && ctx.db.tables[a.base], tb = b.base && ctx.db.tables[b.base];
      if (ta && tb) estSel *= 1 / Math.max(colStats(ta.rows, ta.columns.findIndex((x) => x.name === a.baseCol)).ndv, colStats(tb.rows, tb.columns.findIndex((x) => x.name === b.baseCol)).ndv);
      else estSel *= 0.1;
    }
    const resF = residual.length ? andF(residual.map((c) => compileCond(c.e, sc, c.clause, ctx, subs))) : null;
    const condText = keyTexts.concat(residual.map((c) => unparse(c.e))).join(" AND ");
    const kindName = jt === "cross" && (keys.length || resF) ? "INNER" : jt.toUpperCase();
    const method = keys.length ? "Hash" : "Nested Loop";
    const plan = mkPlan("Join", `${kindName} JOIN${condText ? " · " + short(condText, 80) : ""} · ${method === "Hash" ? "해시 조인" : "중첩 루프"}`, [l.plan, r.plan].concat(subs), { kind: kindName, method, cond: condText });
    if (l.plan.estRows != null && r.plan.estRows != null) {
      let est = l.plan.estRows * r.plan.estRows * estSel;
      if (jt === "left") est = Math.max(est, l.plan.estRows);
      if (jt === "right") est = Math.max(est, r.plan.estRows);
      if (jt === "full") est = Math.max(est, l.plan.estRows, r.plan.estRows);
      plan.estRows = Math.max(1, Math.round(est));
    }
    node.plan = plan;
    const lk = keys.map((k) => k[0]), rk = keys.map((k) => k[1]);
    const msrc = merged.map((c) => c.src);
    const hk = (row, idx) => {
      if (idx.length === 1) { const v = row[idx[0]]; return v === null ? null : keyPart(v); }
      let s = "";
      for (const i of idx) { const v = row[i]; if (v === null) return null; s += keyPart(v) + "\u0001"; }
      return s;
    };
    const W = m + nl + nr;
    const make = (lr, rr) => {
      const row = new Array(W);
      for (let k = 0; k < m; k++) {
        const lv = lr ? lr[msrc[k][0]] : null, rv = rr ? rr[msrc[k][1]] : null;
        row[k] = jt === "right" ? (rr ? rv : lv) : jt === "full" ? (lv !== null ? lv : rv) : lr ? lv : rv;
      }
      for (let k = 0; k < nl; k++) row[m + k] = lr ? lr[k] : null;
      for (let k = 0; k < nr; k++) row[m + nl + k] = rr ? rr[k] : null;
      return row;
    };
    node.run = (env) => {
      const L = l.run(env), R = r.run(env), stats = ctx.stats;
      stats.nlPairs += L.length * R.length;
      if (!keys.length && L.length * R.length > 3e7) fail(`조인할 쌍이 너무 많다(${L.length}×${R.length}). 조인 조건을 확인한다`, node.node.pos);
      const out = [], ev = { row: null, outer: env };
      const matchedR = jt === "right" || jt === "full" ? new Uint8Array(R.length) : null;
      const keepL = jt === "left" || jt === "full";
      let pairs = 0;
      if (keys.length) {
        const map = new Map();
        for (let j = 0; j < R.length; j++) { const k = hk(R[j], rk); if (k === null) continue; let b = map.get(k); if (!b) map.set(k, (b = [])); b.push(j); }
        for (let i = 0; i < L.length; i++) {
          const lr = L[i], k = hk(lr, lk);
          let matched = false;
          if (k !== null) {
            const b = map.get(k);
            if (b) for (const j of b) {
              pairs++;
              const row = make(lr, R[j]);
              if (resF) { ev.row = row; if (resF(ev) !== true) continue; }
              out.push(row); matched = true;
              if (matchedR) matchedR[j] = 1;
            }
          }
          if (!matched && keepL) out.push(make(lr, null));
          if (out.length > MAX_ROWS) fail(`조인 결과가 너무 크다(${MAX_ROWS}행 넘음)`, node.node.pos);
        }
      } else {
        for (let i = 0; i < L.length; i++) {
          const lr = L[i];
          let matched = false;
          for (let j = 0; j < R.length; j++) {
            pairs++;
            const row = make(lr, R[j]);
            if (resF) { ev.row = row; if (resF(ev) !== true) continue; }
            out.push(row); matched = true;
            if (matchedR) matchedR[j] = 1;
          }
          if (!matched && keepL) out.push(make(lr, null));
          if (out.length > MAX_ROWS) fail(`조인 결과가 너무 크다(${MAX_ROWS}행 넘음). 조인 조건을 빠뜨리지 않았는지 확인한다`, node.node.pos);
        }
      }
      if (matchedR) for (let j = 0; j < R.length; j++) if (!matchedR[j]) out.push(make(null, R[j]));
      stats.joinPairs += pairs;
      return count(plan, out);
    };
  }

  /* ------------------------------------------------------------ SELECT 한 블록 */
  function colLabel(c, multi) { return multi && c.table && !c.merged ? c.table + "." + c.name : c.name; }
  function prepareCore(core, Q, ctx, outer) {
    const tracing = !!(ctx.trace && ctx.traceCore === core);
    const conj = splitAnd(core.where);
    const subs = [];
    const from = core.from ? prepareFrom(core.from, ctx, outer, tracing ? null : conj)
      : { cols: [], run: () => [[]], plan: mkPlan("Result", "FROM 없음(한 행)", [], { estRows: 1 }), leaves: [], residual: null };
    const residual = from.residual || conj;
    const base = new Scope(from.cols, outer);
    const mkC = (scope, clause, extra) => Object.assign({ scope, aggs: null, wins: null, clause, ctx, subplans: subs, aggScope: base, windowDefs: core.windows }, extra || {});
    let whereF = null;
    const whereText = residual.map(unparse).join(" AND ");
    let s0 = subs.length;
    if (residual.length) { const W = compile(andAll(residual), mkC(base, "WHERE")); boolCheck(W, "WHERE", core.where.pos); whereF = W.f; }
    let plan = from.plan, pWhere = null;
    if (whereF) {
      pWhere = plan = mkPlan("Filter", "WHERE " + short(whereText, 90), [plan].concat(subs.slice(s0)));
      if (plan.children[0].estRows != null) plan.estRows = Math.max(1, Math.round(plan.children[0].estRows * residual.reduce((p, e) => p * selectivity(e, base, ctx), 1)));
    }
    // 그룹화 여부
    const sel = core.cols, orderItems = (Q && Q.orderBy) || [];
    const grouped = !!(core.groupBy || core.having || sel.some((it) => !it.star && hasAgg(it.e)) || orderItems.some((o) => hasAgg(o.e)));
    let scope = base, aggs = null, keyFns = [], keyAsts = [], sets = [[]], keyTexts = [];
    if (grouped) {
      const keyIndex = new Map();
      const addKey = (e0) => {
        let e = e0;
        if (e.k === "lit" && e.t === "int") { const it = sel[e.v - 1]; if (!it || it.star) fail(`GROUP BY ${e.v}: 선택 목록에 ${e.v}번째 식이 없다`, e.pos); e = it.e; }
        else if (e.k === "col" && !e.table && lookup(base, null, e.name).count === 0) { const it = sel.find((s) => !s.star && s.alias === e.name); if (it) e = it.e; }
        if (hasAgg(e)) fail("GROUP BY에는 집계 함수를 쓸 수 없다", e.pos || e0.pos);
        if (hasWin(e)) fail("GROUP BY에는 윈도 함수를 쓸 수 없다", e.pos || e0.pos);
        const key = exprKey(e, base);
        if (keyIndex.has(key)) return keyIndex.get(key);
        const X = compile(e, mkC(base, "GROUP BY"));
        const j = keyAsts.length;
        keyAsts.push(e); keyFns.push(X); keyTexts.push(unparse(e)); keyIndex.set(key, j);
        return j;
      };
      if (core.groupBy) {
        sets = [[]];
        for (const g of core.groupBy) {
          let opts;
          if (g.k === "expr") opts = [[addKey(g.e)]];
          else if (g.k === "rollup") { const js = g.es.map(addKey); opts = []; for (let k = js.length; k >= 0; k--) opts.push(js.slice(0, k)); }
          else if (g.k === "cube") { const js = g.es.map(addKey), n = js.length; opts = []; for (let mask = (1 << n) - 1; mask >= 0; mask--) opts.push(js.filter((_, i) => mask & (1 << (n - 1 - i)))); }
          else opts = g.sets.map((s) => s.map(addKey));
          const next = [];
          for (const a of sets) for (const b of opts) next.push([...new Set(a.concat(b))]);
          sets = next;
        }
      }
      const gs = new Scope(base.cols, outer);
      gs.base = base;
      const colKey = new Map();
      keyAsts.forEach((e, j) => { if (e.k === "col") { const r = lookup(base, e.table, e.name); if (r.count === 1 && !colKey.has(r.idx)) colKey.set(r.idx, j); } });
      const fdLeaves = new Set();
      for (const leaf of from.leaves) {
        const t = leaf.table;
        if (!t || !t.pk || !t.pk.length) continue;
        const ok = t.pk.every((p) => [...colKey.keys()].some((i) => base.cols[i].leaf === leaf.id && base.cols[i].baseCol === p));
        if (ok) fdLeaves.add(leaf.id);
      }
      gs.group = { colKey, exprKeys: keyIndex, keyTypes: keyFns.map((k) => k.t), fdLeaves };
      scope = gs;
      aggs = [];
    }
    const wins = [];
    // HAVING
    let havingF = null;
    s0 = subs.length;
    if (core.having) { const H = compile(core.having, mkC(scope, "HAVING", { aggs })); boolCheck(H, "HAVING", core.having.pos); havingF = H.f; }
    const havingSubs = subs.slice(s0);
    // SELECT 목록
    s0 = subs.length;
    const C = mkC(scope, "SELECT", { aggs, wins });
    const outs = [], outAst = [];
    for (const it of sel) {
      if (it.star) {
        let any = false;
        base.cols.forEach((c, i) => {
          if (it.table ? c.table !== it.table : c.hidden) return;
          any = true;
          const X = compile({ k: "colidx", i, name: c.name, pos: it.pos }, C);
          outs.push({ f: X.f, t: X.t, name: c.name }); outAst.push({ k: "colidx", i, name: c.name });
        });
        if (!any) { if (it.table) fail(`FROM 절에 테이블 ${josa('"' + it.table + '"', "이/가")} 없다.${hint(it.table, from.leaves.map((l) => l.alias))}`, it.pos); }
        continue;
      }
      const X = compile(it.e, C);
      outs.push({ f: X.f, t: X.t === "unknown" ? "text" : X.t, name: it.alias || deriveName(it.e) }); outAst.push(it.e);
    }
    const selectSubs = subs.slice(s0);
    // ORDER BY
    s0 = subs.length;
    const order = [];
    for (const o of orderItems) {
      const e = o.e;
      if (e.k === "lit" && e.t === "int") {
        if (e.v < 1 || e.v > outs.length) fail(`ORDER BY ${e.v}: 선택 목록에 ${e.v}번째 열이 없다`, e.pos);
        order.push({ out: e.v - 1, desc: o.desc, nullsFirst: o.nullsFirst }); continue;
      }
      if (e.k === "col" && !e.table) {
        const hits = outs.map((x, i) => (x.name === e.name ? i : -1)).filter((i) => i >= 0);
        if (hits.length > 1 && !(hits.every((i) => exprKey(outAst[i], base) === exprKey(outAst[hits[0]], base)))) fail(`ORDER BY ${josa('"' + e.name + '"', "이/가")} 모호하다(선택 목록에 같은 이름이 여럿이다)`, e.pos);
        if (hits.length) { order.push({ out: hits[0], desc: o.desc, nullsFirst: o.nullsFirst }); continue; }
      }
      if (core.distinct) {
        const k = exprKey(e, base), i = outAst.findIndex((a) => exprKey(a, base) === k);
        if (i < 0) fail("SELECT DISTINCT에서는 ORDER BY 식이 선택 목록에 있어야 한다", e.pos);
        order.push({ out: i, desc: o.desc, nullsFirst: o.nullsFirst }); continue;
      }
      const X = compile(e, Object.assign({}, C, { clause: "ORDER BY" }));
      order.push({ f: X.f, desc: o.desc, nullsFirst: o.nullsFirst });
    }
    const orderSubs = subs.slice(s0);
    const lim = prepareLimit(Q, ctx, outer);
    // 계획 트리
    if (grouped) {
      plan = mkPlan("Aggregate", keyTexts.length ? (sets.length > 1 ? "GROUPING SETS " + sets.map((s) => "(" + s.map((j) => keyTexts[j]).join(", ") + ")").join(", ") : "GROUP BY " + keyTexts.join(", ")) + " · 집계 " + aggs.map((a) => a.text).join(", ") : "전체를 한 그룹으로 · 집계 " + aggs.map((a) => a.text).join(", "), [plan]);
      const inEst = plan.children[0].estRows;
      if (inEst != null) {
        if (!keyAsts.length) plan.estRows = 1;
        else {
          let g = 1;
          for (const e of keyAsts) { const c = baseColOf(e, base, ctx.db); g *= c ? colStats(c.t.rows, c.i).ndv : 200; }
          plan.estRows = Math.max(1, Math.round(Math.min(inEst, g) * sets.length));
        }
      }
      if (havingF) plan = mkPlan("Filter", "HAVING " + short(unparse(core.having), 90), [plan].concat(havingSubs), { estRows: plan.estRows == null ? null : Math.max(1, Math.round(plan.estRows / 3)) });
    }
    if (wins.length) plan = mkPlan("Window", wins.map((w) => w.text).join(", "), [plan], { estRows: plan.estRows });
    plan = mkPlan("Project", short(sel.map((it) => (it.star ? (it.table ? it.table + ".*" : "*") : unparse(it.e) + (it.alias ? " AS " + it.alias : ""))).join(", "), 100), [plan].concat(selectSubs), { estRows: plan.estRows });
    const pProject = plan;
    let pDistinct = null, pSort = null, pLimit = null;
    if (core.distinct) pDistinct = plan = mkPlan("Distinct", "중복 행 없애기", [plan], { estRows: plan.estRows });
    if (order.length) pSort = plan = mkPlan("Sort", orderText(orderItems), [plan].concat(orderSubs), { estRows: plan.estRows });
    if (lim) pLimit = plan = mkPlan("Limit", lim.text, [plan], { estRows: plan.estRows == null ? null : lim.est(plan.estRows) });
    const cols = outs.map((o) => ({ name: o.name, type: o.t }));
    const fromLabels = from.cols.map((c) => colLabel(c, from.leaves.length > 1));
    const nOut = outs.length;

    function run(outerEnv) {
      const T = tracing ? ctx.stages : null;
      const cap = ctx.stageCap;
      const stage = (step, columns, rows, note, extra) => { if (T) T.push(Object.assign({ step, columns, rows: rows.slice(0, cap), rowCount: rows.length, note }, extra || {})); };
      let rows = from.run(outerEnv);
      if (T) {
        const names = from.leaves.map((l) => l.alias);
        stage("FROM", fromLabels, rows, !core.from ? "FROM이 없어 빈 행 하나에서 시작한다" : names.length === 1 ? `${names[0]}에서 ${rows.length}행을 읽는다` : `${names.join(", ")}을(를) 조인해 ${rows.length}행이 됐다`);
      }
      if (whereF) {
        const ev = { row: null, outer: outerEnv }, out = [];
        for (let i = 0; i < rows.length; i++) { ev.row = rows[i]; if (whereF(ev) === true) out.push(rows[i]); }
        const dropped = rows.length - out.length;
        rows = count(pWhere, out);
        stage("WHERE", fromLabels, rows, `조건 ${short(whereText, 60)}이(가) TRUE인 ${rows.length}행만 남는다(FALSE나 UNKNOWN인 ${dropped}행은 버린다)`);
      } else stage("WHERE", fromLabels, rows, "WHERE 절이 없어 모든 행이 그대로 넘어간다", { skipped: true });
      let envs;
      if (grouped) {
        const K = keyFns.length, ev = { row: null, outer: outerEnv };
        const kv = new Array(rows.length);
        for (let i = 0; i < rows.length; i++) { ev.row = rows[i]; const a = new Array(K); for (let j = 0; j < K; j++) a[j] = keyFns[j].f(ev); kv[i] = a; }
        const groups = [];
        sets.forEach((S, si) => {
          let mask = 0; for (const j of S) mask |= 1 << j;
          const map = new Map();
          for (let i = 0; i < rows.length; i++) {
            let key = "";
            for (const j of S) key += keyPart(kv[i][j]) + "\u0001";
            let g = map.get(key);
            if (!g) {
              g = { keys: kv[i].map((v, j) => (mask & (1 << j) ? v : null)), rep: rows[i], accs: aggs.map((a) => makeAcc(a.name, a.distinct)), gmask: mask, members: T ? [] : null, set: si };
              map.set(key, g); groups.push(g);
            }
            if (g.members) g.members.push(i);
            ev.row = rows[i];
            for (let a = 0; a < aggs.length; a++) {
              const sp = aggs[a];
              if (sp.filter && sp.filter(ev) !== true) continue;
              g.accs[a].add(sp.star ? 1 : sp.args[0](ev), sp.args[1] ? sp.args[1](ev) : undefined);
            }
          }
          if (!S.length && !map.size) groups.push({ keys: new Array(K).fill(null), rep: new Array(from.cols.length).fill(null), accs: aggs.map((a) => makeAcc(a.name, a.distinct)), gmask: 0, members: T ? [] : null, set: si });
        });
        envs = groups.map((g) => ({ row: g.rep, keys: g.keys, aggs: g.accs.map((a) => a.res()), gmask: g.gmask, outer: outerEnv, wins: null, g }));
        count(findChild(pProject, "Aggregate"), envs);
        if (T) {
          const first = groups.filter((g) => g.set === 0), flat = [], groupOf = [];
          first.forEach((g, gi) => g.members.forEach((i) => { flat.push(rows[i]); groupOf.push(gi); }));
          stage("GROUP BY", fromLabels, flat, keyTexts.length ? `${keyTexts.join(", ")} 값이 같은 행끼리 묶어 ${groups.length}개 그룹이 됐다` : "GROUP BY 없이 집계 함수를 써서 모든 행이 한 그룹이 된다", {
            groups: groups.map((g) => ({ key: g.keys.slice(), keyText: g.keys.map((v, j) => (g.gmask & (1 << j) ? sqlValueText(v) : "(전체)")).join(", "), count: g.members.length })),
            groupOf, keyColumns: keyTexts,
          });
        }
        if (havingF) {
          const before = envs;
          envs = envs.filter((e) => havingF(e) === true);
          count(findChild(pProject, "Filter", "HAVING"), envs);
          if (T) {
            const kept = before.map((e) => envs.includes(e));
            const hcols = keyTexts.concat(aggs.map((a) => a.text));
            stage("HAVING", hcols, envs.map((e) => e.keys.concat(e.aggs)), `그룹 ${before.length}개 중 조건 ${short(unparse(core.having), 50)}이(가) TRUE인 ${envs.length}개만 남는다`, { groupsBefore: before.map((e) => e.keys.concat(e.aggs)), kept });
          }
        } else if (T) stage("HAVING", keyTexts.concat(aggs.map((a) => a.text)), envs.map((e) => e.keys.concat(e.aggs)), "HAVING 절이 없어 모든 그룹이 남는다", { skipped: true });
      } else {
        envs = new Array(rows.length);
        for (let i = 0; i < rows.length; i++) envs[i] = { row: rows[i], outer: outerEnv, wins: null };
        stage("GROUP BY", fromLabels, rows, "GROUP BY 절이 없다", { skipped: true });
        stage("HAVING", fromLabels, rows, "HAVING 절이 없다", { skipped: true });
      }
      if (wins.length) { computeWindows(envs, wins); count(findChild(pProject, "Window"), envs); }
      let out = new Array(envs.length);
      for (let i = 0; i < envs.length; i++) { const e = envs[i], o = new Array(nOut); for (let j = 0; j < nOut; j++) o[j] = outs[j].f(e); out[i] = o; }
      count(pProject, out);
      const names = cols.map((c) => c.name);
      stage("SELECT", names, out, `선택 목록을 계산해 ${nOut}개 열을 만든다${wins.length ? "(윈도 함수도 이 단계에서 계산한다)" : ""}`);
      if (core.distinct) {
        const seen = new Set(), o2 = [], e2 = [];
        for (let i = 0; i < out.length; i++) { const k = rowKey(out[i]); if (seen.has(k)) continue; seen.add(k); o2.push(out[i]); e2.push(envs[i]); }
        const d = out.length - o2.length;
        out = o2; envs = e2;
        count(pDistinct, out);
        stage("DISTINCT", names, out, `값이 모두 같은 중복 행 ${d}개를 없앤다(NULL끼리도 같다고 본다)`);
      } else stage("DISTINCT", names, out, "DISTINCT가 없다", { skipped: true });
      if (order.length) {
        const keys = out.map((o, i) => order.map((it) => (it.out != null ? o[it.out] : it.f(envs[i]))));
        const idx = out.map((_, i) => i);
        idx.sort((a, b) => { for (let j = 0; j < order.length; j++) { const c = sortCmp(keys[a][j], keys[b][j], order[j].desc, order[j].nullsFirst); if (c) return c; } return a - b; });
        out = idx.map((i) => out[i]);
        count(pSort, out);
        stage("ORDER BY", names, out, `${orderText(orderItems)} 순서로 정렬한다(오름차순에서 NULL은 맨 뒤, 내림차순에서는 맨 앞)`);
      } else stage("ORDER BY", names, out, "ORDER BY가 없어 순서를 보장하지 않는다", { skipped: true });
      if (lim) {
        const before = out.length;
        out = lim.apply(out, outerEnv);
        count(pLimit, out);
        stage("LIMIT", names, out, `${lim.text}: ${before}행 중 ${out.length}행을 남긴다`);
      } else stage("LIMIT", names, out, "LIMIT이 없다", { skipped: true });
      return out;
    }
    return { cols, run, plan };
  }
  function findChild(plan, op, prefix) {
    for (let p = plan; p; p = p.children[0]) if (p.op === op && (!prefix || p.detail.startsWith(prefix))) return p;
    return null;
  }
  function prepareLimit(Q, ctx, outer) {
    if (!Q || (!Q.limit && !Q.offset)) return null;
    const C = { scope: new Scope([], outer), aggs: null, wins: null, clause: "LIMIT", ctx, subplans: [] };
    const L = Q.limit ? compile(Q.limit, C) : null, O = Q.offset ? compile(Q.offset, C) : null;
    const num = (X, what, env) => {
      if (!X) return null;
      const v = X.f({ row: [], outer: env });
      if (v === null) return null;
      if (typeof v !== "number" || !Number.isFinite(v)) fail(`${what}에는 수가 와야 한다`, (what === "LIMIT" ? Q.limit : Q.offset).pos);
      if (v < 0) fail(`${what}은(는) 음수일 수 없다`, (what === "LIMIT" ? Q.limit : Q.offset).pos);
      return Math.floor(v);
    };
    const text = (Q.offset ? "OFFSET " + unparse(Q.offset) + " " : "") + (Q.limit ? "LIMIT " + unparse(Q.limit) : "");
    const cl = L && L.lit ? L.v : null, co = O && O.lit ? O.v : 0;
    return {
      text: text.trim(),
      est: (n) => Math.max(0, Math.min(cl == null ? Infinity : cl, n - (co || 0))),
      apply(rows, env) { const o = num(O, "OFFSET", env) || 0, l = num(L, "LIMIT", env); return rows.slice(o, l == null ? undefined : o + l); },
    };
  }

  /* ------------------------------------------------------------ 질의 전체(WITH, 집합 연산, ORDER BY, LIMIT) */
  function prepareQuery(q, ctx, outer) {
    if (q.k !== "query") return prepareBody(q, ctx, outer);
    const infos = [];
    if (q.with) {
      const layer = new Map();
      ctx.ctes.push(layer);
      try {
        for (const c of q.with.ctes) {
          if (layer.has(c.name)) fail(`WITH에 이름 ${josa('"' + c.name + '"', "이/가")} 두 번 나온다`, c.pos);
          infos.push(prepareCTE(c, q.with.recursive, ctx, outer, layer));
        }
        return finishQuery(q, ctx, outer, infos);
      } finally { ctx.ctes.pop(); }
    }
    return finishQuery(q, ctx, outer, infos);
  }
  function finishQuery(q, ctx, outer, infos) {
    let P;
    if (q.body.k === "core") P = prepareCore(q.body, q, ctx, outer);
    else P = applyOrderLimit(prepareBody(q.body, ctx, outer), q, ctx, outer);
    if (!infos.length) return P;
    const plan = mkPlan("With", "WITH " + infos.map((i) => i.name).join(", "), [P.plan].concat(infos.map((i) => i.plan)), { estRows: P.plan.estRows });
    return {
      cols: P.cols, plan,
      run(env) { for (const i of infos) i.cache = null; const r = P.run(env); count(plan, r); return r; },
    };
  }
  function prepareBody(b, ctx, outer) {
    if (b.k === "core") return prepareCore(b, null, ctx, outer);
    if (b.k === "query") return prepareQuery(b, ctx, outer);
    if (b.k === "values") return prepareValues(b, ctx, outer);
    if (b.k === "setop") return prepareSetop(b, ctx, outer);
    return fail("알 수 없는 질의", b.pos);
  }
  function prepareValues(b, ctx, outer) {
    const C = { scope: new Scope([], outer), aggs: null, wins: null, clause: "VALUES", ctx, subplans: [] };
    const cells = b.rows.map((r) => r.map((e) => compile(e, C)));
    const k = cells.length ? cells[0].length : 0;
    const types = [];
    for (let j = 0; j < k; j++) types.push(unifyTypes(cells.map((r) => r[j].t), `VALUES의 ${j + 1}번째 열`, b.pos));
    const fs = cells.map((r) => r.map((X, j) => coerceTo(X, types[j], b.pos).f));
    const plan = mkPlan("Values", `${cells.length}행`, C.subplans, { estRows: cells.length });
    return {
      cols: types.map((t, j) => ({ name: "column" + (j + 1), type: t })), plan,
      run(env) { const ev = { row: [], outer: env }; return count(plan, fs.map((r) => r.map((f) => f(ev)))); },
    };
  }
  function prepareSetop(b, ctx, outer) {
    const L = prepareBody(b.l, ctx, outer), R = prepareBody(b.r, ctx, outer);
    const OP = b.op.toUpperCase() + (b.all ? " ALL" : "");
    if (L.cols.length !== R.cols.length) fail(`${OP}의 양쪽 질의는 열 수가 같아야 한다(왼쪽 ${L.cols.length}개, 오른쪽 ${R.cols.length}개)`, b.pos);
    const cols = L.cols.map((c, i) => {
      const t1 = c.type, t2 = R.cols[i].type;
      if (!compatible(t1, t2)) fail(`${OP}의 ${i + 1}번째 열 자료형이 맞지 않는다(${TYPE_NAMES[t1]}와 ${TYPE_NAMES[t2]})`, b.pos);
      return { name: c.name, type: unifyTypes([t1, t2], OP, b.pos) };
    });
    const ests = [L.plan.estRows, R.plan.estRows];
    const est = ests.includes(null) ? null : b.op === "union" ? ests[0] + ests[1] : b.op === "intersect" ? Math.min(ests[0], ests[1]) : ests[0];
    const plan = mkPlan("SetOp", OP, [L.plan, R.plan], { estRows: est });
    const op = b.op, all = b.all;
    return {
      cols, plan,
      run(env) {
        const a = L.run(env), c = R.run(env);
        let out;
        if (op === "union") out = all ? a.concat(c) : distinctRows(a.concat(c));
        else {
          const cnt = new Map();
          for (const r of c) { const k = rowKey(r); cnt.set(k, (cnt.get(k) || 0) + 1); }
          out = [];
          if (all) {
            for (const r of a) { const k = rowKey(r), n = cnt.get(k) || 0; if (op === "intersect") { if (n > 0) { out.push(r); cnt.set(k, n - 1); } } else if (n > 0) cnt.set(k, n - 1); else out.push(r); }
          } else {
            const seen = new Set();
            for (const r of a) { const k = rowKey(r); if (seen.has(k)) continue; seen.add(k); if ((op === "intersect") === cnt.has(k)) out.push(r); }
          }
        }
        return count(plan, out);
      },
    };
  }
  function distinctRows(rows) { const seen = new Set(), out = []; for (const r of rows) { const k = rowKey(r); if (!seen.has(k)) { seen.add(k); out.push(r); } } return out; }
  function applyOrderLimit(B, q, ctx, outer) {
    if (!q.orderBy && !q.limit && !q.offset) return B;
    const scope = new Scope(B.cols.map((c) => ({ table: null, name: c.name, type: c.type })), outer);
    const C = { scope, aggs: null, wins: null, clause: "ORDER BY", ctx, subplans: [] };
    const order = (q.orderBy || []).map((o) => {
      if (o.e.k === "lit" && o.e.t === "int") {
        if (o.e.v < 1 || o.e.v > B.cols.length) fail(`ORDER BY ${o.e.v}: ${o.e.v}번째 열이 없다`, o.e.pos);
        return { out: o.e.v - 1, desc: o.desc, nullsFirst: o.nullsFirst };
      }
      if (o.e.k === "col" && !o.e.table) { const i = B.cols.findIndex((c) => c.name === o.e.name); if (i >= 0) return { out: i, desc: o.desc, nullsFirst: o.nullsFirst }; }
      return { f: compile(o.e, C).f, desc: o.desc, nullsFirst: o.nullsFirst };
    });
    const lim = prepareLimit(q, ctx, outer);
    let plan = B.plan, pSort = null, pLimit = null;
    if (order.length) pSort = plan = mkPlan("Sort", orderText(q.orderBy), [plan], { estRows: plan.estRows });
    if (lim) pLimit = plan = mkPlan("Limit", lim.text, [plan], { estRows: plan.estRows == null ? null : lim.est(plan.estRows) });
    return {
      cols: B.cols, plan,
      run(env) {
        let out = B.run(env);
        if (order.length) {
          const ev = { row: null, outer: env };
          const keys = out.map((r) => { ev.row = r; return order.map((it) => (it.out != null ? r[it.out] : it.f(ev))); });
          const idx = out.map((_, i) => i);
          idx.sort((a, b) => { for (let j = 0; j < order.length; j++) { const c = sortCmp(keys[a][j], keys[b][j], order[j].desc, order[j].nullsFirst); if (c) return c; } return a - b; });
          out = count(pSort, idx.map((i) => out[i]));
        }
        if (lim) out = count(pLimit, lim.apply(out, env));
        return out;
      },
    };
  }
  function prepareCTE(c, recursive, ctx, outer, layer) {
    const info = { name: c.name, cols: null, cache: null, working: null, refs: 0, plan: null, running: false };
    info.get = (env) => {
      if (info.cache) return info.cache;
      if (info.running) fail(`CTE ${josa('"' + c.name + '"', "이/가")} 자기 자신을 잘못 참조한다`, c.pos);
      info.running = true;
      try { info.cache = info.exec(env); } finally { info.running = false; }
      return info.cache;
    };
    const selfRef = recursive && refsTable(c.q, c.name);
    if (!selfRef) {
      const P = prepareQuery(c.q, ctx, outer);
      info.cols = renameCols(P.cols.map((x) => ({ name: x.name, type: x.type })), c.cols, c.pos, "CTE " + c.name);
      if (c.cols && c.cols.length !== P.cols.length) fail(`CTE ${c.name}의 열 이름은 ${P.cols.length}개여야 한다`, c.pos);
      info.exec = (env) => P.run(env);
      info.plan = mkPlan("CTE", c.name, [P.plan], { estRows: P.plan.estRows });
      layer.set(c.name, info);
      return info;
    }
    const q = c.q;
    if (q.k !== "query" || q.with || q.body.k !== "setop" || q.body.op !== "union" || q.orderBy || q.limit || q.offset)
      fail(`재귀 CTE ${josa('"' + c.name + '"', "은/는")} ‘비재귀 항 UNION [ALL] 재귀 항’ 꼴이어야 한다`, c.pos);
    const body = q.body;
    if (refsTable(body.l, c.name)) fail(`재귀 CTE ${c.name}의 첫 항(UNION 왼쪽)은 자기 자신을 참조할 수 없다`, c.pos);
    const A = prepareBody(body.l, ctx, outer);
    if (c.cols && c.cols.length !== A.cols.length) fail(`CTE ${c.name}의 열 이름은 ${A.cols.length}개여야 한다`, c.pos);
    info.cols = renameCols(A.cols.map((x) => ({ name: x.name, type: x.type })), c.cols, c.pos, "CTE " + c.name);
    layer.set(c.name, info);
    const R = prepareBody(body.r, ctx, outer);
    if (R.cols.length !== A.cols.length) fail(`재귀 CTE ${c.name}의 두 항은 열 수가 같아야 한다(${A.cols.length}개와 ${R.cols.length}개)`, c.pos);
    R.cols.forEach((x, i) => { if (!compatible(x.type, A.cols[i].type)) fail(`재귀 CTE ${c.name}의 ${i + 1}번째 열 자료형이 두 항에서 다르다`, c.pos); });
    const all = body.all;
    const rplan = mkPlan("Recursive Union", (all ? "UNION ALL" : "UNION") + " · 반복", [A.plan, R.plan]);
    info.plan = mkPlan("CTE", c.name + " (재귀)", [rplan]);
    info.exec = (env) => {
      let work = A.run(env);
      const seen = all ? null : new Set();
      if (seen) work = work.filter((r) => { const k = rowKey(r); if (seen.has(k)) return false; seen.add(k); return true; });
      const result = work.slice(), counts = [work.length];
      for (let it = 1; work.length; it++) {
        if (it > REC_CAP) { ctx.stats.recursion = counts; fail(`재귀 CTE ${c.name}이(가) ${REC_CAP}단계를 넘었다. 끝나는 조건(재귀 항의 WHERE)을 확인한다`, c.pos); }
        info.working = work;
        let nw;
        try { nw = R.run(env); } finally { info.working = null; }
        if (seen) nw = nw.filter((r) => { const k = rowKey(r); if (seen.has(k)) return false; seen.add(k); return true; });
        if (!nw.length) break;
        counts.push(nw.length);
        for (const r of nw) result.push(r);
        if (result.length > MAX_ROWS) fail(`재귀 CTE ${c.name}의 결과가 너무 크다`, c.pos);
        work = nw;
      }
      ctx.stats.recursion = counts;
      if (!ctx.stats.recursionBy) ctx.stats.recursionBy = {};
      ctx.stats.recursionBy[c.name] = counts;
      return count(rplan, result);
    };
    return info;
  }

  /* ------------------------------------------------------------ 제약 검사 */
  const colIndex = (t, name) => t.columns.findIndex((c) => c.name === name);
  function tableScope(t, alias) {
    return new Scope(t.columns.map((c) => ({ table: alias || t.name, name: c.name, type: typeClass(c.type) || "any", base: t.name, baseCol: c.name, leaf: 0 })), null);
  }
  const exprCache = new Map();
  function parseExprText(text) {
    let e = exprCache.get(text);
    if (!e) {
      const p = new Parser(text);
      e = p.expr();
      if (p.peek().t !== "eof") fail(`식이 끝나야 하는데 ${josa(p.desc(p.peek()), "이/가")} 왔다`, p.peek().pos);
      exprCache.set(text, e);
    }
    return e;
  }
  function checkFn(t, ck, ctx) {
    const e = parseExprText(ck.expr);
    if (hasSub(e)) fail("CHECK 제약에는 서브쿼리를 쓸 수 없다", -1);
    if (hasAgg(e) || hasWin(e)) fail("CHECK 제약에는 집계·윈도 함수를 쓸 수 없다", -1);
    const X = compile(e, { scope: tableScope(t), aggs: null, wins: null, clause: "CHECK", ctx, subplans: [] });
    boolCheck(X, "CHECK", -1);
    return X.f;
  }
  const keyOfIdx = (row, idx) => { let s = ""; for (const i of idx) { const v = row[i]; if (v === null) return null; s += keyPart(v) + "\u0001"; } return s; };
  function colsEq(tname, cols, idx, row) {
    if (idx.length === 1) return `${tname}.${cols[0]} = ${sqlValueText(row[idx[0]])}`;
    return `${tname}.(${cols.join(", ")}) = (${idx.map((i) => sqlValueText(row[i])).join(", ")})`;
  }
  function uniqueSets(t) {
    const out = [];
    if (t.pk && t.pk.length) out.push({ cols: t.pk, name: t.name + "_pkey", pk: true });
    for (const u of t.uniques || []) out.push({ cols: u, name: t.name + "_" + u.join("_") + "_key", pk: false });
    return out;
  }
  // rows: 문장이 끝난 뒤의 t 전체 행, changed: 새로 넣거나 바꾼 행 번호, state: 이 문장이 바꾼 다른 테이블의 새 행들
  function validateRows(t, rows, changed, ctx, state) {
    const cols = t.columns, db = ctx.db;
    for (const i of changed) {
      const r = rows[i];
      for (let j = 0; j < cols.length; j++) if ((cols[j].notNull || cols[j].pk) && r[j] === null) fail(`NOT NULL 위반: ${t.name}.${cols[j].name}에 NULL을 넣을 수 없다. 행 ${rowText(r)}`);
    }
    for (const ck of t.checks || []) {
      const f = checkFn(t, ck, ctx), ev = { row: null, outer: null };
      for (const i of changed) { ev.row = rows[i]; if (f(ev) === false) fail(`CHECK 위반(${ck.name}): 행 ${rowText(rows[i])}이(가) 조건 ${ck.expr}을(를) 만족하지 않는다`); }
    }
    if (changed.length) for (const u of uniqueSets(t)) {
      const idx = u.cols.map((c) => colIndex(t, c)), seen = new Map(), ch = new Set(changed);
      for (let i = 0; i < rows.length; i++) {
        const k = keyOfIdx(rows[i], idx);
        if (k === null) continue;
        const prev = seen.get(k);
        if (prev !== undefined && (ch.has(i) || ch.has(prev))) fail(`${u.pk ? "기본 키" : "UNIQUE"} 위반(${u.name}): ${colsEq(t.name, u.cols, idx, rows[i])}인 행이 이미 있다`);
        if (prev === undefined) seen.set(k, i);
      }
    }
    for (const fk of t.fks || []) {
      const fidx = fk.cols.map((c) => colIndex(t, c));
      const rt = db.tables[fk.refTable];
      const rrows = fk.refTable === t.name ? rows : (state && state[fk.refTable]) || rt.rows;
      const ridx = fk.refCols.map((c) => colIndex(rt, c));
      let set = null;
      for (const i of changed) {
        const k = keyOfIdx(rows[i], fidx);
        if (k === null) continue;
        if (!set) { set = new Set(); for (const r of rrows) { const x = keyOfIdx(r, ridx); if (x !== null) set.add(x); } }
        if (!set.has(k)) fail(`외래 키 위반(${fk.name}): ${colsEq(t.name, fk.cols, fidx, rows[i])}에 해당하는 ${josa(fk.refTable + "." + (fk.refCols.length === 1 ? fk.refCols[0] : "(" + fk.refCols.join(", ") + ")"), "이/가")} 없다`);
      }
    }
  }
  function defaultValue(t, j, ctx, serialNext) {
    const c = t.columns[j];
    if (c.default != null) {
      const e = parseExprText(String(c.default));
      const X = compile(e, { scope: new Scope([], null), aggs: null, wins: null, clause: "DEFAULT", ctx, subplans: [] });
      return assignValue(X.f({ row: [], outer: null }), c, t.name, -1);
    }
    if (/serial/i.test(c.type)) return serialNext(j);
    return null;
  }
  function getTable(ctx, name, pos, verb) {
    const t = ctx.db.tables[name];
    if (t) return t;
    if (ctx.db.views && ctx.db.views[name]) fail(`${josa(name, "은/는")} 뷰라 ${verb}할 수 없다(이 엔진은 뷰를 읽기만 한다)`, pos);
    return fail(`테이블 ${josa('"' + name + '"', "이/가")} 없다.${hint(name, Object.keys(ctx.db.tables))}`, pos);
  }
  function returningOf(list, t, alias, rows, ctx) {
    if (!list) return null;
    const sc = tableScope(t, alias);
    const C = { scope: sc, aggs: null, wins: null, clause: "RETURNING", ctx, subplans: [] };
    const outs = [];
    for (const it of list) {
      if (it.star) { t.columns.forEach((c, i) => outs.push({ f: (e) => e.row[i], name: c.name, t: typeClass(c.type) || "any" })); continue; }
      const X = compile(it.e, C);
      outs.push({ f: X.f, name: it.alias || deriveName(it.e), t: X.t });
    }
    const ev = { row: null, outer: null };
    return { columns: outs.map((o) => o.name), types: outs.map((o) => o.t), rows: rows.map((r) => { ev.row = r; return outs.map((o) => o.f(ev)); }) };
  }
  function dmlResult(n, msg, ret) {
    if (ret) return { columns: ret.columns, types: ret.types, rows: ret.rows, rowCount: ret.rows.length, affected: n, message: msg };
    return { columns: [], types: [], rows: [], rowCount: n, affected: n, message: msg };
  }

  /* ------------------------------------------------------------ INSERT · UPDATE · DELETE */
  const DEFAULT = { k: "default" };
  function execInsert(st, ctx) {
    const t = getTable(ctx, st.table.name, st.table.pos, "INSERT");
    let target;
    if (st.cols) {
      target = st.cols.map((c) => { const j = colIndex(t, c.name); if (j < 0) fail(`열 ${josa('"' + c.name + '"', "이/가")} ${t.name}에 없다.${hint(c.name, t.columns.map((x) => x.name))}`, c.pos); return j; });
      const dup = target.find((j, i) => target.indexOf(j) !== i);
      if (dup !== undefined) fail(`열 ${t.columns[dup].name}을(를) 두 번 적었다`, st.cols[0].pos);
    } else target = t.columns.map((_, j) => j);
    let src;
    if (st.values) {
      if (st.values.defaultsOnly) src = [[]], target = [];
      else {
        const C = { scope: new Scope([], null), aggs: null, wins: null, clause: "VALUES", ctx, subplans: [] };
        src = st.values.rows.map((r) => {
          if (r.length > target.length) fail(`INSERT의 값이 열보다 많다(값 ${r.length}개, 열 ${target.length}개)`, r[target.length].pos);
          if (r.length < target.length) fail(`INSERT의 값이 열보다 적다(값 ${r.length}개, 열 ${target.length}개). 빠진 열이 있으면 열 목록을 적는다`, st.values.pos);
          return r.map((e) => (e.k === "default" ? DEFAULT : compile(e, C).f({ row: [], outer: null })));
        });
      }
    } else {
      const P = prepareQuery(st.q, ctx, null);
      if (P.cols.length !== target.length) fail(`INSERT의 SELECT는 열이 ${target.length}개여야 한다(${P.cols.length}개)`, st.q.pos);
      src = P.run(null);
    }
    const maxes = {};
    const initMax = (j) => { if (maxes[j] === undefined) { let m = 0; for (const r of t.rows) if (typeof r[j] === "number" && r[j] > m) m = r[j]; maxes[j] = m; } };
    const serialNext = (j) => { initMax(j); return ++maxes[j]; };
    const n0 = t.rows.length, added = [];
    for (const s of src) {
      const row = new Array(t.columns.length);
      for (let j = 0; j < t.columns.length; j++) {
        const p = target.indexOf(j);
        if (p >= 0 && s[p] !== DEFAULT) {
          row[j] = assignValue(s[p], t.columns[j], t.name, -1);
          if (/serial/i.test(t.columns[j].type) && typeof row[j] === "number") { initMax(j); maxes[j] = Math.max(maxes[j], row[j]); }
        } else row[j] = defaultValue(t, j, ctx, serialNext);
      }
      added.push(row);
    }
    const rows = t.rows.concat(added);
    validateRows(t, rows, added.map((_, i) => n0 + i), ctx, null);
    const ret = returningOf(st.returning, t, st.table.alias, added, ctx);
    t.rows = rows;
    return dmlResult(added.length, `${added.length}행을 넣었다`, ret);
  }
  function execUpdate(st, ctx) {
    const t = getTable(ctx, st.table.name, st.table.pos, "UPDATE");
    const sc = tableScope(t, st.table.alias);
    const C = { scope: sc, aggs: null, wins: null, clause: "UPDATE", ctx, subplans: [] };
    const where = st.where ? compile(st.where, Object.assign({}, C, { clause: "WHERE" })) : null;
    if (where) boolCheck(where, "WHERE", st.where.pos);
    const seenCols = new Set();
    const sets = st.sets.map((s) => {
      const j = colIndex(t, s.col);
      if (j < 0) fail(`열 ${josa('"' + s.col + '"', "이/가")} ${t.name}에 없다.${hint(s.col, t.columns.map((x) => x.name))}`, s.pos);
      if (seenCols.has(j)) fail(`열 ${s.col}을(를) SET에 두 번 적었다`, s.pos);
      seenCols.add(j);
      return { j, f: s.def ? null : compile(s.e, Object.assign({}, C, { clause: "SET" })).f, pos: s.pos };
    });
    const serialNext = () => fail("SERIAL 열을 DEFAULT로 바꿀 수 없다");
    const rows = t.rows.slice(), changed = [], ev = { row: null, outer: null };
    for (let i = 0; i < t.rows.length; i++) {
      const r = t.rows[i];
      ev.row = r;
      if (where && where.f(ev) !== true) continue;
      const nr = r.slice();
      for (const s of sets) nr[s.j] = s.f ? assignValue(s.f(ev), t.columns[s.j], t.name, s.pos) : defaultValue(t, s.j, ctx, serialNext);
      rows[i] = nr; changed.push(i);
    }
    validateRows(t, rows, changed, ctx, null);
    // 이 테이블을 참조하는 외래 키: 참조되는 키를 바꾸면 RESTRICT처럼 막는다
    for (const u of Object.values(ctx.db.tables)) for (const fk of u.fks || []) {
      if (fk.refTable !== t.name) continue;
      const ridx = fk.refCols.map((c) => colIndex(t, c));
      const newKeys = new Set(); for (const r of rows) { const k = keyOfIdx(r, ridx); if (k !== null) newKeys.add(k); }
      const lost = new Map();
      for (const i of changed) { const k = keyOfIdx(t.rows[i], ridx); if (k !== null && !newKeys.has(k)) lost.set(k, t.rows[i]); }
      if (!lost.size) continue;
      const fidx = fk.cols.map((c) => colIndex(u, c));
      const urows = u === t ? rows : u.rows;
      for (const r of urows) {
        const k = keyOfIdx(r, fidx);
        if (k !== null && lost.has(k)) fail(`외래 키 위반(${fk.name}): ${colsEq(t.name, fk.refCols, ridx, lost.get(k))}을(를) ${u.name}의 행이 참조하고 있어 바꿀 수 없다`);
      }
    }
    const ret = returningOf(st.returning, t, st.table.alias, changed.map((i) => rows[i]), ctx);
    t.rows = rows;
    return dmlResult(changed.length, `${changed.length}행을 바꿨다`, ret);
  }
  function execDelete(st, ctx) {
    const db = ctx.db, t = getTable(ctx, st.table.name, st.table.pos, "DELETE");
    const sc = tableScope(t, st.table.alias);
    const where = st.where ? compile(st.where, { scope: sc, aggs: null, wins: null, clause: "WHERE", ctx, subplans: [] }) : null;
    if (where) boolCheck(where, "WHERE", st.where.pos);
    const initial = [], ev = { row: null, outer: null };
    for (let i = 0; i < t.rows.length; i++) { ev.row = t.rows[i]; if (!where || where.f(ev) === true) initial.push(i); }
    const del = new Map(), upd = new Map(), queue = [[t.name, initial]];
    while (queue.length) {
      const [tn, idxs] = queue.shift();
      const T = db.tables[tn];
      let set = del.get(tn); if (!set) del.set(tn, (set = new Set()));
      const fresh = idxs.filter((i) => !set.has(i));
      fresh.forEach((i) => set.add(i));
      if (!fresh.length) continue;
      for (const U of Object.values(db.tables)) for (const fk of U.fks || []) {
        if (fk.refTable !== tn) continue;
        const ridx = fk.refCols.map((c) => colIndex(T, c)), fidx = fk.cols.map((c) => colIndex(U, c));
        const gone = new Map();
        for (const i of fresh) { const k = keyOfIdx(T.rows[i], ridx); if (k !== null) gone.set(k, T.rows[i]); }
        const udel = del.get(U.name) || new Set(), uupd = upd.get(U.name);
        const hits = [];
        U.rows.forEach((r, j) => { if (udel.has(j)) return; const cur = (uupd && uupd.get(j)) || r; const k = keyOfIdx(cur, fidx); if (k !== null && gone.has(k)) hits.push(j); });
        if (!hits.length) continue;
        if (fk.onDelete === "cascade") queue.push([U.name, hits]);
        else if (fk.onDelete === "set null") {
          const m = uupd || new Map();
          for (const j of hits) { const r = (m.get(j) || U.rows[j]).slice(); for (const c of fidx) r[c] = null; m.set(j, r); }
          upd.set(U.name, m);
        } else {
          const k0 = keyOfIdx(U.rows[hits[0]], fidx);
          fail(`외래 키 위반(${fk.name}): ${colsEq(tn, fk.refCols, ridx, gone.get(k0))}을(를) ${U.name}의 행 ${hits.length}개가 참조하고 있어 지울 수 없다(ON DELETE ${fk.onDelete.toUpperCase()})`);
        }
      }
    }
    const state = {}, changedBy = {};
    for (const name of new Set([...del.keys(), ...upd.keys()])) {
      const T = db.tables[name], d = del.get(name) || new Set(), u = upd.get(name);
      const rows = [], changed = [];
      T.rows.forEach((r, i) => { if (d.has(i)) return; if (u && u.has(i)) { changed.push(rows.length); rows.push(u.get(i)); } else rows.push(r); });
      state[name] = rows; changedBy[name] = changed;
    }
    for (const name in state) if (changedBy[name].length) validateRows(db.tables[name], state[name], changedBy[name], ctx, state);
    const ret = returningOf(st.returning, t, st.table.alias, initial.map((i) => t.rows[i]), ctx);
    const extra = [];
    for (const [name, d] of del) if (name !== t.name && d.size) extra.push(`${name} ${d.size}행 삭제`);
    for (const [name, u] of upd) extra.push(`${name} ${u.size}행의 외래 키를 NULL로`);
    if (del.get(t.name).size > initial.length) extra.unshift(`${t.name} ${del.get(t.name).size - initial.length}행 연쇄 삭제`);
    for (const name in state) db.tables[name].rows = state[name];
    return dmlResult(initial.length, `${initial.length}행을 지웠다` + (extra.length ? `(연쇄 동작: ${extra.join(", ")})` : ""), ret);
  }

  /* ------------------------------------------------------------ CREATE · DROP · ALTER */
  function typeSqlName(t) { return { int: "INTEGER", num: "NUMERIC", text: "TEXT", date: "DATE", bool: "BOOLEAN" }[t] || "TEXT"; }
  function addConstraint(t, con, ctx, colTypes) {
    const db = ctx.db, cname = con.name;
    const has = (c) => t.columns.some((x) => x.name === c);
    const needCols = (cols) => cols.forEach((c) => { if (!has(c)) fail(`열 ${josa('"' + c + '"', "이/가")} ${t.name}에 없다`, con.pos); });
    if (con.k === "pk") {
      if (t.pk && t.pk.length) fail(`${t.name}에는 기본 키가 이미 있다(기본 키는 하나뿐이다)`, con.pos);
      needCols(con.cols);
      t.pk = con.cols.slice();
      for (const c of t.columns) if (con.cols.includes(c.name)) { c.pk = true; c.notNull = true; }
    } else if (con.k === "unique") {
      needCols(con.cols);
      t.uniques.push(con.cols.slice());
      if (con.cols.length === 1) t.columns[colIndex(t, con.cols[0])].unique = true;
    } else if (con.k === "check") {
      t.checks.push({ name: cname || uniqueName(t, con.col ? `${t.name}_${con.col}_check` : `${t.name}_check`), expr: con.text, col: con.col || undefined });
      checkFn(t, t.checks[t.checks.length - 1], ctx);
    } else if (con.k === "fk") {
      needCols(con.cols);
      const rt = con.refTable === t.name ? t : db.tables[con.refTable];
      if (!rt) fail(`참조할 테이블 ${josa('"' + con.refTable + '"', "이/가")} 없다.${hint(con.refTable, Object.keys(db.tables))}`, con.pos);
      const refCols = con.refCols || rt.pk;
      if (!refCols || !refCols.length) fail(`${rt.name}에 기본 키가 없어 참조할 열을 적어야 한다`, con.pos);
      if (refCols.length !== con.cols.length) fail(`외래 키의 열 수(${con.cols.length})와 참조하는 열 수(${refCols.length})가 다르다`, con.pos);
      refCols.forEach((c) => { if (colIndex(rt, c) < 0) fail(`참조할 열 ${rt.name}.${c}가 없다`, con.pos); });
      const isKey = (rt.pk && rt.pk.join(",") === refCols.join(",")) || (rt.uniques || []).some((u) => u.join(",") === refCols.join(","));
      if (!isKey) fail(`참조하는 열 ${rt.name}(${refCols.join(", ")})이(가) 기본 키나 UNIQUE가 아니다`, con.pos);
      con.cols.forEach((c, i) => {
        const a = typeClass(t.columns[colIndex(t, c)].type), b = typeClass(rt.columns[colIndex(rt, refCols[i])].type);
        if (!compatible(a, b)) fail(`외래 키 ${c}(${TYPE_NAMES[a]})와 참조하는 열 ${refCols[i]}(${TYPE_NAMES[b]})의 자료형이 맞지 않는다`, con.pos);
      });
      t.fks.push({ name: cname || uniqueName(t, `${t.name}_${con.cols.join("_")}_fkey`), cols: con.cols.slice(), refTable: rt.name, refCols: refCols.slice(), onDelete: con.onDelete || "no action", onUpdate: con.onUpdate || "no action" });
    }
  }
  function uniqueName(t, base) {
    const used = new Set((t.checks || []).map((c) => c.name).concat((t.fks || []).map((f) => f.name)));
    if (!used.has(base)) return base;
    for (let k = 1; ; k++) if (!used.has(base + k)) return base + k;
  }
  function columnFromDef(cd) {
    return { name: cd.name, type: cd.type.serial ? cd.type.name : cd.type.name, notNull: cd.type.serial || cd.cons.some((c) => c.k === "notnull" || c.k === "pk"), pk: cd.cons.some((c) => c.k === "pk"), unique: cd.cons.some((c) => c.k === "unique") };
  }
  function colConstraints(cd) {
    const out = [];
    for (const c of cd.cons) {
      if (c.k === "pk") out.push({ k: "pk", cols: [cd.name], name: c.name, pos: c.pos });
      else if (c.k === "unique") out.push({ k: "unique", cols: [cd.name], name: c.name, pos: c.pos });
      else if (c.k === "check") out.push({ k: "check", text: c.text, name: c.name, col: cd.name, pos: c.pos });
      else if (c.k === "fk") out.push(Object.assign({}, c, { cols: [cd.name] }));
    }
    return out;
  }
  function execCreateTable(st, ctx) {
    const db = ctx.db, name = st.name;
    if (db.tables[name] || (db.views && db.views[name])) {
      if (st.ifNot) return dmlResult(0, `${josa(name, "이/가")} 이미 있어 건너뛰었다`);
      fail(`${josa(db.tables[name] ? "테이블 " + name : "뷰 " + name, "이/가")} 이미 있다`, st.pos);
    }
    if (st.k === "createTableAs") {
      const P = prepareQuery(st.q, ctx, null), rows = P.run(null);
      const t = { name, columns: P.cols.map((c) => ({ name: c.name, type: typeSqlName(c.type), notNull: false, pk: false, unique: false })), rows: rows.map((r) => r.slice()), pk: [], fks: [], uniques: [], checks: [] };
      const dup = t.columns.find((c, i) => t.columns.findIndex((d) => d.name === c.name) !== i);
      if (dup) fail(`열 이름 ${josa('"' + dup.name + '"', "이/가")} 두 번 나온다(AS로 별칭을 준다)`, st.pos);
      db.tables[name] = t;
      return dmlResult(rows.length, `테이블 ${name}을(를) 만들고 ${rows.length}행을 넣었다`);
    }
    const t = { name, columns: [], rows: [], pk: [], fks: [], uniques: [], checks: [] };
    for (const cd of st.cols) {
      if (t.columns.some((c) => c.name === cd.name)) fail(`열 이름 ${josa('"' + cd.name + '"', "이/가")} 두 번 나온다`, cd.pos);
      const col = columnFromDef(cd);
      const def = cd.cons.find((c) => c.k === "default");
      if (def) {
        if (collectCols(def.e, []).length || hasSub(def.e)) fail("DEFAULT에는 열이나 서브쿼리를 쓸 수 없다", def.pos);
        col.default = def.text;
      }
      t.columns.push(col);
    }
    for (const c of t.columns) c.pk = false;
    const cons = [];
    for (const cd of st.cols) for (const c of colConstraints(cd)) cons.push(c);
    for (const c of st.cons) cons.push(c);
    for (const c of cons) addConstraint(t, c, ctx);
    for (const cd of st.cols) for (const c of cd.cons) if (c.k === "check") t.columns[colIndex(t, cd.name)].check = c.text;
    for (const c of t.columns) if (c.default != null) defaultValue(t, colIndex(t, c.name), ctx, () => 1);
    db.tables[name] = t;
    return dmlResult(0, `테이블 ${name}을(를) 만들었다`);
  }
  function execCreateView(st, ctx) {
    const db = ctx.db;
    if (db.tables[st.name]) fail(`같은 이름의 테이블 ${josa(st.name, "이/가")} 있다`, st.pos);
    if (db.views[st.name] && !st.orReplace) fail(`뷰 ${josa(st.name, "이/가")} 이미 있다(CREATE OR REPLACE VIEW를 쓴다)`, st.pos);
    const P = prepareQuery(st.q, ctx, null);
    if (st.cols && st.cols.length > P.cols.length) fail(`뷰의 열 이름이 너무 많다(${P.cols.length}개)`, st.pos);
    db.views[st.name] = { name: st.name, sql: st.sql, cols: st.cols || undefined };
    return dmlResult(0, `뷰 ${st.name}을(를) 만들었다`);
  }
  function execCreateIndex(st, ctx) {
    const db = ctx.db, t = getTable(ctx, st.table, st.pos, "인덱스를 만들");
    const cols = st.cols.map((c) => {
      if (c.e.k === "col" && !c.e.table) { if (colIndex(t, c.e.name) < 0) fail(`열 ${josa('"' + c.e.name + '"', "이/가")} ${t.name}에 없다.${hint(c.e.name, t.columns.map((x) => x.name))}`, c.e.pos); return c.e.name; }
      compile(c.e, { scope: tableScope(t), aggs: null, wins: null, clause: "인덱스 식", ctx, subplans: [] });
      return c.text;
    });
    const name = st.name || `${t.name}_${cols.map((c) => c.replace(/\W+/g, "")).join("_")}_idx`;
    if (db.indexes.some((i) => i.name === name)) { if (st.ifNot) return dmlResult(0, `인덱스 ${josa(name, "이/가")} 이미 있어 건너뛰었다`); fail(`인덱스 ${josa(name, "이/가")} 이미 있다`, st.pos); }
    const plain = cols.every((c) => colIndex(t, c) >= 0);
    if (st.unique && plain) {
      const idx = cols.map((c) => colIndex(t, c)), seen = new Set();
      for (const r of t.rows) { const k = keyOfIdx(r, idx); if (k === null) continue; if (seen.has(k)) fail(`UNIQUE 인덱스를 만들 수 없다: ${colsEq(t.name, cols, idx, r)}인 행이 둘 이상이다`, st.pos); seen.add(k); }
      t.uniques.push(cols.slice());
    }
    const ix = { name, table: t.name, cols, unique: !!st.unique };
    if (st.method) ix.method = st.method;
    if (st.where) ix.where = st.where;
    db.indexes.push(ix);
    return dmlResult(0, `인덱스 ${name}을(를) 만들었다(이 엔진에서는 EXPLAIN의 이름표에만 쓰인다)`);
  }
  function viewRefs(db, name) {
    return Object.values(db.views || {}).filter((v) => { try { return refsTable(new Parser(v.sql).query(), name); } catch (e) { return false; } }).map((v) => v.name);
  }
  function execDrop(st, ctx) {
    const db = ctx.db, done = [];
    for (const { name, pos } of st.names) {
      if (st.kind === "table") {
        const t = db.tables[name];
        if (!t) { if (st.ifExists) { done.push(`${name}(없음)`); continue; } getTable(ctx, name, pos, "DROP"); }
        const refs = [];
        for (const u of Object.values(db.tables)) if (u !== t) for (const fk of u.fks) if (fk.refTable === name) refs.push([u, fk]);
        const vs = viewRefs(db, name);
        if ((refs.length || vs.length) && !st.cascade) {
          if (refs.length) fail(`${josa(refs[0][0].name + "." + refs[0][1].cols.join(", "), "이/가")} ${josa(name, "을/를")} 참조하고 있어 지울 수 없다(외래 키 ${refs[0][1].name}. DROP TABLE … CASCADE는 그 외래 키 제약도 함께 지운다)`, pos);
          fail(`뷰 ${josa(vs[0], "이/가")} ${josa(name, "을/를")} 쓰고 있어 지울 수 없다(CASCADE를 쓰면 뷰도 지운다)`, pos);
        }
        for (const [u, fk] of refs) u.fks = u.fks.filter((f) => f !== fk);
        for (const v of vs) delete db.views[v];
        db.indexes = db.indexes.filter((i) => i.table !== name);
        delete db.tables[name];
        done.push(name);
      } else if (st.kind === "view") {
        if (!db.views[name]) { if (st.ifExists) continue; fail(`뷰 ${josa('"' + name + '"', "이/가")} 없다`, pos); }
        delete db.views[name]; done.push(name);
      } else {
        const ix = db.indexes.find((i) => i.name === name);
        if (!ix) { if (st.ifExists) continue; fail(`인덱스 ${josa('"' + name + '"', "이/가")} 없다.${hint(name, db.indexes.map((i) => i.name))}`, pos); }
        db.indexes = db.indexes.filter((i) => i !== ix);
        if (ix.unique) { const t = db.tables[ix.table]; if (t) { const k = t.uniques.findIndex((u) => u.join(",") === ix.cols.join(",")); if (k >= 0) t.uniques.splice(k, 1); } }
        done.push(name);
      }
    }
    return dmlResult(0, `${{ table: "테이블", view: "뷰", index: "인덱스" }[st.kind]} ${done.join(", ")}을(를) 지웠다`);
  }
  function cloneTable(t) {
    return { name: t.name, columns: t.columns.map((c) => Object.assign({}, c)), rows: t.rows, pk: (t.pk || []).slice(), fks: (t.fks || []).map((f) => Object.assign({}, f, { cols: f.cols.slice(), refCols: f.refCols.slice() })), uniques: (t.uniques || []).map((u) => u.slice()), checks: (t.checks || []).map((c) => Object.assign({}, c)) };
  }
  function execAlter(st, ctx) {
    const db = ctx.db, t0 = getTable(ctx, st.name, st.pos, "ALTER"), t = cloneTable(t0);
    let msg;
    if (st.action === "addColumn") {
      const cd = st.col;
      if (colIndex(t, cd.name) >= 0) fail(`열 ${josa('"' + cd.name + '"', "이/가")} 이미 있다`, cd.pos);
      const col = columnFromDef(cd);
      col.pk = false;
      const def = cd.cons.find((c) => c.k === "default");
      if (def) col.default = def.text;
      t.columns.push(col);
      const j = t.columns.length - 1;
      let m = 0;
      const serialNext = () => ++m;
      t.rows = t0.rows.map((r) => r.concat([defaultValue(t, j, ctx, serialNext)]));
      for (const c of colConstraints(cd)) addConstraint(t, c, ctx);
      validateRows(t, t.rows, t.rows.map((_, i) => i), ctx, null);
      msg = `열 ${cd.name}을(를) 더했다`;
    } else if (st.action === "dropColumn") {
      const j = colIndex(t, st.col);
      if (j < 0) fail(`열 ${josa('"' + st.col + '"', "이/가")} ${t.name}에 없다`, st.cpos);
      for (const u of Object.values(db.tables)) if (u.name !== t.name) for (const fk of u.fks) if (fk.refTable === t.name && fk.refCols.includes(st.col)) fail(`${u.name}의 외래 키 ${fk.name}이(가) 이 열을 참조하고 있어 지울 수 없다`, st.cpos);
      if (t.columns.length === 1) fail("열이 하나뿐인 테이블의 열은 지울 수 없다(DROP TABLE을 쓴다)", st.cpos);
      t.columns.splice(j, 1);
      if (t.pk.includes(st.col)) { t.pk = []; t.columns.forEach((c) => (c.pk = false)); }
      t.uniques = t.uniques.filter((u) => !u.includes(st.col));
      t.fks = t.fks.filter((f) => !f.cols.includes(st.col));
      t.checks = t.checks.filter((c) => !collectCols(parseExprText(c.expr), []).some((x) => x.name === st.col));
      t.rows = t0.rows.map((r) => r.filter((_, k) => k !== j));
      db.indexes = db.indexes.filter((i) => !(i.table === t.name && i.cols.includes(st.col)));
      msg = `열 ${st.col}을(를) 지웠다`;
    } else if (st.action === "addConstraint") {
      addConstraint(t, st.con, ctx);
      validateRows(t, t.rows, t.rows.map((_, i) => i), ctx, null);
      msg = "제약을 더했다";
    } else if (st.action === "dropConstraint") {
      const n = st.cname;
      if (n === t.name + "_pkey" && t.pk.length) { t.pk = []; t.columns.forEach((c) => (c.pk = false)); }
      else if (t.uniques.some((u) => t.name + "_" + u.join("_") + "_key" === n)) t.uniques = t.uniques.filter((u) => t.name + "_" + u.join("_") + "_key" !== n);
      else if (t.fks.some((f) => f.name === n)) t.fks = t.fks.filter((f) => f.name !== n);
      else if (t.checks.some((c) => c.name === n)) t.checks = t.checks.filter((c) => c.name !== n);
      else fail(`제약 ${josa('"' + n + '"', "이/가")} ${t.name}에 없다`, st.pos);
      msg = `제약 ${n}을(를) 지웠다`;
    } else if (st.action === "renameColumn") {
      const j = colIndex(t, st.from);
      if (j < 0) fail(`열 ${josa('"' + st.from + '"', "이/가")} 없다`, st.pos);
      if (colIndex(t, st.to) >= 0) fail(`열 ${josa('"' + st.to + '"', "이/가")} 이미 있다`, st.pos);
      if (t.checks.some((c) => collectCols(parseExprText(c.expr), []).some((x) => x.name === st.from))) fail("CHECK 제약에 쓰인 열은 이 엔진에서 이름을 바꿀 수 없다", st.pos);
      const ren = (a) => a.map((c) => (c === st.from ? st.to : c));
      t.columns[j].name = st.to; t.pk = ren(t.pk); t.uniques = t.uniques.map(ren); t.fks.forEach((f) => (f.cols = ren(f.cols)));
      for (const u of Object.values(db.tables)) if (u.name !== t.name) for (const f of u.fks) if (f.refTable === t.name) f.refCols = ren(f.refCols);
      t.fks.forEach((f) => { if (f.refTable === t.name) f.refCols = ren(f.refCols); });
      db.indexes.forEach((i) => { if (i.table === t.name) i.cols = ren(i.cols); });
      msg = `열 ${st.from}의 이름을 ${st.to}(으)로 바꿨다`;
    } else {
      if (db.tables[st.to] || db.views[st.to]) fail(`${josa(st.to, "이/가")} 이미 있다`, st.pos);
      for (const u of Object.values(db.tables)) for (const f of u.fks) if (f.refTable === t.name) f.refTable = st.to;
      t.fks.forEach((f) => { if (f.refTable === t0.name) f.refTable = st.to; });
      db.indexes.forEach((i) => { if (i.table === t.name) i.table = st.to; });
      delete db.tables[t.name];
      t.name = st.to;
      msg = `테이블 이름을 ${st.to}(으)로 바꿨다`;
    }
    db.tables[t.name] = t;
    return dmlResult(0, msg);
  }

  /* ------------------------------------------------------------ 트랜잭션(단일 세션 모형) */
  const TX = new WeakMap();
  function snapshot(db) {
    const tables = {};
    for (const k in db.tables) tables[k] = cloneTable(db.tables[k]);
    return { tables, views: Object.assign({}, db.views), indexes: (db.indexes || []).map((i) => Object.assign({}, i, { cols: i.cols.slice() })) };
  }
  function restore(db, s) { db.tables = s.tables; db.views = s.views; db.indexes = s.indexes; }

  /* ------------------------------------------------------------ 실행 */
  function newCtx(db, opts) {
    if (!db.views) db.views = {};
    if (!db.indexes) db.indexes = [];
    return { db, params: opts.params || [], stats: { rowsScanned: 0, joinPairs: 0, nlPairs: 0, subqueryEvals: 0 }, ctes: [], subStack: [], trace: false, traceCore: null, stages: [], stageCap: opts.maxRows || 1000 };
  }
  function execSelect(q, ctx, opts) {
    ctx.trace = !!opts.trace;
    ctx.traceCore = q.body.k === "core" ? q.body : null;
    const P = prepareQuery(q, ctx, null);
    const rows = P.run(null);
    const res = { columns: P.cols.map((c) => c.name), types: P.cols.map((c) => (c.type === "unknown" || c.type === "null" || c.type === "any" ? "text" : c.type)), rows, rowCount: rows.length, plan: P.plan };
    if (opts.trace) { res.stages = ctx.stages; if (!ctx.traceCore) res.traceNote = "집합 연산(UNION 등)으로 된 질의는 단계를 나누어 보여 주지 않는다"; }
    return res;
  }
  function errorOut(e, text, defPos) {
    if (e instanceof SqlError) {
      const pos = e.pos >= 0 ? e.pos : defPos;
      return { ok: false, error: e.pos >= 0 ? `${lineCol(text, pos)} 근처: ${e.message}` : e.message, pos };
    }
    return { ok: false, error: "엔진 내부 오류: " + (e && e.message ? e.message : String(e)), pos: defPos };
  }
  function runStatement(st, db, opts, text) {
    let tx = TX.get(db);
    if (tx && tx.aborted && st.k !== "rollback" && st.k !== "commit")
      return { ok: false, error: "현재 트랜잭션은 앞의 오류로 중단됐다. ROLLBACK 전까지 다른 명령은 실행하지 않는다", pos: st.pos };
    const ctx = newCtx(db, opts);
    try {
      let res;
      switch (st.k) {
        case "select": res = execSelect(st.q, ctx, opts); break;
        case "explain": {
          const P = prepareQuery(st.q, ctx, null);
          if (st.analyze) P.run(null);
          const lines = planLines(P.plan, st.analyze);
          res = { columns: ["QUERY PLAN"], types: ["text"], rows: lines.map((l) => [l]), rowCount: lines.length, plan: P.plan };
          break;
        }
        case "insert": res = execInsert(st, ctx); break;
        case "update": res = execUpdate(st, ctx); break;
        case "delete": res = execDelete(st, ctx); break;
        case "createTable": case "createTableAs": res = execCreateTable(st, ctx); break;
        case "createView": res = execCreateView(st, ctx); break;
        case "createIndex": res = execCreateIndex(st, ctx); break;
        case "drop": res = execDrop(st, ctx); break;
        case "alter": res = execAlter(st, ctx); break;
        case "begin":
          if (tx) res = dmlResult(0, "이미 트랜잭션 안이다(BEGIN을 무시했다)");
          else { TX.set(db, { snap: snapshot(db), aborted: false }); res = dmlResult(0, "BEGIN: 트랜잭션을 시작했다"); }
          break;
        case "commit":
          if (!tx) res = dmlResult(0, "트랜잭션 안이 아니라 COMMIT이 할 일이 없다");
          else if (tx.aborted) { restore(db, tx.snap); TX.delete(db); res = dmlResult(0, "ROLLBACK: 오류로 중단된 트랜잭션은 커밋할 수 없어 되돌렸다"); }
          else { TX.delete(db); res = dmlResult(0, "COMMIT: 바꾼 내용을 확정했다"); }
          break;
        case "rollback":
          if (!tx) res = dmlResult(0, "트랜잭션 안이 아니라 ROLLBACK이 할 일이 없다");
          else { restore(db, tx.snap); TX.delete(db); res = dmlResult(0, "ROLLBACK: 트랜잭션에서 바꾼 내용을 모두 되돌렸다"); }
          break;
        default: fail("지원하지 않는 문장", st.pos);
      }
      res.ok = true;
      res.statement = st.k;
      res.stats = ctx.stats;
      if (opts.maxRows != null && res.rows.length > opts.maxRows) { res.rows = res.rows.slice(0, opts.maxRows); res.truncated = true; }
      return res;
    } catch (e) {
      tx = TX.get(db);
      if (tx) tx.aborted = true;
      const r = errorOut(e, text, st.pos);
      r.stats = ctx.stats;
      return r;
    }
  }
  DB.sql = function (text, db, opts) {
    opts = opts || {};
    text = text == null ? "" : String(text);
    if (!db || typeof db !== "object" || !db.tables) return { ok: false, error: "db가 없다(DB.sample()이나 DB.createDB()로 만든다)", pos: 0 };
    let stmts;
    try { stmts = parseSQL(text); } catch (e) { return errorOut(e, text, 0); }
    if (!stmts.length) return { ok: false, error: "실행할 SQL이 없다", pos: 0 };
    const results = [];
    for (let k = 0; k < stmts.length; k++) {
      const r = runStatement(stmts[k], db, opts, text);
      results.push(r);
      if (!r.ok) return stmts.length > 1 ? Object.assign({}, r, { results, index: k }) : r;
    }
    const last = results[results.length - 1];
    return results.length > 1 ? Object.assign({}, last, { results }) : last;
  };
  DB.sqlParse = function (text) { try { return { ok: true, statements: parseSQL(String(text)) }; } catch (e) { return errorOut(e, String(text), 0); } };
  DB.sqlUnparse = function (node) { return node && node.k === "query" ? queryText(node) : unparse(node); };

  /* ------------------------------------------------------------ EXPLAIN */
  function cleanPlan(p) {
    const out = { op: p.op, detail: p.detail, estRows: p.estRows == null ? null : p.estRows, actualRows: p.actualRows, loops: p.loops, children: p.children.map(cleanPlan) };
    for (const k of ["table", "index", "indexCond", "filter", "kind", "method", "cond", "correlated"]) if (p[k] !== undefined) out[k] = p[k];
    return out;
  }
  function planLines(plan, analyze) {
    const lines = [];
    const walk = (p, depth) => {
      const est = p.estRows == null ? "" : `예상 ${p.estRows}행`;
      const act = analyze ? `실제 ${p.loops > 1 ? Math.round(p.actualRows / p.loops) + "행×" + p.loops + "번" : p.actualRows + "행"}` : "";
      const meta = [est, act].filter(Boolean).join(", ");
      lines.push((depth ? "  ".repeat(depth - 1) + "-> " : "") + p.op + (p.detail ? "  " + p.detail : "") + (meta ? "  (" + meta + ")" : ""));
      for (const c of p.children) walk(c, depth + 1);
    };
    walk(plan, 0);
    return lines;
  }
  DB.explain = function (text, db) {
    if (!db || !db.tables) return { ok: false, error: "db가 없다", pos: 0 };
    text = String(text == null ? "" : text);
    let stmts;
    try { stmts = parseSQL(text); } catch (e) { return errorOut(e, text, 0); }
    const st = stmts[stmts.length - 1];
    if (!st || (st.k !== "select" && st.k !== "explain")) return { ok: false, error: "EXPLAIN은 SELECT 질의에만 쓴다", pos: 0 };
    const ctx = newCtx(db, {});
    try {
      const P = prepareQuery(st.q, ctx, null);
      const rows = P.run(null);
      const plan = cleanPlan(P.plan);
      plan.ok = true; plan.rowCount = rows.length; plan.stats = ctx.stats;
      return plan;
    } catch (e) { return errorOut(e, text, st.pos); }
  };
  DB.planText = function (plan, analyze = true) { return plan && plan.op ? planLines(plan, analyze).join("\n") : ""; };

  /* ------------------------------------------------------------ db 만들기·복사·DDL 글자 */
  DB.createDB = function () { return { tables: {}, views: {}, indexes: [] }; };
  DB.cloneDB = function (db) {
    const out = { tables: {}, views: {}, indexes: [] };
    for (const k in db.tables) { const t = cloneTable(db.tables[k]); t.rows = db.tables[k].rows.map((r) => r.slice()); out.tables[k] = t; }
    for (const k in db.views || {}) out.views[k] = Object.assign({}, db.views[k], db.views[k].cols ? { cols: db.views[k].cols.slice() } : {});
    out.indexes = (db.indexes || []).map((i) => Object.assign({}, i, { cols: i.cols.slice() }));
    return out;
  };
  DB.ddl = function (db, name) {
    const t = db.tables[name];
    if (!t) return "";
    const single = (c) => t.pk.length === 1 && t.pk[0] === c;
    const lines = t.columns.map((c) => {
      let s = "  " + c.name + " " + c.type;
      if (single(c.name)) s += " PRIMARY KEY";
      else if (c.notNull && !/serial/i.test(c.type)) s += " NOT NULL";
      if (c.default != null) s += " DEFAULT " + c.default;
      if (t.uniques.some((u) => u.length === 1 && u[0] === c.name)) s += " UNIQUE";
      const fk = t.fks.find((f) => f.cols.length === 1 && f.cols[0] === c.name);
      if (fk) s += ` REFERENCES ${fk.refTable}(${fk.refCols[0]})` + (fk.onDelete !== "no action" ? " ON DELETE " + fk.onDelete.toUpperCase() : "");
      const ck = t.checks.find((k) => k.col === c.name);
      if (ck) s += ` CHECK (${ck.expr})`;
      return s;
    });
    if (t.pk.length > 1) lines.push(`  PRIMARY KEY (${t.pk.join(", ")})`);
    for (const u of t.uniques) if (u.length > 1) lines.push(`  UNIQUE (${u.join(", ")})`);
    for (const f of t.fks) if (f.cols.length > 1) lines.push(`  FOREIGN KEY (${f.cols.join(", ")}) REFERENCES ${f.refTable}(${f.refCols.join(", ")})` + (f.onDelete !== "no action" ? " ON DELETE " + f.onDelete.toUpperCase() : ""));
    for (const k of t.checks) if (!k.col) lines.push(`  CHECK (${k.expr})`);
    return `CREATE TABLE ${t.name} (\n${lines.join(",\n")}\n);`;
  };
  DB.sqlValueText = sqlValueText;

  /* ------------------------------------------------------------ 결과표 그리기와 비교 */
  const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  function cellText(v) { return typeof v === "number" ? fmtNum(v) : typeof v === "boolean" ? (v ? "true" : "false") : String(v); }
  DB.renderResult = function (res, opts) {
    opts = opts || {};
    const maxRows = opts.maxRows == null ? 50 : opts.maxRows, nullText = opts.nullText == null ? "NULL" : opts.nullText, hl = opts.highlight || null;
    if (!res) return "";
    if (!res.ok) return `<div class="sql-error">${esc(res.error || "오류")}</div>`;
    if (!res.columns || !res.columns.length) return `<div class="sql-msg">${esc(res.message || "완료했다")}</div>`;
    const types = res.types || [], rows = res.rows || [];
    const isNum = res.columns.map((_, j) => (types[j] ? types[j] === "int" || types[j] === "num" : rows.some((r) => typeof r[j] === "number")));
    const shown = rows.slice(0, maxRows);
    let h = '<div class="table-wrap result-wrap"><table class="result"><thead><tr>';
    res.columns.forEach((c, j) => { h += `<th${isNum[j] ? ' class="num"' : ""}>${esc(c)}</th>`; });
    h += "</tr></thead><tbody>";
    shown.forEach((r, i) => {
      h += `<tr${hl && (hl.has ? hl.has(i) : hl.includes && hl.includes(i)) ? ' class="hl"' : ""}>`;
      r.forEach((v, j) => {
        if (v === null || v === undefined) h += `<td${isNum[j] ? ' class="num"' : ""}><span class="null">${esc(nullText)}</span></td>`;
        else h += `<td${typeof v === "number" || isNum[j] ? ' class="num"' : ""}>${esc(cellText(v))}</td>`;
      });
      h += "</tr>";
    });
    if (!shown.length) h += `<tr><td class="empty" colspan="${res.columns.length}">결과 행이 없다</td></tr>`;
    h += "</tbody></table></div>";
    const total = res.rowCount == null ? rows.length : res.rowCount;
    h += `<div class="result-foot">${total}행${total > shown.length ? ` · 앞 ${shown.length}행만 표시` : ""}${res.message ? " · " + esc(res.message) : ""}</div>`;
    return h;
  };
  function normKey(row) {
    return row.map((v) => (v === null || v === undefined ? "\u0000" : typeof v === "number" ? "n" + (Math.abs(v) < 1e-9 ? 0 : +v.toPrecision(10)) : typeof v === "boolean" ? "b" + v : "s" + v)).join("\u0001");
  }
  DB.sameResult = function (a, b, opts) {
    opts = opts || {};
    if (!a || !a.ok) return { ok: false, reason: "내 질의가 실행되지 않았다" + (a && a.error ? ": " + a.error : "") };
    if (!b || !b.ok) return { ok: false, reason: "정답 질의가 실행되지 않았다" + (b && b.error ? ": " + b.error : "") };
    const ca = (a.columns || []).length, cb = (b.columns || []).length;
    if (ca !== cb) return { ok: false, reason: `열 개수가 다르다(내 결과 ${ca}개, 정답 ${cb}개)` };
    if (a.truncated || b.truncated || a.rows.length !== a.rowCount || b.rows.length !== b.rowCount) return { ok: false, reason: "maxRows로 잘린 결과는 비교할 수 없다" };
    const ra = a.rows, rb = b.rows;
    if (ra.length !== rb.length) return { ok: false, reason: `행 수가 다르다(내 결과 ${ra.length}행, 정답 ${rb.length}행)` };
    if (opts.ordered) {
      for (let i = 0; i < ra.length; i++) if (normKey(ra[i]) !== normKey(rb[i])) return { ok: false, reason: `${i + 1}번째 행이 다르다: 내 결과 ${rowText(ra[i])}, 정답 ${rowText(rb[i])}` };
      return { ok: true, reason: "결과와 순서가 정답과 같다" };
    }
    const cnt = new Map();
    for (const r of rb) { const k = normKey(r); cnt.set(k, (cnt.get(k) || 0) + 1); }
    for (const r of ra) {
      const k = normKey(r), n = cnt.get(k) || 0;
      if (!n) return { ok: false, reason: `정답에 없는 행이 있다: ${rowText(r)}` };
      cnt.set(k, n - 1);
    }
    return { ok: true, reason: "결과가 정답과 같다(행 순서는 보지 않았다)" };
  };

  /* ------------------------------------------------------------ 관계 대수
     릴레이션 {name, cols: [열 이름], rows: [[…]], src?: [열마다 원래 릴레이션 이름]}. 기본은 집합 의미(중복 제거), {bag:true}이면 백 의미.
     조건은 함수 (객체, 배열) => boolean 또는 SQL 식 글자("price > 20000 AND …", ∧ ∨ ¬도 된다). 3값 논리로 TRUE인 행만 남긴다.
     텍스트 문법(DB.ra.parse/eval): σ[조건](R)  π[a, b](R)  ρ[새이름](R)  ρ[새이름(a, b)](R)
       R ⋈ S(자연)  R ⋈[조건] S(세타)  R × S  R ⋉ S  R ▷ S(안티)  R ⟕ S  R ⟖ S  R ⟗ S(외부, [조건] 가능)  R ÷ S
       R ∪ S  R ∩ S  R − S(또는 -). 결합 순서: σπρ(가장 강함) > 조인·곱·나눗셈 > 합·교·차, 같은 단계는 왼쪽부터. 괄호로 묶는다. */
  const RA = {};
  function relOf(name, cols, rows, src) { return { name: name || null, cols, rows, src: src || cols.map(() => name || null) }; }
  const setSem = (R, o) => (o && o.bag ? R : Object.assign({}, R, { rows: distinctRows(R.rows) }));
  function raCols(R) {
    return R.cols.map((c, i) => {
      const m = /^(.+)\.([^.]+)$/.exec(c);
      let type = "any";
      for (const r of R.rows) if (r[i] !== null) { type = typeof r[i] === "number" ? "num" : typeof r[i] === "boolean" ? "bool" : "text"; break; }
      return m ? { table: m[1], name: m[2], type } : { table: (R.src && R.src[i]) || R.name || null, name: c, type };
    });
  }
  function raPred(R, pred, db) {
    if (typeof pred === "function") {
      return (row) => { const o = {}; R.cols.forEach((c, i) => { o[c] = row[i]; const b = c.replace(/^.*\./, ""); if (!(b in o)) o[b] = row[i]; }); return pred(o, row) === true; };
    }
    const e = typeof pred === "string" ? parseExprText(pred) : pred;
    const ctx = newCtx(db || DB.createDB(), {});
    const X = compile(e, { scope: new Scope(raCols(R), null), aggs: null, wins: null, clause: "조건", ctx, subplans: [] });
    boolCheck(X, "조건", e.pos);
    const ev = { row: null, outer: null };
    return (row) => { ev.row = row; return X.f(ev) === true; };
  }
  function raIndex(R, name, pos) {
    const r = lookup(new Scope(raCols(R), null), name.includes(".") ? name.replace(/\.[^.]+$/, "") : null, name.replace(/^.*\./, ""));
    if (r.count > 1) fail(`열 ${josa('"' + name + '"', "이/가")} 모호하다(릴레이션 이름을 붙인다)`, pos);
    if (r.count === 0) {
      const direct = R.cols.indexOf(name);
      if (direct >= 0) return direct;
      fail(`열 ${josa('"' + name + '"', "이/가")} 없다(있는 열: ${R.cols.join(", ")})`, pos);
    }
    return r.idx;
  }
  RA.fromTable = function (db, name) {
    const t = db.tables[name];
    if (!t) {
      if (db.views && db.views[name]) { const r = DB.sql("SELECT * FROM " + name, db); return relOf(name, r.columns, r.rows); }
      fail(`릴레이션 ${josa('"' + name + '"', "이/가")} 없다.${hint(name, Object.keys(db.tables))}`, -1);
    }
    return relOf(name, t.columns.map((c) => c.name), t.rows.map((r) => r.slice()));
  };
  RA.relation = (name, cols, rows) => relOf(name, cols.slice(), rows.map((r) => r.slice()));
  RA.select = (R, pred, o) => { const f = raPred(R, pred, o && o.db); return setSem(Object.assign({}, R, { rows: R.rows.filter(f) }), o); };
  RA.project = (R, cols, o) => {
    const idx = cols.map((c) => raIndex(R, c, -1));
    const names = cols.map((c, k) => (cols.filter((d) => d.replace(/^.*\./, "") === c.replace(/^.*\./, "")).length > 1 ? c : R.cols[idx[k]].replace(/^.*\./, "")));
    return setSem(relOf(R.name, names, R.rows.map((r) => idx.map((i) => r[i])), idx.map((i) => (R.src ? R.src[i] : R.name))), o);
  };
  RA.rename = (R, name, cols) => {
    if (cols && cols.length !== R.cols.length) fail(`ρ의 열 이름은 ${R.cols.length}개여야 한다(${cols.length}개)`, -1);
    const base = R.cols.map((c) => c.replace(/^.*\./, ""));
    const names = cols ? cols.slice() : base.every((b, i) => base.indexOf(b) === i) ? base : R.cols.slice();
    return relOf(name, names, R.rows);
  };
  RA.product = (R, S, o) => {
    const clash = (c, other) => other.includes(c);
    const lc = R.cols.map((c) => (clash(c, S.cols) && !c.includes(".") ? (R.name || "R") + "." + c : c));
    const rc = S.cols.map((c) => (clash(c, R.cols) && !c.includes(".") ? (S.name || "S") + "." + c : c));
    const all = lc.concat(rc);
    const dup = all.find((c, i) => all.indexOf(c) !== i);
    if (dup) fail(`곱의 열 이름 ${josa('"' + dup + '"', "이/가")} 겹친다(ρ로 한쪽 이름을 바꾼다)`, -1);
    const rows = [];
    for (const a of R.rows) for (const b of S.rows) rows.push(a.concat(b));
    return setSem(relOf(null, all, rows, (R.src || R.cols.map(() => R.name)).concat(S.src || S.cols.map(() => S.name))), o);
  };
  RA.thetaJoin = (R, S, pred, o) => RA.select(RA.product(R, S, { bag: true }), pred, o);
  function natural(R, S) {
    const common = R.cols.filter((c) => S.cols.includes(c));
    return { common, li: common.map((c) => R.cols.indexOf(c)), ri: common.map((c) => S.cols.indexOf(c)), rest: S.cols.map((c, i) => i).filter((i) => !common.includes(S.cols[i])) };
  }
  function outerJoin(R, S, pred, kind, o) {
    if (pred == null || pred === "natural") {
      const n = natural(R, S);
      const cols = R.cols.concat(n.rest.map((i) => S.cols[i]));
      const src = (R.src || R.cols.map(() => R.name)).concat(n.rest.map((i) => (S.src ? S.src[i] : S.name)));
      const map = new Map();
      S.rows.forEach((r, j) => { const k = keyOfIdx(r, n.ri); if (k === null) return; if (!map.has(k)) map.set(k, []); map.get(k).push(j); });
      const usedS = new Uint8Array(S.rows.length), rows = [];
      for (const a of R.rows) {
        const k = keyOfIdx(a, n.li), hits = k === null ? [] : map.get(k) || [];
        for (const j of hits) { rows.push(a.concat(n.rest.map((i) => S.rows[j][i]))); usedS[j] = 1; }
        if (!hits.length && (kind === "left" || kind === "full")) rows.push(a.concat(n.rest.map(() => null)));
      }
      if (kind === "right" || kind === "full") S.rows.forEach((b, j) => { if (!usedS[j]) rows.push(R.cols.map((c, i) => { const q = n.common.indexOf(c); return q >= 0 ? b[n.ri[q]] : null; }).concat(n.rest.map((i) => b[i]))); });
      return setSem(relOf(null, cols, rows, src), o);
    }
    const P = RA.product(R, S, { bag: true }), f = raPred(P, pred, o && o.db);
    const nl = R.cols.length, nr = S.cols.length, usedS = new Uint8Array(S.rows.length), rows = [];
    R.rows.forEach((a) => {
      let hit = false;
      S.rows.forEach((b, j) => { const row = a.concat(b); if (f(row)) { rows.push(row); hit = true; usedS[j] = 1; } });
      if (!hit && (kind === "left" || kind === "full")) rows.push(a.concat(new Array(nr).fill(null)));
    });
    if (kind === "right" || kind === "full") S.rows.forEach((b, j) => { if (!usedS[j]) rows.push(new Array(nl).fill(null).concat(b)); });
    return setSem(Object.assign({}, P, { rows }), o);
  }
  RA.naturalJoin = (R, S, o) => outerJoin(R, S, null, "inner", o);
  RA.join = (R, S, pred, o) => (pred == null || pred === "natural" ? RA.naturalJoin(R, S, o) : RA.thetaJoin(R, S, pred, o));
  RA.leftJoin = (R, S, pred, o) => outerJoin(R, S, pred, "left", o);
  RA.rightJoin = (R, S, pred, o) => outerJoin(R, S, pred, "right", o);
  RA.fullJoin = (R, S, pred, o) => outerJoin(R, S, pred, "full", o);
  function semi(R, S, pred, anti, o) {
    let match;
    if (pred == null || pred === "natural") {
      const n = natural(R, S), keys = new Set();
      for (const b of S.rows) { const k = keyOfIdx(b, n.ri); if (k !== null) keys.add(k); }
      match = (a) => { const k = keyOfIdx(a, n.li); return k !== null && keys.has(k); };
    } else {
      const P = RA.product(R, S, { bag: true }), f = raPred(P, pred, o && o.db);
      match = (a) => S.rows.some((b) => f(a.concat(b)));
    }
    return setSem(Object.assign({}, R, { rows: R.rows.filter((a) => match(a) !== anti) }), o);
  }
  RA.semiJoin = (R, S, pred, o) => semi(R, S, pred, false, o);
  RA.antiJoin = (R, S, pred, o) => semi(R, S, pred, true, o);
  function compat(R, S, op) {
    if (R.cols.length !== S.cols.length) fail(`${op}: 두 릴레이션이 합병 가능하지 않다(차수가 ${R.cols.length}과(와) ${S.cols.length}로 다르다)`, -1);
    const ta = raCols(R).map((c) => c.type), tb = raCols(S).map((c) => c.type);
    ta.forEach((t, i) => { if (t !== "any" && tb[i] !== "any" && t !== tb[i] && !(isNumT(t) && isNumT(tb[i]))) fail(`${op}: ${i + 1}번째 열의 도메인이 다르다(${R.cols[i]}와 ${S.cols[i]})`, -1); });
  }
  RA.union = (R, S, o) => { compat(R, S, "합집합 ∪"); return setSem(relOf(R.name, R.cols.slice(), R.rows.concat(S.rows), R.src), o); };
  RA.intersect = (R, S, o) => {
    compat(R, S, "교집합 ∩");
    const cnt = new Map(); for (const r of S.rows) { const k = rowKey(r); cnt.set(k, (cnt.get(k) || 0) + 1); }
    const rows = [];
    for (const r of R.rows) { const k = rowKey(r), n = cnt.get(k) || 0; if (n) { rows.push(r); cnt.set(k, n - 1); } }
    return setSem(relOf(R.name, R.cols.slice(), rows, R.src), o);
  };
  RA.diff = (R, S, o) => {
    compat(R, S, "차집합 −");
    const cnt = new Map(); for (const r of S.rows) { const k = rowKey(r); cnt.set(k, (cnt.get(k) || 0) + 1); }
    const bag = o && o.bag, rows = [];
    for (const r of R.rows) { const k = rowKey(r), n = cnt.get(k) || 0; if (n) { if (bag) cnt.set(k, n - 1); } else rows.push(r); }
    return setSem(relOf(R.name, R.cols.slice(), rows, R.src), o);
  };
  RA.divide = (R, S, o) => {
    const bi = S.cols.map((c) => { const i = R.cols.indexOf(c); if (i < 0) fail(`나눗셈 ÷: 나누는 릴레이션의 열 ${c}이(가) 나뉘는 릴레이션에 없다`, -1); return i; });
    const ai = R.cols.map((_, i) => i).filter((i) => !bi.includes(i));
    if (!ai.length) fail("나눗셈 ÷: 결과에 남을 열이 없다", -1);
    const need = new Set(S.rows.map((r) => rowKey(r)));
    const groups = new Map();
    for (const r of R.rows) { const k = rowKey(ai.map((i) => r[i])); if (!groups.has(k)) groups.set(k, { a: ai.map((i) => r[i]), has: new Set() }); groups.get(k).has.add(rowKey(bi.map((i) => r[i]))); }
    const rows = [];
    for (const g of groups.values()) { let ok = true; for (const k of need) if (!g.has.has(k)) { ok = false; break; } if (ok) rows.push(g.a); }
    return setSem(relOf(R.name, ai.map((i) => R.cols[i]), rows, ai.map((i) => (R.src ? R.src[i] : R.name))), o);
  };
  const RA_BIN = { "×": "product", "⋈": "join", "⋉": "semijoin", "⋊": "rsemijoin", "▷": "antijoin", "⟕": "leftjoin", "⟖": "rightjoin", "⟗": "fulljoin", "÷": "divide" };
  const RA_SET = { "∪": "union", "∩": "intersect", "−": "diff", "-": "diff" };
  const RA_SYM = { product: "×", join: "⋈", semijoin: "⋉", rsemijoin: "⋊", antijoin: "▷", leftjoin: "⟕", rightjoin: "⟖", fulljoin: "⟗", divide: "÷", union: "∪", intersect: "∩", diff: "−" };
  function raParseText(text) {
    const p = new Parser(text, true);
    const setExpr = () => {
      let l = joinExpr();
      while (p.peek().t === "op" && RA_SET[p.peek().v]) { const t = p.next(); l = { op: RA_SET[t.v], l, r: joinExpr(), pos: t.pos }; }
      return l;
    };
    const bracketCond = () => { p.expectOp("["); const st = p.peek().pos, cond = p.expr(); const condText = text.slice(st, p.prevEnd()); p.expectOp("]"); return { cond, condText }; };
    const joinExpr = () => {
      let l = unary();
      while (p.peek().t === "op" && RA_BIN[p.peek().v]) {
        const t = p.next(), op = RA_BIN[t.v];
        let c = null;
        if (p.isOp("[")) { if (op === "product" || op === "divide") fail(`${t.v}에는 조건을 붙이지 않는다`, t.pos); c = bracketCond(); }
        l = { op, l, r: unary(), cond: c ? c.cond : null, condText: c ? c.condText : null, pos: t.pos };
      }
      return l;
    };
    const unary = () => {
      const t = p.peek();
      if (p.isOp("σ")) { p.next(); const c = bracketCond(); return { op: "select", cond: c.cond, condText: c.condText, child: unary(), pos: t.pos }; }
      if (p.isOp("π")) {
        p.next(); p.expectOp("[");
        const cols = [];
        do { const a = p.anyIdent("열 이름"); if (p.acceptOp(".")) cols.push(a + "." + p.anyIdent("열 이름")); else cols.push(a); } while (p.acceptOp(","));
        p.expectOp("]");
        return { op: "project", cols, child: unary(), pos: t.pos };
      }
      if (p.isOp("ρ")) {
        p.next(); p.expectOp("[");
        const name = p.anyIdent("새 이름");
        let cols = null;
        if (p.acceptOp("(")) { cols = []; do cols.push(p.anyIdent("열 이름")); while (p.acceptOp(",")); p.expectOp(")"); }
        p.expectOp("]");
        return { op: "rename", name, cols, child: unary(), pos: t.pos };
      }
      if (p.acceptOp("(")) { const e = setExpr(); p.expectOp(")"); return e; }
      if (t.t === "id") { p.next(); return { op: "rel", name: t.v, pos: t.pos }; }
      return p.err("릴레이션");
    };
    const tree = setExpr();
    if (p.peek().t !== "eof") fail(`식이 끝나야 하는데 ${josa(p.desc(p.peek()), "이/가")} 왔다`, p.peek().pos);
    return tree;
  }
  function raLabel(n) {
    switch (n.op) {
      case "rel": return n.name;
      case "select": return "σ " + n.condText;
      case "project": return "π " + n.cols.join(", ");
      case "rename": return "ρ " + n.name + (n.cols ? "(" + n.cols.join(", ") + ")" : "");
      default: return RA_SYM[n.op] + (n.condText ? " " + n.condText : "");
    }
  }
  RA.parse = function (text) {
    text = String(text == null ? "" : text);
    try { return { ok: true, tree: raParseText(text) }; } catch (e) { return errorOut(e, text, 0); }
  };
  function raEvalNode(n, db, o, steps) {
    let R, kids = [];
    const ev = (c) => { const k = raEvalNode(c, db, o, steps); kids.push(k.node); return k.rel; };
    const opt = { bag: o.bag, db };
    try {
      switch (n.op) {
        case "rel": {
          if (!db.tables[n.name] && !(db.views && db.views[n.name])) fail(`릴레이션 ${josa('"' + n.name + '"', "이/가")} 없다.${hint(n.name, Object.keys(db.tables))}`, n.pos);
          R = setSem(RA.fromTable(db, n.name), opt); break;
        }
        case "select": R = RA.select(ev(n.child), n.cond, opt); break;
        case "project": R = RA.project(ev(n.child), n.cols, opt); break;
        case "rename": R = RA.rename(ev(n.child), n.name, n.cols); break;
        default: {
          const L = ev(n.l), S = ev(n.r), c = n.cond;
          switch (n.op) {
            case "product": R = RA.product(L, S, opt); break;
            case "join": R = RA.join(L, S, c, opt); break;
            case "semijoin": R = RA.semiJoin(L, S, c, opt); break;
            case "rsemijoin": R = RA.semiJoin(S, L, c, opt); break;
            case "antijoin": R = RA.antiJoin(L, S, c, opt); break;
            case "leftjoin": R = RA.leftJoin(L, S, c, opt); break;
            case "rightjoin": R = RA.rightJoin(L, S, c, opt); break;
            case "fulljoin": R = RA.fullJoin(L, S, c, opt); break;
            case "divide": R = RA.divide(L, S, opt); break;
            case "union": R = RA.union(L, S, opt); break;
            case "intersect": R = RA.intersect(L, S, opt); break;
            case "diff": R = RA.diff(L, S, opt); break;
            default: fail("알 수 없는 연산", n.pos);
          }
        }
      }
    } catch (e) { if (e instanceof SqlError && e.pos < 0) e.pos = n.pos; throw e; }
    const node = { op: n.op, label: raLabel(n), cols: R.cols, rows: R.rows, size: R.rows.length, children: kids, pos: n.pos };
    steps.push(node);
    return { rel: R, node };
  }
  RA.eval = function (tree, db, opts) {
    opts = opts || {};
    let text = "";
    if (typeof tree === "string") { text = tree; const p = RA.parse(tree); if (!p.ok) return p; tree = p.tree; }
    if (!db || !db.tables) return { ok: false, error: "db가 없다", pos: 0 };
    try {
      const steps = [], r = raEvalNode(tree, db, { bag: !!opts.bag }, steps);
      const out = { ok: true, result: r.rel, cols: r.rel.cols, rows: r.rel.rows, size: r.rel.rows.length };
      if (opts.trace) { out.trace = r.node; out.steps = steps; }
      return out;
    } catch (e) { return errorOut(e, text, 0); }
  };
  RA.toSQL = function (tree, db) {
    if (typeof tree === "string") { const p = RA.parse(tree); if (!p.ok) return ""; tree = p.tree; }
    let k = 0;
    const colsOf = (n) => (db ? (raEvalNode(n, db, {}, []).rel.cols) : null);
    const from = (n) => (n.op === "rel" ? n.name : n.op === "rename" && n.child.op === "rel" && !n.cols ? `${n.child.name} AS ${n.name}` : `(${sql(n)}) AS ${n.op === "rename" ? n.name : "t" + ++k}${n.op === "rename" && n.cols ? "(" + n.cols.join(", ") + ")" : ""}`);
    // 곱·조인 사슬은 하위 질의로 감싸지 않고 FROM 절에 그대로 펼친다. 그래야 σ·π의 한정 열 이름(members.member_id, m.city)이 보인다.
    const simple = (n) => n.op === "rel" || (n.op === "rename" && n.child.op === "rel" && !n.cols);
    const fromFlat = (n) => {
      const right = (r) => (simple(r) ? from(r) : from(r));
      switch (n.op) {
        case "product": return `${fromFlat(n.l)} CROSS JOIN ${right(n.r)}`;
        case "join": return n.cond ? `${fromFlat(n.l)} JOIN ${right(n.r)} ON ${n.condText}` : `${fromFlat(n.l)} NATURAL JOIN ${right(n.r)}`;
        case "leftjoin": case "rightjoin": case "fulljoin": {
          const kw = { leftjoin: "LEFT", rightjoin: "RIGHT", fulljoin: "FULL" }[n.op];
          return n.cond ? `${fromFlat(n.l)} ${kw} JOIN ${right(n.r)} ON ${n.condText}` : `${fromFlat(n.l)} NATURAL ${kw} JOIN ${right(n.r)}`;
        }
        default: return from(n);
      }
    };
    const sql = (n) => {
      switch (n.op) {
        case "rel": return `SELECT * FROM ${n.name}`;
        case "select": return `SELECT * FROM ${fromFlat(n.child)} WHERE ${n.condText}`;
        case "project": return n.child.op === "select"
          ? `SELECT DISTINCT ${n.cols.join(", ")} FROM ${fromFlat(n.child.child)} WHERE ${n.child.condText}`
          : `SELECT DISTINCT ${n.cols.join(", ")} FROM ${fromFlat(n.child)}`;
        case "rename": return `SELECT * FROM ${from(n)}`;
        case "product": return `SELECT * FROM ${from(n.l)} CROSS JOIN ${from(n.r)}`;
        case "join": return n.cond ? `SELECT * FROM ${from(n.l)} JOIN ${from(n.r)} ON ${n.condText}` : `SELECT * FROM ${from(n.l)} NATURAL JOIN ${from(n.r)}`;
        case "leftjoin": case "rightjoin": case "fulljoin": {
          const kw = { leftjoin: "LEFT", rightjoin: "RIGHT", fulljoin: "FULL" }[n.op];
          return n.cond ? `SELECT * FROM ${from(n.l)} ${kw} JOIN ${from(n.r)} ON ${n.condText}` : `SELECT * FROM ${from(n.l)} NATURAL ${kw} JOIN ${from(n.r)}`;
        }
        case "union": return `(${sql(n.l)}) UNION (${sql(n.r)})`;
        case "intersect": return `(${sql(n.l)}) INTERSECT (${sql(n.r)})`;
        case "diff": return `(${sql(n.l)}) EXCEPT (${sql(n.r)})`;
        case "semijoin": case "antijoin": case "rsemijoin": {
          const [L, S] = n.op === "rsemijoin" ? [n.r, n.l] : [n.l, n.r];
          const a = "l" + ++k, b = "r" + ++k;
          let cond = n.condText;
          if (!cond) { const lc = colsOf(L) || [], rc = colsOf(S) || []; cond = lc.filter((c) => rc.includes(c)).map((c) => `${a}.${c} = ${b}.${c}`).join(" AND ") || "TRUE"; }
          return `SELECT * FROM ${from(L).replace(/ AS [^ ]+$/, "")} AS ${a} WHERE ${n.op === "antijoin" ? "NOT " : ""}EXISTS (SELECT 1 FROM ${from(S).replace(/ AS [^ ]+$/, "")} AS ${b} WHERE ${cond})`;
        }
        case "divide": {
          const lc = colsOf(n.l), rc = colsOf(n.r);
          if (!lc || !rc) return "-- 나눗셈을 SQL로 바꾸려면 db를 넘겨 열 이름을 알아야 한다";
          const A = lc.filter((c) => !rc.includes(c));
          const r1 = "r" + ++k, s = "s" + ++k, r2 = "r" + ++k;
          const src = (x) => (x.op === "rel" ? x.name : `(${sql(x)})`);
          return `SELECT DISTINCT ${A.map((c) => r1 + "." + c).join(", ")} FROM ${src(n.l)} AS ${r1} WHERE NOT EXISTS (SELECT * FROM ${src(n.r)} AS ${s} WHERE NOT EXISTS (SELECT * FROM ${src(n.l)} AS ${r2} WHERE ${A.map((c) => `${r2}.${c} = ${r1}.${c}`).concat(rc.map((c) => `${r2}.${c} = ${s}.${c}`)).join(" AND ")}))`;
        }
        default: return "";
      }
    };
    try { return sql(tree); } catch (e) { return ""; }
  };

  /* ------------------------------------------------------------ 예제 데이터: 책다락 미니
     가상의 온라인 서점 ‘책다락’의 작은 데이터. 사람·책·출판사는 모두 지어낸 것이다. 날짜는 'YYYY-MM-DD' 글자, 가격은 원(정수).
     설계한 가르칠 거리(번호는 실제 id):
       · members 12명. 이메일 NULL: 3 박서연, 8 윤태오 / 전화 NULL: 2, 6, 8, 12 (8은 둘 다 NULL). 주문이 없는 회원: 10 임재원, 11 한소율(LEFT JOIN·NOT EXISTS).
         도시: 서울 5명, 부산 3명, 대전·광주·인천·대구 1명씩. 등급 일반·실버·골드.
       · books 16권. 가격 동점: 22000(1, 6), 28000(2, 5), 15000(7, 9), 13500(8, 14), 32000(3, 15) → RANK·DENSE_RANK·ROW_NUMBER 차이.
         16 ‘데이터 모델링 워크북’은 가격 NULL(출간 예정)이고 주문도 리뷰도 없다(COUNT(*) vs COUNT(price), AVG가 NULL을 빼는 것).
         리뷰가 없는 책: 13, 16.  주문된 적 없는 책: 16.
       · book_authors: 여러 저자 책 2(2명), 3(2명), 5(2명), 11(3명), 14(2명), 16(2명) → 조인하면 행이 불어나 SUM이 부푼다(팬아웃).
         책이 없는 저자: 10 마루. 저자 8 노을빛은 책 4권(7, 8, 10, 14).
       · categories 3단계 계층: 컴퓨터(1) > 데이터베이스(3) > SQL(5)·NoSQL(6), 컴퓨터 > 프로그래밍(4) > 파이썬(7), 문학(2) > 소설(8) > SF(10), 문학 > 시(9).
       · orders 32건(101~132), 2025-01 ~ 2025-06, 달마다 4~6건. 상태 shipped 23, paid 6(6월), cancelled 3(104, 110, 119).
         같은 날 주문 두 건: 113·114(2025-03-15). 회원 1 김하늘은 주문 6건(가장 많다).
       · order_items 55행, PK(order_id, book_id). unit_price는 주문 당시 가격: 책 1은 2025-02까지 20000원이었다가 22000원으로 올랐다
         (주문 101, 105의 unit_price 20000 ≠ books.price 22000 → 가격을 주문에 따로 저장하는 이유).
       · reviews 22건, 평점 1~5(rating 동점이 많다). member_id는 회원이 탈퇴하면 NULL이 되는(ON DELETE SET NULL) 열이다.
       · employees 12명, manager_id 자기 참조. 대표 1 문태성은 manager_id NULL. 가장 깊은 사슬 1→2→5→8, 1→3→9→10(4단계). 연봉 동점 5200(5, 6), 4800(11, 12).
       · warehouses 3곳, stock 33행(책 × 창고, 재고 0인 행도 있다. 책 16은 재고 없음).
     외래 키: orders→members(RESTRICT), order_items→orders(CASCADE)·books, books→publishers·categories, categories→categories,
       book_authors→books(CASCADE)·authors, reviews→books(CASCADE)·members(SET NULL), employees→employees, stock→books(CASCADE)·warehouses. */
  function mkTable(name, spec, rows, extra) {
    extra = extra || {};
    const columns = spec.map(([n, type, flags = ""]) => ({ name: n, type, notNull: /nn|pk/.test(flags) || (extra.pk || []).includes(n), pk: /pk/.test(flags) || (extra.pk || []).includes(n), unique: /uq/.test(flags) }));
    spec.forEach(([n, , , def]) => { if (def != null) columns.find((c) => c.name === n).default = def; });
    const pk = extra.pk || spec.filter((s) => /pk/.test(s[2] || "")).map((s) => s[0]);
    const uniques = (extra.uniques || []).concat(spec.filter((s) => /uq/.test(s[2] || "")).map((s) => [s[0]]));
    const fks = (extra.fks || []).map(([cols, refTable, refCols, onDelete]) => ({ name: `${name}_${cols.join("_")}_fkey`, cols, refTable, refCols, onDelete: onDelete || "no action", onUpdate: "no action" }));
    const checks = (extra.checks || []).map(([col, expr]) => ({ name: col ? `${name}_${col}_check` : `${name}_check`, expr, col: col || undefined }));
    for (const ck of checks) if (ck.col) columns.find((c) => c.name === ck.col).check = ck.expr;
    return { name, columns, rows, pk, fks, uniques, checks };
  }
  function schema(db, data) {
    const T = (n, spec, extra) => { db.tables[n] = mkTable(n, spec, data[n] || [], extra); };
    T("members", [["member_id", "INTEGER", "pk"], ["name", "VARCHAR(20)", "nn"], ["email", "VARCHAR(50)", "uq"], ["phone", "VARCHAR(20)"], ["city", "VARCHAR(10)", "nn"], ["joined_at", "DATE", "nn"], ["grade", "VARCHAR(10)", "nn", "'일반'"]],
      { checks: [["grade", "grade IN ('일반', '실버', '골드')"]] });
    T("publishers", [["publisher_id", "INTEGER", "pk"], ["name", "VARCHAR(30)", "nn"], ["city", "VARCHAR(10)"]]);
    T("authors", [["author_id", "INTEGER", "pk"], ["name", "VARCHAR(20)", "nn"], ["birth_year", "INTEGER"]]);
    T("categories", [["category_id", "INTEGER", "pk"], ["name", "VARCHAR(20)", "nn"], ["parent_id", "INTEGER"]], { fks: [[["parent_id"], "categories", ["category_id"]]] });
    T("books", [["book_id", "INTEGER", "pk"], ["title", "VARCHAR(60)", "nn"], ["publisher_id", "INTEGER", "nn"], ["category_id", "INTEGER", "nn"], ["price", "INTEGER"], ["pub_date", "DATE"]],
      { fks: [[["publisher_id"], "publishers", ["publisher_id"]], [["category_id"], "categories", ["category_id"]]], checks: [["price", "price >= 0"]] });
    T("book_authors", [["book_id", "INTEGER"], ["author_id", "INTEGER"]], { pk: ["book_id", "author_id"], fks: [[["book_id"], "books", ["book_id"], "cascade"], [["author_id"], "authors", ["author_id"]]] });
    T("orders", [["order_id", "INTEGER", "pk"], ["member_id", "INTEGER", "nn"], ["ordered_at", "DATE", "nn"], ["status", "VARCHAR(10)", "nn"]],
      { fks: [[["member_id"], "members", ["member_id"], "restrict"]], checks: [["status", "status IN ('paid', 'shipped', 'cancelled')"]] });
    T("order_items", [["order_id", "INTEGER"], ["book_id", "INTEGER"], ["qty", "INTEGER", "nn"], ["unit_price", "INTEGER", "nn"]],
      { pk: ["order_id", "book_id"], fks: [[["order_id"], "orders", ["order_id"], "cascade"], [["book_id"], "books", ["book_id"]]], checks: [["qty", "qty > 0"], ["unit_price", "unit_price >= 0"]] });
    T("reviews", [["review_id", "INTEGER", "pk"], ["book_id", "INTEGER", "nn"], ["member_id", "INTEGER"], ["rating", "INTEGER", "nn"], ["created_at", "DATE", "nn"]],
      { fks: [[["book_id"], "books", ["book_id"], "cascade"], [["member_id"], "members", ["member_id"], "set null"]], checks: [["rating", "rating BETWEEN 1 AND 5"]] });
    T("employees", [["employee_id", "INTEGER", "pk"], ["name", "VARCHAR(20)", "nn"], ["title", "VARCHAR(20)"], ["manager_id", "INTEGER"], ["dept", "VARCHAR(10)"], ["salary", "INTEGER"], ["hired_at", "DATE"]],
      { fks: [[["manager_id"], "employees", ["employee_id"]]] });
    T("warehouses", [["warehouse_id", "INTEGER", "pk"], ["name", "VARCHAR(20)", "nn"], ["region", "VARCHAR(10)"]]);
    T("stock", [["book_id", "INTEGER"], ["warehouse_id", "INTEGER"], ["qty", "INTEGER", "nn"]],
      { pk: ["book_id", "warehouse_id"], fks: [[["book_id"], "books", ["book_id"], "cascade"], [["warehouse_id"], "warehouses", ["warehouse_id"]]], checks: [["qty", "qty >= 0"]] });
  }
  const MINI = {
    members: [
      [1, "김하늘", "haneul@example.com", "010-0000-0001", "서울", "2024-01-15", "골드"],
      [2, "이도윤", "doyun@example.com", null, "부산", "2024-02-03", "실버"],
      [3, "박서연", null, "010-0000-0003", "서울", "2024-02-20", "일반"],
      [4, "최민준", "minjun@example.com", "010-0000-0004", "대전", "2024-03-11", "골드"],
      [5, "정유나", "yuna@example.com", "010-0000-0005", "서울", "2024-04-02", "일반"],
      [6, "강지호", "jiho@example.com", null, "광주", "2024-05-19", "실버"],
      [7, "조은서", "eunseo@example.com", "010-0000-0007", "부산", "2024-06-07", "일반"],
      [8, "윤태오", null, null, "인천", "2024-07-23", "일반"],
      [9, "장수아", "sua@example.com", "010-0000-0009", "서울", "2024-09-01", "실버"],
      [10, "임재원", "jaewon@example.com", "010-0000-0010", "대구", "2024-10-14", "일반"],
      [11, "한소율", "soyul@example.com", "010-0000-0011", "서울", "2025-01-05", "일반"],
      [12, "오세진", "sejin@example.com", null, "부산", "2025-02-17", "골드"],
    ],
    publishers: [[1, "다락출판", "서울"], [2, "새벽나루", "서울"], [3, "모래시계북스", "파주"], [4, "파란돛", "부산"], [5, "둥근달책방", "대전"]],
    authors: [[1, "서지훈", 1978], [2, "남궁별", 1985], [3, "문채원", 1990], [4, "배도현", 1972], [5, "신아린", 1988], [6, "홍가람", 1995], [7, "유하준", 1981], [8, "노을빛", 1969], [9, "천세아", 1993], [10, "마루", null]],
    categories: [[1, "컴퓨터", null], [2, "문학", null], [3, "데이터베이스", 1], [4, "프로그래밍", 1], [5, "SQL", 3], [6, "NoSQL", 3], [7, "파이썬", 4], [8, "소설", 2], [9, "시", 2], [10, "SF", 8]],
    books: [
      [1, "처음 만나는 SQL", 1, 5, 22000, "2023-03-10"],
      [2, "관계형 모델의 이해", 1, 3, 28000, "2022-08-20"],
      [3, "인덱스 설계 실전", 3, 5, 32000, "2024-01-05"],
      [4, "NoSQL 첫걸음", 3, 6, 25000, "2023-11-11"],
      [5, "파이썬으로 배우는 데이터 분석", 2, 7, 28000, "2023-06-30"],
      [6, "알고리즘 산책", 2, 4, 22000, "2021-09-15"],
      [7, "별을 건너는 기차", 4, 10, 15000, "2022-04-01"],
      [8, "고요한 항구", 4, 8, 13500, "2020-12-24"],
      [9, "달의 뒷면에서", 5, 10, 15000, "2023-07-07"],
      [10, "바람이 머무는 시", 5, 9, 11000, "2021-03-21"],
      [11, "트랜잭션의 모든 것", 1, 3, 35000, "2024-05-20"],
      [12, "쿼리 튜닝 노트", 3, 5, 30000, "2024-09-09"],
      [13, "파이썬 첫걸음", 2, 7, 18000, "2022-02-14"],
      [14, "여름밤의 소설집", 4, 8, 13500, "2024-06-18"],
      [15, "분산 시스템 입문", 1, 3, 32000, "2025-01-20"],
      [16, "데이터 모델링 워크북", 3, 3, null, "2025-09-01"],
    ],
    book_authors: [[1, 1], [2, 2], [2, 3], [3, 1], [3, 4], [4, 4], [5, 5], [5, 6], [6, 7], [7, 8], [8, 8], [9, 9], [10, 8], [11, 2], [11, 3], [11, 4], [12, 4], [13, 5], [14, 9], [14, 8], [15, 3], [16, 1], [16, 2]],
    orders: [
      [101, 1, "2025-01-05", "shipped"], [102, 2, "2025-01-09", "shipped"], [103, 3, "2025-01-14", "shipped"], [104, 1, "2025-01-22", "cancelled"], [105, 4, "2025-01-28", "shipped"],
      [106, 5, "2025-02-03", "shipped"], [107, 6, "2025-02-07", "shipped"], [108, 1, "2025-02-14", "shipped"], [109, 7, "2025-02-19", "shipped"], [110, 9, "2025-02-25", "cancelled"],
      [111, 2, "2025-03-02", "shipped"], [112, 4, "2025-03-08", "shipped"], [113, 8, "2025-03-15", "shipped"], [114, 12, "2025-03-15", "shipped"], [115, 3, "2025-03-21", "shipped"], [116, 1, "2025-03-30", "shipped"],
      [117, 5, "2025-04-04", "shipped"], [118, 9, "2025-04-10", "shipped"], [119, 6, "2025-04-16", "cancelled"], [120, 4, "2025-04-22", "shipped"], [121, 7, "2025-04-28", "shipped"],
      [122, 12, "2025-05-03", "shipped"], [123, 1, "2025-05-09", "shipped"], [124, 2, "2025-05-15", "shipped"], [125, 9, "2025-05-21", "shipped"], [126, 3, "2025-05-27", "shipped"],
      [127, 4, "2025-06-02", "paid"], [128, 5, "2025-06-08", "paid"], [129, 8, "2025-06-14", "paid"], [130, 1, "2025-06-20", "paid"], [131, 12, "2025-06-26", "paid"], [132, 6, "2025-06-29", "paid"],
    ],
    order_items: [
      [101, 1, 1, 20000], [101, 7, 1, 15000], [102, 5, 2, 28000], [103, 2, 1, 28000], [103, 3, 1, 32000], [104, 6, 1, 22000],
      [105, 1, 2, 20000], [105, 11, 1, 35000], [106, 8, 1, 13500], [106, 10, 1, 11000], [107, 4, 1, 25000], [108, 3, 1, 32000], [108, 12, 1, 30000],
      [109, 7, 2, 15000], [110, 5, 1, 28000], [111, 9, 1, 15000], [111, 14, 1, 13500], [112, 1, 1, 22000], [112, 2, 1, 28000], [112, 11, 1, 35000],
      [113, 13, 1, 18000], [114, 6, 1, 22000], [114, 3, 1, 32000], [115, 7, 1, 15000], [116, 12, 1, 30000], [116, 15, 1, 32000], [117, 8, 1, 13500],
      [118, 1, 3, 22000], [119, 4, 1, 25000], [120, 12, 1, 30000], [120, 3, 1, 32000], [121, 9, 1, 15000], [121, 7, 1, 15000], [122, 5, 1, 28000], [122, 13, 1, 18000],
      [123, 11, 1, 35000], [124, 14, 2, 13500], [125, 2, 1, 28000], [125, 6, 1, 22000], [126, 10, 1, 11000], [126, 8, 1, 13500], [127, 15, 1, 32000], [127, 1, 1, 22000],
      [128, 3, 1, 32000], [129, 7, 1, 15000], [129, 9, 1, 15000], [130, 4, 1, 25000], [130, 12, 1, 30000], [131, 11, 1, 35000], [131, 2, 1, 28000], [132, 13, 2, 18000],
      [123, 5, 1, 28000], [116, 1, 1, 22000], [102, 6, 1, 22000], [120, 15, 1, 32000],
    ],
    reviews: [
      [1, 1, 1, 5, "2025-01-12"], [2, 7, 1, 4, "2025-01-15"], [3, 5, 2, 4, "2025-01-20"], [4, 2, 3, 5, "2025-01-25"], [5, 3, 3, 4, "2025-01-26"],
      [6, 1, 4, 3, "2025-02-05"], [7, 11, 4, 5, "2025-02-06"], [8, 8, 5, 4, "2025-02-12"], [9, 10, 5, 5, "2025-02-12"], [10, 4, 6, 2, "2025-02-15"],
      [11, 3, 1, 5, "2025-02-20"], [12, 12, 1, 4, "2025-02-21"], [13, 7, 7, 5, "2025-02-25"], [14, 9, 2, 3, "2025-03-10"], [15, 14, 2, 4, "2025-03-11"],
      [16, 2, 4, 4, "2025-03-12"], [17, 6, 12, 3, "2025-03-20"], [18, 15, 1, 5, "2025-04-02"], [19, 9, 7, 4, "2025-05-02"], [20, 5, 12, 5, "2025-05-06"],
      [21, 11, 1, 4, "2025-05-12"], [22, 6, 2, 2, "2025-05-20"],
    ],
    employees: [
      [1, "문태성", "대표", null, "경영", 9000, "2018-03-01"], [2, "송지아", "개발팀장", 1, "개발", 7200, "2018-06-11"], [3, "권도훈", "물류팀장", 1, "물류", 6500, "2019-01-07"],
      [4, "백하은", "마케팅팀장", 1, "마케팅", 6800, "2019-04-15"], [5, "허준서", "개발자", 2, "개발", 5200, "2020-02-03"], [6, "남궁미나", "개발자", 2, "개발", 5200, "2021-07-19"],
      [7, "표성민", "데이터 엔지니어", 2, "개발", 5600, "2021-09-01"], [8, "안다인", "주니어 개발자", 5, "개발", 4200, "2023-03-02"], [9, "길현우", "창고 관리자", 3, "물류", 4500, "2020-05-25"],
      [10, "탁서윤", "배송 담당", 9, "물류", 3800, "2024-01-08"], [11, "제민호", "마케터", 4, "마케팅", 4800, "2022-03-14"], [12, "봉수빈", "마케터", 4, "마케팅", 4800, "2023-08-21"],
    ],
    warehouses: [[1, "이천 센터", "경기"], [2, "양산 센터", "경남"], [3, "대전 센터", "대전"]],
    stock: [
      [1, 1, 12], [1, 2, 5], [1, 3, 0], [2, 1, 4], [2, 3, 2], [3, 1, 7], [3, 2, 3], [4, 1, 6], [5, 1, 9], [5, 2, 2], [5, 3, 1], [6, 1, 3], [6, 2, 0],
      [7, 1, 10], [7, 2, 8], [7, 3, 4], [8, 2, 6], [9, 1, 5], [9, 3, 3], [10, 2, 2], [11, 1, 8], [11, 3, 1], [12, 1, 6], [12, 2, 2], [13, 1, 11], [13, 2, 0],
      [14, 2, 7], [14, 3, 3], [15, 1, 4], [15, 2, 2], [15, 3, 2], [8, 3, 0], [10, 1, 1],
    ],
  };
  const INFO = {
    members: ["회원", { member_id: "회원 번호(기본 키)", name: "이름", email: "이메일(UNIQUE, NULL 가능)", phone: "전화번호(NULL 가능)", city: "사는 도시", joined_at: "가입일", grade: "등급(일반·실버·골드)" }],
    publishers: ["출판사", { publisher_id: "출판사 번호(기본 키)", name: "출판사 이름", city: "소재지" }],
    authors: ["저자", { author_id: "저자 번호(기본 키)", name: "이름(필명 포함)", birth_year: "태어난 해(NULL 가능)" }],
    categories: ["분류(계층: parent_id가 상위 분류)", { category_id: "분류 번호(기본 키)", name: "분류 이름", parent_id: "상위 분류 번호(최상위는 NULL)" }],
    books: ["도서", { book_id: "도서 번호(기본 키)", title: "제목", publisher_id: "출판사 번호(외래 키)", category_id: "분류 번호(외래 키)", price: "정가(원, 미정이면 NULL)", pub_date: "출간일" }],
    book_authors: ["도서-저자(다대다 연결)", { book_id: "도서 번호", author_id: "저자 번호" }],
    orders: ["주문", { order_id: "주문 번호(기본 키)", member_id: "주문한 회원(외래 키)", ordered_at: "주문일", status: "상태(paid 결제·shipped 배송·cancelled 취소)" }],
    order_items: ["주문 상품", { order_id: "주문 번호", book_id: "도서 번호", qty: "수량", unit_price: "주문 당시 단가(원)" }],
    reviews: ["리뷰", { review_id: "리뷰 번호(기본 키)", book_id: "도서 번호", member_id: "쓴 회원(탈퇴하면 NULL)", rating: "평점 1~5", created_at: "작성일" }],
    employees: ["직원(조직도)", { employee_id: "직원 번호(기본 키)", name: "이름", title: "직함", manager_id: "상사 번호(대표는 NULL)", dept: "부서", salary: "연봉(만 원)", hired_at: "입사일" }],
    warehouses: ["물류 창고", { warehouse_id: "창고 번호(기본 키)", name: "창고 이름", region: "지역" }],
    stock: ["재고", { book_id: "도서 번호", warehouse_id: "창고 번호", qty: "재고 수량" }],
    accounts: ["계좌(bank 예제)", { account_id: "계좌 번호(기본 키)", owner: "예금주", balance: "잔액(원, 0 이상)" }],
    transfers: ["이체 기록(bank 예제)", { transfer_id: "이체 번호", from_account: "보낸 계좌", to_account: "받은 계좌", amount: "금액(원)" }],
  };
  DB.sampleInfo = {};
  for (const k in INFO) DB.sampleInfo[k] = { desc: INFO[k][0], columns: INFO[k][1] };
  DB.sampleCases = {
    nullEmail: [3, 8], nullPhone: [2, 6, 8, 12], membersWithoutOrders: [10, 11], booksWithoutReviews: [13, 16], bookWithNullPrice: 16, booksNeverOrdered: [16],
    multiAuthorBooks: [2, 3, 5, 11, 14, 16], authorWithoutBooks: 10, priceTies: { 22000: [1, 6], 28000: [2, 5], 15000: [7, 9], 13500: [8, 14], 32000: [3, 15] },
    cancelledOrders: [104, 110, 119], sameDayOrders: [113, 114], ceo: 1, deepestChain: [1, 2, 5, 8], salaryTies: { 5200: [5, 6], 4800: [11, 12] },
    priceChange: { book: 1, oldPrice: 20000, orders: [101, 105] },
  };
  function sampleBank() {
    const db = DB.createDB();
    db.tables.accounts = mkTable("accounts", [["account_id", "INTEGER", "pk"], ["owner", "VARCHAR(20)", "nn"], ["balance", "INTEGER", "nn"]],
      [[1, "김하늘", 100000], [2, "이도윤", 50000], [3, "박서연", 0], [4, "최민준", 250000]], { checks: [["balance", "balance >= 0"]] });
    db.tables.transfers = mkTable("transfers", [["transfer_id", "SERIAL", "pk"], ["from_account", "INTEGER", "nn"], ["to_account", "INTEGER", "nn"], ["amount", "INTEGER", "nn"]], [],
      { fks: [[["from_account"], "accounts", ["account_id"]], [["to_account"], "accounts", ["account_id"]]], checks: [["amount", "amount > 0"]] });
    return db;
  }
  /* 큰 책다락: 시드가 있는 난수로 만든다. 도시는 서울이 가장 많고, 책 인기는 지프 분포(소수의 책이 주문 대부분), 주문은 일부 회원에 몰린다. */
  function localRng(seed) {
    let h = (seed == null ? 1 : seed) >>> 0;
    const mix = () => { h = (h + 0x9e3779b9) >>> 0; let z = h; z = Math.imul(z ^ (z >>> 16), 0x21f0aaad); z = Math.imul(z ^ (z >>> 15), 0x735a2d97); return (z ^ (z >>> 15)) >>> 0; };
    let a = mix(), b = mix(), c = mix(), d = 1;
    const r = function () { const t = (((a + b) >>> 0) + d) >>> 0; d = (d + 1) >>> 0; a = b ^ (b >>> 9); b = (c + (c << 3)) >>> 0; c = ((c << 21) | (c >>> 11)) >>> 0; c = (c + t) >>> 0; return t / 4294967296; };
    for (let i = 0; i < 12; i++) r();
    r.int = (k) => Math.floor(r() * k);
    r.shuffle = (arr) => { const o = arr.slice(); for (let i = o.length - 1; i > 0; i--) { const j = r.int(i + 1), t = o[i]; o[i] = o[j]; o[j] = t; } return o; };
    return r;
  }
  function sampleBig(o) {
    o = o || {};
    const seed = o.seed == null ? 1 : o.seed, N = Math.max(1, o.members || 2000), B = Math.max(1, o.books || 1000), O = Math.max(0, o.orders == null ? 5000 : o.orders);
    const r = (typeof DB.rng === "function" ? DB.rng : localRng)(seed);
    const ri = (k) => Math.floor(r() * k);
    const pickW = (items, ws) => { const tot = ws.reduce((a, b) => a + b, 0); let x = r() * tot; for (let i = 0; i < items.length; i++) { x -= ws[i]; if (x < 0) return items[i]; } return items[items.length - 1]; };
    const day = (from, to) => daysDate(from + ri(to - from + 1));
    const D = (s) => dateDays(s);
    const SUR = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황", "안", "송", "류", "홍"];
    const GIV = ["하늘", "도윤", "서연", "민준", "유나", "지호", "은서", "태오", "수아", "재원", "소율", "세진", "하준", "지우", "서윤", "예준", "채원", "시우", "다인", "주원", "가람", "나래", "보람", "새봄"];
    const CITY = ["서울", "경기", "부산", "인천", "대구", "대전", "광주", "울산", "세종", "제주"], CW = [35, 20, 10, 7, 6, 5, 5, 3, 2, 2];
    const data = {};
    data.members = [];
    for (let i = 1; i <= N; i++) {
      data.members.push([i, SUR[ri(SUR.length)] + GIV[ri(GIV.length)], r() < 0.08 ? null : `m${i}@example.com`, r() < 0.25 ? null : "010-" + String(1000 + ri(9000)) + "-" + String(1000 + ri(9000)),
        pickW(CITY, CW), day(D("2020-01-01"), D("2025-06-30")), pickW(["일반", "실버", "골드"], [70, 20, 10])]);
    }
    const NP = 30;
    data.publishers = [];
    for (let i = 1; i <= NP; i++) data.publishers.push([i, ["다락", "새벽", "모래", "파란", "둥근", "푸른", "작은", "너른", "고운", "단단"][i % 10] + ["출판", "나루", "북스", "책방", "서가", "글방"][Math.floor(i / 10) % 6] + (i > 10 ? " " + i : ""), CITY[ri(4)]]);
    const NA = Math.max(10, Math.round(B * 0.4));
    data.authors = [];
    for (let i = 1; i <= NA; i++) data.authors.push([i, SUR[ri(SUR.length)] + GIV[ri(GIV.length)], r() < 0.1 ? null : 1950 + ri(50)]);
    data.categories = MINI.categories.map((x) => x.slice());
    const ADJ = ["처음 만나는", "실전", "한 권으로 끝내는", "쉽게 배우는", "깊이 있는", "다시 보는", "손으로 익히는", "그림으로 보는", "작은", "조용한", "푸른", "먼"];
    const NOUN = { 3: ["데이터베이스", "트랜잭션", "정규화", "데이터 모델링"], 4: ["알고리즘", "자료구조", "프로그래밍", "컴파일러"], 5: ["SQL", "쿼리 튜닝", "인덱스", "윈도 함수"], 6: ["NoSQL", "키-값 저장소", "문서 DB"], 7: ["파이썬", "판다스", "자동화"], 8: ["항구", "여름밤", "골목", "편지"], 9: ["시집", "바람의 노래", "새벽 시"], 10: ["별의 바다", "궤도", "먼 행성", "시간 여행"] };
    const cats = [3, 4, 5, 6, 7, 8, 9, 10], catW = [8, 10, 14, 6, 10, 18, 6, 10];
    const pubW = data.publishers.map((_, i) => 1 / (i + 1));
    data.books = [];
    const titleSeen = new Map();
    for (let i = 1; i <= B; i++) {
      const cat = pickW(cats, catW), nouns = NOUN[cat];
      let title = ADJ[ri(ADJ.length)] + " " + nouns[ri(nouns.length)];
      const k = (titleSeen.get(title) || 0) + 1; titleSeen.set(title, k);
      if (k > 1) title += " " + k;
      data.books.push([i, title, pickW(data.publishers.map((p) => p[0]), pubW), cat, r() < 0.02 ? null : 10000 + ri(31) * 1000, day(D("2015-01-01"), D("2025-06-30"))]);
    }
    data.book_authors = [];
    for (let i = 1; i <= B; i++) {
      const k = pickW([1, 2, 3], [80, 17, 3]), used = new Set();
      while (used.size < Math.min(k, NA)) used.add(1 + ri(NA));
      for (const a of used) data.book_authors.push([i, a]);
    }
    // 지프 분포로 책 인기 정하기: 섞은 순서의 k번째 책의 무게 1/k
    const priced = data.books.filter((b) => b[4] !== null).map((b) => b[0]);
    const order = r.shuffle ? r.shuffle(priced) : localRng(seed).shuffle(priced);
    const cum = []; let acc = 0;
    order.forEach((_, k) => { acc += 1 / (k + 1); cum.push(acc); });
    const zipf = () => { const x = r() * acc; let lo = 0, hi = cum.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < x) lo = mid + 1; else hi = mid; } return order[lo]; };
    const price = new Map(data.books.map((b) => [b[0], b[4]]));
    data.orders = []; data.order_items = []; data.reviews = [];
    const reviewed = new Set();
    for (let i = 1; i <= O; i++) {
      const oid = 100000 + i, mid = 1 + Math.floor(N * r() * r());
      const st = pickW(["shipped", "paid", "cancelled"], [85, 10, 5]);
      const at = day(D("2024-01-01"), D("2025-12-31"));
      data.orders.push([oid, mid, at, st]);
      const k = order.length ? pickW([1, 2, 3, 4], [40, 30, 20, 10]) : 0, used = new Set();
      let guard = 0;
      while (used.size < Math.min(k, order.length) && guard++ < 50) used.add(zipf());
      for (const b of used) {
        data.order_items.push([oid, b, pickW([1, 2, 3], [85, 12, 3]), price.get(b)]);
        const key = b + ":" + mid;
        if (st === "shipped" && r() < 0.2 && !reviewed.has(key)) {
          reviewed.add(key);
          data.reviews.push([data.reviews.length + 1, b, mid, pickW([1, 2, 3, 4, 5], [4, 6, 15, 35, 40]), daysDate(Math.min(D(at) + 3 + ri(30), D("2026-01-31")))]);
        }
      }
    }
    data.employees = MINI.employees.map((x) => x.slice());
    data.warehouses = MINI.warehouses.map((x) => x.slice());
    data.stock = [];
    for (let i = 1; i <= B; i++) for (let w = 1; w <= 3; w++) if (r() < 0.7) data.stock.push([i, w, ri(50)]);
    const db = DB.createDB();
    schema(db, data);
    return db;
  }
  DB.sample = function (name, opts) {
    name = name || "mini";
    if (name === "mini") { const db = DB.createDB(); const data = {}; for (const k in MINI) data[k] = MINI[k].map((r) => r.slice()); schema(db, data); return db; }
    if (name === "bank") return sampleBank();
    if (name === "big") return sampleBig(opts);
    throw new Error(`DB.sample: 모르는 예제 이름 "${name}"(mini, bank, big)`);
  };

  // 관계 대수 함수는 밖에서 부를 때 보통의 Error(한국어 메시지)를 던진다.
  DB.ra = {};
  for (const k in RA) {
    const f = RA[k];
    DB.ra[k] = typeof f !== "function" || k === "parse" || k === "eval" || k === "toSQL" ? f : function () {
      try { return f.apply(null, arguments); } catch (e) { if (e instanceof SqlError) throw new Error(e.message); throw e; }
    };
  }
})(DB);
