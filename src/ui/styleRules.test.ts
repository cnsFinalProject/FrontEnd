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

/** 주석을 지운다. 여러 줄 주석은 줄바꿈만 남겨 줄 번호가 그대로이게 한다 */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, '')).replace(/(^|\s)\/\/.*$/gm, '$1');
}

const RULES: { label: string; pattern: RegExp }[] = [
  { label: '색값', pattern: /#[0-9A-Fa-f]{3,8}\b/g },
  { label: 'rgb 색', pattern: /\brgba?\(|\bhsla?\(/g },
  { label: '색 이름', pattern: new RegExp(NAMED_COLOR.source, 'gi') },
  { label: '글자 크기', pattern: /fontSize\s*:\s*-?\d/g },
  { label: 'JSX 글자 크기', pattern: /fontSize\s*=\s*\{?\s*['"]?-?\d/g },
];

/**
 * 한 파일 내용에서 규칙 위반을 찾는다. 줄로 나누지 않고 전체 소스에 정규식을 돌려,
 * fontSize:\n 14 나 stroke={\n 'red' } 처럼 여러 줄에 걸친 속성도 잡는다. 줄 번호는 맞은 위치에서 센다.
 */
export function findProblems(name: string, source: string): string[] {
  const clean = stripComments(source);
  const lines = clean.split('\n');
  const lineOf = (index: number) => clean.slice(0, index).split('\n').length;
  const problems: string[] = [];
  for (const { label, pattern } of RULES) {
    for (const match of clean.matchAll(pattern)) {
      const line = lineOf(match.index ?? 0);
      problems.push(`${name}:${line} ${label} ${lines[line - 1].trim()}`);
    }
  }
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

// 끝난 약속(F9c, F9d, F9e) 화면도 글자 크기는 typography 토큰으로만 쓴다(PR #83 코드래빗). 다른 기능 폴더는 아직 보지 않는다
test('끝난 약속 화면(src/features/done)에 숫자 fontSize 가 없다', () => {
  const done = new URL('../features/done/', import.meta.url);
  const names = readdirSync(done, { recursive: true, encoding: 'utf8' })
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => /\.(tsx|styles\.ts)$/.test(name));
  assert.ok(names.includes('shared/F9dClosedList.styles.ts'), names.join(', '));
  const problems = names.flatMap((name) => findProblems(name, readFileSync(new URL(name, done), 'utf8'))).filter((problem) => problem.includes('글자 크기'));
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

test('여러 줄에 걸친 속성도 잡고 줄 번호를 맞게 센다', () => {
  const fontSize = findProblems('x.styles.ts', 'const a = {\n  fontSize:\n    14,\n};');
  assert.equal(fontSize.length, 1);
  assert.match(fontSize[0], /^x\.styles\.ts:2 글자 크기/);
  const stroke = findProblems('x.tsx', "/* 머리\n   주석 */\n<Path\n  stroke={\n    'red'\n  }\n/>");
  assert.equal(stroke.length, 1);
  assert.match(stroke[0], /^x\.tsx:4 색 이름/);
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
