import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyFound, editInviteForm, inviteeInitial, inviteEntry, inviteePhone, inviteFailure, normalizeLoginId } from './inviteForm.ts';

const harin = { nameMasked: '이하*', phoneLast4: '7730' };

test('아이디는 앞뒤 빈칸과 앞의 @ 만 뗀다', () => {
  assert.equal(normalizeLoginId(' @harin_lee '), 'harin_lee');
  assert.equal(normalizeLoginId('@ harin_lee'), 'harin_lee');
  assert.equal(normalizeLoginId('harin@lee'), 'harin@lee');
  assert.equal(normalizeLoginId(' @ '), '');
});

test('찾은 뒤 아이디를 고치면 찾은 사람을 지운다(초대 보내기 잠금)', () => {
  const found = applyFound({ text: 'harin_lee', found: null }, 'harin_lee', harin);
  assert.deepEqual(found.found, { loginId: 'harin_lee', invitee: harin });
  const edited = editInviteForm(found, 'harin_le');
  assert.equal(edited.found, null);
  // 되돌려 적어도 다시 찾아야 한다
  assert.equal(editInviteForm(edited, 'harin_lee').found, null);
  // 빈칸만 붙은 것은 같은 아이디
  assert.notEqual(editInviteForm(found, 'harin_lee ').found, null);
});

test('늦게 온 앞 찾기 결과는 버린다', () => {
  const form = { text: 'minjae_c', found: null };
  assert.equal(applyFound(form, 'harin_lee', harin), form);
});

test('휴대폰은 뒤 4자리만 붙인다', () => {
  assert.equal(inviteePhone(harin), '010-****-7730');
});

test('원 안 글자: 이하* → 하, 이* → 이, 이** → 이', () => {
  assert.equal(inviteeInitial('이하*'), '하');
  assert.equal(inviteeInitial('이*'), '이');
  assert.equal(inviteeInitial('이**'), '이');
});

test('실패 나누기: 시간 초과, 끊김, 500, 504, 코드 없는 5xx 는 보냈는지 모름', () => {
  assert.equal(inviteFailure({ code: 'INVITEE_NOT_FOUND', status: 404 }), 'notFound');
  assert.equal(inviteFailure({ code: 'SELF_INVITE', status: 409 }), 'self');
  assert.equal(inviteFailure({ code: 'ONBOARDING_INCOMPLETE', status: 403, details: { nextStep: 'ACCOUNT' } }), 'noAccount');
  assert.equal(inviteFailure({ code: 'ONBOARDING_INCOMPLETE', status: 403 }), 'noAccount');
  assert.equal(inviteFailure({ code: 'ONBOARDING_INCOMPLETE', status: 403, details: { nextStep: 'PIN' } }), 'other');
  for (const error of [{ code: 'TIMEOUT', status: 0 }, { code: 'NETWORK_ERROR', status: 0 }, { code: 'HTTP_504', status: 504 }, { code: 'GATEWAY_TIMEOUT', status: 504 }, { code: 'HTTP_502', status: 502 }, { code: 'HTTP_503', status: 503 }, { code: 'HTTP_500', status: 500 }, { code: 'INTERNAL_ERROR', status: 500 }]) {
    assert.equal(inviteFailure(error), 'unknown');
  }
  for (const error of [{ code: 'RATE_LIMITED', status: 429 }, { code: 'UPSTREAM_UNAVAILABLE', status: 503 }, new Error('x'), null]) {
    assert.equal(inviteFailure(error), 'other');
  }
});

test('주소 값: 번호가 있으면 기다림, 번호가 잘못되면 없음, 역할이 없으면 방식 고르기', () => {
  const none = { hasContractId: false, contractId: undefined, role: undefined, again: undefined };
  assert.deepEqual(inviteEntry({ ...none, role: 'BORROWER' }), { kind: 'find', role: 'BORROWER', again: undefined });
  assert.deepEqual(inviteEntry({ ...none, role: 'LENDER', again: 5001 }), { kind: 'find', role: 'LENDER', again: 5001 });
  assert.deepEqual(inviteEntry({ ...none, hasContractId: true, contractId: 5001, role: 'LENDER' }), { kind: 'wait', contractId: 5001 });
  assert.deepEqual(inviteEntry({ ...none, hasContractId: true, role: 'LENDER' }), { kind: 'missing' });
  assert.deepEqual(inviteEntry(none), { kind: 'choose' });
  assert.deepEqual(inviteEntry({ ...none, role: 'admin' }), { kind: 'choose' });
});
