// 서명 기록 글(순수 함수), 주인 진성민. 피그마 F4c s3, s4, F4e 「11월 19일 18:42:10」(서버 시각 signedAt, 한국 시간).
// 시각은 휴대폰 시계가 아니라 서버가 준 값만 쓴다(F-CTR-19).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { DocumentSignature, PartyRole } from '../types/index.ts';

const KST_OFFSET = 9 * 60 * 60 * 1000;

/** ISO 시각 → 「11월 19일 18:42:10」(한국 시간). 잘못된 값은 빈 글 */
export function signedAtText(at: string): string {
  const time = Date.parse(at);
  if (Number.isNaN(time)) return '';
  const kst = new Date(time + KST_OFFSET);
  const two = (value: number) => String(value).padStart(2, '0');
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일 ${two(kst.getUTCHours())}:${two(kst.getUTCMinutes())}:${two(kst.getUTCSeconds())}`;
}

/** 그 역할의 서명 시각. 아직이면 null */
export function signedAtOf(signatures: readonly DocumentSignature[] | undefined, role: PartyRole): string | null {
  return signatures?.find((item) => item.role === role)?.signedAt ?? null;
}
