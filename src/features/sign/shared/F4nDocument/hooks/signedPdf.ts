// 서명한 차용증 PDF 를 받는 순서(순수 함수), F4n 뷰어와 내려받기가 같이 쓴다, 주인 진성민
// 1) 차용증(API-DOC-01 SIGNED)을 읽는다. 만드는 중이면 making, 내려받기인데 송금 전(downloadable false)이면 locked.
// 2) 그 주소로 받는다. 403(5분 주소가 끝남)이면 차용증을 새로 읽어 새 주소로 한 번만 더 받는다. 다른 실패는 그대로 던진다.
// 떠나거나 끊긴 signal 이면 다음 걸음으로 가지 않는다. 주소는 로그나 저장소에 남기지 않는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { isMaking } from '../../../../../domain/signedPaper.ts';
import type { SignedDocument } from '../../../../../types/index.ts';

export type SignedRead = SignedDocument | null;

type Input<T> = {
  /** fresh 면 캐시를 쓰지 않고 새로 읽는다 */
  read: (fresh: boolean) => Promise<SignedRead>;
  /** 주소로 하는 일(바이트 받기, 앱에서 열기) */
  run: (url: string, doc: SignedDocument) => Promise<T>;
  signal: AbortSignal;
  /** 내려받기면 true: 서버가 연 문서(downloadable)만 */
  download?: boolean;
};

export type SignedPdfResult<T> = { kind: 'done'; value: T; doc: SignedDocument } | { kind: 'making' } | { kind: 'locked' };

const forbidden = (error: unknown) => typeof error === 'object' && error !== null && (error as { status?: unknown }).status === 403 && (error as { code?: unknown }).code === 'DOCUMENT_FETCH_FAILED';

function stopIfGone(signal: AbortSignal) {
  if (signal.aborted) throw signal.reason ?? new Error('ABORTED');
}

export async function withSignedPdf<T>({ read, run, signal, download = false }: Input<T>): Promise<SignedPdfResult<T>> {
  for (let again = false; ; again = true) {
    // 내려받기는 송금이 막 끝났을 수 있어 늘 새로 읽는다
    const doc = await read(download || again);
    stopIfGone(signal);
    if (doc === null || isMaking(doc)) return { kind: 'making' };
    if (download && !doc.downloadable) return { kind: 'locked' };
    try {
      const value = await run(doc.url as string, doc);
      stopIfGone(signal);
      return { kind: 'done', value, doc };
    } catch (error) {
      if (signal.aborted || again || !forbidden(error)) throw error;
    }
  }
}
