// 7o 회차 직접 고치기(피그마 1208 프론트 1990:52, 상태 1990:556, 1990:651): 안 끝난 회차의 날짜와 금액을 한 표에서 고친다. 두 사람 같은 규칙(F-CTR-26), 주인 진성민(4.6.13)
// API 가 없다. 고친 표는 부른 화면(7a, 7f 의 R7aSendRequest)이 들고 있고, 「확인하러 가기」 뒤의 확인과 보내기도 그 화면이 한다.
// 피그마는 모든 회차에 「−」가 있지만 원래 회차를 빼면 보낼 수 없어(API-CTR-29 는 안 끝난 회차 전부) 더한 회차에만 둔다. 빼면 그 금액은 나눴던 회차로 돌아간다.
// 회차 이름은 날짜를 고르면 다시 붙는다(2회차 뒤에 더하면 2-1회차, 2-2회차). 표도 날짜 순서로 놓는다.

import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';

import { installmentName, visibleInstallments } from '@/domain/contractDetail';
import { longDate } from '@/domain/dates';
import { addRow, arrange, canAddRow, dateRange, directGap, directNote, removeRow, rowName, type DirectProblem, type DirectRow } from '@/domain/directEdit';
import { moneyText } from '@/domain/money';
import { sumAmount } from '@/domain/schedule';
import { BundleButtons } from '@/features/helper/borrower/parts/BundleParts';
import { ReceivedHead, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { usePreventRemove } from '@/lib/usePreventRemove';
import type { InstallmentList, ScheduleItem } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DateSheet } from '@/ui/DateSheet';
import { LockMark } from '@/ui/Marks';
import { Page } from '@/ui/Page';
import { SumRow } from '@/ui/SumRow';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { SEND_TITLE } from '../shared/parts/ChangeParts';
import { styles as shared } from '../shared/parts/ChangeParts.styles';
import { AmountBox, DateBox, NARROW_WIDTH } from '../shared/parts/EditBoxes';
import { styles as boxes } from '../shared/parts/EditBoxes.styles';
import { RepayingRow } from '../shared/parts/RepayingRow';
import { styles as send } from './R7aSendRequest/R7aSendRequest.styles';
import { styles } from './R7oEditInstallments.styles';

type Props = {
  lender: boolean;
  /** 결과를 기다리는 갚기가 있음(7f): 배너를 두고 다음으로 가지 못한다 */
  repaying: boolean;
  peerName: string;
  list: InstallmentList;
  open: readonly ScheduleItem[];
  rows: readonly DirectRow[];
  problem: DirectProblem | null;
  /** 거절된 안과 같음 */
  same: boolean;
  today: string;
  /** 화면을 밀어 나갈 때도 물어본다. 고친 것이 없거나 알림창이 떠 있으면 false */
  guard: boolean;
  onChange: (rows: DirectRow[]) => void;
  onNext: () => void;
  /** 고친 것이 있으면 부른 화면이 먼저 물어본다(a1) */
  onBack: () => void;
};

