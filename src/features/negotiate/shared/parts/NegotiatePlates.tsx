// 협상 판(구역 하나 = 판 하나) 세 가지, F3a, F3b 가 같이 쓴다. 피그마 1208 프론트 F3a 1258:3078, F3b 1258:3497, 주인 진성민
// ReceivedPlate = 받은 제안(F3a s3, F3b s1, s4): 보낸 말, 값 줄 또는 바뀐 칸, 회차별 금액, 협상 횟수
// SentPlate     = 보낸 제안 답 기다림(F3a s2, s5 = 요약 타일 / F3b s3 = 바뀐 칸): 남은 시간, 조건, 협상 횟수
// WaitingPlate  = 상대 차례인데 열린 내 제안이 없음(F3b 첫 제안 전 = F2a s5 같은 글, 상대가 거둔 뒤). 피그마에 없는 구역이라 머리 말풍선 글은 새로 씀
// 역할마다 다른 낱말은 FORM_WORDS(OfferForm), 버튼과 알림창은 화면(F3aPropose, F3bRespond)이 붙인다.

import { Text, View } from 'react-native';

import { moneyText } from '@/domain/money';
import type { Offer, PartyRole } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { HomeIcon } from '../../../connect/shared/parts/ConnectIcons';
import { changedDays, dayText, offeredOn } from '../hooks/negotiateText';
import { changedLines, hasChanges, termsChanges } from '../hooks/termsDiff';
import { styles } from './NegotiatePlates.styles';
import { FORM_WORDS } from './OfferForm';
import { ChangedRow, CounterTile, InstallmentRows, MessageTile, SentTermsTile, TimeLeftTile, ValueRow } from './OfferTiles';

/** 첫 회차 날짜 줄 이름: 첫 갚는 날 / 첫 받는 날 */
const FIRST_DAY: Record<PartyRole, string> = { BORROWER: '첫 갚는 날', LENDER: '첫 받는 날' };

/** 직전 제안과 바뀐 칸들(빌릴 돈, 기한, 첫 날, 회차 수). 없으면 null */
function Changes({ role, offer, previous }: { role: PartyRole; offer: Offer; previous: Offer | null }) {
  const changes = termsChanges(previous?.terms, offer.terms);
  if (!hasChanges(changes)) return null;
  const words = FORM_WORDS[role];
  const due = changes.dueDate && changedDays(changes.dueDate.before, changes.dueDate.after, offeredOn(offer));
  const first = changes.firstDate && changedDays(changes.firstDate.before, changes.firstDate.after, offeredOn(offer));
  return (
    <>
      {changes.amount ? <ChangedRow label={words.amount} before={moneyText(changes.amount.before)} after={moneyText(changes.amount.after)} /> : null}
      {due ? <ChangedRow label={words.due} before={due.before} after={due.after} /> : null}
      {first ? <ChangedRow label={FIRST_DAY[role]} before={first.before} after={first.after} /> : null}
      {changes.count ? <ChangedRow label="회차" before={`${changes.count.before}회`} after={`${changes.count.after}회`} /> : null}
    </>
  );
}

/** 바뀐 칸이 없거나 직전 제안을 모를 때: 빌릴 돈, 기한 값 줄(피그마 F3b s1) */
function Values({ role, offer }: { role: PartyRole; offer: Offer }) {
  const words = FORM_WORDS[role];
  return (
    <>
      <ValueRow label={words.amount} value={moneyText(offer.terms.amount)} />
      <ValueRow label={words.due} value={dayText(offer.terms.dueDate, offeredOn(offer))} />
    </>
  );
}

type ReceivedProps = {
  role: PartyRole;
  offer: Offer;
  /** 직전 제안(API-CTR-17). 없으면 값 줄로 */
  previous: Offer | null;
  peerCall: string;
  counterRemaining: number | null | undefined;
};

export function ReceivedPlate({ role, offer, previous, peerCall, counterRemaining }: ReceivedProps) {
  const changed = previous !== null && hasChanges(termsChanges(previous.terms, offer.terms));
  return (
    <StepCard>
      <MessageTile peerCall={peerCall} message={offer.message} at={offer.createdAt} />
      {changed ? <Changes role={role} offer={offer} previous={previous} /> : <Values role={role} offer={offer} />}
      <InstallmentRows offer={offer} right={changed ? undefined : `${offer.terms.installments.length}회`} before={changedLines(previous?.terms, offer.terms)} />
      <CounterTile remaining={counterRemaining} />
    </StepCard>
  );
}

type SentProps = {
  role: PartyRole;
  offer: Offer;
  previous: Offer | null;
  now: number;
  turnExpiresAt: string | null | undefined;
  counterRemaining: number | null | undefined;
  /** summary = 보낸 제안 요약 타일(F3a s2, s5), changes = 바뀐 칸 + 회차별 금액(F3b s3) */
  variant: 'summary' | 'changes';
};

export function SentPlate({ role, offer, previous, now, turnExpiresAt, counterRemaining, variant }: SentProps) {
  // 요약 타일(F3a s2, s5)은 피그마대로 바뀐 표시가 없다
  const before = variant === 'changes' ? changedLines(previous?.terms, offer.terms) : undefined;
  const label = offer.round > 1 ? '보낸 역제안' : `보낸 ${offer.round}차 제안`;
  const changed = previous !== null && hasChanges(termsChanges(previous.terms, offer.terms));
  return (
    <StepCard>
      <TimeLeftTile deadline={turnExpiresAt} sentAt={offer.createdAt} now={now} />
      {variant === 'summary' || !changed ? (
        <SentTermsTile label={label} offer={offer} before={before} />
      ) : (
        <>
          <Changes role={role} offer={offer} previous={previous} />
          <InstallmentRows offer={offer} before={before} />
        </>
      )}
      <CounterTile remaining={counterRemaining} />
    </StepCard>
  );
}

type WaitingProps = {
  peerName: string;
  peerCall: string;
  /** 상대가 제안을 거둔 뒤면 true */
  peerWithdrew: boolean;
  counterRemaining: number | null | undefined;
  onHome: () => void;
};

export function WaitingPlate({ peerName, peerCall, peerWithdrew, counterRemaining, onHome }: WaitingProps) {
  return (
    <View style={styles.section}>
      <BubbleHeader
        otter="phone"
        lead={{ kind: 'person', name: peerName, text: peerWithdrew ? '님이 제안을 거뒀어요' : '님과 연결됐어요' }}
        title={peerWithdrew ? '다시 보낼 때까지\n기다려요' : '조건이 오면\n알려 드릴게요'}
      />
      <StepCard>
      <View style={styles.wait}>
        <Text style={styles.waitBig}>
          {peerWithdrew ? `${peerCall}님이\n다시 쓰고 있어요` : `이제 ${peerCall}님이\n조건을 작성 중이에요`}
        </Text>
        <Text style={styles.waitNote}>{peerWithdrew ? '거둔 제안은 볼 수 없어요' : '받은 조건에 답하면 협상이 이어져요'}</Text>
      </View>
      <CounterTile remaining={counterRemaining} />
      <Button kind="white" label="홈에서 기다리기" icon={<HomeIcon size={size.icon} color={colors.action} />} onPress={onHome} />
      </StepCard>
    </View>
  );
}
