// 서버가 「볼 수 없음」으로 답한 읽기 오류인지 가른다. 주인 탁유진(4.5.1 리뷰, PR #61)
// 약속 상세 역할 고르기(src/ui/RoleRoute), 빈 틀(DetailFallback), 상세 다시 읽기(useDetailData), 영수증(F6fReceipt)이 이 목록 하나를 쓴다.
// 다시 읽기가 이 오류로 끝나면 예전 data 가 캐시에 남아 있어도 그것으로 그리지 않고 a2 「이 약속을 볼 수 없어요」를 먼저 보인다.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

/**
 * 서버가 「볼 수 없음」으로 답한 코드(403 NOT_PARTY, 404 CONTRACT_NOT_FOUND, DOCUMENT_NOT_FOUND). 다시 읽어도 같다.
 * 응답 본문에 코드가 없는 403, 404 는 api/client 가 HTTP_403, HTTP_404 로 만들므로 이것도 볼 수 없음으로 본다(PR #61 코드래빗).
 * 코드가 있는 다른 403(권한, 세션 등)은 넣지 않는다. 약속 상세 빈 틀(DetailFallback)이 a2 「이 약속을 볼 수 없어요」를 띄우는 코드와 같은 목록이다
 */
export const CANNOT_SEE_CODES: ReadonlySet<string> = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY', 'DOCUMENT_NOT_FOUND', 'HTTP_403', 'HTTP_404']);

export function cannotSeeCode(code: string | null | undefined): boolean {
  return code != null && CANNOT_SEE_CODES.has(code);
}

/** 읽기 오류가 「볼 수 없음」인지. 오류(ApiError)의 code 만 본다. 오류가 없거나 모양이 다르면 false */
export function cannotSeeError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { code } = error as { code?: unknown };
  return typeof code === 'string' && cannotSeeCode(code);
}
