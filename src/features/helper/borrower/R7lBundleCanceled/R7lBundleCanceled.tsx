// 7l 묶음 조정이 취소됨(12.16 1258:44258): s1 거절, s2 답 기한 지남, s3 서명 기한 지남. 그 밖에 남은 돈이 바뀜과 모르는 까닭. 빌린 사람, 주인 탁유진(17번)
// 약속은 모두 원래대로다. 무엇이 왜 끝났는지는 domain/helperBundle endedView 가 서버 값으로 만든다. 못 읽은 값의 줄은 그리지 않는다.
// 도우미는 스스로 다시 짜지 않는다. 「도우미에서 다시 짜기」를 누르면 약속 고르기(b7)로 간다. 내가 거둔 묶음(WITHDRAWN)은 여기 오지 않고 7j 로 돌아간다.

import { Fragment } from 'react';
import { Text, View } from 'react-native';

import { endedView, type EndedCard, type EndedRow } from '@/domain/helperBundle';
import type { ChangeBatch } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CheckMark, ClockMark } from '@/ui/Marks';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';
import { colors, size, spacing } from '@/ui/theme';

import type { HelperData } from '../F5dHelper/hooks/useHelperData';
import { BundleHead, BundlePage } from '../parts/BundlePage';
import { AnswerChip, BundleButtons, NameCircle, PersonTag, RailDot } from '../../shared/parts/BundleParts';
import { styles as shared } from '../../shared/parts/BundleParts.styles';
import { styles } from './R7lBundleCanceled.styles';

type Props = {
  data: HelperData;
  /** 거절되거나 기한이 지나 끝난 묶음 */
  batch: ChangeBatch;
  onRemake: () => void;
  onHome: () => void;
  onBack: () => void;
};

export function R7lBundleCanceled({ data, batch, onRemake, onHome, onBack }: Props) {
  const view = endedView(batch, data.endedRequestOf, data.listOf);
  return (
    <BundlePage onBack={onBack}>
      <BundleHead otter="peek" lead={view.lead} title={view.title} />
      <View style={shared.plate}>
        {view.endedAt ? (
          <Card>
            <View style={styles.ended} accessible accessibilityLabel={view.endedAt}>
              <View style={styles.endedIcon}>
                <ClockMark size={size.icon} color={colors.action} />
              </View>
              <Text style={[styles.endedText, keepAll]} {...hangulWord}>
                {keepUnits(view.endedAt)}
              </Text>
            </View>
          </Card>
        ) : null}
        {view.cards.map((card) => (
          <Fragment key={card.contractId}>
            <EndedPart card={card} />
            {card.refusal ? <RefusalPart name={card.name} refusal={card.refusal} /> : null}
          </Fragment>
        ))}
      </View>
      <Text style={[styles.notes, keepAll]} {...hangulWord}>
        <Text style={styles.notesStrong}>도우미가 다시 짜지 않아요</Text>
        {`\n${view.note}`}
      </Text>
      <BundleButtons>
        <Button label="도우미에서 다시 짜기" onPress={onRemake} />
        <Button kind="text" label="홈으로" onPress={onHome} />
      </BundleButtons>
    </BundlePage>
  );
}

function EndedPart({ card }: { card: EndedCard }) {
  return (
    <Card>
      <View style={styles.card}>
        <View style={styles.head}>
          <PersonTag name={card.name} />
          <View style={styles.chip}>
            <AnswerChip {...card.pill} />
          </View>
        </View>
        {card.rows.length > 0 ? (
          <View>
            {card.rows.map((row, index) => (
              <RailRow key={row.key} row={row} above={index > 0} below={index < card.rows.length - 1} />
            ))}
          </View>
        ) : null}
        {card.wanted ? (
          <View style={styles.wanted} accessible accessibilityLabel={`바꾸려던 일정, ${card.wanted}, 바뀌지 않았어요`}>
            <Text style={styles.wantedLabel}>바꾸려던 일정</Text>
            <Text style={[styles.wantedText, keepAll]} {...hangulWord}>
              {keepUnits(card.wanted)}
            </Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

function RailRow({ row, above, below }: { row: EndedRow; above: boolean; below: boolean }) {
  const kept = row.kind === 'kept';
  const paid = row.kind === 'paid';
  return (
    <View style={[styles.row, kept && styles.rowKept]} accessible accessibilityLabel={[row.date, kept ? '그대로' : null, row.amount].filter(Boolean).join(', ')}>
      <RailDot hollow={paid} above={above ? 'quiet' : null} below={below ? 'quiet' : null} gap={spacing.sm} />
      <View style={styles.dates}>
        <Text style={[styles.date, kept && styles.dateKept, paid && styles.paid]}>{keepUnits(row.date)}</Text>
        {kept ? (
          <View style={styles.same}>
            <CheckMark size={13} color={colors.answerOkText} />
            <Text style={styles.sameText}>그대로</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.date, kept && styles.amountKept, paid && styles.paid]}>{keepUnits(row.amount)}</Text>
    </View>
  );
}

function RefusalPart({ name, refusal }: { name: string; refusal: NonNullable<EndedCard['refusal']> }) {
  return (
    <Card>
      <View style={styles.refusal}>
        <View style={styles.refusalHead}>
          <NameCircle name={name} size="xs" />
          <Text style={[styles.refusalTitle, keepAll]} accessibilityRole="header" {...hangulWord}>
            {refusal.title}
          </Text>
          {refusal.chip ? (
            <View style={styles.reason}>
              <Text style={[styles.reasonText, keepAll]} {...hangulWord}>
                {refusal.chip}
              </Text>
            </View>
          ) : null}
        </View>
        {refusal.text ? (
          <View style={styles.words}>
            <Text style={[styles.wordsText, keepAll]} {...hangulWord}>
              {refusal.text}
            </Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}
