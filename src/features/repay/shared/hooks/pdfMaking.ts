// PDF 를 만드는 중인 문서를 더 기다릴지 정한다. usePdfMaking 이 쓴다. 주인 탁유진(PR #83 코드래빗)
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { DocumentStatus } from '../../../../types/index.ts';

/** 한 번에 다시 읽는 횟수 한도(3초마다라 약 30초). 확인서 기다리기(domain/closed CLOSED_POLL_LIMIT), 영수증 기다리기와 같은 한도 */
export const GENERATING_POLL_LIMIT = 10;

/**
 * 만드는 중(GENERATING)이고, 마지막 읽기가 실패하지 않았고, 한도에 닿지 않았다. true 면 다시 읽으며 버튼을 「PDF 만드는 중」으로 두고,
 * false 면 읽기를 멈추고 버튼을 푼다. 읽기가 실패해도 예전 data 는 남으므로 실패를 따로 받는다. tries 는 이번에 세기 시작한 뒤 성공한 읽기
 */
export function pdfMaking(input: { status: DocumentStatus | undefined; failed: boolean; tries: number }): boolean {
  return input.status === 'GENERATING' && !input.failed && input.tries < GENERATING_POLL_LIMIT;
}
