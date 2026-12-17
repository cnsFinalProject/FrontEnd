// PIN 바꾸기, 주인 탁유진, F10g (자리만. 화면은 그 WBS 작업에서 만든다)

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { BackToMe } from '@/features/me/parts/BackToMe';

export default function PinScreen() {
  return (
    <ScreenPlaceholder title="F10g PIN 바꾸기" owner="탁유진">
      <BackToMe />
    </ScreenPlaceholder>
  );
}
