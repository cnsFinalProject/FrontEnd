// 서명 단계 알림창, F4a, F4c, F4e, F4h 가 같이 씀, 주인 진성민. 캐릭터 없음.
// 피그마 「1208 프론트」 F4a a1 1258:30574, a2 1258:30688, F4c a1 1258:31159, a2 1258:31329, a3 1258:31543(12.08 글), F4h a1~a4(1258:4892 둘레), F4e a1 1258:31741.
// 약속 취소(CancelContract)는 화면마다 피그마 글이 달라 글(CancelCopy)을 화면이 넘긴다.
// 「지금 서명을 마치지 못했어요」는 SignSaveFailed.tsx, 보는 도중 상대가 끝냈을 때는 PeerEnded.tsx.

import { Sheet } from '@/ui/Sheet';

type DialogProps = { visible: boolean; onClose: () => void; busy: boolean };

/** F4a a1, F4h a1 이 답이면 서명을 멈춰요 → API-CTR-20(협상이 끝난다) */
export function StopSigning({ visible, onClose, onStop, busy, body }: DialogProps & { onStop: () => void; body: string }) {
  return (
    <Sheet
      visible={visible}
      title="이 답이면 서명을 멈춰요"
      body={body}
      primary={{ label: '멈추기', onPress: onStop, busy }}
      secondary={{ label: '답 다시 고르기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** 약속 취소 알림창의 글 */
export type CancelCopy = { title: string; body: string; confirm: string; keep: string };

/** 내 서명 뒤 약속 취소의 글. F4e a1(1258:31741)과 F4h a2(s6)가 같다. 대면 F4c a2 는 글이 달라 F4cSigned.tsx 에 있다 */
export const cancelAfterSignCopy = (peerCall: string): CancelCopy => ({
  title: '약속을 취소할까요?',
  body: `${peerCall}님이 서명하기 전이라 취소할 수 있어요.\n협상이 끝나고 먼저 한 서명은 효력이 없어요.\n차용증은 만들어지지 않아요.`,
  confirm: '약속 취소하기',
  keep: '계속 기다리기',
});

/** 약속 취소(F4a a2, F4c a2, F4e a1, F4h a2) → API-CTR-19 QUIT. 둘째 서명 전에만 */
export function CancelContract({ visible, onClose, onCancel, busy, copy }: DialogProps & { onCancel: () => void; copy: CancelCopy }) {
  return (
    <Sheet
      visible={visible}
      title={copy.title}
      body={copy.body}
      primary={{ label: copy.confirm, onPress: onCancel, busy }}
      secondary={{ label: copy.keep, onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** 역제안을 다 쓴 합의는 풀어도 고친 조건을 보낼 수 없어 막는다(src/api/MISSING.md 「다시 협상 요청과 결과」) */
export const REOPEN_BLOCKED = '역제안을 5번 다 써서 다시 협상할 수 없어요';
/** 안전 확인에서 「잘 모르겠어요」를 골랐는데 다시 협상할 수 없을 때. 「서명하기」를 켜려고 「네」로 바꾸지 않게 바로 아래 「약속 취소」를 알린다 */
export const UNSURE_REOPEN_BLOCKED = `${REOPEN_BLOCKED}. 갚을 자신이 없으면 서명하지 말고 약속을 취소해 주세요`;

/** F4c a3, F4h a4 합의를 풀고 다시 협상해요 → API-CTR-21. round = 합의한 제안의 차수. 모르면 「합의안이 풀리고」 */
export function Renegotiate({ visible, busy, round, peerCall, onReopen, onClose }: DialogProps & { round: number | undefined; peerCall: string; onReopen: () => void }) {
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
 * F4c a1, F4h a3 본인 확인이 안 됐어요(포트원 인증 실패, 취소, 서버 IDENTITY_MISMATCH). 「다시 인증하기」는 알림창만 닫고 본인 확인 구역으로 돌아간다.
 * 닫히는 알림창(Modal) 위에 곧바로 인증 창(Modal)을 열면 iOS 가 새 창을 보이지 않아 화면이 잠길 수 있어서다(F1b a2 와 같은 방식, 독립 점검).
 * 사용자는 「본인 확인하기」로 새 인증을 연다
 */
export function IdentityFailed({ visible, onRetry, onClose }: { visible: boolean; onRetry: () => void; onClose: () => void }) {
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
