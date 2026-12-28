// 7a s1 고치기(피그마 1208 프론트 1886:1681, 머리 말풍선 1953:235): 바꿀 회차 고르기, 회차 나누기 또는 날짜 미루기. 빌린 사람 화면, 주인 진성민(4.6.1)
// 금액과 날짜는 그 자리에서 고친다. 앞 조각을 고치면 뒤 조각이 나머지가 된다. 합계가 다르면 합계 줄이 빨강이고 다음으로 갈 수 없다.
// 새 날짜는 다음 안 끝난 회차보다 앞에서만 고른다. 붙어 있어 고를 날이 없는 방법은 탭을 끄고 까닭을 적는다(피그마에 없음).
// 피그마의 「날짜와 금액 직접 고치기」는 여러 회차를 한꺼번에 고치는 7o(4.6.13)로 가는 버튼이라, 그 화면이 생길 때 넣는다.

import { useState } from 'react';
import { Pressable, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { canChange, dateNote, gapText, maxDateOf, minDateOf, problemNote, roomNote, withAmount, withDate, type ChangeDraft, type DraftProblem } from '@/domain/changeRequest';
import { installmentName, visibleInstallments } from '@/domain/contractDetail';
import { longDate } from '@/domain/dates';
import { moneyText } from '@/domain/money';
import { sumAmount } from '@/domain/schedule';
import { FitText } from '@/features/contract/shared/parts/FitText';
import { BundleButtons } from '@/features/helper/borrower/parts/BundleParts';
import { ReceivedHead, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import type { ChangeLimits, ChangeType, InstallmentList, ScheduleItem } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { DateSheet } from '@/ui/DateSheet';
import { parseWon, shownDraft, wonDigits } from '@/ui/installmentDraft';
import { CheckMark } from '@/ui/Marks';
import { Segmented } from '@/ui/Segmented';
import { SumRow } from '@/ui/SumRow';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { RepayingRow } from '../../shared/parts/RepayingRow';
import { styles as shared } from '../../shared/parts/ChangeParts.styles';
import { styles } from './R7aSendRequest.styles';

/** 7a(빌린 사람)와 7f(빌려준 사람, 12.16)의 글 */
const WORDS = {
  borrower: { lead: '님께 갚을 돈', title: '어느 회차를\n바꿀까요?', how: '어떻게 바꿀까요?', paid: '냈어요', SPLIT: '회차 나누기', POSTPONE: '날짜 미루기', split: '나눠 갚을 일정', postpone: '미뤄서 갚을 일정' },
  lender: { lead: '님께 받을 돈', title: '어느 회차를\n바꿔 줄까요?', how: '어떻게 바꿔 줄까요?', paid: '받았어요', SPLIT: '나눠 받기', POSTPONE: '날짜 미뤄 주기', split: '나눠 받을 일정', postpone: '미뤄 줄 날짜' },
} as const;
const TYPES: readonly ChangeType[] = ['SPLIT', 'POSTPONE'];

/** 이보다 좁으면 날짜 칸과 금액 칸이 이름 옆에 다 들어가지 않는다 */
const NARROW_WIDTH = 360;
/** 이보다 긴 금액(「123만 4,567원」)은 작은 글자로 */
const LONG_AMOUNT = 9;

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
};

export function S1Edit({ lender, repaying, peerName, limits, list, target, draft, problem, today, nextDue, onPick, onChange, onNext }: Props) {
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
              <View style={[styles.pieceRow, narrow && styles.pieceWrap]} accessible accessibilityLabel={`지금 ${longDate(target.dueDate)}, ${moneyText(target.amount)}`}>
                <Text style={[styles.pieceName, styles.quiet, narrow && styles.pieceNameWide]}>지금</Text>
                <View style={[styles.box, styles.boxLocked, styles.boxStart]}>
                  <Text style={[styles.boxDate, styles.quiet, styles.struck]}>{longDate(target.dueDate)}</Text>
                </View>
                <View style={[styles.box, styles.boxLocked]}>
                  <Text style={[styles.boxAmount, styles.quiet]}>{moneyText(target.amount)}</Text>
                </View>
              </View>
            ) : null}
            {postponing ? (
              <View style={[styles.pieceRow, narrow && styles.pieceWrap, lender && styles.pickLine]}>
                <Text style={[styles.pieceName, narrow && styles.pieceNameWide]}>{installmentName(target.label)}</Text>
                <DateBox name={installmentName(target.label)} date={draft.postponeTo} disabled={stuck} onPress={() => setDating('single')} />
                <View style={[styles.box, styles.boxLocked]}>
                  <Text style={[styles.boxAmount, !lender && styles.quiet]}>{moneyText(target.amount)}</Text>
                </View>
              </View>
            ) : (
              <>
                {draft.pieces.map(({ dueDate, amount }, index) => {
                  const at = index as 0 | 1;
                  const name = installmentName(`${target.label}-${index + 1}`);
                  return (
                    <View key={name} style={[styles.pieceRow, narrow && styles.pieceWrap, index > 0 && styles.pickLine]}>
                      <Text style={[styles.pieceName, narrow && styles.pieceNameWide]}>{name}</Text>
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

function DateBox({ name, date, disabled, onPress }: { name: string; date: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityState={{ disabled }} accessibilityRole="button" accessibilityLabel={`${name} 날짜, ${longDate(date)}`} accessibilityHint="눌러서 날짜를 골라요" style={({ pressed }) => [styles.box, disabled && styles.boxLocked, pressed && styles.pressed]}>
      <FitText style={[styles.boxDate, disabled && styles.quiet]} boxStyle={styles.boxFit}>
        {longDate(date)}
      </FitText>
      <View style={styles.boxArrow} />
    </Pressable>
  );
}

/** 평소에는 「7만 2천 원」, 누르면 숫자로 고친다. 쓰는 대로 바로 안에 들어간다 */
function AmountBox({ name, amount, onChange }: { name: string; amount: number; onChange: (amount: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft === null ? moneyText(amount) : shownDraft(draft, amount);
  return (
    <View style={styles.box}>
      <TextInput
        value={shown}
        onFocus={() => setDraft(String(amount))}
        onBlur={() => setDraft(null)}
        onChangeText={(text) => {
          setDraft(wonDigits(text));
          onChange(parseWon(text));
        }}
        keyboardType="number-pad"
        returnKeyType="done"
        selectTextOnFocus
        style={[styles.boxAmount, shown.length >= LONG_AMOUNT && styles.boxAmountLong]}
        accessibilityLabel={`${name} 금액, 원 단위`}
        accessibilityHint="눌러서 금액을 고쳐요"
      />
    </View>
  );
}
