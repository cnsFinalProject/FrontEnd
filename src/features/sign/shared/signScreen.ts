// 서명 단계 화면들이 SignRoute 에서 같이 받는 값, 주인 진성민

import type { Contract } from '@/types';

export type SignScreenProps = {
  contractId: number;
  detail: Contract;
  /** 이 약속의 서명 단계 요청이 도는 중(앞서 연 화면에서 보낸 것 포함) */
  sending: boolean;
  /** 요청 뒤 상세를 다시 읽지 못함 */
  unread: boolean;
  /** 보는 도중 상대가 끝냄. 알림창은 SignRoute 가 이 화면 위에 띄우고, 여기서는 버튼을 잠그고 다른 알림창을 거둔다 */
  ended: boolean;
  reloading: boolean;
  onReload: () => void;
  onHome: () => void;
};
