// F5c 아래 고정 영역: 흰 「일정 바꾸기 요청」 + 주 「2-2회차 3만원 갚기」와 못 누르는 이유 글, 주인 탁유진
// 피그마 12.19 F5c 2243:2250(버튼), b3 2243:2707(확인 중이면 가운데 한 줄), b4 2243:2746(갚기 이유는 오른쪽 버튼 위),
// 2243:2737(일정 바꾸기 이유는 그 아래 가운데). 이유 글과 흐림은 domain(borrowerFooterReasons, 서버 payable)이 정한다.
// 한 번에 갚는 약속이 연체 중이면 버튼 위 가운데 안내 한 줄 「지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.」(12.20 F6b b2 2316:1311, note).
// 갚기 버튼 글은 domain repayButtonText(한 번에 갚는 약속은 회차 이름 없이 「5만원 갚기」, F6b 2316:162).
// 갚기 버튼 글은 늘 한 줄이다: 좁은 화면(360, 375)이나 긴 금액이면 글자만 줄인다(FitText). 390 「2-2회차 3만원 갚기」는 피그마 크기 그대로다.

import { Text, View } from 'react-native';

import { repayButtonText, type BorrowerFooterReasons, type NextDueView } from '@/domain/contractDetail';
import { Button } from '@/ui/Button';

import { FitText } from '../../shared/parts/FitText';
import { styles } from './BorrowerFooter.styles';

type Props = {
  reasons: BorrowerFooterReasons;
  next: NextDueView | null;
  changeFaded: boolean;
  repayFaded: boolean;
  onChange: () => void;
  onRepay: () => void;
};

export function BorrowerFooter({ reasons, next, changeFaded, repayFaded, onChange, onRepay }: Props) {
  const changeHint = reasons.kind === 'one' ? reasons.text : reasons.change;
  const repayHint = reasons.kind === 'one' ? reasons.text : (reasons.repay ?? reasons.note);
  const repayLabel = next ? repayButtonText(next) : '';
  return (
    <View style={styles.root}>
      {reasons.kind === 'one' ? <Text style={styles.reason}>{reasons.text}</Text> : null}
      {reasons.kind === 'each' && reasons.note ? <Text style={styles.reason}>{reasons.note}</Text> : null}
      {reasons.kind === 'each' && reasons.repay ? (
        <View style={styles.row}>
          <View style={styles.changeColumn} />
          <Text style={[styles.reason, styles.repayColumn]}>{reasons.repay}</Text>
        </View>
      ) : null}
      {reasons.kind === 'each' && reasons.change ? <Text style={styles.reason}>{reasons.change}</Text> : null}
      <View style={[styles.row, styles.buttons]}>
        <View style={styles.changeColumn}>
          <Button kind="white" compact label="일정 바꾸기 요청" onPress={onChange} faded={changeFaded} accessibilityHint={changeHint ?? undefined} />
        </View>
        {next ? (
          <View style={styles.repayColumn}>
            <Button
              label={repayLabel}
              onPress={onRepay}
              faded={repayFaded}
              accessibilityHint={repayHint ?? undefined}
              renderLabel={(style) => (
                <FitText style={style} boxStyle={styles.repayLabel}>
                  {repayLabel}
                </FitText>
              )}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}
