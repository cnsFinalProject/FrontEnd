// F8b b2 연체가 풀렸어요, 피그마 12.20 F8b 2342:676, 주인 탁유진(12번)
// 그 사이 밀린 회차를 다 갚아 서버 회차에 OVERDUE 가 없을 때(어느 구역에서든). 머리 말풍선 「도윤님과의 약속 / 2회차를 갚아서⏎연체가 풀렸어요」(만세 수달),
// 판 「남은 돈」: 약속 카드(「30만원 중 20만원 갚았어요」) + 「다음은 3회차」. 갚기 F6a s4 와 같은 부품. 아래 고정 「약속 상세로」.

import { View } from 'react-native';

import type { DetailCardView } from '@/domain/contractDetail';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';

import { PeerHeader } from '../../../contract/shared/parts/PeerHeader';
import { NextTurnTile } from '../../../repay/borrower/F6aRepay/parts/NextTurnTile';
import { styles } from '../../shared/overdue.styles';

/** 만세 수달을 칸 150x140 에, 그림 폭 155 로(갚기 F6a s4 와 같음, 2342:729) */
const HANDS_UP_CROP = { width: 150, height: 140, imageWidth: 155 } as const;

type Props = {
  title: string;
  bubble: { lead: string; title: string };
  card: DetailCardView;
  barNotes: Readonly<Record<string, string>>;
  next: { title: string; date: string; amount: string } | null;
  peerName: string | null;
  onDetail: () => void;
  onBack: () => void;
};

export function B2Cleared({ title, bubble, card, barNotes, next, peerName, onDetail, onBack }: Props) {
  return (
    <Page title={title} onBack={onBack} footer={<Button label="약속 상세로" onPress={onDetail} />}>
      <View style={styles.content}>
        <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="handsUp" otterSide="right" otterCrop={HANDS_UP_CROP} />
        <StepCard header={{ title: '남은 돈' }}>
          <PeerHeader role="borrower" peerName={peerName} card={card} barNotes={barNotes} />
          {next ? <NextTurnTile next={next} /> : null}
        </StepCard>
      </View>
    </Page>
  );
}
