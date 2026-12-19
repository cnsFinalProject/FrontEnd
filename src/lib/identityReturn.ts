// 포트원 본인인증 창에서 돌아온 주소 읽기(모바일 웹), 주인 탁유진
// 모바일 웹은 PASS, 네이버, 토스 같은 인증 앱으로 갔다가 redirectUrl(본인인증을 시작한 화면 주소)로 돌아온다.
// 이때 포트원이 주소 뒤에 결과를 붙인다(identityVerificationId, identityVerificationTxId, transactionType, code, message).
// code 가 있으면 실패나 취소다. message 는 포트원 글이라 화면과 로그에 그대로 쓰지 않는다(AGENTS.md).
// 결과가 맞는지는 서버가 포트원에 다시 물어 확정한다(API-USR-05, 16). 앱은 본인인증 ID 만 넘긴다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/** 포트원 창 한 번의 결과. failed 는 실패나 취소(포트원이 code 를 줌) */
export type PortOneResult = { identityVerificationId: string; failed: boolean };

/** txId 는 포트원 거래 ID(identityVerificationTxId). 같은 본인인증 ID 로 창을 다시 열면 거래 ID 가 달라진다 */
export type IdentityReturn =
  | { kind: 'none' }
  | { kind: 'done' | 'failed'; identityVerificationId: string; txId: string | null };

type Params = Record<string, string | string[] | undefined>;

/** 포트원이 돌아올 때 주소에 붙이는 이름들. 읽은 뒤 주소에서 지운다(새로 고쳐도 다시 처리하지 않게) */
export const IDENTITY_RETURN_KEYS = ['transactionType', 'identityVerificationId', 'identityVerificationTxId', 'code', 'message', 'pgCode', 'pgMessage'] as const;

/** 개발 모드 「테스트 본인인증 통과」가 만드는 ID 의 앞부분(서버 개발 환경만 받기로 맞출 값, src/api/MISSING.md) */
export const TEST_IDENTITY_PREFIX = 'test-';

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/** 주소 값에서 포트원 결과를 읽는다. 본인인증 결과가 아니면 none */
export function readIdentityReturn(params: Params): IdentityReturn {
  const id = first(params.identityVerificationId)?.trim();
  if (!id) return { kind: 'none' };
  const type = first(params.transactionType);
  if (type !== undefined && type !== 'IDENTITY_VERIFICATION') return { kind: 'none' };
  const txId = first(params.identityVerificationTxId)?.trim() || null;
  return { kind: first(params.code) ? 'failed' : 'done', identityVerificationId: id, txId };
}

/**
 * 결과 하나를 가리키는 값. 본인인증 ID 만으로 세면, 가입처럼 서버가 준 같은 ID 로 실패 뒤 다시 인증했을 때
 * 새 결과(다른 거래 ID, 성공)를 앞 결과로 보고 버린다(PR #50 리뷰)
 */
export function identityReturnKey(result: { kind: 'done' | 'failed'; identityVerificationId: string; txId: string | null }): string {
  return `${result.kind}:${result.identityVerificationId}:${result.txId ?? ''}`;
}

const handled = new Set<string>();

/**
 * 같은 결과(identityReturnKey)를 한 번만 처리한다. 처음이면 true.
 * StrictMode 에서 효과가 두 번 돌거나 화면이 다시 붙어도 서버 확인을 두 번 부르지 않게 앱 메모리에 남긴다
 */
export function claimIdentityReturn(key: string): boolean {
  if (handled.has(key)) return false;
  handled.add(key);
  return true;
}

/** 화면이 받지 못한 결과(다른 요청을 보내는 중)는 놓아 두어 다음에 다시 받을 수 있게 한다 */
export function releaseIdentityReturn(key: string): void {
  handled.delete(key);
}
