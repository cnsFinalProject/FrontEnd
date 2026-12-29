// 조건 쓰기 구역(머리 말풍선 + 판(OfferForm, 협상 횟수) + 보낼 말 + 보내기 버튼 + 합계, 확인 알림창), 주인 진성민
// F3a s1(첫 제안), F3a s4(고쳐서 다시 보내기), F3b s2(역제안 쓰기), 거둔 뒤나 합의를 푼 뒤 다시 쓰기가 같이 쓴다. 알림창 글은 화면마다 달라 dialogs 로 받는다
// (F3a a1, a2, a2b / F3b a7, a4). 보내기를 누르면: 빈 칸 → 토스트, 합계 안 맞음 → 합계 알림창, 역제안인데 남은 수 0 → onUsedUp, 아니면 확인 알림창 → 보내기.
// 거둔 뒤 다시 쓰는 구역에서 남은 역제안이 0 이면(usedUpBlocked) 답할 상대 제안이 없어 a1 을 띄울 수 없으므로, 칸과 보내기를 막고 안내와 「홈으로」를 둔다.

import { useState, type ComponentType } from 'react';
import { Text, View } from 'react-native';

import { kstDateOf } from '@/domain/dates';
import type { OfferTerms, PartyRole } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import type { OtterPose } from '@/ui/Otter';
import { StepCard } from '@/ui/StepCard';
import { toast } from '@/ui/toast';

import { counterUsedUp } from '../hooks/negotiateStage';
import { formFromTerms, formProblem, formTerms, resetAmounts, type OfferFormState } from '../hooks/offerForm';
import type { NegotiateFlow } from '../hooks/useNegotiateFlow';
import { MessageField } from './MessageField';
import { FORM_WORDS, OfferForm } from './OfferForm';
import { CounterTile } from './OfferTiles';
import { styles } from './WriteOffer.styles';

export type SumDialogProps = { visible: boolean; onClose: () => void; onReset: () => void; sum: number; amount: number };
export type ConfirmDialogProps = {
  visible: boolean;
  onClose: () => void;
  onSend: () => void;
  terms: OfferTerms | null;
  counterRemaining: number | null | undefined;
  /** 오늘(한국 날짜). 기한이 1년 넘게 남았으면 해를 붙인다 */
  today: string;
  busy: boolean;
};

type Props = {
  role: PartyRole;
  peerName: string;
  peerCall: string;
  flow: NegotiateFlow;
  /** 처음 채울 조건(상대 제안, 내가 거둔 제안, 풀린 합의안). 없으면 빈 칸 */
  initial: OfferTerms | null;
  /** 바뀐 칸을 표시할 기준(역제안이면 상대 제안) */
  compareTo: OfferTerms | null;
  /** 이번에 보내는 것이 역제안인지(남은 수를 쓰고, 확인 알림창이 달라짐) */
  counter: boolean;
  counterRemaining: number | null | undefined;
  /** 머리 사람 줄 뒤 글(「님에게 먼저 제안해요」) */
  lead: string;
  /** 머리 큰 문장. 쓰는 중 빌릴 돈을 넣는다(「30만 원을\n어떻게 갚을까요?」) */
  title: (form: OfferFormState) => string;
  otter: OtterPose;
  /** 보내기 버튼 글(「제안 보내기」, 「역제안 보내기」) */
  sendLabel: string;
  /** 판 아래 작은 글(F3a s1 「빌린 돈은 내 주계좌로 받아요」) */
  note?: string;
  messagePlaceholder: string;
  /** 「고치지 않고 돌아가기」(역제안 쓰는 중만) */
  onBack?: () => void;
  /** 역제안인데 남은 수가 0 일 때(받은 제안 구역의 a1) */
  onUsedUp: () => void;
  /** 쓰기 구역에서 남은 역제안이 0(negotiateStage.writeBlockedByCounter). 칸과 보내기를 막고 안내를 보인다 */
  usedUpBlocked?: boolean;
  SumDialog: ComponentType<SumDialogProps>;
  ConfirmDialog: ComponentType<ConfirmDialogProps>;
};

