// F5d s4 요청안(12.22 2444:239)과 b5 일부 못 불러옴, b6 보낼 수 없음, b11 거절 뒤 다시 짠 안. 주인 탁유진
// 약속이 하나인 안만 온다. 두 개 이상인 안이 하나라도 있으면 7j(R7jBundleSend).
// 회차, 금액, 자동 확인, 남은 횟수는 서버 값 그대로 보인다. 하나라도 확인되지 않으면 보내기를 흐리게 하고 이유를 버튼 위에 적는다.
// 「다른 안 보기」는 같은 자리에서 다음 안을 보인다(끝나면 첫 안). 보내기는 지금 보이는 안을 보낸다.

import { useState } from 'react';
import { Text, View } from 'react-native';

import {
  beforeLine,
  blockedReason,
  changesLeftText,
  checkRows,
  draftBubble,
  draftCard,
  draftOptionAt,
  isIncomeUnknown,
  nextOptionIndex,
  optionKey,
  rejectedLine,
  scheduleRows,
  warningView,
} from '@/domain/helper';
import { peerCall } from '@/domain/contractDetail';
import { SectionTitle } from '@/features/contract/borrower/parts/HelperConsent';
import { FitText } from '@/features/contract/shared/parts/FitText';
import type { AssistantDraft, AssistantDraftItem, AssistantLatest } from '@/types';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';

import type { HelperActions } from './hooks/useHelperActions';
import type { HelperData } from './hooks/useHelperData';
import { MessagePart } from './parts/DraftParts';
import { styles } from './parts/DraftParts.styles';
import { HelperFrame } from './parts/HelperFrame';
import { CheckLine, Footer, LinkButton, LinkRow, Notice, SmallButton, Stack, Tile, WellRow } from './parts/HelperTiles';
import { DraftCard } from './parts/RepayCards';
import { ScheduleLines } from './parts/ScheduleLines';

type Props = {
  data: HelperData;
  latest: AssistantLatest;
  draft: AssistantDraft;
  nameOf: (contractId: number) => string;
  /** 서버가 보낼 수 없다고 막은 안들의 optionKey(SCHEDULE_INVALID). 다른 안은 보낼 수 있다 */
  invalidKeys: readonly string[];
  tabSpace: number;
  busy: HelperActions['busy'];
  onSend: (items: AssistantDraftItem[]) => void;
  onEdit: (contractId: number) => void;
  onRevise: () => void;
  onDiscard: () => void;
};

export function S4Draft({ data, latest, draft, nameOf, invalidKeys, tabSpace, busy, onSend, onEdit, onRevise, onDiscard }: Props) {
  const [index, setIndex] = useState(0);
  const option = draftOptionAt(draft, index);
  const { items } = option;
  const [item] = items;
  const name = nameOf(item.contractId);
  const blocked = blockedReason(option) ?? (invalidKeys.includes(optionKey(draft.draftId, items)) ? '이대로는 보낼 수 없어요' : null);
  const refused = rejectedLine(latest, items);
  const warning = warningView(latest.run?.warnings, latest.contracts, [name], option.checks.payable);
  const limits = data.detailOf(item.contractId)?.changeLimits;
  const sendLabel = `${peerCall(name)}께 요청 보내기`;
  const list = data.listOf(item.contractId);
  const locked = busy !== null;

  return (
    <HelperFrame
      bubble={draftBubble(name, blocked !== null, refused !== null)}
      pose={blocked ? 'scratchSweat' : 'calendarMoney'}
      tabSpace={tabSpace}
      topKey={index}
      footer={
        <Footer reason={blocked}>
          <Button
            label={sendLabel}
            onPress={() => onSend(items)}
            busy={busy === 'send'}
            faded={blocked !== null || (locked && busy !== 'send')}
            accessibilityHint={blocked ?? undefined}
            // 좁은 화면이나 큰 글자에서 두 줄이 되면 높이가 정해진 버튼에서 위아래가 잘린다
            renderLabel={(style) => (
              <FitText style={style} boxStyle={styles.sendLabel}>
                {sendLabel}
              </FitText>
            )}
          />
          <SmallButton label="고치기" onPress={() => onEdit(item.contractId)} disabled={locked} />
          <View>
            <LinkRow>
              {draft.options.length > 0 ? <LinkButton label="다른 안 보기" onPress={() => setIndex((now) => nextOptionIndex(draft.options.length, now))} disabled={locked} /> : null}
              <LinkButton label="도우미에게 다시 부탁하기" onPress={onRevise} disabled={locked} />
            </LinkRow>
            <LinkButton label="이 안 버리기" onPress={onDiscard} disabled={locked} />
          </View>
        </Footer>
      }
    >
      <StepCard header={{ index: 4, total: 5, title: '요청안', strong: true }}>
        <Stack>
          <SectionTitle text={option.title} />
          {warning ? <Notice title={warning.title} lines={warning.lines} /> : null}
          {refused ? <Notice quiet title={refused.title} lines={[refused.note]} /> : null}
          {list ? <DraftCard card={draftCard(name, list, item.after)} /> : null}
          <Tile label="바뀌는 회차">
            <BeforeRow item={item} />
            <ScheduleLines rows={scheduleRows(item.before, item.after)} badges />
          </Tile>
          <Tile label="왜 이 안인가요">
            <Text style={[styles.why, keepAll]} {...hangulWord}>
              {item.why}
            </Text>
          </Tile>
          <Tile>
            <MessagePart label={`${peerCall(name)}께 보낼 말`} text={item.message} />
          </Tile>
          <Tile label="보내기 전 확인">
            <View style={styles.checks}>
              {checkRows(option, isIncomeUnknown(latest.run?.warnings)).map((row) => (
                <CheckLine key={row.key} state={row.state} text={row.text} />
              ))}
            </View>
            {limits ? (
              <WellRow label="남은 횟수">
                <Badge label={changesLeftText(limits)} tone="white" />
              </WellRow>
            ) : null}
          </Tile>
        </Stack>
      </StepCard>
    </HelperFrame>
  );
}

/** 파인 줄 「지금 | 2회차 2/28(일) 10만원」 */
function BeforeRow({ item }: { item: AssistantDraftItem }) {
  const line = beforeLine(item.before, item.after);
  return line ? (
    <View style={styles.before}>
      <WellRow small label="지금" value={line} />
    </View>
  ) : null;
}
