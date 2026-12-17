// 계좌 칩 글, AccountChip 이 쓴다. 주인 진성민
// RN 을 불러오지 않는다(node 테스트에서 읽음).

import type { AccountView } from '../types';

export type AccountChipOwner =
  | {
      owner: 'me';
      /** 주면 「내 주계좌 모의은행 110-***-482910」처럼 은행과 서버가 가린 번호를 붙인다 */
      account?: Pick<AccountView, 'bankName' | 'maskedNumber'> | null;
    }
  | {
      owner: 'peer';
      /** 「님 주계좌」 앞에 붙일 이름. 어떤 이름(성 빼고 등)을 쓸지는 화면이 정한다. 예: 「하린」. 상대 계좌번호는 받지 않는다 */
      peerName: string;
    };

export function accountChipLabel(props: AccountChipOwner): string {
  if (props.owner === 'peer') return `${props.peerName.trim()}님 주계좌`;
  const account = props.account;
  if (!account) return '내 주계좌';
  return ['내 주계좌', account.bankName.trim(), account.maskedNumber.trim()].filter(Boolean).join(' ');
}
