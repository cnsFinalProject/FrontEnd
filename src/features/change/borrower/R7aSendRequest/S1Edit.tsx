// 7a s1 고치기(피그마 1208 프론트 1886:1681, 머리 말풍선 1953:235): 바꿀 회차 고르기, 회차 나누기 또는 날짜 미루기. 빌린 사람 화면, 주인 진성민(4.6.1)
// 금액과 날짜는 그 자리에서 고친다. 앞 조각을 고치면 뒤 조각이 나머지가 된다. 합계가 다르면 합계 줄이 빨강이고 다음으로 갈 수 없다.
// 새 날짜는 다음 안 끝난 회차보다 앞에서만 고른다. 붙어 있어 고를 날이 없는 방법은 탭을 끄고 까닭을 적는다(피그마에 없음).
// 「날짜와 금액 직접 고치기」는 안 끝난 회차를 한꺼번에 고치는 7o(R7oEditInstallments)로 간다. 여기서 고치던 안을 그대로 가져간다.

import { useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import { canChange, dateNote, gapText, maxDateOf, minDateOf, problemNote, roomNote, withAmount, withDate, type ChangeDraft, type DraftProblem } from '@/domain/changeRequest';
import { installmentName, visibleInstallments } from '@/domain/contractDetail';
import { longDate } from '@/domain/dates';
import { moneyText } from '@/domain/money';
import { sumAmount } from '@/domain/schedule';
import { BundleButtons } from '@/features/helper/borrower/parts/BundleParts';
import { ReceivedHead, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import type { ChangeLimits, ChangeType, InstallmentList, ScheduleItem } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DateSheet } from '@/ui/DateSheet';
import { CheckMark } from '@/ui/Marks';
import { Segmented } from '@/ui/Segmented';
import { SumRow } from '@/ui/SumRow';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { RepayingRow } from '../../shared/parts/RepayingRow';
import { styles as shared } from '../../shared/parts/ChangeParts.styles';
import { AmountBox, DateBox, NARROW_WIDTH } from '../../shared/parts/EditBoxes';
import { styles as boxes } from '../../shared/parts/EditBoxes.styles';
import { styles } from './R7aSendRequest.styles';

/** 7a(빌린 사람)와 7f(빌려준 사람, 12.16)의 글 */
const WORDS = {
  borrower: { lead: '님께 갚을 돈', title: '어느 회차를\n바꿀까요?', how: '어떻게 바꿀까요?', paid: '냈어요', SPLIT: '회차 나누기', POSTPONE: '날짜 미루기', split: '나눠 갚을 일정', postpone: '미뤄서 갚을 일정' },
  lender: { lead: '님께 받을 돈', title: '어느 회차를\n바꿔 줄까요?', how: '어떻게 바꿔 줄까요?', paid: '받았어요', SPLIT: '나눠 받기', POSTPONE: '날짜 미뤄 주기', split: '나눠 받을 일정', postpone: '미뤄 줄 날짜' },
} as const;
const TYPES: readonly ChangeType[] = ['SPLIT', 'POSTPONE'];

type Props = {
  /** 빌려준 사람이 바꿔 줌(7f s1) */
  lender: boolean;
  /** 결과를 기다리는 갚기가 있음(7f): 배너를 두고 다음으로 가지 못한다 */
  repaying: boolean;
  peerName: string;
  limits: ChangeLimits | null;
  list: InstallmentList;
  target: ScheduleItem;
  draft: ChangeDraft;
  problem: DraftProblem | null;
  today: string;
  /** 다음 안 끝난 회차의 날. 마지막 회차면 null */
  nextDue: string | null;
  onPick: (label: string) => void;
  onChange: (draft: ChangeDraft) => void;
  onNext: () => void;
  /** 7o 직접 고치기로 */
  onDirect: () => void;
};

export function S1Edit({ lender, repaying, peerName, limits, list, target, draft, problem, today, nextDue, onPick, onChange, onNext, onDirect }: Props) {
  const words = WORDS[lender ? 'lender' : 'borrower'];
  /** 날짜를 고르는 칸. single 은 미루기 */
  const [dating, setDating] = useState<0 | 1 | 'single' | null>(null);
  /** 좁은 화면이면 회차 이름을 윗줄에 두어 날짜와 금액이 잘리지 않게 한다 */
  const narrow = useWindowDimensions().width < NARROW_WIDTH;
  const piece = dating === 'single' ? null : (dating ?? 0);
  const postponing = draft.type === 'POSTPONE';
  const note = roomNote(target, today, nextDue, lender) ?? problemNote(problem);
  const types = TYPES.map((value) => ({ value, label: words[value], disabled: !canChange(target, value, today, nextDue) }));
  /** 고를 날이 없음 */
  const stuck = problem === 'ROOM';
  const total = sumAmount(draft.pieces);
  return (
    <>
      <ReceivedHead look="paper" lead={{ kind: 'person', name: peerName, text: `${words.lead} ${moneyText(list.remaining)}` }} title={words.title} limits={limits} />
      <ReceivedPlate>
        {repaying ? <RepayingRow until="보낼" /> : null}
        <Card>
          <View style={styles.pick} accessibilityRole="radiogroup" accessibilityLabel="바꿀 회차">
            {visibleInstallments(list.installments).map((item, index) => {
              const paid = item.status === 'PAID';
              const on = item.label === draft.label;
              const name = installmentName(item.label);
              const date = longDate(item.dueDate);
              const late = item.status === 'OVERDUE';
              return (
                <Pressable
                  key={item.installmentId}
                  onPress={() => onPick(item.label)}
                  disabled={paid}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on, disabled: paid }}
                  accessibilityLabel={[name, date, late ? '기한이 지났어요' : null, paid ? words.paid : moneyText(item.amount)].filter(Boolean).join(', ')}
                  style={({ pressed }) => [styles.pickRow, index > 0 && styles.pickLine, on && styles.pickOn, pressed && styles.pressed]}
                >
                  <View style={[styles.radio, on && styles.radioOn]}>{on ? <CheckMark size={14} color={colors.surface} /> : null}</View>
                  <Text style={[styles.pickName, on && styles.pickNameOn, paid && styles.quiet]}>{name}</Text>
                  <Text style={[styles.pickDate, late && styles.pickLate, paid && styles.quiet]}>{date}</Text>
                  {paid ? (
                    <View style={styles.paidChip}>
                      <Text style={styles.paidText}>{words.paid}</Text>
                    </View>
                  ) : (
                    <Text style={[styles.pickAmount, on && styles.pickNameOn]}>{moneyText(item.amount)}</Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        </Card>
      </ReceivedPlate>

      <Text style={[shared.heading, keepAll]} accessibilityRole="header">
        {words.how}
      </Text>
      <ReceivedPlate>
        <Segmented options={types} value={draft.type} onChange={(type) => onChange({ ...draft, type })} accessibilityLabel="바꾸는 방법" />
        <Card>
          <View style={styles.editor}>
            <View style={styles.editorHead}>
              <Text style={styles.editorTitle}>{postponing ? words.postpone : words.split}</Text>
              <View style={styles.newChip}>
                <Text style={styles.newChipText}>변경안</Text>
              </View>
            </View>
            {postponing && lender ? (
              <View style={[boxes.pieceRow, narrow && boxes.pieceWrap]} accessible accessibilityLabel={`지금 ${longDate(target.dueDate)}, ${moneyText(target.amount)}`}>
                <Text style={[boxes.pieceName, styles.quiet, narrow && boxes.pieceNameWide]}>지금</Text>
                <View style={[boxes.box, boxes.boxLocked, boxes.boxStart]}>
                  <Text style={[boxes.boxDate, styles.quiet, boxes.struck]}>{longDate(target.dueDate)}</Text>
                </View>
                <View style={[boxes.box, boxes.boxLocked]}>
                  <Text style={[boxes.boxAmount, styles.quiet]}>{moneyText(target.amount)}</Text>
                </View>
              </View>
            ) : null}
            {postponing ? (
              <View style={[boxes.pieceRow, narrow && boxes.pieceWrap, lender && styles.pickLine]}>
                <Text style={[boxes.pieceName, narrow && boxes.pieceNameWide]}>{installmentName(target.label)}</Text>
                <DateBox name={installmentName(target.label)} date={draft.postponeTo} disabled={stuck} onPress={() => setDating('single')} />
                <View style={[boxes.box, boxes.boxLocked]}>
                  <Text style={[boxes.boxAmount, !lender && styles.quiet]}>{moneyText(target.amount)}</Text>
                </View>
              </View>
            ) : (
              <>
                {draft.pieces.map(({ dueDate, amount }, index) => {
                  const at = index as 0 | 1;
                  const name = installmentName(`${target.label}-${index + 1}`);
                  return (
                    <View key={name} style={[boxes.pieceRow, narrow && boxes.pieceWrap, index > 0 && styles.pickLine]}>
                      <Text style={[boxes.pieceName, narrow && boxes.pieceNameWide]}>{name}</Text>
                      <DateBox name={name} date={dueDate} disabled={stuck} onPress={() => setDating(at)} />
                      <AmountBox name={name} amount={amount} onChange={(next) => onChange(withAmount(draft, at, next, target.amount))} />
                    </View>
                  );
                })}
                <View style={styles.pickLine}>
                  <SumRow label="합계" amount={moneyText(total)} ok={total === target.amount} badText={gapText(draft, target.amount)} />
                </View>
              </>
            )}
            {postponing && lender ? (
              <View style={styles.pickLine}>
                <SumRow label="금액" amount={moneyText(target.amount)} ok okText="그대로예요" />
              </View>
            ) : null}
          </View>
        </Card>
      </ReceivedPlate>
      {note ? (
        <Text style={[styles.note, styles.problem, keepAll]} accessibilityLiveRegion="polite" {...hangulWord}>
          {note}
        </Text>
      ) : null}
      <Text style={[styles.note, keepAll]} {...hangulWord}>
        앞당길 수는 없어요. 변경 횟수는 수락될 때만 줄어요
      </Text>
      <BundleButtons>
        <Button label="확인하러 가기" onPress={onNext} disabled={problem !== null || repaying} />
        <View style={shared.below}>
          <Button label="날짜와 금액 직접 고치기" kind="text" onPress={onDirect} />
        </View>
      </BundleButtons>
      <DateSheet
        visible={dating !== null}
        title="새 날짜"
        value={dating === null ? null : dating === 'single' ? draft.postponeTo : draft.pieces[dating].dueDate}
        min={minDateOf(draft, target, dating === null ? null : piece, today)}
        max={maxDateOf(piece, nextDue)}
        note={dateNote(nextDue)}
        onPick={(date) => {
          onChange(dating === 'single' || dating === null ? { ...draft, postponeTo: date } : withDate(draft, dating, date));
          setDating(null);
        }}
        onClose={() => setDating(null)}
      />
    </>
  );
}
