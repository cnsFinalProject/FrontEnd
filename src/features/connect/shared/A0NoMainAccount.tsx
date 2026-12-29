// 주계좌 없음 알림창 F2a a0, 피그마 1208 프론트 F2a 1258:23923 (12.10 f2a_alerts_final a0), F2a s1, F2b s1, F2c, F4f 가 같이 쓴다. 주인 진성민
// 머리 글 없음(12.10 「예외」 라벨 지움), 캐릭터 없음.

import type { ComponentProps } from 'react';

import { Sheet } from '@/ui/Sheet';

type Actions = {
  onClose: () => void;
  onRegister: () => void;
  /** 주계좌가 있어야 하는 까닭. 약속을 이미 맺은 F4f 는 「보낼 수 있어요」 */
  why?: string;
};

/** a0 글과 버튼 (F-CTR-03): Me.primaryAccount 가 null 이거나 계약 생성이 ONBOARDING_INCOMPLETE. 창 하나로 이어 쓰는 화면(F2b)은 이것만 쓴다 */
export function noMainAccountSheet({ onClose, onRegister, why = '주계좌가 있어야 약속을 맺을 수 있어요.' }: Actions): Omit<ComponentProps<typeof Sheet>, 'visible'> {
  return {
    tone: 'warn',
    tag: null,
    title: '주계좌를 먼저 등록해 주세요',
    body: `돈은 주계좌로만 주고받아요. ${why}`,
    primary: { label: '주계좌 등록하기', onPress: onRegister },
    secondary: { label: '닫기', onPress: onClose },
    onClose,
  };
}

export function A0NoMainAccount({ visible, ...actions }: Actions & { visible: boolean }) {
  return <Sheet visible={visible} {...noMainAccountSheet(actions)} />;
}
