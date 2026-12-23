// 내 정보 탭이 세부 화면에 갇히지 않는지. 주인 탁유진(PR #83 리뷰)
// 내 정보 탭을 연 적 없이 다른 화면에서 세부 화면(F9d, F10c, F10h)으로 바로 가면 스택에 그 화면만 들어가, 탭을 눌러도 내 정보(F10a)가 나오지 않는다.
// 묶음의 anchor 와 이동의 withAnchor 가 둘 다 있어야 아래에 내 정보가 깔린다(expo-router, 하나만 있으면 그대로).

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { real } from '../connect/shared/testing/renderScreen.ts';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
/** 내 정보 묶음 안의 화면. 여기서 여는 세부 화면은 이미 내 정보 위라 anchor 가 필요 없다 */
const INSIDE = /^(src[\\/]features[\\/]me[\\/]|app[\\/]\(tabs\)[\\/]me[\\/])/;

test('내 정보 묶음의 anchor 는 내 정보(index)다', () => {
  const layout = real<{ unstable_settings?: { anchor?: string } }>('../app/(tabs)/me/_layout');
  assert.equal(layout.unstable_settings?.anchor, 'index');
});

test('묶음 밖에서 내 정보의 세부 화면으로 가는 이동은 모두 withAnchor 를 준다', () => {
  const files = ['src', 'app'].flatMap((folder) =>
    (readdirSync(join(ROOT, folder), { recursive: true }) as string[]).map((file) => join(folder, file)),
  );
  const moves = files
    .filter((file) => /\.tsx?$/.test(file) && !file.endsWith('.test.ts') && !INSIDE.test(file))
    .flatMap((file) => (readFileSync(join(ROOT, file), 'utf8').match(/router\.\w+\([^;\n]*\(tabs\)\/me\/[^;\n]*/g) ?? []).map((move) => `${file}: ${move}`));
  assert.ok(moves.length >= 3, 'F9d, F10c, F10h 로 가는 이동');
  assert.deepEqual(moves.filter((move) => !move.includes('{ withAnchor: true }')), []);
});
