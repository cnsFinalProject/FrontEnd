// F5d s5 답 기다림(12.22 2444:337)과 b10 두 분 답 기다림(2444:2498). 주인 탁유진
// 남은 시간은 약속 상세의 답 기한(묶음이면 API-CTR-37). 화면이 보이는 동안 5초마다 다시 읽어 답이 오면 저절로 다음 화면이 된다.
// 회차와 말은 실제로 보낸 것(약속 상세의 열린 요청, 묶음 상태)에서 그린다. 「다른 안」을 보냈으면 요청안과 다르다.
// 묶음에서 모두 수락했으면(signDueAt) 큰 버튼이 「새 차용증 보고 서명하기」가 된다. 확정 전이라 「요청 취소하기」는 그대로 있다(명세 F-AI-06, API-CTR-35).

import { Fragment } from 'react';
import { Text, View } from 'react-native';

import { peerCall } from '@/domain/contractDetail';
import { batchRows, changedRows, hoursLeft, peopleWord, sentItem, type BatchRow } from '@/domain/helper';
import type { AssistantDraft } from '@/types';
import { Button } from '@/ui/Button';
import { DashedLine } from '@/ui/DashedLine';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';

import type { HelperData } from './hooks/useHelperData';
import { MessagePart, TimeTile } from './parts/DraftParts';
import { styles } from './parts/DraftParts.styles';
import { HelperFrame } from './parts/HelperFrame';
import { CenterNote, Footer, LinkButton, MessageBubble, PersonPill, SmallPill, Stack, Tile } from './parts/HelperTiles';
import { ScheduleLines } from './parts/ScheduleLines';

type Props = {
  data: HelperData;
  draft: AssistantDraft;
  nameOf: (contractId: number) => string;
  tabSpace: number;
  locked: boolean;
  onHome: () => void;
  onCancel: (contractId: number) => void;
  onSign: (contractId: number) => void;
};

export function S5Sent({ data, draft, nameOf, tabSpace, locked, onHome, onCancel, onSign }: Props) {
  const { items } = draft;
  const [first] = items;
  const many = items.length > 1;
  const call = peerCall(nameOf(first.contractId));
  const people = peopleWord(items.length);
  const allAccepted = many && Boolean(data.batch?.signDueAt);
  const rows = many ? (data.batch ? batchRows(data.batch, data.now) : rowsFromContracts(data, draft, nameOf)) : [];
  const change = data.detailOf(first.contractId)?.pendingChange;

  return (
    <HelperFrame
      bubble={many ? { lead: `요청 ${items.length}장을 보냈어요`, title: `${people} 답을\n기다리고 있어요` } : { lead: '요청을 보냈어요', title: `${call} 답을\n기다리고 있어요` }}
      pose="peek"
      tabSpace={tabSpace}
      footer={
        <Footer>
          {allAccepted ? <Button label="새 차용증 보고 서명하기" onPress={() => onSign(first.contractId)} /> : <Button label="홈으로" onPress={onHome} />}
          <LinkButton label="요청 취소하기" onPress={() => onCancel(first.contractId)} disabled={locked} />
        </Footer>
      }
    >
      <StepCard header={{ index: 5, total: 5, title: '답 기다림', strong: true }}>
        <Stack>
          {many ? (
            <Tile label="받는 사람별 상태">
              {rows.map((row, index) => (
                <Fragment key={row.contractId}>
                  {index > 0 ? <DashedLine /> : null}
                  <View style={styles.batchRow}>
                    <PersonPill name={row.name} />
                    <SmallPill text={row.pill} tone={row.answered ? 'olive' : 'wait'} back={row.left} />
                  </View>
                </Fragment>
              ))}
            </Tile>
          ) : (
            <TimeTile name={nameOf(first.contractId)} left={hoursLeft(change?.expiresAt, data.now)}>
              <SmallPill text="답 기다림" tone="wait" />
              <Text style={[styles.pillNote, keepAll]} {...hangulWord}>{`${call}이 답하면 알려 드릴게요`}</Text>
            </TimeTile>
          )}
          {items.map((one) => {
            const item = sentItem(one, data.detailOf(one.contractId)?.pendingChange, data.batch);
            const who = peerCall(nameOf(item.contractId));
            return (
              <Tile key={item.contractId} label={many ? `${who}께 보낸 요청` : '보낸 요청'}>
                <View style={styles.gap8}>
                  <ScheduleLines rows={changedRows(item.before, item.after)} />
                </View>
                {item.message ? <View style={styles.gap8}>{many ? <MessageBubble text={item.message} /> : <MessagePart label={`${who}께 보낸 말`} text={item.message} />}</View> : null}
              </Tile>
            );
          })}
          {many ? (
            <>
              <CenterNote text={`${people}이 수락하면\n새 차용증 ${items.length}장에 한 번에 서명할 수 있어요`} />
              <CenterNote muted text={`한 분이라도 거절하면 ${items.length === 2 ? '둘 다' : '모두'} 원래 약속 그대로예요`} />
            </>
          ) : (
            <CenterNote text="답하기 전까지는 원래 약속 그대로예요" />
          )}
        </Stack>
      </StepCard>
    </HelperFrame>
  );
}

/** 묶음 상태를 아직 못 읽었으면 약속 상세의 요청으로 */
function rowsFromContracts(data: HelperData, draft: AssistantDraft, nameOf: (contractId: number) => string): BatchRow[] {
  return draft.items.map(({ contractId }) => {
    const change = data.detailOf(contractId)?.pendingChange;
    const answered = change?.status === 'ACCEPTED';
    const left = answered ? null : hoursLeft(change?.expiresAt, data.now);
    return { contractId, name: nameOf(contractId), answered, pill: answered ? '수락했어요' : '답 기다림', left: left ? `${left} 남음` : null };
  });
}
