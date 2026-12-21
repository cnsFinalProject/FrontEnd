// 약속 상세에서 가는 곳, 주인 탁유진. 두 번 눌러 같은 화면이 두 번 열리지 않게 useNavigateOnce 로 감싼다.
// 주소에는 약속 번호와 회차 이름(「2-1」)만 넣는다(이름, 금액, 거래번호는 넣지 않음).

import { router } from 'expo-router';
import { useMemo } from 'react';

import { useNavigateOnce } from '@/lib/useNavigateOnce';

export function useDetailLinks(contractId: number) {
  const go = useNavigateOnce();
  return useMemo(() => {
    const id = String(contractId);
    return {
      /**
       * 앱바 뒤로. 알림이나 주소로 바로 들어와 돌아갈 화면이 없으면 홈으로(뒤로 버튼이 늘 보이게 Page 에 직접 넘긴다.
       * Page 기본값 router.canGoBack 은 처음 그릴 때 늦게 맞아 버튼이 빠질 때가 있음, F1gLoginWithId 와 같은 방법)
       */
      back: () => {
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/home');
      },
      /** 회차 영수증(F5a s2~s4, F6f) */
      receipt: (label: string) => go(() => router.push({ pathname: '/contract/[id]/receipt/[no]', params: { id, no: label } })),
      /** 차용증 보기(F4n, 갚는 중 새 차용증이면 7n) */
      document: () => go(() => router.push({ pathname: '/contract/[id]/sign/document', params: { id } })),
      /** 일정 바꾸기(빌려준 사람 7f, 빌린 사람 7a). 보낸 요청 보기(7p s4)도 같은 주소 */
      change: () => go(() => router.push({ pathname: '/contract/[id]/change', params: { id } })),
      /** 받은 변경 요청에 답하기(7b, 7h) */
      review: () => go(() => router.push({ pathname: '/contract/[id]/change/review', params: { id } })),
      /** 앱으로 갚기(F6a, F6g) */
      repay: () => go(() => router.push({ pathname: '/contract/[id]/repay', params: { id } })),
      /** 상환 일정 도우미(F5d). 도우미 탭에 약속 번호를 넘긴다. 도우미는 저절로 보내지 않는다 */
      helper: () => go(() => router.push({ pathname: '/(tabs)/helper', params: { contractId: id } })),
      /** 상환 알림 설정(F10h) */
      notifications: () => go(() => router.push('/(tabs)/me/notifications')),
    };
  }, [contractId, go]);
}
