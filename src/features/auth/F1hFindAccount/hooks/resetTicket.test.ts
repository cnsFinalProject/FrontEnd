import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clearResetTicket, readResetTicket, RESET_TICKET_TTL_MS, saveResetTicket } from './resetTicket.ts';

test('재설정 표는 메모리에만 있고 5분이 지나면 없어진다', () => {
  assert.equal(readResetTicket(undefined, 0), null);
  const flow = saveResetTicket('t1', 'doy****', 1_000);
  assert.deepEqual(readResetTicket(flow, 2_000), { flow, token: 't1', maskedLoginId: 'doy****', issuedAt: 1_000 });
  assert.equal(readResetTicket(flow, 1_000 + RESET_TICKET_TTL_MS), null);
  // 한 번 끝나면 다시 읽어도 없다
  assert.equal(readResetTicket(flow, 1_500), null);
  const next = saveResetTicket('t2', 'doy****', 0);
  clearResetTicket(next);
  assert.equal(readResetTicket(next, 1), null);
});

test('재설정 표는 만든 흐름에서만 읽고 지운다', () => {
  const first = saveResetTicket('t1', 'doy****', 0);
  const second = saveResetTicket('t2', 'yun****', 0);
  // 앞 흐름은 새 표를 읽지 못한다
  assert.equal(readResetTicket(first, 1), null);
  assert.equal(readResetTicket(undefined, 1), null);
  // 앞 흐름이 지워도 새 표는 남는다
  clearResetTicket(first);
  assert.equal(readResetTicket(second, 1)?.token, 't2');
  clearResetTicket(second);
  assert.equal(readResetTicket(second, 1), null);
});
