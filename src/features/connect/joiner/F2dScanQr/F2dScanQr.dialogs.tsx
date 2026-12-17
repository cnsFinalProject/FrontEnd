// F2d 알림창, 피그마 1208 프론트 F2d 1258:26431 (12.10 판, 알림창 a1~a4), 빌리는 사람, 주인 진성민
// 글과 머리는 F2d 피그마 그대로(F2 피그마 12.10 판 결정). 캐릭터 없음. 주 버튼은 피그마대로 올리브.

import { Sheet } from '@/ui/Sheet';

type DialogProps = { visible: boolean; onClose: () => void };

/**
 * a1 찍기가 JOIN_EXPIRED, JOIN_ALREADY_USED, SELF_SCAN. 「다시 찍기」(닫기와 같음)로 카메라를 다시 켠다.
 * 피그마 본문의 「도윤님 화면의」는 그림 예시 이름이라, 찍기 실패 응답에 상대 이름이 없어 「상대 화면의」로 쓴다
 */
export function A1QrUnusable({ visible, onClose }: DialogProps) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      tag={null}
      title="이 QR은 쓸 수 없어요"
      body="이미 썼거나 시간이 지난 QR이에요. 상대 화면의 새 QR을 찍어 주세요."
      primary={{ label: '다시 찍기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
