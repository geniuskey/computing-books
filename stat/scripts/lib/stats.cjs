/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 브라우저용 js/stats.js를 검사 스크립트에서 불러온다(저장소의 package.json이 ESM이라 require를 바로 쓸 수 없다). */
const fs = require("node:fs");
const path = require("node:path");
const mod = { exports: {} };
new Function("module", fs.readFileSync(path.resolve(__dirname, "../../js/stats.js"), "utf8"))(mod);
module.exports = mod.exports;
