// 회차 고치기 타일: 회차별 금액(눌러서 고침) + 합계 줄 + 「초기화」, 주인 진성민
// 피그마 F3a s1, s4, F3b s2 「회차별 금액 / 눌러서 고칠 수 있어요」. 7o(회차 직접 고치기)도 같이 쓴다(잠근 회차 locked).
// 회차 수(CountStepper)와 갚을 기한(DateSheet)은 화면이 위에 따로 둔다. 회차 날짜는 화면이 계산해 넘기고(src/domain/schedule.ts), 이 부품은 금액만 고친다.
// 금액을 누르면 그 자리에 숫자 칸이 열리고(원 단위), 쓰는 대로 onChangeAmount 로 넘긴다(합계 줄도 바로 바뀜). 칸을 벗어나거나 「완료」를 누르면 칸만 닫는다.
// 합계 줄은 피그마 F3a s1 그대로 「합계 / 30만 원, 빌릴 돈과 같아요 / 맞음」(한 줄 글 + 연두 칩). 안 맞으면 「25만 원, 5만 원 모자라요」 + 빨강 칩 「다름」.
// F7 의 SumRow(상태 칸 + 금액 칸)는 글이 길어 360 폭에서 줄이 꺾여 쓰지 않는다. 맞는지는 balanceGap(src/domain/schedule.ts). 보내기 막기는 화면이 한다(F3a a1, F3b a7).

import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { moneyText } from '@/domain/money';
import { balanceGap } from '@/domain/schedule';

import { styles } from './InstallmentEditor.styles';
import { parseWon, shownDraft, wonDigits } from './installmentDraft';
import { colors } from './theme';

export type EditorLine = {
  key: string;
  /** 「1회차」 */
  name: string;
  /** 「2/28」 */
  date: string;
  amount: number;
  /** 고칠 수 없는 회차(7o 그대로인 회차) */
  locked?: boolean;
};

type Props = {
  lines: readonly EditorLine[];
  /** 원금. 합계가 이 값과 같아야 맞음 */
  total: number;
  onChangeAmount: (key: string, amount: number) => void;
  /** 타일 머리. 기본 「회차별 금액」 */
  title?: string;
  /** 머리 오른쪽 알약. 기본 「눌러서 고칠 수 있어요」 */
  hint?: string;
  /** 합계 줄이 맞을 때 글. 예: 「빌릴 돈과 같아요」 */
  okText: string;
  /** 「초기화」(똑같이 다시 나누기). 없으면 버튼을 그리지 않는다 */
  onReset?: () => void;
  disabled?: boolean;
};

export function InstallmentEditor({ lines, total, onChangeAmount, title = '회차별 금액', hint = '눌러서 고칠 수 있어요', okText, onReset, disabled }: Props) {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  // 잠기면(보내는 중) 열린 칸을 닫는다. 풀린 뒤 저절로 다시 열려 키보드가 올라오지 않게
  if (disabled && editing !== null) setEditing(null);
  const gap = balanceGap(lines, total);
  const sum = total + gap;
  const badText = gap > 0 ? `${moneyText(gap)} 넘어요` : `${moneyText(-gap)} 모자라요`;

  /** 그 칸이 아직 열려 있을 때만 닫는다(다른 회차를 눌러 옮긴 뒤 늦게 오는 blur 가 새 칸을 닫지 않게) */
  const closeLine = (key: string) => setEditing((current) => (current === key ? null : current));

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        {hint && !disabled ? (
          <View style={styles.hint}>
            <Text style={styles.hintText}>{hint}</Text>
          </View>
        ) : null}
      </View>
      {lines.map((line) => {
        const editable = !disabled && !line.locked;
        const open = editable && editing === line.key;
        return (
          <View key={line.key} style={styles.row}>
            <Text style={styles.name}>{line.name}</Text>
            <Text style={styles.date}>{line.date}</Text>
            {open ? (
              <View style={styles.inputBox}>
                <TextInput
                  value={shownDraft(draft, line.amount)}
                  onChangeText={(text) => {
                    setDraft(wonDigits(text));
                    onChangeAmount(line.key, parseWon(text));
                  }}
                  onBlur={() => closeLine(line.key)}
                  onSubmitEditing={() => closeLine(line.key)}
                  autoFocus
                  keyboardType="number-pad"
                  returnKeyType="done"
                  selectTextOnFocus
                  style={styles.input}
                  placeholderTextColor={colors.placeholder}
                  accessibilityLabel={`${line.name} 금액, 원 단위`}
                />
                <Text style={styles.won}>원</Text>
              </View>
            ) : (
              <Pressable
                onPress={() => {
                  setDraft(String(line.amount));
                  setEditing(line.key);
                }}
                disabled={!editable}
                style={({ pressed }) => [styles.amountPress, pressed && styles.pressed]}
                accessibilityRole={editable ? 'button' : 'text'}
                accessibilityLabel={`${line.name}, ${line.date}, ${moneyText(line.amount)}`}
                accessibilityHint={editable ? '눌러서 금액을 고쳐요' : undefined}
              >
                <Text style={[styles.amount, line.locked && styles.locked]}>{moneyText(line.amount)}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      <View style={styles.divider} />
      <View style={styles.sum} accessible accessibilityLabel={`합계, ${moneyText(sum)}, ${gap === 0 ? okText : badText}`}>
        <Text style={styles.sumLabel}>합계</Text>
        <Text style={[styles.sumText, gap !== 0 && styles.sumBad]}>{`${moneyText(sum)}, ${gap === 0 ? okText : badText}`}</Text>
        <View style={[styles.chip, gap !== 0 && styles.chipBad]}>
          <Text style={[styles.chipText, gap !== 0 && styles.chipTextBad]}>{gap === 0 ? '맞음' : '다름'}</Text>
        </View>
      </View>
      {onReset && !disabled ? (
        <Pressable
          onPress={() => {
            setEditing(null);
            onReset();
          }}
          style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="초기화, 똑같이 다시 나누기"
        >
          <Text style={styles.resetText}>↻ 초기화</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
