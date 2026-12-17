// F10b 알림창 a1 주계좌를 바꿀까요?, 피그마 12.10 F10b 1649:371, 주인 탁유진
// a2 「계좌를 등록하지 못했어요」(12.15 계좌 등록 단계)는 12-16 결정으로 만들지 않는다.

import { accountLine } from '@/domain/me';
import type { AccountView } from '@/types';
import { Sheet } from '@/ui/Sheet';

type Props = { visible: boolean; account: AccountView | undefined; busy: boolean; onClose: () => void; onChange: () => void };

/** a1 「바꾸기」 → 주계좌 바꾸기(API-USR-07) 뒤 F10a + 토스트, 「그대로 두기」 → 창 닫고 s2 */
export function A1ChangeAccount({ visible, account, busy, onClose, onChange }: Props) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="주계좌를 바꿀까요?"
      body={`${account ? `${accountLine(account)}\n` : ''}지금 주계좌는 더 쓰지 않아요.`}
      primary={{ label: '바꾸기', onPress: onChange, busy }}
      secondary={{ label: '그대로 두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
