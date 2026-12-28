// 약속 상세에서 가는 곳, 주인 탁유진. 두 번 눌러 같은 화면이 두 번 열리지 않게 useNavigateOnce 로 감싼다.
// 주소에는 약속 번호와 회차 이름(「2-1」)만 넣는다(이름, 금액, 거래번호는 넣지 않음).

import { router } from 'expo-router';
import { useMemo } from 'react';

import { useNavigateOnce } from '@/lib/useNavigateOnce';

/** 홈으로. 스택의 홈까지 돌아가고(사이 화면은 닫힘), 없으면 홈을 연다(F1i goHome 과 같다) */
export function goHome(): void {
  router.dismissTo('/(tabs)/home');
}

/**
 * 끝난 약속(F9e, /contract/[id]/done)으로. 홈까지 돌아간 뒤 연다(뒤로 → 홈).
 * 약속 상세 위에 열면 뒤로 간 상세가 완납 약속을 다시 끝난 약속으로 보내 맴돌아서다(ContractDetailRoute). 11번 F6b s4, s5, a10
 */
export function goDone(contractId: number): void {
  router.dismissTo('/(tabs)/home');
  router.push({ pathname: '/contract/[id]/done', params: { id: String(contractId) } });
}

/**
 * 완납 F9c(/contract/[id]/done?view=paid). 홈까지 돌아간 뒤 연다(goDone 과 같은 까닭, 뒤로 → 홈).
 * 들어옴(F5b, F6e)과 갚기 완료(F6a, F6g s4)에서 나눈 약속이 완납되면 연다(13번 결정 2)
 */
export function goPaidOff(contractId: number): void {
  router.dismissTo('/(tabs)/home');
  router.push({ pathname: '/contract/[id]/done', params: { id: String(contractId), view: 'paid' } });
}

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
      /** 받은 변경 요청에 답하기(7b, 7h, 묶음이면 7m). 상세를 보는 사이 끝난 묶음 요청이면 7m 이 끝났다고 알리게 요청 번호를 넘긴다(F-CTR-27). 묶음이 아니면 7b 가 나올 때까지 상세로 돌아온다 */
      review: (requestId: number) => go(() => router.push({ pathname: '/contract/[id]/change/review', params: { id, requestId: String(requestId) } })),
      /** 연체 화면: 빌린 사람 F8b, 빌려준 사람 F8d. 상태 타일의 「어떻게 할까요? ›」, 「보기 ›」 */
      overdue: () => go(() => router.push({ pathname: '/contract/[id]/overdue', params: { id } })),
      /** 앱으로 갚기(F6a, F6g) */
      repay: () => go(() => router.push({ pathname: '/contract/[id]/repay', params: { id } })),
      /** 상환 일정 도우미(F5d). 도우미 탭에 약속 번호를 넘긴다. 도우미는 저절로 보내지 않는다 */
      helper: () => go(() => router.push({ pathname: '/(tabs)/helper', params: { contractId: id } })),
      /** 상환 알림 설정(F10h). 뒤로 가면 이 약속 상세로 돌아오게 약속 번호를 넘기고, 내 정보 탭에 이 화면만 남지 않게 아래에 내 정보(F10a)를 깐다(PR #83 리뷰) */
      notifications: () => go(() => router.push({ pathname: '/(tabs)/me/notifications', params: { contractId: id } }, { withAnchor: true })),
      /** 홈으로(F6b s4 「홈으로」, s4 와 s5 뒤로) */
      home: () => go(goHome),
      /** 끝난 약속 F9e(F6b s4 링크, s5 「끝난 약속 보기」) */
      done: () => go(() => goDone(contractId)),
      /** 완납 F9c(F5b, F6e, F6a s4 「완납 확인서 보기」) */
      paidOff: () => go(() => goPaidOff(contractId)),
    };
  }, [contractId, go]);
}
