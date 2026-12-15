// 예외 상태 스위치 · 주인: 진성민
// 개발 모드에서만 화면 오른쪽 아래 버튼(src/dev/DevStatePanel)으로 켜고 끈다.
// 목업(src/api/mock)이 이 값을 읽어 예외 응답을 흉내 낸다. 실제 API 모드에서는 쓰지 않는다.
// 시안의 「예외 보기」 버튼은 앱에 넣지 않고 이 스위치로 대신한다.
// 「아직 읽는 목업 없음」 스위치는 다른 PR(변경)이나 다른 담당 화면(카카오 로그인, 송금과 갚기, 도우미)이 쓸 자리라 지우지 않는다.

import { create } from 'zustand';

export type DevFlags = {
  // ─── 공통 ───
  /** 네트워크 오류: 모든 목업 호출이 NETWORK_ERROR 로 실패 */
  networkError: boolean;
  /** 약속 없음: 목록 응답이 빈 배열 (F1e 홈, 약속 없음) */
  emptyList: boolean;

  // ─── 상환 중 약속 (src/api/contract.ts) ───
  /** 연체: 2-2회차가 어제 기한인 OVERDUE 회차가 되고 빌린 사람은 갚을 수 있음(payable). 계약은 REPAYING 그대로 */
  overdue: boolean;
  /** 변경 요청 답 기다림: pendingChange 에 2-2회차 미루기 요청(PENDING) */
  changePending: boolean;
  /**
   * 거절됨: 이하린이 보낸 2-2회차 미루기 요청이 거절됨(7c). 열린 요청이 없어 pendingChange 는 null 이고,
   * 거절돼도 요청 1번을 쓴 것이라 changeLimits.requestsInCurrent = 1. 거절 이유가 담긴 요청(REJECTED)은
   * API-CTR-33 변경 이력에서 오므로 fixtures 의 rejectedRequest 는 변경 PR 에서 연결한다.
   * 「변경 요청 답 기다림」이 켜져 있으면 그쪽이 먼저다
   */
  rejected: boolean;
  /** 변경 3번 다 씀: changeLimits.changesUsed = changesMax */
  changeQuotaUsedUp: boolean;

  // ─── 아직 읽는 목업 없음 (다른 PR, 다른 담당 화면이 쓸 자리) ───
  /**
   * 만료됨: 보낸 변경 요청이 24시간 답이 없어 EXPIRED. 그 변경은 끝나(ENDED) pendingChange 는 null 이라 상세는 그대로다.
   * 만료된 요청은 fixtures 의 expiredRequest(API-CTR-33 변경 이력용)이고 변경 PR 에서 연결한다
   */
  expired: boolean;
  /** 도우미 꺼짐: F5d 상환 일정 도우미를 쓸 수 없음. 도우미 목업을 만들 때 읽는다 */
  helperOff: boolean;
  /** 잔액 부족: 대여 송금(F4f), 갚기(F6a)에서 INSUFFICIENT_BALANCE. 송금, 갚기 목업을 만들 때 읽는다 */
  insufficientBalance: boolean;
  /**
   * 카카오 미연동 로그인(a1): 연동 안 된 카카오 계정으로 로그인하면 KAKAO_NOT_LINKED(404) 로 실패
   * → F1a 알림창 a1 「아직 연결 안 됐어요」. 카카오로 가입하는 경로는 없다(12.09 팀 확정). auth 목업(탁유진)을 만들 때 읽는다
   */
  kakaoNotLinked: boolean;
  /**
   * 주계좌 없음: 주계좌를 등록하지 않은 사람 → F2a 알림창 a0 「주계좌 등록하기」.
   * 지금 목업에서 읽는 곳은 없다. 연결(F2a) 목업을 만들 때 읽는다
   */
  noMainAccount: boolean;
};

export type DevFlag = keyof DevFlags;

/** 패널에 보이는 순서와 이름. 읽는 목업이 아직 없는 스위치는 끝에 「(목업 없음)」을 붙이고, 목업을 연결하는 PR 에서 뗀다 */
export const DEV_FLAG_LABELS: Record<DevFlag, string> = {
  networkError: '네트워크 오류',
  emptyList: '약속 없음(빈 목록)',
  overdue: '연체',
  changePending: '변경 요청 답 기다림',
  rejected: '거절됨(변경 요청, 7c)',
  changeQuotaUsedUp: '변경 3번 다 씀',
  expired: '만료됨(변경 요청) (목업 없음)',
  helperOff: '도우미 꺼짐 (목업 없음)',
  insufficientBalance: '잔액 부족 (목업 없음)',
  kakaoNotLinked: '카카오 미연동 로그인(a1) (목업 없음)',
  noMainAccount: '주계좌 없음(F2a a0) (목업 없음)',
};

const initialFlags: DevFlags = {
  networkError: false,
  emptyList: false,
  overdue: false,
  changePending: false,
  rejected: false,
  changeQuotaUsedUp: false,
  expired: false,
  helperOff: false,
  insufficientBalance: false,
  kakaoNotLinked: false,
  noMainAccount: false,
};

type DevState = DevFlags & {
  toggle: (flag: DevFlag) => void;
  reset: () => void;
};

export const useDevState = create<DevState>()((set) => ({
  ...initialFlags,
  toggle: (flag) => set((state) => ({ [flag]: !state[flag] })),
  reset: () => set(initialFlags),
}));

/** 훅 밖(목업 함수 등)에서 지금 스위치 값을 읽는다 */
export function getDevFlags(): DevFlags {
  const { toggle: _toggle, reset: _reset, ...flags } = useDevState.getState();
  return flags;
}
