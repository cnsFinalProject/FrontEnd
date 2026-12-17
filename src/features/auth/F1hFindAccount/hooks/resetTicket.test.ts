import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clearResetTicket, readResetTicket, RESET_TICKET_TTL_MS, saveResetTicket } from './resetTicket.ts';

test('재설정 표는 메모리에만 있고 5분이 지나면 없어진다', () => {
  clearResetTicket();
  assert.equal(readResetTicket(0), null);
  saveResetTicket('t1', 'doy****', 1_000);
  assert.deepEqual(readResetTicket(2_000), { token: 't1', maskedLoginId: 'doy****', issuedAt: 1_000 });
  assert.equal(readResetTicket(1_000 + RESET_TICKET_TTL_MS), null);
  // 한 번 끝나면 다시 읽어도 없다
  assert.equal(readResetTicket(1_500), null);
  saveResetTicket('t2', 'doy****', 0);
  clearResetTicket();
  assert.equal(readResetTicket(1), null);
});
