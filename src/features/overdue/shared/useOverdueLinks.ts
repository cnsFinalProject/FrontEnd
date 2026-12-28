// 연체 화면(F8b, F8d)에서 가는 곳, 주인 탁유진(12번). 두 번 눌러 같은 화면이 두 번 열리지 않게 useNavigateOnce 로 감싼다.
// 주소에는 약속 번호와 변경 종류만 넣는다(이름, 금액, 날짜, 사정은 넣지 않음). 목적지는 12-22 총괄 결정 8.

import { router } from 'expo-router';
import { useMemo } from 'react';

import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { ChangeType } from '@/types';

export function useOverdueLinks(contractId: number) {
  const go = useNavigateOnce();
  return useMemo(() => {
    const id = String(contractId);
    return {
      /** 앱바 뒤로. 알림이나 주소로 바로 들어와 돌아갈 화면이 없으면 홈으로 */
      back: () => {
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/home');
      },
      /** 홈으로(쌓인 화면을 홈까지 닫음) */
      home: () => go(() => router.dismissTo('/(tabs)/home')),
      /** 약속 상세(F5c, F5a). 상세에서 들어왔으면 그 상세로 돌아가고(같은 상세가 두 번 쌓이지 않게), 알림에서 왔으면 이 화면 자리에 연다 */
      detail: () => go(() => router.dismissTo({ pathname: '/contract/[id]', params: { id } })),
      /** 앱으로 갚기(F6g) */
      repay: () => go(() => router.push({ pathname: '/contract/[id]/repay', params: { id } })),
      /**
       * 일정 바꾸기 요청(7a). 나누기, 미루기는 종류를 주소 값으로 넘긴다(7a 화면이 아직 자리 화면이라 받는 쪽은 그 묶음에서 잇는다).
       * TODO(결정필요): 7a 가 type 주소 값을 받을지, 첫 화면에서 다시 고르게 할지(진성민 7a 묶음)
       */
      change: (type?: ChangeType) => go(() => router.push({ pathname: '/contract/[id]/change', params: type ? { id, type } : { id } })),
      /** 상환 일정 도우미(F5d). 이 약속이 체크된 채로, 연체 안내에서 왔다고 알린다(Miro AI1) */
      helper: () => go(() => router.push({ pathname: '/(tabs)/helper', params: { contractId: id, from: 'overdue' } })),
    };
  }, [contractId, go]);
}
