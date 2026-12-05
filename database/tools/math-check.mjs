// Copyright (c) 2026 geniuskey and ComputingBooks contributors. MIT.
// 장의 수식을 빌드와 같은 KaTeX로 그려 보고 오류만 알린다(배포물은 만들지 않는다).
// 사용: node database/tools/math-check.mjs [장 slug ...]   (slug를 빼면 모든 장)
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderMath } from '../../tools/katex.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv.slice(2);
const files = ['index.html', ...readdirSync(join(root, 'chapters')).filter((f) => f.endsWith('.html')).map((f) => 'chapters/' + f)]
  .filter((f) => !only.length || only.some((s) => f === `chapters/${s}.html`));
let errors = 0, count = 0;
for (const f of files) {
  const out = renderMath(readFileSync(join(root, f), 'utf8'), 'database/' + f);
  count += out.count; errors += out.errors.length;
  out.errors.forEach((e) => console.error(e));
}
console.log(`math: ${files.length} files, ${count} formulas, ${errors} errors`);
process.exit(errors ? 1 : 0);
