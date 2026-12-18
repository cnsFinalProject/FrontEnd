// 주계좌 없음 알림창 F2a a0, 피그마 1208 프론트 F2a 1258:23923 (12.10 f2a_alerts_final a0), 연결 화면이 같이 쓴다. 주인 진성민
// 머리 글 없음(12.10 「예외」 라벨 지움), 캐릭터 없음.

import { Sheet } from '@/ui/Sheet';

type DialogProps = { visible: boolean; onClose: () => void };

/** a0 주계좌 없음 (F-CTR-03): Me.primaryAccount 가 null 이거나 계약 생성이 ONBOARDING_INCOMPLETE */
export function A0NoMainAccount({ visible, onClose, onRegister }: DialogProps & { onRegister: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      tag={null}
      title="주계좌를 먼저 등록해 주세요"
      body="돈은 주계좌로만 주고받아요. 주계좌가 있어야 약속을 맺을 수 있어요."
      primary={{ label: '주계좌 등록하기', onPress: onRegister }}
      secondary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
