// 서명 · 주인: 진성민 · F4a, F4b, F4c, F4e, F4h, F4m, F4n (1208에 F4d 없음, F4o 송금 기록은 fund)
// F4h s6 상대 서명 기다림(빌린 사람, 피그마 1208): 「홈에서 기다리기」 → /(tabs)/home, 「약속 취소」 → 알림창 a2,
//   상대가 서명하면 「도윤님이 서명했어요」 띠 + 버튼 「바로 보기」 뒤 자동 → /contract/[id]/fund (F4i s1)

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';

export default function SignScreen() {
  return <ScreenPlaceholder title="F4a 서명 전 안전 확인" owner="진성민" />;
}
