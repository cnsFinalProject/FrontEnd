// F4c 알림창, 피그마 「1208 프론트」 F4c a1 1258:31159, a2 1258:31329, a3 1258:31543(12.08 글), 빌려주는 사람, 주인 진성민. 캐릭터 없음.
// 서명 전 a2(약속 취소)는 F4a 와 같은 F4aSafetyCheck.dialogs 의 A2CancelContract 를 쓰고, 내 서명 뒤(s3)는 피그마 a2 글(A2QuitAfterSign).
// 「지금 서명을 마치지 못했어요」는 피그마에 없고 team-hub 업무(이우진 12.22 「[앱] F4c, F4h 서명 저장 실패 알림창 추가」)의 F3a a7 모양이다.
// F4h(4.4.6)는 같은 부품을 shared/parts/SignSaveFailed.tsx 에서 가져다 쓴다.

import { Sheet } from '@/ui/Sheet';

type Props = {
  visible: boolean;
  busy: boolean;
  /** 합의한 제안의 차수. 모르면 「합의안이 풀리고」 */
  round: number | undefined;
  peerCall: string;
  onReopen: () => void;
  onClose: () => void;
};

/** a3 합의를 풀고 다시 협상해요 → API-CTR-21 */
export function A3Renegotiate({ visible, busy, round, peerCall, onReopen, onClose }: Props) {
  const agreed = round ? `${round}차 합의안이` : '합의안이';
  return (
    <Sheet
      visible={visible}
      title="합의를 풀고 다시 협상해요"
      body={`${agreed} 풀리고, 고친 조건을 ${peerCall}님께 다시 보내요. 서명은 새로 합의한 뒤에 해요.`}
      primary={{ label: '고쳐서 다시 보내기', onPress: onReopen, busy }}
      secondary={{ label: '그대로 두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/**
 * a1 본인 확인이 안 됐어요(포트원 인증 실패, 취소, 서버 IDENTITY_MISMATCH). 「다시 인증하기」는 알림창만 닫고 s5 로 돌아간다.
 * 닫히는 알림창(Modal) 위에 곧바로 인증 창(Modal)을 열면 iOS 가 새 창을 보이지 않아 화면이 잠길 수 있어서다(F1b a2 와 같은 방식, 독립 점검).
 * 사용자는 s5 「본인 확인하기」로 새 인증을 연다
 */
export function A1IdentityFailed({ visible, onRetry, onClose }: { visible: boolean; onRetry: () => void; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="본인 확인이 안 됐어요"
      body="서명은 저장되지 않았어요. 포트원 인증을 다시 해 주세요."
      primary={{ label: '다시 인증하기', onPress: onRetry }}
      onClose={onClose}
    />
  );
}

/** a2 내 서명 뒤(s3) 약속을 그만둘까요 → API-CTR-19 QUIT. 상대가 서명하기 전에만(둘째 서명 전) */
export function A2QuitAfterSign({ visible, busy, peerCall, onQuit, onClose }: { visible: boolean; busy: boolean; peerCall: string; onQuit: () => void; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      title="약속을 그만둘까요?"
      body={`${peerCall}님이 아직 서명 전이라 그만둘 수 있어요. 내 서명도 효력이 없어져요.`}
      primary={{ label: '약속 그만두기', onPress: onQuit, busy }}
      secondary={{ label: '계속 기다리기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
