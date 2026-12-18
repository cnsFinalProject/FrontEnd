// 조건 쓰기 칸: 빌릴 돈(›), 갚을 기한(› 달력), 회차 수 −/+, 회차별 금액(눌러서 고침, 합계, 초기화), 주인 진성민
// 피그마 F3a s1(1258:3078 구역 1), s4(구역 4), F3b s2(1258:3497 구역 2). 역할마다 낱말만 다르다(빌릴 돈 / 빌려줄 돈, 갚을 / 받을).
// base(상대 제안)를 주면 바뀐 칸을 노랑 칸 + 「3월 31일에서 바꿈」으로 보인다(F3a s4, F3b s2).
// 상태는 hooks/offerForm.ts 순수 함수로 바꾸고, 그릇(useState)은 이 부품을 쓰는 구역이 들고 있다(보내기 버튼이 판 밖에 있어서).

import { useState } from 'react';
import { Text, View } from 'react-native';

import { koreanWon } from '@/domain/koreanWon';
import { moneyText } from '@/domain/money';
import type { OfferTerms, PartyRole } from '@/types';
import { Card } from '@/ui/Card';
import { CountStepper } from '@/ui/CountStepper';
import { DateSheet } from '@/ui/DateSheet';
import { Field } from '@/ui/Field';
import { InstallmentEditor } from '@/ui/InstallmentEditor';
import { Sheet } from '@/ui/Sheet';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { toast } from '@/ui/toast';

import {
  amountTooLarge,
  firstSelectableDue,
  maxCountOf,
  type OfferFormState,
  resetAmounts,
  setAmount,
  setCount,
  setDueDate,
  setInstallmentAmount,
} from '../hooks/offerForm';
import { changedDays, dotDay, shortDay } from '../hooks/negotiateText';
import { styles } from './OfferForm.styles';
import { ValueRow } from './OfferTiles';

/** 역할별 낱말(피그마 F3a = 빌리는 사람, F3b = 빌려주는 사람) */
export const FORM_WORDS: Record<PartyRole, { amount: string; due: string; dueNote: string; count: string; ok: string }> = {
  BORROWER: { amount: '빌릴 돈', due: '갚을 기한', dueNote: '이날까지 다 갚아요', count: '몇 번에 나눠 갚을까요', ok: '빌릴 돈과 같아요' },
  LENDER: { amount: '빌려줄 돈', due: '돌려받을 기한', dueNote: '이날까지 다 받아요', count: '몇 번에 나눠 받을까요', ok: '빌려줄 돈과 같아요' },
};

type Props = {
  role: PartyRole;
  form: OfferFormState;
  onChange: (next: OfferFormState) => void;
  /** 오늘(한국 날짜 'YYYY-MM-DD') */
  today: string;
  /** 고치기 전 조건(상대 제안). 주면 바뀐 칸을 표시한다 */
  base?: OfferTerms | null;
  /** 회차 수 아래 「처음엔 똑같이 나눠요, 최대 N회까지」. 첫 제안(F3a s1)만 보이고, 역제안 쓰기(F3a s4 1646:113, F3b s2 1650:777)는 피그마에 없어 뺀다 */
  splitHint?: boolean;
  disabled?: boolean;
  /** 위에 알림창이 뜸. 열어 둔 금액 창과 달력을 닫는다 */
  closeSheets?: boolean;
};

