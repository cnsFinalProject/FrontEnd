// 끝난 약속 화면에서 가는 곳, 주인 탁유진(13번). 두 번 눌러 두 번 열리지 않게 useNavigateOnce 로 감싼다.
// 주소에는 약속 번호, 회차 이름, 연 화면(from)만 넣는다(이름, 금액, 문서 번호는 넣지 않음).

import { router } from 'expo-router';
import { useMemo } from 'react';

import { useNavigateOnce } from '@/lib/useNavigateOnce';

import { goHome } from '../../../contract/shared/hooks/useDetailLinks';
import type { ReceiptFrom } from '../../../repay/shared/F6fReceipt';

/**
 * 끝난 약속 목록 F9d. 스택에 있으면 그리로 돌아가고(사이 화면은 닫힘), 없으면 연다.
 * 내 정보 탭을 연 적이 없으면 F9d 아래에 내 정보(F10a)를 깐다(withAnchor, app/(tabs)/me/_layout.tsx 의 anchor 와 짝, PR #83 리뷰)
 */
export function goClosedList(): void {
  router.dismissTo('/(tabs)/me/closed', { withAnchor: true });
}

/** F9c, F9e 앱바 뒤로. 돌아갈 화면이 없으면(알림이나 주소로 바로 들어옴) 홈으로. 불러오는 중의 빈 틀도 같다(ClosedFallback onBack) */
export function goBackOrHome(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/(tabs)/home');
}

export function useClosedLinks(contractId: number) {
  const go = useNavigateOnce();
  return useMemo(() => {
    const id = String(contractId);
    return {
      back: goBackOrHome,
      /** 회차 영수증(F5a s2~s4, F6f). from 으로 뒤로가 이 화면으로 온다(결정 8) */
      receipt: (label: string, from: ReceiptFrom) => go(() => router.push({ pathname: '/contract/[id]/receipt/[no]', params: { id, no: label, from } })),
      /** 끝난 약속 목록 F9d(F9c 「끝난 약속 보기」, F9e 「끝난 약속 목록」) */
      closedList: () => go(goClosedList),
      home: () => go(goHome),
    };
  }, [contractId, go]);
}
