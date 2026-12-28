// F8b s4 알린 내용, 피그마 12.20 F8b 2342:331(4 / 4), 주인 탁유진(12번)
// 머리 말풍선 「2회차 갚을 날 / 도윤님 화면에도⏎보여요」(12-27 팀 결정. 피그마는 「도윤님께⏎알렸어요」, 편안한 수달 140) → 판 「알린 내용」: 큰 날짜 타일(알린 날, 사정, 밀린 회차 + 연체 알약)
// → 안내 「3/5 전에 갚아도 돼요.⏎날짜를 고치면 옛 알림도 남아요.」 → 「고쳐서 다시 알리기 ›」(→ s3, 적은 값 그대로).
// 아래 고정 흰 「홈으로」 142 + 주 「2회차 10만원 갚기」 198(→ F6g). 값은 서버가 돌려준 알림(API-TR-08 note) 그대로.

import { Pressable, Text, View } from 'react-native';

import type { SentView } from '@/domain/overdue';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepCard } from '@/ui/StepCard';
import { size } from '@/ui/theme';

import { BigDateTile } from '../../shared/parts/BigDateTile';
import { InfoRow } from '../../shared/parts/InfoRow';
import { SmallOverduePill } from '../../shared/parts/SmallOverduePill';
import { styles } from '../../shared/overdue.styles';

type Props = {
  title: string;
  stepCount: number;
  view: SentView;
  /** 지금 연체 일수(서버 값). 0 이면 알약 대신 글 */
  days: number;
  payLabel: string;
  payFaded: boolean;
  payReason: string | null;
  onEdit: () => void;
  onHome: () => void;
  onPay: () => void;
  onBack: () => void;
};

export function S4Sent({ title, stepCount, view, days, payLabel, payFaded, payReason, onEdit, onHome, onPay, onBack }: Props) {
  const footer = (
    <View style={styles.footer}>
      {payReason ? <Text style={styles.footerReason}>{payReason}</Text> : null}
      <View style={styles.buttons}>
        <View style={styles.sideButton}>
          <Button kind="white" compact label="홈으로" onPress={onHome} />
        </View>
        <View style={styles.mainButton}>
          <Button label={payLabel} onPress={onPay} faded={payFaded} />
        </View>
      </View>
    </View>
  );
  return (
    <Page title={title} onBack={onBack} footer={footer}>
      <View style={styles.content}>
        <BubbleHeader lead={{ kind: 'note', text: view.bubble.lead }} title={view.bubble.title} otter="peek" otterWidth={size.otterHand} otterSide="right" />
        <StepCard header={{ index: 4, total: stepCount, title: '알린 내용' }}>
          <BigDateTile title="갚을 날" big={view.payDate}>
            <InfoRow label="알린 날" value={view.sentDay} noLine />
            {view.reason ? <InfoRow label="사정" value={view.reason} /> : null}
            <InfoRow
              label={view.owed}
              accessibilityLabel={days > 0 ? `${view.owed}, 연체 ${days}일` : view.owed}
              right={days > 0 ? <SmallOverduePill role="borrower" days={days} /> : undefined}
              value=""
            />
          </BigDateTile>
          <Text style={styles.plateNote}>{view.note}</Text>
          <Pressable onPress={onEdit} accessibilityRole="button" accessibilityLabel="고쳐서 다시 알리기">
            <Text style={styles.link}>고쳐서 다시 알리기 ›</Text>
          </Pressable>
        </StepCard>
      </View>
    </Page>
  );
}
