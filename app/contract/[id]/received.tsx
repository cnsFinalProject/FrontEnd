// 갚은 돈이 들어옴 · 주인: 탁유진 · F5b, F6e (빌려준 사람)
// F5b 「1회차 10만원 들어왔어요」, F6e 「2-1회차 7만원 다 받았어요」(피그마 1208). 들어오는 값: id
// 「영수증 보기 ›」 → /contract/[id]/receipt/[no] (F5a s3), 「약속 보기」 → /contract/[id] (F5a s1), 「홈으로」 → /(tabs)/home

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';

export default function ReceivedScreen() {
  return <ScreenPlaceholder title="F5b, F6e 갚은 돈이 들어옴" owner="탁유진" />;
}
