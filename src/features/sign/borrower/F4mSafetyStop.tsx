// F4m 안전 확인 멈춤, 피그마 1208 프론트 F4m 1258:6290 (본문 1878:1453, 12.15), 빌리는 사람 화면, 주인 진성민
// 같은 주소(/contract/[id]/sign) 안 멈춤 상태다. F4h s1 의 1, 2번 질문 「네」로 멈춘 뒤(a1), 또는 그 협상을 다시 열었을 때.
// 피그마 본문은 상대 이름 말고 F4b 와 같아 같은 본문(SafetyStopBody)을 쓴다. 상대에게는 이유 없이 「협상이 끝났어요」만 보인다(F3d d1).

import type { HelpLine } from '@/types';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';

import { CONNECT_STEPS } from '../../connect/shared/connectSteps';
import { SafetyStopBody } from '../shared/parts/SafetyStopBody';

type Props = { peerCall: string; helpLines?: HelpLine[] | null; onHome: () => void; /** 앱바 뒤로: 홈, 알림함에서 열었으면 알림함 */ onBack: () => void };

export function F4mSafetyStop({ peerCall, helpLines, onHome, onBack }: Props) {
  return (
    <Page title="서명 전 안전 확인" progress={<StepProgress steps={CONNECT_STEPS} current={2} />} onBack={onBack}>
      <SafetyStopBody peerCall={peerCall} helpLines={helpLines} onHome={onHome} />
    </Page>
  );
}
