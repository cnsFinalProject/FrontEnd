// 서명 전 원문(API-DOC-01)과 앱이 계산한 지문 → 원문 자리 상태(순수 함수), 주인 진성민
// 지문 = 앱이 받은 원문 PDF 바이트의 SHA-256(src/lib/sha256.ts). 서버 지문(docHash)과 같을 때만 「확인됨」이고,
// 「확인됨」은 받은 PDF 가 서버 원문과 같다는 뜻까지다. 화면 글(content, terms)이 그 PDF 와 같은지는 서버가 같은 원본에서 만들어야 보장된다(src/api/MISSING.md 「원문 글」).
// 다음 PR(서명 API-CTR-22)이 이 값을 docHash 로 싣는다. 다르면 다른 문서를 보고 서명하게 되므로 서명을 열지 않는다(F-CTR-18).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { cannotSeeError } from '../../../../domain/cannotSee.ts';
import { normalizeSha256 } from '../../../../lib/sha256.ts';
import type { OriginalDocument } from '../../../../types/index.ts';

/**
 * 원문 읽기(API-DOC-01) 결과. null = 만드는 중이라 409 DOCUMENT_GENERATING 으로 옴(generatingAsNull).
 * 오류로 두면 3초마다 다시 읽을 때마다 TanStack 이 오류를 비워(받은 값이 없을 때) 「불러오는 중」과 「만들고 있어요」가 번갈아 보인다
 */
export type OriginalRead = OriginalDocument | null;

/** 원문 읽기의 409 DOCUMENT_GENERATING 은 null(만드는 중)로, 다른 오류는 그대로 던진다 */
export function generatingAsNull(error: unknown): null {
  if (typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'DOCUMENT_GENERATING') return null;
  throw error;
}

export type OriginalState =
  /** 원문을 읽는 중 */
  | { kind: 'loading' }
  /** PDF 를 만드는 중(GENERATING 또는 DOCUMENT_GENERATING). 다시 읽는다 */
  | { kind: 'generating' }
  /** 원문이나 PDF 를 받지 못함. 「다시 받기」 */
  | { kind: 'failed' }
  /** PDF 를 받아 지문을 계산하는 중 */
  | { kind: 'checking' }
  /** 서버 지문과 다르거나 서버 지문이 지문 모양이 아님(대문자는 받음). 「다시 받기」, 서명은 열지 않는다 */
  | { kind: 'mismatch' }
  /** 서버 지문과 같음. docHash = 서명에 실을 값 */
  | { kind: 'verified'; docHash: string };

type Input = {
  /** 아직 못 받았으면 undefined, 만드는 중(409)이면 null */
  original: OriginalRead | undefined;
  /** 원문 읽기가 실패했는지(만드는 중 409 는 실패가 아님) */
  originalFailed: boolean;
  /** 마지막 원문 읽기의 오류. 「볼 수 없음」(403, 404)이면 만드는 중보다 먼저 알린다 */
  originalError?: unknown;
  /** 앱이 계산한 지문. 아직이면 undefined */
  computed: string | undefined;
  /** PDF 받기나 계산이 실패했는지 */
  hashFailed: boolean;
};

/**
 * 「원문을 만들고 있어요」로 둘 때. GENERATING, DOCUMENT_GENERATING(409, null 로 받음), 그리고 READY 인데 주소가 아직 없을 때(명세상 url 은 늘 있지만 비어 오면).
 * 화면 안내와 다시 읽기(originalPollMs)가 이 하나를 같이 써, 안내만 뜨고 다시 읽지 않는 일이 없게 한다
 */
export function isOriginalGenerating(original: OriginalRead | undefined): boolean {
  if (original === null) return true;
  return original !== undefined && (original.status === 'GENERATING' || !original.url);
}

/** 원문 만드는 중 다시 읽기 간격(실시간 알림 DOCUMENT_READY 전, 영수증 PDF 와 같은 3초) */
export const ORIGINAL_GENERATING_POLL_MS = 3_000;

/** 만드는 중이면 다시 읽을 간격, 아니면 false. 「볼 수 없음」(403, 404)은 다시 읽어도 같아 멈춘다. 연결 끊김 같은 잠깐의 실패에는 계속 읽는다 */
export function originalPollMs(original: OriginalRead | undefined, error: unknown): number | false {
  return isOriginalGenerating(original) && !cannotSeeError(error) ? ORIGINAL_GENERATING_POLL_MS : false;
}

export function originalState({ original, originalFailed, originalError, computed, hashFailed }: Input): OriginalState {
  // 만드는 중에 잠깐 못 읽은 것은 3초 뒤 다시 읽으므로 그대로 두고, 볼 수 없게 된 것만 실패로
  if (isOriginalGenerating(original)) return { kind: cannotSeeError(originalError) ? 'failed' : 'generating' };
  if (!original) return originalFailed ? { kind: 'failed' } : { kind: 'loading' };
  const serverHash = normalizeSha256(original.docHash);
  if (serverHash === null) return { kind: 'mismatch' };
  if (hashFailed) return { kind: 'failed' };
  if (computed === undefined) return { kind: 'checking' };
  return computed === serverHash ? { kind: 'verified', docHash: computed } : { kind: 'mismatch' };
}