export function WriteOffer(props: Props) {
  const { role, peerName, peerCall, flow, initial, compareTo, counter, counterRemaining, lead, title, otter, sendLabel, note, messagePlaceholder, onBack, onUsedUp, usedUpBlocked = false, SumDialog, ConfirmDialog } = props;
  const words = FORM_WORDS[role];
  const today = kstDateOf(flow.now);
  const [form, setForm] = useState<OfferFormState>(() => formFromTerms(initial));
  const [message, setMessage] = useState('');
  const [messageOpen, setMessageOpen] = useState(false);
  const [sumOpen, setSumOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const terms = formTerms(form);
  // 실패, 못 읽음, 끝남 알림창이 뜨면 열어 둔 창을 닫는다(겹치지 않게, 알림창이 닫힌 뒤 다시 열리지 않게)
  if (flow.noticeOpen && (sumOpen || confirmOpen)) {
    setSumOpen(false);
    setConfirmOpen(false);
  }
  const locked = flow.busy || usedUpBlocked;

  const onSend = () => {
    const problem = formProblem(form, today);
    if (problem === 'MISSING_AMOUNT') return toast(`${words.amount}을 적어 주세요`);
    if (problem === 'MISSING_DUE') return toast(`${words.due}을 골라 주세요`);
    if (problem === 'SUM') return setSumOpen(true);
    if (problem === 'INSTALLMENT_ZERO') return toast('회차마다 1원 이상이어야 해요');
    if (problem === 'AMOUNT' || problem === 'INSTALLMENT_AMOUNT') return toast('1,000만 원까지 보낼 수 있어요');
    if (problem === 'PAST_DATE') return toast('지난 회차 날짜가 있어요', { sub: `${words.due}을 다시 골라 주세요` });
    if (problem) return toast('조건을 다시 확인해 주세요', { sub: '기한은 내일부터, 회차는 한 달에 한 번까지예요' });
    if (counter && counterUsedUp(counterRemaining)) return onUsedUp();
    setConfirmOpen(true);
  };

  return (
    <View style={styles.root}>
      <BubbleHeader otter={otter} lead={{ kind: 'person', name: peerName, text: lead }} title={title(form)} />
      <StepCard>
        <OfferForm role={role} form={form} onChange={setForm} today={today} base={compareTo} splitHint={!counter} disabled={locked} closeSheets={flow.noticeOpen} />
        {counter ? <CounterTile remaining={counterRemaining} /> : null}
      </StepCard>
      <View style={styles.actions}>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        <MessageField
          peerCall={peerCall}
          value={message}
          onChange={setMessage}
          open={messageOpen}
          onOpen={() => setMessageOpen(true)}
          placeholder={messagePlaceholder}
          disabled={locked}
        />
        {flow.termsError ? <Text style={styles.error}>{flow.termsError}</Text> : null}
        {usedUpBlocked ? <Text style={styles.error}>{'역제안을 5번 다 써서\n더 보낼 수 없어요'}</Text> : null}
        <Button label={sendLabel} onPress={onSend} busy={flow.sending} disabled={locked && !flow.sending} />
        {onBack ? <Button kind="text" label="고치지 않고 돌아가기" onPress={onBack} disabled={flow.busy} /> : null}
        {usedUpBlocked ? <Button kind="text" label="홈으로" onPress={flow.goHome} /> : null}
      </View>

      <SumDialog
        visible={sumOpen}
        sum={form.installments.reduce((total, item) => total + item.amount, 0)}
        amount={form.amount ?? 0}
        onClose={() => setSumOpen(false)}
        onReset={() => {
          setForm(resetAmounts(form));
          setSumOpen(false);
        }}
      />
      <ConfirmDialog
        visible={confirmOpen}
        terms={terms}
        counterRemaining={counterRemaining}
        today={today}
        busy={flow.sending}
        onClose={() => setConfirmOpen(false)}
        onSend={() => {
          if (terms) flow.sendOffer(terms, message, () => setConfirmOpen(false));
        }}
      />
    </View>
  );
}
