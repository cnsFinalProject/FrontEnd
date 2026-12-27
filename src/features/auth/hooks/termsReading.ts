// 약관 원문(F1m)에서 읽은 약관을 들어온 화면(F1b s2, F1c)에 메모리로만 돌려준다, 주인 탁유진
// 저장소, 주소, 서버에는 남기지 않는다(12.18 결정: 마지막 「확인」을 누르면 들어온 화면의 읽은 줄이 저절로 체크).
// - 들어온 화면이 원문을 열 때 자기 표(owner)와 그때 보이던 약관 목록을 적는다(openTermsReading)
// - F1m 이 「확인」에서 읽은 약관 종류를 적는다(finishTermsReading). 중간에 뒤로 가면 적지 않는다
// - 들어온 화면이 다시 보일 때 한 번 꺼내 쓰고 비운다(takeTermsRead). 연 화면이 아니면 받지 못하고 비우기만 한다
// 돌려주는 것은 열 때 목록의 열쇠(termsId@version)라, 그사이 버전이 바뀐 약관은 체크되지 않는다.
// 세션이 바뀌면(로그인, 로그아웃) 지운다. 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { termsKey } from '../../../domain/terms.ts';
import { onSessionChange } from '../../../lib/session.ts';
import type { Terms } from '../../../types/index.ts';

type Item = Pick<Terms, 'termsId' | 'version' | 'code'>;

type Reading = { owner: object; items: readonly Item[]; read: readonly string[] };

let reading: Reading | null = null;

/** 약관 줄 「›」를 눌러 원문을 열 때. 앞서 남은 것은 버린다 */
export function openTermsReading(owner: object, items: readonly Item[]): void {
  reading = { owner, items: items.map(({ termsId, version, code }) => ({ termsId, version, code })), read: [] };
}

/** F1m 마지막 「확인」. 읽은 약관 종류 가운데 들어온 화면의 목록에 있던 것만 남긴다 */
export function finishTermsReading(codes: readonly string[]): void {
  if (!reading) return;
  reading = { ...reading, read: reading.items.filter((item) => codes.includes(item.code)).map(termsKey) };
}

/** 들어온 화면이 다시 보일 때 한 번. 읽은 약관의 열쇠를 주고 비운다 */
export function takeTermsRead(owner: object): readonly string[] {
  const read = reading?.owner === owner ? reading.read : [];
  reading = null;
  return read;
}

/** 가입을 처음부터 다시 할 때(F1b), 세션이 바뀔 때 */
export function clearTermsReading(): void {
  reading = null;
}

onSessionChange(clearTermsReading);
