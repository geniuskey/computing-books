/* Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT. */
/* 브라우저용 js/db.js와 js/sql.js를 검사 스크립트에서 불러온다(저장소의 package.json이 ESM이라 require를 바로 쓸 수 없다).
   db.js가 전역 DB를 만들고, sql.js가 그 DB에 SQL 엔진과 예제 데이터를 붙인다. */
const fs = require("node:fs");
const path = require("node:path");
const read = (f) => fs.readFileSync(path.resolve(__dirname, "../../js", f), "utf8");
const mod = { exports: {} };
new Function("module", read("db.js"))(mod);
const DB = mod.exports;
if (fs.existsSync(path.resolve(__dirname, "../../js/sql.js"))) new Function("DB", read("sql.js"))(DB);
module.exports = DB;
