// src/ui 부품 파일에 색값과 글자 크기를 직접 쓰지 않았는지 검사한다(README 「토큰」 규칙).
// 값은 theme.ts 에만 둔다. 주석 안의 색값(근거 표기)은 검사하지 않는다.

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('./', import.meta.url);

const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .map((name) => name.replaceAll('\\', '/'))
  .filter((name) => /\.(tsx|styles\.ts)$/.test(name));

// CSS 색 이름. 색을 받는 자리(color, backgroundColor, borderColor, stroke, fill, tintColor 등)에 따옴표로 쓴 것만 잡는다
const COLOR_NAMES =
  'red|green|blue|white|black|gray|grey|yellow|orange|purple|pink|brown|navy|olive|teal|silver|gold|beige|ivory|maroon|lime|cyan|magenta|crimson|tomato|khaki';
const COLOR_KEY = String.raw`\b(?:[a-zA-Z]*[cC]olor|stroke|fill)`;
const NAMED_COLOR = new RegExp(String.raw`${COLOR_KEY}\s*(?::|=\{?)\s*['"\x60](?:${COLOR_NAMES})['"\x60]`, 'i');

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

/** 한 파일 내용에서 규칙 위반 줄을 찾는다 */
export function findProblems(name: string, source: string): string[] {
  const problems: string[] = [];
  stripComments(source)
    .split('\n')
    .forEach((line, index) => {
      const where = `${name}:${index + 1}`;
      if (/#[0-9A-Fa-f]{3,8}\b/.test(line)) problems.push(`${where} 색값 ${line.trim()}`);
      if (/\brgba?\(|\bhsla?\(/.test(line)) problems.push(`${where} rgb 색 ${line.trim()}`);
      if (NAMED_COLOR.test(line)) problems.push(`${where} 색 이름 ${line.trim()}`);
      if (/fontSize\s*:\s*-?\d/.test(line)) problems.push(`${where} 글자 크기 ${line.trim()}`);
      if (/fontSize\s*=\s*\{?\s*['"]?-?\d/.test(line)) problems.push(`${where} JSX 글자 크기 ${line.trim()}`);
    });
  return problems;
}

test('검사할 부품 파일이 있다', () => {
  assert.ok(files.includes('Button.tsx'), files.join(', '));
  assert.ok(files.includes('Button.styles.ts'), files.join(', '));
});

test('부품 파일에 #색값, rgb 색, 색 이름, 숫자 fontSize 가 없다', () => {
  const problems = files.flatMap((name) => findProblems(name, readFileSync(new URL(name, root), 'utf8')));
  assert.deepEqual(problems, []);
});

test('검사기가 위반을 잡는다', () => {
  const cases = [
    "const a = { color: '#FFFFFF' };",
    "const a = { backgroundColor: 'rgba(0,0,0,0.4)' };",
    "const a = { color: 'red' };",
    "const a = { borderColor: \"white\" };",
    '<Path stroke="black" />',
    "<ActivityIndicator color={'white'} />",
    '<Svg fill={`red`} />',
    'const a = { fontSize: 14 };',
    '<Text fontSize={14} />',
    '<Text fontSize="14" />',
  ];
  for (const line of cases) assert.equal(findProblems('x.tsx', line).length, 1, line);
});

test('검사기가 정상 코드는 넘긴다', () => {
  const cases = [
    "// '#000000' 은 주석",
    '/* color: red */',
    "const a = { color: colors.danger, fontSize: typography.body.fontSize };",
    "<Button kind=\"white\" label=\"홈에서 기다리기\" />",
    "const kind = 'white';",
    "danger: { color: colors.danger },",
    "<Text style={styles.title}>빨강 red 글자</Text>",
    "accessibilityLabel=\"#1 회차\"",
  ];
  for (const line of cases) assert.deepEqual(findProblems('x.tsx', line), [], line);
});
