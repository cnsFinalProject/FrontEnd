// F5c 아래 고정 영역: 흰 「일정 바꾸기 요청」 + 주 「2-2회차 3만원 갚기」와 못 누르는 이유 글, 주인 탁유진
// 피그마 12.19 F5c 2243:2250(버튼), b3 2243:2707(확인 중이면 가운데 한 줄), b4 2243:2746(갚기 이유는 오른쪽 버튼 위),
// 2243:2737(일정 바꾸기 이유는 그 아래 가운데). 이유 글과 흐림은 domain(borrowerFooterReasons, 서버 payable)이 정한다.
// 갚기 버튼 글은 늘 한 줄이다: 좁은 화면(360, 375)이나 긴 금액이면 글자만 줄인다(FitText). 390 「2-2회차 3만원 갚기」는 피그마 크기 그대로다.

import { Text, View } from 'react-native';

import type { BorrowerFooterReasons, NextDueView } from '@/domain/contractDetail';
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
  const repayHint = reasons.kind === 'one' ? reasons.text : reasons.repay;
  return (
    <View style={styles.root}>
      {reasons.kind === 'one' ? <Text style={styles.reason}>{reasons.text}</Text> : null}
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
              label={`${next.name} ${next.amount} 갚기`}
              onPress={onRepay}
              faded={repayFaded}
              accessibilityHint={repayHint ?? undefined}
              renderLabel={(style) => (
                <FitText style={style} boxStyle={styles.repayLabel}>
                  {`${next.name} ${next.amount} 갚기`}
                </FitText>
              )}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}
