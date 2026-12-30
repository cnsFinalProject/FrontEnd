// F5d s1 약속 고르기(12.22 2444:74)와 같은 틀의 b4 고를 수 없음, b7 거절된 뒤, b13 연체 중. 주인 탁유진
// 체크한 약속 가운데 하나(밀린 약속 > 모자란 약속 > 처음 고른 약속)를 카드로 보인다. 체크가 없으면 목록부터 보인다.
// 손대기 전의 체크는 firstPicked 를 따라간다(새로 들어온 직후 옛 값으로 그렸어도 새로 읽으면 맞는다). 손으로 고른 뒤에는 다시 읽어도 그대로 둔다. 그사이 고를 수 없게 된 약속은 체크에서 뺀다.

import { useState } from 'react';
import { Text } from 'react-native';

import { focusContract, focusView, pickRow, rejectionView, runLead, type Bubble } from '@/domain/helper';
import type { AssistantLatest } from '@/types';
import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';

import type { HelperData } from './hooks/useHelperData';
import { ContractRows } from './parts/ContractRows';
import { HelperFrame, type HelperPose } from './parts/HelperFrame';
import { CenterNote, Footer, LinkButton, MessageBubble, Notice, Stack, Tile } from './parts/HelperTiles';
import { DueTile, LackCard } from './parts/RepayCards';
import { styles } from './parts/RepayCards.styles';

type Props = {
  data: HelperData;
  latest: AssistantLatest;
  /** b7 거절된 뒤 */
  rejected: boolean;
  first: readonly number[];
  tabSpace: number;
  busy: boolean;
  /** 다른 요청을 하는 중 */
  locked: boolean;
  onStart: (contractIds: number[]) => void;
  onClose: () => void;
};

const NOTHING: Bubble = { lead: '약속 고르기', title: '어떤 약속을\n같이 볼까요?' };
const NO_CHOICE: Bubble = { lead: '약속 고르기', title: '지금은 고를 수 있는\n약속이 없어요' };

export function S1Pick({ data, latest, rejected, first, tabSpace, busy, locked, onStart, onClose }: Props) {
  /** 손으로 고른 약속. 아직 누르지 않았으면 null */
  const [chosen, setChosen] = useState<readonly number[] | null>(null);
  const { contracts, lastRejection } = latest;
  const picked = (chosen ?? first).filter((id) => contracts.some((item) => item.contractId === id && item.selectable));
  const rows = contracts.map((item) => pickRow(item, data.listOf(item.contractId), data.detailOf(item.contractId)));
  const none = contracts.every((item) => !item.selectable);
  const focus = focusContract(contracts, picked, data.isLate);
  const view = focus ? focusView(focus, data.listOf(focus.contractId)?.installments, data.today) : null;
  const refusal = rejected ? lastRejection : null;
  const refused = refusal ? contracts.find((item) => item.contractId === refusal.contractId) : undefined;
  const refuser = refused?.lenderName;
  const rejection = refusal ? rejectionView(refusal, refuser, data.rejection.ended, data.rejection.until) : null;

  const bubble =
    refusal && refuser
      ? { lead: runLead([{ name: refuser, items: data.listOf(refusal.contractId)?.installments, lackDate: refused?.shortfall?.date }]), title: '다시 같이\n짜 볼까요?' }
      : none
        ? NO_CHOICE
        : (view?.bubble ?? NOTHING);
  const pose: HelperPose = rejection ? 'peek' : none || view?.kind === 'late' ? 'scratchSweat' : 'calendarMoney';
  const toggle = (id: number) =>
    setChosen((now) => {
      const ids = now ?? first;
      return ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id];
    });
  const reason = none ? '고를 수 있는 약속이 없어요' : picked.length === 0 ? '약속을 골라 주세요' : null;

  return (
    <HelperFrame
      bubble={bubble}
      pose={pose}
      tabSpace={tabSpace}
      footer={
        <Footer reason={reason}>
          <Button
            label={rejection ? '요청안 다시 만들어 줘요' : '요청안 만들어 줘요'}
            onPress={() => onStart(picked)}
            busy={busy}
            faded={picked.length === 0 || (locked && !busy)}
            accessibilityHint={reason ?? undefined}
          />
          <LinkButton label="닫기" onPress={onClose} />
        </Footer>
      }
    >
      <StepCard header={{ index: 1, total: 5, title: '약속 고르기', strong: true }}>
        <Stack>
          {rejection ? (
            <Tile>
              <Stack>
                <Text style={styles.dueTitle} accessibilityRole="header">
                  {rejection.title}
                </Text>
                {rejection.reason ? <MessageBubble text={rejection.reason} /> : null}
                <Text style={styles.rejectionNote}>{rejection.note}</Text>
              </Stack>
            </Tile>
          ) : null}
          {view?.card ? <LackCard card={view.card} /> : null}
          {view?.tile ? <DueTile tile={view.tile} balance={view.balance} late={view.kind === 'late'} /> : null}
          <Tile label="내가 빌린 약속">
            <ContractRows rows={rows} picked={picked} onToggle={toggle} disabled={locked} />
          </Tile>
          {view?.kind === 'late' ? <Notice title="새 일정에 서명하기 전까지 연체는 그대로예요" /> : null}
          <CenterNote small text="내가 보내기 전까지는 아무것도 바뀌지 않아요" />
        </Stack>
      </StepCard>
    </HelperFrame>
  );
}
