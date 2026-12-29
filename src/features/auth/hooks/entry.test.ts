import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { isPublicScreen } from './entry.ts';

const APP = fileURLToPath(new URL('../../../../app/', import.meta.url));
const { getRoutes } = createRequire(import.meta.url)('expo-router/build/getRoutes') as {
  getRoutes: (context: unknown, options: unknown) => { children: { route: string }[] };
};

/** app/ 파일들로 expo-router 가 만드는 뿌리 스택의 화면 이름. 새 파일(more)을 더해 볼 수도 있다 */
function rootScreens(...more: string[]): string[] {
  const files = readdirSync(APP, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => `./${file.replaceAll('\\', '/')}`);
  const context = Object.assign(() => ({ default: () => null }), { keys: () => [...files, ...more], resolve: (id: string) => id, id: 'app' });
  return getRoutes(context, { skipGenerated: true, ignoreEntryPoints: true, importMode: 'sync' }).children.map((child) => child.route);
}

test('로그인 없이 열리는 화면은 정한 것뿐이다. 나머지 화면은 모두 막힌다', () => {
  assert.deepEqual(rootScreens().filter(isPublicScreen).sort(), ['(auth)', '+not-found', 'connect/open/[contractId]', 'dev/pin-confirm', 'dev/ui', 'index']);
});

test('회원 화면을 새로 만들면 목록을 고치지 않아도 막힌다', () => {
  const before = new Set(rootScreens());
  const added = rootScreens('./change-batch/[batchId]/other.tsx', './contract/[id]/new.tsx', './connect/open/other.tsx').filter((name) => !before.has(name));
  assert.equal(added.length, 3);
  assert.deepEqual(added.filter(isPublicScreen), []);
});

test('문은 뿌리 Stack 에 걸려 있다', () => {
  assert.match(readFileSync(`${APP}_layout.tsx`, 'utf8'), /<Stack screenLayout=\{gateScreen\}/);
});
