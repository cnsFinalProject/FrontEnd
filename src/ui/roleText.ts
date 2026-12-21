// 역할에 따라 바뀌는 낱말: 보는 사람 기준 받을 쪽(lender), 갚을 쪽(borrower). docs/structure.md 7-3절, 주인 진성민
// 화면마다 따로 쓰지 않고 여기서 가져온다. 화면 고유 문장(「하린님이 보낸 3만원을 은행이 확인하고 있어요」)은 화면이나 domain 에 그대로 둔다.
// 낱말 근거: 피그마 1208 F5a(빌려준 사람, 2204:24), F5c(빌린 사람, 2243:1558), F6f 영수증(2327:41, F5a 영수증과 같은 틀).
// src/domain 도 읽으므로(node --test) React Native 와 '@/' 경로 별칭을 불러오지 않는다.

import type { Role } from '../types/index.ts';

export const roleText = {
  lender: {
    money: '받을 돈',
    day: '받는 날',
    done: '다 받았어요',
    peerAction: '갚았어요',
    /** 약속 상세 앱바 제목(F5a) */
    detailTitle: '받을 약속',
    /** 약속 카드 맨 위 「총 받을 돈 30만원」 */
    total: '총 받을 돈',
    /** 카드 아래 「17만원 받았어요」 */
    paidSoFar: '받았어요',
    /** 다음 회차 타일 제목 */
    next: '다음 받을 날',
    /** 다음 회차 타일 파인 줄 「받는 곳 | 내 주계좌」 */
    account: '받는 곳',
    /** 회차 원장 다 낸 회차 「1/31 다 받음」 */
    ledgerPaid: ' 다 받음',
    /** 영수증 줄 이름 */
    receiptDue: '원래 받을 날',
    receiptPaidAt: '받은 시각',
    receiptAfter: '받은 뒤 남은 돈',
  },
  borrower: {
    money: '갚을 돈',
    day: '갚는 날',
    done: '다 갚았어요',
    peerAction: '받았어요',
    detailTitle: '갚을 약속 상세',
    total: '총 갚을 돈',
    paidSoFar: '갚았어요',
    next: '다음에 갚을 날',
    account: '보내는 곳',
    ledgerPaid: '에 다 갚음',
    receiptDue: '원래 갚을 날',
    receiptPaidAt: '보낸 시각',
    receiptAfter: '갚은 뒤 남은 돈',
  },
} as const satisfies Record<Role, Record<string, string>>;

export type RoleWords = (typeof roleText)[Role];
