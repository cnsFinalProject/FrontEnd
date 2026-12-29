// 휴대폰 브라우저에서 포트원 창을 쓰는지(처음 차용증 ReadAndSign, 진성민과 같은 판단). 인증 앱을 다녀오면 화면이 새로 열려 서명할 수 없다. 주인 탁유진(18번, 27번)

import { Platform } from 'react-native';

import { PORTONE_READY } from '@/lib/portone';

export function isMobileWebPortOne(): boolean {
  if (Platform.OS !== 'web' || !PORTONE_READY || typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent ?? '');
}
