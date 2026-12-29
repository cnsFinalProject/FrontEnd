// F2d 알림창, 피그마 1208 프론트 F2d 1258:26431 (12.10 판, 알림창 a1~a4), 빌리는 사람, 주인 진성민
// 글과 머리는 F2d 피그마 그대로(F2 피그마 12.10 판 결정). 캐릭터 없음. 주 버튼은 피그마대로 올리브.

import { Sheet } from '@/ui/Sheet';

type DialogProps = { visible: boolean; onClose: () => void };

/**
 * a1 찍기가 JOIN_EXPIRED(옛 이름 JOIN_ALREADY_USED, SELF_SCAN 도). 「다시 찍기」(닫기와 같음)로 카메라를 다시 켠다.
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

/** a2 s2 「아니에요」 확인 → 연결 거절(API-CTR-09) → F2e. 알림은 가지 않고 열어 둔 화면만 바뀌어(F-CTR-06) 피그마 「…님께 알리고 연결을 끊어요」 대신 「보여요」 */
export function A2NotPeer({ visible, onClose, onReject, peerCall, busy }: DialogProps & { onReject: () => void; peerCall: string; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      tone="confirm"
      title={`${peerCall}님이 아닌가요?`}
      body={`연결을 끊으면 ${peerCall}님 화면에도 보여요. 끊은 사실은 기록으로 남아요.`}
      primary={{ label: '연결 끊기', onPress: onReject, busy }}
      secondary={{ label: '다시 볼게요', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/**
 * a3 상대가 끝냄. CONNECT_REJECTED = 피그마 글 그대로, CONNECT_CANCELLED(상대가 연결 끊기) = 같은 양식에 본문만 「도윤님이 연결을 끊었어요.」
 * (피그마에 없는 경우, F2a a2 와 같은 처리)
 */
export function A3PeerEnded({
  visible,
  onClose,
  peerCall,
  reason,
}: DialogProps & { peerCall: string; reason: 'CONNECT_REJECTED' | 'CONNECT_CANCELLED' }) {
  const body =
    reason === 'CONNECT_REJECTED'
      ? `${peerCall}님이 상대가 아니라고 했어요. 아는 사람인지 다시 확인해 주세요.`
      : `${peerCall}님이 연결을 끊었어요.`;
  return (
    <Sheet visible={visible} tone="warn" tag={null} title="연결이 끊겼어요" body={body} primary={{ label: '홈으로', onPress: onClose }} onClose={onClose} />
  );
}

/** a4 「연결 끊기」 확인 → 연결 끊기(API-CTR-10) → F2e. 피그마는 s3 에서 열고, 앱은 s2, s3 의 뒤로 가기도 이 창을 연다(사용자 12.17 결정 2) */
export function A4Disconnect({ visible, onClose, onDisconnect, busy }: DialogProps & { onDisconnect: () => void; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      tone="confirm"
      tag="되돌리기"
      title="연결을 끊을까요?"
      body="끊으면 처음부터 다시 연결해요."
      primary={{ label: '끊기', onPress: onDisconnect, busy }}
      secondary={{ label: '계속 기다리기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