export function OfferForm({ role, form, onChange, today, base, splitHint = true, disabled, closeSheets }: Props) {
  const words = FORM_WORDS[role];
  const [amountOpen, setAmountOpen] = useState(false);
  const [amountDraft, setAmountDraft] = useState('');
  const [dueOpen, setDueOpen] = useState(false);
  if (closeSheets && (amountOpen || dueOpen)) {
    setAmountOpen(false);
    setDueOpen(false);
  }
  const max = Math.max(1, maxCountOf(form, today));

  const amountChanged = base != null && form.amount !== null && form.amount !== base.amount;
  const dueChanged = base != null && form.dueDate !== null && form.dueDate !== base.dueDate;
  const countChanged = base != null && form.count !== base.installments.length;

  const draftWon = Number(amountDraft.replace(/[^0-9]/g, '') || '0');
  const draftTooLarge = amountTooLarge(draftWon);

  return (
    <View style={styles.root}>
      <ValueRow
        label={words.amount}
        value={form.amount !== null ? moneyText(form.amount) : '눌러서 적어요'}
        empty={form.amount === null}
        sub={amountChanged && base ? `${moneyText(base.amount)}에서 바꿈` : form.amount !== null ? koreanWon(form.amount) : undefined}
        changed={amountChanged}
        disabled={disabled}
        onPress={() => {
          setAmountDraft(form.amount !== null ? String(form.amount) : '');
          setAmountOpen(true);
        }}
      />
      <ValueRow
        label={words.due}
        value={form.dueDate ? dotDay(form.dueDate) : '눌러서 골라요'}
        empty={!form.dueDate}
        sub={dueChanged && base && form.dueDate ? `${changedDays(base.dueDate, form.dueDate, today).before}에서 바꿈` : form.dueDate ? words.dueNote : undefined}
        changed={dueChanged}
        disabled={disabled}
        onPress={() => setDueOpen(true)}
      />
      <Card>
        <CountStepper
          label={words.count}
          hint={countChanged && base ? `${base.installments.length}회에서 바꿈` : splitHint ? `처음엔 똑같이 나눠요, 최대 ${max}회까지` : undefined}
          value={form.count}
          min={1}
          max={max}
          unit="회"
          disabled={disabled}
          onChange={(count) => onChange(setCount(form, count, today))}
        />
      </Card>
      {form.amount !== null && form.installments.length > 0 ? (
        <InstallmentEditor
          lines={form.installments.map((item) => ({ key: String(item.seq), name: `${item.seq}회차`, date: shortDay(item.dueDate, today), amount: item.amount }))}
          total={form.amount}
          okText={words.ok}
          disabled={disabled}
          onChangeAmount={(key, amount) => onChange(setInstallmentAmount(form, Number(key), amount))}
          onReset={() => {
            const next = resetAmounts(form);
            onChange(next);
            const part = next.installments[0]?.amount;
            if (part !== undefined) toast(`${moneyText(part)}씩 똑같이 나눴어요`);
          }}
        />
      ) : (
        <View style={styles.empty}>
          <Text style={[styles.emptyText, keepAll]} {...hangulWord}>{`${words.amount}과 ${words.due}을 정하면 회차별 금액을 똑같이 나눠 드려요`}</Text>
        </View>
      )}

      <Sheet
        visible={amountOpen}
        tag={null}
        title={words.amount}
        body={
          <View style={styles.amountBody}>
            <Field
              value={amountDraft}
              onChangeText={(text) => setAmountDraft(text.replace(/[^0-9]/g, '').slice(0, 9))}
              placeholder="원 단위로 적어요"
              error={draftTooLarge ? '1,000만 원까지 적을 수 있어요' : undefined}
              help={draftWon > 0 ? `${moneyText(draftWon)}, ${koreanWon(draftWon)}` : undefined}
              inputProps={{ keyboardType: 'number-pad', autoFocus: true, accessibilityLabel: `${words.amount}, 원 단위` }}
            />
          </View>
        }
        primary={{
          label: '정하기',
          onPress: () => {
            if (draftWon <= 0 || draftTooLarge) return;
            onChange(setAmount(form, draftWon, today));
            setAmountOpen(false);
          },
        }}
        secondary={{ label: '닫기', onPress: () => setAmountOpen(false) }}
        onClose={() => setAmountOpen(false)}
      />
      <DateSheet
        visible={dueOpen}
        title={words.due}
        value={form.dueDate}
        min={firstSelectableDue(today)}
        note={words.dueNote}
        onPick={(date) => {
          onChange(setDueDate(form, date, today));
          setDueOpen(false);
        }}
        onClose={() => setDueOpen(false)}
      />
    </View>
  );
}
