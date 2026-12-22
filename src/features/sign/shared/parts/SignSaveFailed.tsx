// 서명 저장 실패 알림창, 주인 진성민. 근거: team-hub 업무 「[앱] F4c, F4h 서명 저장 실패 알림창 추가」(이우진 12.22, API v0.6.51).
// F3a a7(「지금 합의를 마치지 못했어요」)과 같은 모양: 제목 「지금 서명을 마치지 못했어요」, 버튼 「다시 시도」 / 「닫기」.
// API-CTR-22 가 503 이거나, 응답을 못 받아(또는 409 REQUEST_IN_PROGRESS) 다시 읽은 상세에 내 서명이 없을 때 띄운다(signSubmit.ts).
// 「다시 시도」는 같은 서명 그림, 지문, 확인, 인증 ID 를 다시 보낸다(값은 화면이 열려 있는 동안 메모리에만). F4c, F4h 가 같이 쓴다.

import { Sheet } from '@/ui/Sheet';

export function SignSaveFailed({ visible, busy, onRetry, onClose }: { visible: boolean; busy: boolean; onRetry: () => void; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="지금 서명을 마치지 못했어요"
      body="서명이 아직 저장되지 않았어요. 잠시 후 다시 눌러 주세요."
      primary={{ label: '다시 시도', onPress: onRetry, busy }}
      secondary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
