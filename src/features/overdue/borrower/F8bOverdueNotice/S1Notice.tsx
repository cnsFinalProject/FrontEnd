// F8b s1 연체 알림, 피그마 12.20 F8b 2342:55(1 / 4), b3 띠 2342:633, 주인 탁유진(12번)
// 머리 말풍선(걱정 수달) → 판 「연체 알림」: 알림 조각(오전 9시 연체 알림) → (갚기 확인 중이면 노란 띠) → 갚을 약속 카드 → 「밀린 돈」.
// 아래 고정 「방법 고르기」 → s2(갚기 확인 중에도 켜짐, 피그마 b3 메모).

import { View } from 'react-native';

import type { DetailCardView, StateTileView } from '@/domain/contractDetail';
import type { OverdueView } from '@/domain/overdue';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { PeerHeader } from '../../../contract/shared/parts/PeerHeader';
import { StateTile } from '../../../contract/shared/parts/StateTile';
import { NoticeChip } from '../../shared/parts/NoticeChip';
import { styles } from '../../shared/overdue.styles';
import { OweTile } from './parts/OweTile';

type Props = {
  title: string;
  stepCount: number;
  bubble: { lead: string; title: string };
  chip: { time: string; text: string };
  band: StateTileView | null;
  card: DetailCardView;
  barNotes: Readonly<Record<string, string>>;
  peerName: string | null;
  view: OverdueView;
  onNext: () => void;
  onBack: () => void;
};

export function S1Notice({ title, stepCount, bubble, chip, band, card, barNotes, peerName, view, onNext, onBack }: Props) {
  return (
    <Page title={title} onBack={onBack} footer={<Button label="방법 고르기" onPress={onNext} />}>
      <View style={styles.content}>
        <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="scratchSweat" otterSide="right" />
        <StepCard header={{ index: 1, total: stepCount, title: '연체 알림' }}>
          <NoticeChip time={chip.time} text={chip.text} />
          {band ? <StateTile view={band} /> : null}
          <PeerHeader role="borrower" peerName={peerName} card={card} barNotes={barNotes} />
          <OweTile view={view} />
        </StepCard>
      </View>
    </Page>
  );
}
