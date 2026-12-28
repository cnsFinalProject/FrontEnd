// 가입을 멈춘 뒤 이동(F1c 주계좌 등록, F1d PIN 설정이 같이 씀), 주인 탁유진
// 갈 곳 고르기는 expiredSignup.ts(테스트 있음), 이 파일은 토스트와 이동만 한다.

import { router } from 'expo-router';

import { getMe } from '@/api/user';
import { FINISH_SUPERSEDED_TOAST, PENDING_EXPIRED_TOAST, SIGNUP_LOST_TOAST } from '@/domain/signup';
import { toast } from '@/ui/toast';

import { leaveExpiredSignup, placeOfCurrentSession, type SignupExit } from './expiredSignup';

/** home, account 는 다른 계정 세션이 갈 곳(토스트 「다른 계정으로 로그인해서 가입을 멈췄어요」). login 은 넘겨받은 이동 */
function goTo(place: SignupExit, toLogin: () => void) {
  if (place === 'login') {
    toLogin();
    return;
  }
  toast(FINISH_SUPERSEDED_TOAST);
  router.replace(place === 'account' ? '/(auth)/account' : '/(tabs)/home');
}

/** 가입 전용 토큰이 끝남(401). 로그인하면 남은 단계부터 이어간다(F1c 후보 읽기, 계좌 등록) */
export function leaveLost(): void {
  toast(SIGNUP_LOST_TOAST);
  router.replace('/(auth)/login-id');
}

/**
 * 가입 대기 기한 지남(SIGNUP_EXPIRED). sessionAt 은 그 요청을 보낸(화면을 연) 세션의 차례 번호.
 * 그 세션이면 가입 전용 토큰을 지우고 F1a, 그사이 다른 계정으로 로그인했으면 그 계정이 갈 곳(가입 대기면 F1c, 아니면 홈)
 */
export function leaveExpired(sessionAt: number): void {
  void leaveExpiredSignup(sessionAt, getMe).then((place) =>
    goTo(place, () => {
      toast(PENDING_EXPIRED_TOAST);
      router.dismissTo('/(auth)/login');
    }),
  );
}

/**
 * 보낸 뒤 세션이 바뀜(다른 계정 로그인, 로그아웃): 이전 가입의 결과로 새 세션의 화면을 옮기지 않고 지금 세션이 갈 곳으로.
 * 세션이 없으면(로그아웃) 로그인해서 이어 가게 아이디 로그인으로(PR #37 코드레빗). 이동을 부르면 끝난다.
 * still 이 거짓이면(내 정보를 읽는 사이 화면이 사라짐) 늦게 옮기지 않는다. 주지 않으면 늘 옮긴다
 */
export function leaveForCurrentSession(still: () => boolean = () => true): Promise<void> {
  return placeOfCurrentSession(getMe).then((place) => {
    if (still()) goTo(place, leaveLost);
  });
}
