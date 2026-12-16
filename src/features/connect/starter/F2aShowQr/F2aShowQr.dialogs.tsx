// F2a 알림창 a1~a4, 피그마 1208 프론트 F2a 1258:23923 (12.10 f2a_alerts_final), 빌려주는 사람, 주인 진성민
// a1, a2 는 머리 글 없음, a3, a4 는 머리 「확인」. 캐릭터 없음. 주 버튼은 피그마대로 모두 올리브(빨강 위험 버튼 아님).

import { Sheet } from '@/ui/Sheet';

type DialogProps = { visible: boolean; onClose: () => void };

/** a1 3분이 지남(CONNECT_EXPIRED, QR 갱신 JOIN_EXPIRED). 닫으면 방식 고르기(s1) */
export function A1QrExpired({ visible, onClose, onNewQr, onSwitch, busy }: DialogProps & { onNewQr: () => void; onSwitch: () => void; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      tag={null}
      title="3분이 지났어요"
      body="QR은 3분 안에 찍어야 해요. 새로 만들어 주세요."
      primary={{ label: '새 QR 만들기', onPress: onNewQr, busy }}
      secondary={{ label: '비대면 계약으로 바꾸기', onPress: onSwitch }}
      onClose={onClose}
    />
  );
}

/**
 * a2 상대가 끝냄. CONNECT_REJECTED = 피그마 글 그대로, CONNECT_CANCELLED(상대가 연결 끊기) = 같은 양식에 본문만 「하린님이 연결을 끊었어요.」
 * (피그마에 없는 경우, 점검 9절)
 */
export function A2PeerRejected({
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

/** a3 s4 「아니에요」 확인 → 연결 거절(API-CTR-09) */
export function A3NotPeer({ visible, onClose, onReject, peerCall, busy }: DialogProps & { onReject: () => void; peerCall: string; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      tone="confirm"
      title={`${peerCall}님이 아닌가요?`}
      body="연결이 끊기고, 그 사실이 기록으로 남아요."
      primary={{ label: '아니에요', onPress: onReject, busy }}
      secondary={{ label: '다시 볼게요', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a4 s3 「연결 끊기」 확인 → 연결 끊기(API-CTR-10) */
export function A4Disconnect({ visible, onClose, onDisconnect, busy }: DialogProps & { onDisconnect: () => void; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      tone="confirm"
      title="연결을 끊을까요?"
      body="끊으면 처음부터 다시 연결해요."
      primary={{ label: '연결 끊기', onPress: onDisconnect, busy }}
      secondary={{ label: '계속 기다리기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
