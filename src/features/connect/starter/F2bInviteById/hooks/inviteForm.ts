// F2b s1 아이디로 찾기 칸 규칙, 들어온 주소 읽기, 실패 나누기 (순수 함수), 주인 진성민
// 보내는 값은 칸에 적힌 글이 아니라 찾은 그 아이디다. 찾은 뒤 아이디를 고치면 찾은 사람을 지워 「초대 보내기」를 잠근다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { isResultUnknown } from '../../../../../domain/accountManage.ts';
import type { Invitee, PartyRole } from '../../../../../types/index.ts';

/** 아이디 앞뒤 빈칸과 앞의 @ 를 뗀다. 다른 형식은 서버가 판단한다 */
export function normalizeLoginId(text: string): string {
  return text.trim().replace(/^@+/, '').trim();
}

/** 찾은 사람. loginId 는 찾을 때 보낸 아이디 */
export type FoundInvitee = { loginId: string; invitee: Invitee };
export type InviteForm = { text: string; found: FoundInvitee | null };

/** 칸을 고쳤을 때. 찾은 아이디와 달라지면 찾은 사람을 지운다 */
export function editInviteForm(form: InviteForm, text: string): InviteForm {
  return { text, found: form.found && form.found.loginId === normalizeLoginId(text) ? form.found : null };
}

/** 찾기 결과가 왔을 때. 그사이 아이디를 고쳤으면(늦은 응답) 버린다 */
export function applyFound(form: InviteForm, loginId: string, invitee: Invitee): InviteForm {
  return normalizeLoginId(form.text) === loginId ? { ...form, found: { loginId, invitee } } : form;
}

/** 찾은 사람 휴대폰. API-CTR-11 은 뒤 4자리만 준다(피그마 「010-****-7730」 모양) */
export function inviteePhone(invitee: Pick<Invitee, 'phoneLast4'>): string {
  return `010-****-${invitee.phoneLast4}`;
}

/** 찾은 사람 원 안 글자. 가린 이름 「이하*」 는 성을 뺀 「하」(피그마), 「이*」 처럼 남는 글자가 없으면 첫 글자 */
export function inviteeInitial(nameMasked: string): string {
  const chars = Array.from(nameMasked.trim());
  return (chars.length >= 3 && chars[1] !== '*' ? chars[1] : chars[0]) ?? '';
}

export type InviteFailure =
  /** a1 아이디를 못 찾았어요 */
  | 'notFound'
  /** a1b 내 아이디는 초대할 수 없어요 */
  | 'self'
  /** a0 주계좌를 먼저 등록해 주세요 */
  | 'noAccount'
  /** 보냈는지 모름(시간 초과, 연결 끊김, 500, 504, 본문에 코드가 없는 5xx). 저절로 다시 보내지 않는다 */
  | 'unknown'
  /** 그 밖: 서버 글 토스트 */
  | 'other';

type ErrorLike = { code?: unknown; status?: unknown; details?: { nextStep?: unknown } };

/** 본문에 코드가 없는 서버 오류(client.ts 가 HTTP_<상태>로 적음). 요청이 어디까지 갔는지 모른다 */
const NO_BODY_5XX = /^HTTP_5\d\d$/;

/**
 * 찾기(API-CTR-11), 보내기(API-CTR-04) 실패 나누기. 찾기의 unknown 은 조회라서 화면이 토스트로 받는다.
 * 500 은 서버가 초대를 만든 뒤 났을 수 있어 모름으로 본다. 코드가 있는 503(UPSTREAM_UNAVAILABLE)은 서버가 못 했다고 알린 것이라 other
 */
export function inviteFailure(error: unknown): InviteFailure {
  const { code, status, details }: ErrorLike = typeof error === 'object' && error !== null ? error : {};
  if (code === 'INVITEE_NOT_FOUND') return 'notFound';
  if (code === 'SELF_INVITE') return 'self';
  if (code === 'ONBOARDING_INCOMPLETE' && (details?.nextStep ?? 'ACCOUNT') === 'ACCOUNT') return 'noAccount';
  const text = typeof code === 'string' ? code : undefined;
  if (status === 500 || status === 504 || isResultUnknown(text) || (text && NO_BODY_5XX.test(text))) return 'unknown';
  return 'other';
}

export type InviteEntry =
  /** s1. again = 다시 초대할 앞 계약(아이디는 그 상세 캐시에서 꺼냄) */
  | { kind: 'find'; role: PartyRole; again: number | undefined }
  /** s2, s3 */
  | { kind: 'wait'; contractId: number }
  /** 계약 번호가 잘못됨 → 「약속을 찾을 수 없어요」 */
  | { kind: 'missing' }
  /** 역할을 모름 → 방식 고르기(역할은 거기서 고른다, F-CTR-04) */
  | { kind: 'choose' };

/**
 * 주소 값 → 무엇을 그릴지. 번호는 주소 파일이 parseContractId 로 바꿔 넘긴다(잘못된 값은 undefined).
 * hasContractId = 주소에 contractId 가 있었는지. 있는데 번호가 잘못됐으면 찾기 화면을 새로 열지 않는다
 */
export function inviteEntry(params: {
  hasContractId: boolean;
  contractId: number | undefined;
  role: string | undefined;
  again: number | undefined;
}): InviteEntry {
  if (params.contractId !== undefined) return { kind: 'wait', contractId: params.contractId };
  if (params.hasContractId) return { kind: 'missing' };
  if (params.role === 'LENDER' || params.role === 'BORROWER') return { kind: 'find', role: params.role, again: params.again };
  return { kind: 'choose' };
}
