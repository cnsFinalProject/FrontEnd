// F10b 알림창 a1 주계좌를 바꿀까요?(피그마 12.10 F10b 1649:371), a2 계좌를 등록하지 못했어요(피그마 F10b a2 2194:624, 명세 v0.6.35 계좌 등록 단계), 주인 탁유진
// a2 는 12.18 진성민님이 피그마에 더한 프레임(글은 백엔드 요청 글과 같음). 모양은 F1c a2(은행 답이 늦어요)와 같은 알림창이다.

import { accountLine } from '@/domain/me';
import type { AccountView } from '@/types';
import { Sheet } from '@/ui/Sheet';

type Props = { visible: boolean; account: AccountView | undefined; first: boolean; busy: boolean; onClose: () => void; onChange: () => void };

/** a2 계좌 등록(API-TR-11) 실패. 「다시 하기」는 다시 등록, 닫으면 창만 닫고 s1 에 머문다 */
export function A2RegisterFailed({ visible, busy, onRetry, onClose }: { visible: boolean; busy: boolean; onRetry: () => void; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="계좌를 등록하지 못했어요"
      body="다시 시도해 주세요"
      primary={{ label: '다시 하기', onPress: onRetry, busy }}
      onClose={onClose}
    />
  );
}

/** a1 「바꾸기」 → 주계좌 바꾸기(API-USR-07) 뒤 F10a + 토스트, 「그대로 두기」 → 창 닫고 s2. first(쓰던 주계좌가 없음)면 바꾼다고 하지 않는다 */
export function A1ChangeAccount({ visible, account, first, busy, onClose, onChange }: Props) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title={first ? '이 계좌를 주계좌로 등록할까요?' : '주계좌를 바꿀까요?'}
      body={[account && accountLine(account), first ? null : '지금 주계좌는 더 쓰지 않아요.'].filter(Boolean).join('\n')}
      primary={{ label: first ? '등록하기' : '바꾸기', onPress: onChange, busy }}
      secondary={{ label: first ? '닫기' : '그대로 두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
