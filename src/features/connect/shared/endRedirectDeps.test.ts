// F2a, F2d 의 「끝난 연결은 다른 주소로」 효과가 떠나기를 되돌린 뒤에도 다시 도는지 검사한다(PR #27 CodeRabbit 지적).
// 끊기, 거절 요청 중(leftRef true)에는 효과가 그냥 끝난다. 그사이 만료 상세를 이미 읽었고 요청이 실패해 되돌리면,
// 상세는 그대로라 효과를 다시 돌릴 값이 의존성에 있어야 F2e 로 간다. 이 파일들은 React Native 를 불러와 node 로 그릴 수 없어 소스를 읽어 본다.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

/** leftRef 면 끝나는 「/connect/failed 로 보내는」 효과의 의존성 배열 */
function redirectEffectDeps(source: string): string[] {
  const match = source.match(/useEffect\(\(\) => \{\s*if \(!focused \|\| leftRef\.current[\s\S]*?'\/connect\/failed'[\s\S]*?\}, \[([^\]]*)\]\);/);
  assert.ok(match, '종료 이동 효과를 찾지 못함');
  return match[1].split(',').map((dep) => dep.trim());
}

test('F2d: 끊기, 거절이 실패해 undoLeave 로 되돌리면 종료 이동 효과가 다시 돈다(leaving 의존성)', () => {
  const source = read('../joiner/F2dScanQr/F2dScanQr.tsx');
  assert.ok(redirectEffectDeps(source).includes('leaving'));
  // undoLeave 는 leaving 을 되돌린다(그래야 의존성이 바뀜)
  assert.match(source, /const undoLeave = \(\) => \{\s*leftRef\.current = false;\s*setLeaving\(false\);/);
});

test('F2a: 끊기, 거절이 실패하면 leaving, QR 닫기 끊기가 실패하면 closeFailures 로 종료 이동 효과가 다시 돈다', () => {
  const source = read('../starter/F2aShowQr/F2aShowQr.tsx');
  const deps = redirectEffectDeps(source);
  assert.ok(deps.includes('leaving'));
  assert.ok(deps.includes('closeFailures'));
  assert.match(source, /const undoLeave = \(\) => \{\s*leftRef\.current = false;\s*setLeaving\(false\);/);
  // closeQrThen 의 끊기 실패는 leftRef 를 되돌리면서 closeFailures 를 올린다
  assert.match(source, /onError: \(error\) => \{\s*leftRef\.current = false;\s*setCloseFailures\(\(count\) => count \+ 1\);/);
});
