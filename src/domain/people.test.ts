import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { callName, initialOf } from './people.ts';

const SRC = fileURLToPath(new URL('../', import.meta.url));

test('부름말: 세 글자 실명은 성을 뺀다', () => {
  assert.equal(callName('이하린'), '하린');
  assert.equal(callName('박도윤'), '도윤');
  assert.equal(callName(' 이하린 '), '하린');
});

test('부름말: 두 글자 이름, 가린 이름, 한글이 아닌 이름, 빈 값은 그대로', () => {
  assert.equal(callName('이준'), '이준');
  assert.equal(callName('이하*'), '이하*');
  assert.equal(callName('Alex Kim'), 'Alex Kim');
  assert.equal(callName(''), '');
});

test('이름 동그라미는 성을 뺀 이름의 첫 글자', () => {
  assert.equal(initialOf('이하린'), '하');
  assert.equal(initialOf(' 박도윤 '), '도');
  // 네 글자 이름에서도 성 하나만 뺀다
  assert.equal(initialOf('김하늘별'), '하');
});

test('이름 동그라미: 가린 이름은 둘째 글자가 보이면 그 글자, 안 보이면 첫 글자', () => {
  assert.equal(initialOf('이하*'), '하');
  assert.equal(initialOf(' 이하* '), '하');
  assert.equal(initialOf('김하늘*'), '하');
  assert.equal(initialOf('이*'), '이');
  assert.equal(initialOf('이**'), '이');
  assert.equal(initialOf('이*린'), '이');
  assert.equal(initialOf('Al*'), 'A');
  // 연결 앞(가린 이름)과 뒤(실명)의 글자가 같다
  assert.equal(initialOf('이하*'), initialOf('이하린'));
});

test('이름 동그라미: 두 글자 이름, 한글이 아닌 이름은 첫 글자, 빈 값은 빈 글', () => {
  assert.equal(initialOf('이준'), '이');
  assert.equal(initialOf('Alex Kim'), 'A');
  assert.equal(initialOf('🙂웃음'), '🙂');
  assert.equal(initialOf(' '), '');
});

/** 화면(.tsx)이 쓰는 한 줄들. 이름을 직접 자르거나 성을 먼저 빼면(네 글자 이름에서 두 번 빠짐) 동그라미마다 글자가 달라진다 */
test('앱의 이름 동그라미는 모두 실명을 initialOf 나 Avatar 에 그대로 넘긴다', () => {
  const wrong = /initialOf\(callName|<(Avatar|PulseAvatar) name=\{(callName\(|peerCall)|\{\w*[nN]ame\.slice\(0, 1\)\}/;
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.tsx'));
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter((file) => wrong.test(readFileSync(join(SRC, file), 'utf8'))), []);
});
