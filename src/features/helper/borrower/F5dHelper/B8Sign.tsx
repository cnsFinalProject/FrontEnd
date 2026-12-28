// F5d b8 서명할 차례(12.22 2444:2286): 상대가 수락하고 먼저 서명함, 내 서명이 남음. 주인 탁유진
// 새 차용증은 수락한 사람이 먼저 서명한다(명세 SIGN_ORDER). 그래서 「도윤님 서명함」과 「도윤님이 먼저 서명했어요」는 내 할 일이 SIGN_CHANGE 일 때만 그린다.
// 수락은 했지만 아직 내 차례가 아니면(상대 서명 전) 같은 틀에 기다림 글과 「홈으로」.
// 새 차용증 번호는 문서 목록에서 이 변경 요청(changeId)의 차용증. 못 읽으면 번호 줄만 뺀다. 「보기 ›」는 차용증 보기(F4n, 7n)로 간다.
// 서명은 여기서 하지 않고 7a(진성민, WBS 4.6.1)에서 한다. 그 화면이 생기기 전까지 버튼은 흐리게 잠그고 까닭을 보인다(domain/helper signScreens.paper).

import { View } from 'react-native';

import { peerCall } from '@/domain/contractDetail';
import { hoursLeft, scheduleRows, sentItem, SIGN_NOT_READY, signScreens } from '@/domain/helper';
import { newPaper } from '@/domain/helperBundle';
import { LinkTile } from '@/features/contract/shared/parts/LinkTile';
import type { AssistantDraft } from '@/types';
import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';

import type { HelperData } from './hooks/useHelperData';
import { TimeTile } from './parts/DraftParts';
import { styles } from './parts/DraftParts.styles';
import { HelperFrame } from './parts/HelperFrame';
import { CenterNote, Footer, SmallPill, Stack, Tile } from './parts/HelperTiles';
import { ScheduleLines } from './parts/ScheduleLines';

type Props = {
  data: HelperData;
  draft: AssistantDraft;
  nameOf: (contractId: number) => string;
  tabSpace: number;
  onHome: () => void;
  onOpenPaper: (contractId: number) => void;
  onSign: (contractId: number) => void;
};

export function B8Sign({ data, draft, nameOf, tabSpace, onHome, onOpenPaper, onSign }: Props) {
  const [planned] = draft.items;
  const name = nameOf(planned.contractId);
  const call = peerCall(name);
  const contract = data.detailOf(planned.contractId);
  const change = data.changeOf(planned.contractId);
  const item = sentItem(change);
  const myTurn = contract?.myAction === 'SIGN_CHANGE';
  const paper = newPaper(data.documentsOf(planned.contractId), change?.changeId);
  const notReady = myTurn && !signScreens.paper ? SIGN_NOT_READY : null;
  return (
    <HelperFrame
      bubble={{ lead: `${call}이 수락했어요`, title: myTurn ? '새 차용증에\n서명해 주세요' : `${call} 서명을\n기다리고 있어요` }}
      pose="handsUp"
      tabSpace={tabSpace}
      footer={
        <Footer reason={notReady}>
          {myTurn ? (
            <Button label="새 차용증 보고 서명하기" onPress={() => onSign(planned.contractId)} faded={notReady !== null} accessibilityHint={notReady ?? undefined} />
          ) : (
            <Button label="홈으로" onPress={onHome} />
          )}
        </Footer>
      }
    >
      <StepCard header={{ title: myTurn ? '서명할 차례' : '서명 기다림' }}>
        <Stack>
          <TimeTile name={name} left={hoursLeft(change?.signDueAt, data.now)}>
            {myTurn ? (
              <>
                <SmallPill text={`${call} 서명함`} tone="olive" />
                <SmallPill text="내 서명 남음" tone="wait" />
              </>
            ) : (
              <SmallPill text="수락했어요" tone="olive" />
            )}
          </TimeTile>
          {item ? (
            <Tile label="바뀌는 회차">
              <View style={styles.gap8}>
                <ScheduleLines rows={scheduleRows(item.before, item.after)} badges />
              </View>
            </Tile>
          ) : null}
          <LinkTile
            icon="document"
            title="새 차용증"
            code={paper?.docNo}
            lines={[myTurn ? `${call}이 먼저 서명했어요` : null]}
            action="보기 ›"
            actionLabel="새 차용증 보기"
            onPress={() => onOpenPaper(planned.contractId)}
          />
          <CenterNote text="두 사람이 서명해야 새 일정으로 바뀌어요" />
        </Stack>
      </StepCard>
    </HelperFrame>
  );
}
