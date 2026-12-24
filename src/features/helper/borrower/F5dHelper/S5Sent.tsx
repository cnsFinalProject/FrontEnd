// F5d s5 답 기다림(12.22 2444:337)과 b10 두 분 답 기다림(2444:2498). 주인 탁유진
// 남은 시간은 약속 상세의 답 기한(묶음이면 API-CTR-37). 화면이 보이는 동안 5초마다 다시 읽어 답이 오면 저절로 다음 화면이 된다.
// 회차와 말은 실제로 보낸 것(약속 상세의 열린 요청, 묶음 상태)에서 그린다. 「다른 안」을 보냈으면 요청안과 다르다.
// 아직 못 읽었으면 요청안으로 채우지 않고 불러오는 중으로 둔다.
// 묶음에서 모두 수락했고 내 서명 차례(SIGN_CHANGE)인 약속이 있으면 큰 버튼이 「새 차용증 보고 서명하기」가 되어 그 약속으로 간다.
// 상대가 먼저 서명하므로(명세 SIGN_ORDER) 내 차례가 아니면 「홈으로」. 확정 전이라 「요청 취소하기」는 그대로 있다(명세 F-AI-06, API-CTR-35).

import { Fragment } from 'react';
import { Text, View } from 'react-native';

import { peerCall } from '@/domain/contractDetail';
import { batchBubble, batchRow, changedRows, hoursLeft, peopleWord, sentItem } from '@/domain/helper';
import type { AssistantDraft } from '@/types';
import { Button } from '@/ui/Button';
import { DashedLine } from '@/ui/DashedLine';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';

import type { CancelTarget } from './hooks/useHelperActions';
import type { HelperData } from './hooks/useHelperData';
import { MessagePart, TimeTile } from './parts/DraftParts';
import { styles } from './parts/DraftParts.styles';
import { HelperFrame, LOADING_BUBBLE } from './parts/HelperFrame';
import { CenterNote, Footer, LinkButton, MessageBubble, PersonPill, SmallPill, Stack, Tile } from './parts/HelperTiles';
import { ScheduleLines } from './parts/ScheduleLines';

type Props = {
  data: HelperData;
  draft: AssistantDraft;
  nameOf: (contractId: number) => string;
  tabSpace: number;
  locked: boolean;
  onHome: () => void;
  onCancel: (target: CancelTarget) => void;
  onSign: (contractId: number) => void;
};

export function S5Sent({ data, draft, nameOf, tabSpace, locked, onHome, onCancel, onSign }: Props) {
  const { items } = draft;
  const [first] = items;
  const many = items.length > 1;
  const call = peerCall(nameOf(first.contractId));
  const people = peopleWord(items.length);
  const change = data.changeOf(first.contractId);
  // 묶음 상태를 아직 못 읽었으면 약속 상세의 요청으로
  const rows = data.batch
    ? data.batch.items.map((item) => batchRow(item.contractId, item.lenderName, item, data.now))
    : items.map(({ contractId }) => batchRow(contractId, nameOf(contractId), data.changeOf(contractId), data.now));
  // 한 분이 거절한 것을 묶음 상태에서 먼저 봤다. 마지막 실행까지 읽으면 b7 로 바뀌므로, 그동안 기다린다거나 수락하면이라고 말하지 않는다
  const over = many && rows.some((row) => row.over);
  const allAccepted = many && rows.every((row) => row.tone === 'olive');
  const turn = allAccepted ? items.find(({ contractId }) => data.detailOf(contractId)?.myAction === 'SIGN_CHANGE') : undefined;
  const cancelId = many ? data.batchId : change?.requesterRole === 'BORROWER' ? change.changeId : undefined;

  return (
    <HelperFrame
      bubble={over ? LOADING_BUBBLE : many ? batchBubble(items.length, allAccepted, turn !== undefined) : { lead: '요청을 보냈어요', title: `${call} 답을\n기다리고 있어요` }}
      pose="peek"
      tabSpace={tabSpace}
      footer={
        <Footer>
          {turn ? <Button label="새 차용증 보고 서명하기" onPress={() => onSign(turn.contractId)} /> : <Button label="홈으로" onPress={onHome} />}
          <LinkButton
            label="요청 취소하기"
            // 지금 보는 요청의 번호를 넘긴다. 번호를 아직 모르면 누를 수 없다
            onPress={() => cancelId !== undefined && onCancel({ contractId: first.contractId, batch: many, id: cancelId })}
            disabled={locked || over || cancelId === undefined}
          />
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
                    <SmallPill text={row.pill} tone={row.tone} back={row.left} />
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
            const item = sentItem(one, data.changeOf(one.contractId), data.batch);
            const who = peerCall(nameOf(one.contractId));
            const label = many ? `${who}께 보낸 요청` : '보낸 요청';
            if (!item) {
              return (
                <Tile key={one.contractId} label={label}>
                  <CenterNote muted text="불러오는 중이에요" />
                </Tile>
              );
            }
            return (
              <Tile key={one.contractId} label={label}>
                <View style={styles.gap8}>
                  <ScheduleLines rows={changedRows(item.before, item.after)} />
                </View>
                {item.message ? <View style={styles.gap8}>{many ? <MessageBubble text={item.message} /> : <MessagePart label={`${who}께 보낸 말`} text={item.message} />}</View> : null}
              </Tile>
            );
          })}
          {over ? (
            <CenterNote text="원래 약속은 그대로예요" />
          ) : allAccepted ? (
            <>
              {turn ? null : <CenterNote text="서명할 차례가 되면 알려 드릴게요" />}
              <CenterNote muted={!turn} text={`새 차용증 ${items.length}장에 모두 서명해야\n함께 바뀌어요`} />
            </>
          ) : many ? (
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