export function R7oEditInstallments({ lender, repaying, peerName, list, open, rows, problem, same, today, guard, onChange, onNext, onBack }: Props) {
  const [dating, setDating] = useState<string | null>(null);
  /** 마지막으로 금액을 고친 줄. 합계가 다르면 이 칸을 짚는다 */
  const [typed, setTyped] = useState<string | null>(null);
  const narrow = useWindowDimensions().width < NARROW_WIDTH;
  useFocusEffect(
    useCallback(() => {
      const listening = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => listening.remove();
    }, [onBack]),
  );
  usePreventRemove(Platform.OS !== 'web' && guard, onBack);

  const total = list.remaining;
  const arranged = arrange(open, rows);
  const paidWord = lender ? '받았어요' : '냈어요';
  const offSum = problem?.kind === 'SUM';
  const nameOf = (key: string | null) => rowName(arranged.find((row) => row.key === key) ?? { sendLabel: null });
  const range = dating === null ? null : dateRange(open, rows, dating, today);
  const note = directNote(problem, nameOf(problem?.key ?? null)) ?? (same ? { text: '거절된 안과 같아요. 날짜나 금액을 바꿔 주세요', bad: true } : null);
  const patch = (key: string, next: Partial<DirectRow>) => onChange(rows.map((row) => (row.key === key ? { ...row, ...next } : row)));
  return (
    <>
      <Page title={SEND_TITLE} onBack={onBack}>
        <ReceivedHead look="paper" lead={{ kind: 'person', name: peerName, text: `${lender ? '님께 받을 돈' : '님께 갚을 돈'} ${moneyText(total)}` }} title={'날짜와 금액을\n직접 고쳐요'} />
        <ReceivedPlate>
          {repaying ? <RepayingRow until="보낼" /> : null}
          <Card>
            <View style={styles.tile}>
              <Text style={styles.tileTitle} accessibilityRole="header">
                {lender ? '받을 일정' : '갚을 일정'}
              </Text>
              {visibleInstallments(list.installments)
                .filter(({ status }) => status === 'PAID')
                .map((item, index) => (
                  <View key={item.installmentId} style={[styles.item, styles.itemPaid, styles.row, index > 0 && styles.line]} accessible accessibilityLabel={[installmentName(item.label), longDate(item.dueDate), paidWord, '고칠 수 없어요'].join(', ')}>
                    <View style={styles.slot}>
                      <LockMark size={18} color={colors.faint} />
                    </View>
                    <Text style={[styles.name, boxes.quiet]}>{installmentName(item.label)}</Text>
                    <Text style={styles.paidDate}>{longDate(item.dueDate)}</Text>
                    <View style={send.paidChip}>
                      <Text style={send.paidText}>{paidWord}</Text>
                    </View>
                  </View>
                ))}
              {arranged.map((row) => {
                const name = rowName(row);
                const mine = problem?.key === row.key;
                const pointed = offSum && typed === row.key;
                return (
                  <View key={row.key} style={[styles.item, styles.line]}>
                    <View style={narrow ? styles.stack : styles.row}>
                      <View style={styles.head}>
                        {row.label === null ? (
                          <Pressable
                            onPress={() => onChange(removeRow(open, rows, row.key, total))}
                            hitSlop={9}
                            accessibilityRole="button"
                            accessibilityLabel={`${name} 빼기`}
                            style={({ pressed }) => [styles.slot, styles.minus, pressed && styles.pressed]}
                          >
                            <View style={styles.minusBar} />
                          </Pressable>
                        ) : (
                          <View style={styles.slot} />
                        )}
                        <Text style={styles.name}>{name}</Text>
                      </View>
                      <View style={[styles.boxes, narrow && styles.boxesWide]}>
                        <DateBox name={name} date={row.dueDate} bad={mine && (problem.kind === 'PAST' || problem.kind === 'ORDER')} onPress={() => setDating(row.key)} />
                        <AmountBox
                          name={name}
                          amount={row.amount}
                          fresh={row.label === null}
                          bad={pointed || (mine && problem.kind === 'AMOUNT')}
                          onChange={(amount) => {
                            setTyped(row.key);
                            patch(row.key, { amount });
                          }}
                        />
                      </View>
                    </View>
                    {pointed ? (
                      <Text style={[styles.rowNote, keepAll]} accessibilityLiveRegion="polite" {...hangulWord}>
                        합계를 {moneyText(total)}에 맞춰 주세요
                      </Text>
                    ) : null}
                  </View>
                );
              })}
              {canAddRow(rows) ? (
                <Pressable onPress={() => onChange(addRow(rows))} accessibilityRole="button" accessibilityLabel="회차 더하기" style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
                  <Text style={styles.addText}>+ 회차 더하기</Text>
                </Pressable>
              ) : null}
              <View style={styles.line}>
                <SumRow label="합계" amount={moneyText(sumAmount(rows))} ok={sumAmount(rows) === total} badText={directGap(rows, total)} />
              </View>
            </View>
          </Card>
        </ReceivedPlate>
        {note ? (
          <Text style={[send.note, note.bad && send.problem, keepAll]} accessibilityLiveRegion="polite" {...hangulWord}>
            {note.text}
          </Text>
        ) : null}
        {problem?.kind === 'FILL' ? null : (
          <Text style={[send.note, keepAll]} {...hangulWord}>
            날짜는 앞당길 수 없어요
          </Text>
        )}
        <BundleButtons>
          <Button label="확인하러 가기" onPress={onNext} disabled={problem !== null || same || repaying} />
          <View style={shared.below}>
            <Button label="고치지 않고 돌아가기" kind="text" onPress={onBack} />
          </View>
        </BundleButtons>
      </Page>
      <DateSheet
        visible={range !== null}
        title={dating === null ? '새 날짜' : `${nameOf(dating)} 날짜`}
        value={rows.find(({ key }) => key === dating)?.dueDate ?? null}
        min={range?.min ?? today}
        max={range?.max}
        note={range?.blockedBy ? `${installmentName(range.blockedBy)} 날짜를 먼저 뒤로 미뤄 주세요` : range?.max ? '다음 회차 전날까지 고를 수 있어요' : '원래 날짜보다 앞당길 수는 없어요'}
        onPick={(dueDate) => {
          if (dating !== null) patch(dating, { dueDate });
          setDating(null);
        }}
        onClose={() => setDating(null)}
      />
    </>
  );
}
