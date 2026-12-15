// src/ui 부품 파일에 색값과 글자 크기를 직접 쓰지 않았는지 검사한다(README 「토큰」 규칙).
// 값은 theme.ts 에만 둔다. 주석 안의 색값(근거 표기)은 검사하지 않는다.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('./', import.meta.url);

const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .map((name) => name.replaceAll('\\', '/'))
  .filter((name) => /\.(tsx|styles\.ts)$/.test(name));

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

test('검사할 부품 파일이 있다', () => {
  assert.ok(files.includes('Button.tsx'), files.join(', '));
  assert.ok(files.includes('Button.styles.ts'), files.join(', '));
});

test('부품 파일에 #색값, rgb() 색, 숫자 fontSize 가 없다', () => {
  const problems: string[] = [];
  for (const name of files) {
    const code = stripComments(readFileSync(new URL(name, root), 'utf8'));
    code.split('\n').forEach((line, index) => {
      if (/#[0-9A-Fa-f]{3,8}\b/.test(line)) problems.push(`${name}:${index + 1} 색값 ${line.trim()}`);
      if (/rgba?\(/.test(line)) problems.push(`${name}:${index + 1} rgb 색 ${line.trim()}`);
      if (/fontSize\s*:\s*\d/.test(line)) problems.push(`${name}:${index + 1} 글자 크기 ${line.trim()}`);
      if (/\b(white|black)\b['"]/.test(line) && /color/i.test(line)) problems.push(`${name}:${index + 1} 색 이름 ${line.trim()}`);
    });
  }
  assert.deepEqual(problems, []);
});

test('검사기가 실제로 잡는다', () => {
  const sample = "const a = { color: '#FFFFFF', fontSize: 14 }; // '#000000' 은 주석";
  const code = stripComments(sample);
  assert.match(code, /#[0-9A-Fa-f]{3,8}\b/);
  assert.match(code, /fontSize\s*:\s*\d/);
  assert.doesNotMatch(stripComments("// '#000000'"), /#/);
});
