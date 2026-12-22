// 본인인증 판(IdentityPlate)의 테스트 글 고르기 시험(connect/shared/testing/renderScreen.ts 로 실제 파일을 읽음). 주인 탁유진
// 포트원 테스트 채널이면 실제 API 모드에서도 포트원 창으로 마친 뒤 「테스트 인증, 실제 본인인증이 아니에요」를 보인다(F-USR-05, PR #73 코드래빗).
// 시험 도우미는 늘 목업 모드라, 실제 API 모드는 값을 받아 고르는 showsTestNote 로 본다.

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

import { closeScreens, openScreen, query, real } from '../../../connect/shared/testing/renderScreen.ts';

type Choice = { mock: boolean; test: boolean; verified: boolean; testChannel: boolean };
const { showsTestNote } = real<{ showsTestNote: (choice: Choice) => boolean }>('features/auth/F1hFindAccount/parts/IdentityPlate');
const { PORTONE_TEST_CHANNEL } = real<{ PORTONE_TEST_CHANNEL: boolean }>('lib/portoneWindow');

const PLATE = { path: 'features/auth/F1hFindAccount/parts/IdentityPlate', name: 'IdentityPlate' };
const NOTE = '테스트 인증, 실제 본인인증이 아니에요';
const newClient = () => new query.QueryClient();
/** 실제 API 모드(목업 아님), 개발 모드 「테스트 본인인증 통과」 아님 */
const REAL_API = { mock: false, test: false };

afterEach(closeScreens);

test('실제 API 모드 + 포트원 테스트 채널: 창으로 마친 뒤(서버 확인 중 포함)에는 테스트 글을 보이고, 마치기 전에는 보이지 않는다', () => {
  assert.equal(showsTestNote({ ...REAL_API, verified: true, testChannel: true }), true);
  assert.equal(showsTestNote({ ...REAL_API, verified: false, testChannel: true }), false);
});

test('실제 채널로 바꾸면(PORTONE_TEST_CHANNEL false) 창으로 마쳐도 테스트 글이 없다', () => {
  assert.equal(showsTestNote({ ...REAL_API, verified: true, testChannel: false }), false);
});

test('예전 규칙은 그대로: 목업 모드는 늘, 개발 모드 「테스트 본인인증 통과」는 채널과 상관없이 보인다', () => {
  for (const verified of [false, true]) {
    for (const testChannel of [false, true]) {
      assert.equal(showsTestNote({ mock: true, test: false, verified, testChannel }), true);
      assert.equal(showsTestNote({ mock: false, test: true, verified, testChannel }), true);
    }
  }
});

test('지금 스위치는 테스트 채널이고, 목업 모드 판은 마치기 전후 모두 같은 글을 보인다', async () => {
  assert.equal(PORTONE_TEST_CHANNEL, true);
  const before = await openScreen(PLATE, { verified: false }, newClient());
  assert.ok(before.has(NOTE));
  assert.ok(before.has('본인인증 창이 열리면'));
  await closeScreens();
  const after = await openScreen(PLATE, { verified: true }, newClient());
  assert.ok(after.has(NOTE));
  assert.ok(after.has('본인인증 완료'));
});
