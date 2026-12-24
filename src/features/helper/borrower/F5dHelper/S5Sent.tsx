// F5d s5 답 기다림(12.22 2444:337). 약속 하나에 보낸 요청만. 두 개 이상이면 7k(R7kBundleProgress). 주인 탁유진
// 남은 시간은 약속 상세의 답 기한. 화면이 보이는 동안 5초마다 다시 읽어 답이 오면 저절로 다음 화면이 된다.
// 회차와 말은 실제로 보낸 것(약속 상세의 열린 요청)에서 그린다. 「다른 안」을 보냈으면 요청안과 다르다.
// 아직 못 읽었으면 요청안으로 채우지 않고 불러오는 중으로 둔다.

import { Text, View } from 'react-native';

import { peerCall } from '@/domain/contractDetail';
import { changedRows, hoursLeft, sentItem } from '@/domain/helper';
import type { AssistantDraft } from '@/types';
import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';

import type { CancelTarget } from './hooks/useHelperActions';
import type { HelperData } from './hooks/useHelperData';
import { MessagePart, TimeTile } from './parts/DraftParts';
import { styles } from './parts/DraftParts.styles';
import { HelperFrame } from './parts/HelperFrame';
import { CenterNote, Footer, LinkButton, SmallPill, Stack, Tile } from './parts/HelperTiles';
import { ScheduleLines } from './parts/ScheduleLines';

type Props = {
  data: HelperData;
  draft: AssistantDraft;
  nameOf: (contractId: number) => string;
  tabSpace: number;
  locked: boolean;
  onHome: () => void;
  onCancel: (target: CancelTarget) => void;
};

export function S5Sent({ data, draft, nameOf, tabSpace, locked, onHome, onCancel }: Props) {
  const { contractId } = draft.items[0];
  const call = peerCall(nameOf(contractId));
  const change = data.changeOf(contractId);
  const sent = sentItem(change);
  const cancelId = change?.requesterRole === 'BORROWER' ? change.changeId : undefined;

  return (
    <HelperFrame
      bubble={{ lead: '요청을 보냈어요', title: `${call} 답을\n기다리고 있어요` }}
      pose="peek"
      tabSpace={tabSpace}
      footer={
        <Footer>
          <Button label="홈으로" onPress={onHome} />
          <LinkButton
            label="요청 취소하기"
            // 지금 보는 요청의 번호를 넘긴다. 번호를 아직 모르면 누를 수 없다
            onPress={() => cancelId !== undefined && onCancel({ contractId, batch: false, id: cancelId })}
            disabled={locked || cancelId === undefined}
          />
        </Footer>
      }
    >
      <StepCard header={{ index: 5, total: 5, title: '답 기다림', strong: true }}>
        <Stack>
          <TimeTile name={nameOf(contractId)} left={hoursLeft(change?.expiresAt, data.now)}>
            <SmallPill text="답 기다림" tone="wait" />
            <Text style={[styles.pillNote, keepAll]} {...hangulWord}>{`${call}이 답하면 알려 드릴게요`}</Text>
          </TimeTile>
          <Tile label="보낸 요청">
            {sent ? (
              <>
                <View style={styles.gap8}>
                  <ScheduleLines rows={changedRows(sent.before, sent.after)} />
                </View>
                {sent.message ? (
                  <View style={styles.gap8}>
                    <MessagePart label={`${call}께 보낸 말`} text={sent.message} />
                  </View>
                ) : null}
              </>
            ) : (
              <CenterNote muted text="불러오는 중이에요" />
            )}
          </Tile>
          <CenterNote text="답하기 전까지는 원래 약속 그대로예요" />
        </Stack>
      </StepCard>
    </HelperFrame>
  );
}
