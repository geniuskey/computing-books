/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 장별 숫자 검사 도구. 본문에 적은 예제 숫자를 js/algo.js나 장의 함수로 다시 계산해 글자 그대로 들어 있는지 확인한다.
     const { AL, check } = require("./lib/chapter.cjs");
     const c = check("paging");
     c.has(`${AL.sortTrace([3,1,2], "insertion").cmp}번`, "비교 횟수");   // 본문(태그 제거)에 이 글자가 있어야 한다
     c.near(AL.log2(1e6), 19.93, 5e-3, "log₂ 100만");                  // 계산값이 본문의 값과 맞는지
     c.ok(조건, "설명");
     c.fn("simName", ["의존 함수"…])  // 쪽 스크립트의 최상위 function을 꺼내 직접 실행(AL, ST 제공)
     c.done(); */
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const AL = require("./algo.cjs");
const ROOT = path.resolve(__dirname, "../..");
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", minus: "−", times: "×", plusmn: "±", rarr: "→", larr: "←" };
function check(slug) {
  const html = fs.readFileSync(path.join(ROOT, "chapters", slug + ".html"), "utf8");
  const text = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/g, " ").replace(/<\/?(?:span|b|strong|em|i|a|code|sub|sup|small|kbd|mark)\b[^>]*>/g, "").replace(/<[^>]+>/g, " ")
    .replace(/&(\w+);/g, (m, n) => ENT[n] || m).replace(/&#(\d+);/g, (m, n) => String.fromCharCode(+n)).replace(/\s+/g, " ");
  let n = 0;
  return {
    html, text,
    has(str, label = "") { assert(text.includes(str), `${slug}: 본문에 "${str}"가 없다 (${label})`); n++; },
    near(actual, written, tol, label = "") { assert(Number.isFinite(actual) && Math.abs(actual - written) <= tol, `${slug}: ${label} 계산 ${actual}, 본문 ${written}`); n++; },
    eq(actual, expected, label = "") { assert.deepStrictEqual(actual, expected, `${slug}: ${label}`); n++; },
    ok(cond, label) { assert(cond, `${slug}: ${label}`); n++; },
    fn(name, deps = []) {
      const pick = (f) => { const a = html.search(new RegExp(`\\n  (?:async )?function ${f}\\(`)); assert(a >= 0, `${slug}: function ${f}가 없다`); const line = html.slice(a, html.indexOf("\n", a + 1)); if (/\}\s*(?:\/\/.*)?$/.test(line) && line.split("{").length === line.split("}").length) return line; const b = html.indexOf("\n  }", a); assert(b > a, `${slug}: function ${f}의 끝을 찾지 못했다`); return html.slice(a, b + 4); };
      const ST = { clamp: (x, a, b) => Math.min(b, Math.max(a, x)), lerp: (a, b, t) => a + (b - a) * t, map: (x, a, b, c, d) => c + ((x - a) * (d - c)) / (b - a) };
      return new Function("AL", "ST", `"use strict";${deps.map(pick).join("\n")}\n${pick(name)}\nreturn ${name};`)(AL, ST);
    },
    done() { console.log(`${slug}: ${n} checks passed`); },
  };
}
module.exports = { AL, check };
