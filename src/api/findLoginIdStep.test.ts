import assert from 'node:assert/strict';
import { test } from 'node:test';

import { apiError } from './client.ts';
import { FIND_RATE_LIMITED_TEXT, FIND_RESULT_UNKNOWN, runFindStep } from './findLoginIdStep.ts';

test('API-USR-17 이 성공하면 결과를 그대로 준다', async () => {
  assert.deepEqual(await runFindStep(async () => ({ maskedLoginId: 'do***' })), { maskedLoginId: 'do***' });
});

test('가입한 아이디 없음(ACCOUNT_NOT_FOUND)은 그대로 던진다(F1h a3)', async () => {
  await assert.rejects(
    runFindStep(async () => {
      throw apiError('ACCOUNT_NOT_FOUND', '없어요', 404);
    }),
    { code: 'ACCOUNT_NOT_FOUND', status: 404 },
  );
});

test('그 밖 실패(503, 토큰 무효)는 FIND_RESULT_UNKNOWN 으로 바꾼다(같은 ID 로 API-USR-16 을 다시 부르지 않게)', async () => {
  for (const [code, status] of [['UPSTREAM_UNAVAILABLE', 503], ['VERIFICATION_TOKEN_INVALID', 400]] as const) {
    await assert.rejects(
      runFindStep(async () => {
        throw apiError(code, '서버 글', status);
      }),
      { code: FIND_RESULT_UNKNOWN, status },
    );
  }
});

test('응답을 못 받음(ApiError 가 아닌 오류)도 FIND_RESULT_UNKNOWN', async () => {
  await assert.rejects(
    runFindStep(async () => {
      throw new TypeError('Failed to fetch');
    }),
    { code: FIND_RESULT_UNKNOWN, status: 0 },
  );
});

test('요청이 너무 많음(429 RATE_LIMITED)은 FIND_RESULT_UNKNOWN 이되 「잠시 뒤」 글로 바꾼다', async () => {
  await assert.rejects(
    runFindStep(async () => {
      throw apiError('RATE_LIMITED', '많아요', 429);
    }),
    { code: FIND_RESULT_UNKNOWN, status: 429, message: FIND_RATE_LIMITED_TEXT },
  );
});
