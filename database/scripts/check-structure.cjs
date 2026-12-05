/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 원고 구조 검사: 장 번호, id, 장 사이 링크, 그림 번호, 퀴즈 정답, 스크립트가 찾는 요소, 용어집 데이터.
   사용: node scripts/check-structure.cjs [장 slug ...]  (slug를 주면 그 장만, 아직 없는 장은 건너뛴다) */
const fs = require("node:fs");
const path = require("node:path");
const ROOT = path.resolve(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const common = read("js/common.js");
const CH = new Function(`return ${common.match(/const CHAPTERS = (\[[\s\S]*?\n  \]);/)[1]}`)();
const only = process.argv.slice(2);
const errors = [];
const err = (slug, msg) => errors.push(`${slug}: ${msg}`);
const pages = {};
CH.forEach((c) => { const f = `chapters/${c.slug}.html`; if (fs.existsSync(path.join(ROOT, f))) pages[c.slug] = read(f); else if (!only.length) err(c.slug, "파일이 없다"); });
fs.readdirSync(path.join(ROOT, "chapters")).filter((f) => f.endsWith(".html")).forEach((f) => { if (!CH.some((c) => c.slug + ".html" === f)) err(f, "CHAPTERS에 없는 장이다"); });
const staticHtml = (h) => h.replace(/<script\b[\s\S]*?<\/script>/g, "");
const ids = Object.fromEntries(Object.entries(pages).map(([s, h]) => [s, new Set([...staticHtml(h).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))]));
let sims = 0, figs = 0, quiz = 0, whatif = 0, practice = 0;
CH.forEach((c) => {
  const h = pages[c.slug]; if (!h) return;
  const s = c.slug, st = staticHtml(h), scripts = [...h.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
  const nSim = (st.match(/class="sim"/g) || []).length, nWhat = (st.match(/class="whatif quiz-q"/g) || []).length;
  const nPrac = (st.match(/class="sim-tag practice"/g) || []).length;
  sims += nSim; whatif += nWhat; practice += nPrac;
  if (only.length && !only.includes(s)) return;
  if (!h.includes(`<body data-chapter="${s}">`)) err(s, "body data-chapter가 다르다");
  if (!h.includes(`<div class="eyebrow">Chapter ${c.num}</div>`)) err(s, `eyebrow는 "Chapter ${c.num}"이어야 한다`);
  if (!h.includes(`<title>${c.title.replace(/&/g, "&amp;")} · DatabaseBook</title>`)) err(s, `title은 "${c.title} · DatabaseBook"이어야 한다`);
  if (!/\n<meta name="description" content="[^"<>]{30,180}">\n/.test(h)) err(s, "description은 한 줄, 30~180자여야 한다");
  for (const need of ["../../shared/css/book-shell.css", "../../shared/js/book-shell.js", "../js/common.js", "../css/style.css", "../favicon.svg"]) if (!h.includes(need)) err(s, `${need} 연결이 없다`);
  const all = [...st.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  all.filter((v, i) => all.indexOf(v) !== i).forEach((v) => err(s, `id "${v}"가 겹친다`));
  for (const m of st.matchAll(/<section\b([^>]*)>/g)) if (!/\bid="/.test(m[1])) err(s, `id 없는 section: ${m[0]}`);
  for (const m of st.matchAll(/<div class="sim"([^>]*)>/g)) if (!/\bid="sim-/.test(m[1])) err(s, `시뮬레이터 id는 sim-으로 시작해야 한다: ${m[0]}`);
  for (const m of st.matchAll(/<label\b[^>]*>(?:(?!<\/label>)[\s\S])*?<output id="([^"]+)-out"/g)) if (!all.includes(m[1])) err(s, `output ${m[1]}-out의 입력이 없다`);
  // 스크립트가 찾는 요소
  for (const m of scripts.matchAll(/(?:getElementById\(|\$\(|ST\.(?:range|seg|stat)\()\s*"([\w-]+)"/g)) if (!all.includes(m[1]) && !new RegExp(`id=\\\\?["']${m[1]}\\\\?["']`).test(scripts)) err(s, `스크립트가 찾는 #${m[1]}가 없다`);
  for (const m of scripts.matchAll(/(?:ST\.(?:canvas|tip|drag)|querySelector)\(\s*"#([\w-]+)"/g)) if (!all.includes(m[1]) && !new RegExp(`id=\\\\?["']${m[1]}\\\\?["']`).test(scripts)) err(s, `스크립트가 찾는 #${m[1]}가 없다`);
  if (/Math\.random\s*\(/.test(scripts)) err(s, "Math.random 대신 DB.rng(seed)를 쓴다");
  if (/["'`]#[0-9a-fA-F]{3,8}["'`]/.test(scripts)) err(s, "색을 하드코딩했다(ST.palette() 또는 CSS 변수를 쓴다)");
  if (/(?:fill|stroke)="#[0-9a-fA-F]{3,8}"/.test(st)) err(s, "SVG 색을 하드코딩했다(클래스나 var(--…)를 쓴다)");
  if (/\\\\[(\[]|\$\$/.test(scripts)) err(s, "스크립트에 TeX 수식이 있다(빌드는 정적 HTML의 수식만 그린다)");
  if (/<svg\b(?![^>]*viewBox)/.test(st)) err(s, "viewBox 없는 svg가 있다");
  for (const m of st.matchAll(/<figure class="diagram">[\s\S]*?<svg\b([^>]*)>/g)) if (!/aria-label="[^"]+"/.test(m[1])) err(s, "그림 svg에 aria-label이 없다");
  try { new Function(scripts); } catch (e) { err(s, "스크립트 문법 오류: " + e.message); }
  // 링크
  for (const m of st.matchAll(/href="([^"]+)"/g)) {
    const u = m[1]; if (/^(https?:|mailto:|\.\.\/|\/)/.test(u)) continue;
    const [file, frag] = u.split("#"), slug = file ? file.replace(/\.html$/, "") : s;
    if (!CH.some((x) => x.slug === slug)) { err(s, `모르는 장 링크 ${u}`); continue; }
    if (frag && ids[slug] && !ids[slug].has(frag)) err(s, `링크 ${u}의 위치가 없다`);
  }
  if (s === "glossary") return;
  // 그림 번호
  const figNums = [...st.matchAll(/<figcaption><b>그림 (\d+)-(\d+)\.<\/b>/g)].map((m) => [+m[1], +m[2]]);
  const nFig = (st.match(/<figure class="diagram"/g) || []).length;
  if (figNums.length !== nFig) err(s, `그림 ${nFig}개 중 번호가 맞는 설명은 ${figNums.length}개다`);
  figNums.forEach(([a, b], i) => { if (a !== +c.num || b !== i + 1) err(s, `그림 ${a}-${b}는 ${+c.num}-${i + 1}이어야 한다`); });
  // 퀴즈
  const qs = st.split(/<div class="(?:whatif )?quiz-q">/).slice(1), pos = [];
  qs.forEach((q, i) => {
    const opts = [...q.split('class="quiz-exp"')[0].matchAll(/<button class="opt"([^>]*)>/g)].map((m) => /data-correct/.test(m[1]));
    if (opts.filter(Boolean).length !== 1) err(s, `${i + 1}번째 문제의 정답이 ${opts.filter(Boolean).length}개다`);
    if (opts.length < 2) err(s, `${i + 1}번째 문제의 보기가 부족하다`);
    if (!/class="quiz-exp">[^<]{10,}|class="quiz-exp"><(?:b|p|strong)>/.test(q)) err(s, `${i + 1}번째 문제의 해설이 비었다`);
    pos.push(opts.indexOf(true));
  });
  quiz += qs.length - nWhat; figs += nFig;
  const last = pos.slice(nWhat);
  if (new Set(last).size < 3) err(s, `정답 위치가 치우쳤다(${last.join(", ")})`);
  if (qs.length - nWhat < 6) err(s, "확인 퀴즈는 6문항 이상이어야 한다");
  if (nWhat < 2) err(s, "예측해 보기(whatif)는 2개 이상이어야 한다");
  if (nSim < 5) err(s, `시뮬레이터는 5개 이상이어야 한다(지금 ${nSim}개)`);
  if (nPrac < 1) err(s, "직접 해보기(sim-tag practice) 시뮬레이터가 하나 이상 있어야 한다");
  if (nFig < 3) err(s, `그림은 3개 이상이어야 한다(지금 ${nFig}개)`);
  for (const need of ['class="objectives"', 'class="keypoints" id="summary"', 'class="quiz-sec" id="quiz"', 'class="sim-note"']) if (!st.includes(need)) err(s, `${need}가 없다`);
  if ((st.match(/<div class="sim-head">/g) || []).length !== nSim) err(s, "sim-head가 없는 시뮬레이터가 있다");
  if (!fs.existsSync(path.join(__dirname, `check-${s}.cjs`))) err(s, `scripts/check-${s}.cjs(숫자 검사)가 없다`);
});
// 용어집 데이터
const win = {}; new Function("window", read("js/terms.js"))(win);
const terms = win.BOOK_GLOSSARY.terms, seen = new Set();
terms.forEach((t) => {
  const key = t.ko.replace(/\s/g, "").toLowerCase(); if (seen.has(key)) err("terms", `"${t.ko}"가 겹친다`); seen.add(key);
  if (!t.def || t.def.length < 15) err("terms", `"${t.ko}"의 설명이 짧다`);
  if (!Array.isArray(t.chapters) || !t.chapters.length || t.chapters.some((x) => !CH.some((c) => c.slug === x))) err("terms", `"${t.ko}"의 장이 잘못됐다`);
});
Object.entries(win.DB_TERM_ALIAS || {}).forEach(([a, b]) => { if (!terms.some((t) => t.ko === b)) err("terms", `별칭 ${a} → ${b}가 없다`); });
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`structure: ${Object.keys(pages).length}장, 시뮬레이터 ${sims}개(직접 해보기 ${practice}개), 그림 ${figs}개, 예측 ${whatif}개, 확인 퀴즈 ${quiz}문항, 용어 ${terms.length}개`);
