// 이슈 #26 완료 기준 「주계좌 없음을 켜고 찍으면 방식 고르기로 돌아가 주계좌 알림창이 뜬다」의 화면 쪽 길을 검사한다.
// 목업 응답(ONBOARDING_INCOMPLETE, nextStep ACCOUNT)은 src/api/mock/fixtures/connect.test.ts 가 본다.
// 화면 파일은 React Native 를 불러와 node 로 그릴 수 없어 소스를 읽어 본다.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('F2d: 찍기가 ONBOARDING_INCOMPLETE(ACCOUNT)면 /connect?noAccount=1 로 돌아간다', () => {
  const source = read('../joiner/F2dScanQr/F2dScanQr.tsx');
  assert.match(
    source,
    /code === 'ONBOARDING_INCOMPLETE' && onboardingStep\(error\) === 'ACCOUNT'\) \{[\s\S]{0,200}router\.dismissTo\(\{ pathname: '\/connect', params: \{ noAccount: '1' \} \}\)/,
  );
});

test('/connect?noAccount=1 은 F2aChoose 를 openNoAccount 로 열고, F2aChoose 는 그때 a0 을 연다', () => {
  assert.match(read('../../../../app/connect/index.tsx'), /<F2aChoose openNoAccount=\{noAccount === '1'\} \/>/);
  const choose = read('../starter/F2aChoose.tsx');
  assert.match(choose, /if \(openNoAccount\) setNoAccount\(true\);/);
  // 방식 고르기에서 이미 주계좌가 없다고 알면 F2d 로 가지 않고 바로 a0(빌려요 + 대면 포함)
  assert.match(choose, /if \(missingAccount\) \{\s*setNoAccount\(true\);\s*return;\s*\}\s*if \(role === 'BORROWER'\) \{\s*router\.push\('\/connect\/scan'\);/);
});
