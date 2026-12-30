// 7j 상환 일정 조정안 보내기(12.16 1258:43296), 빌린 사람 이하린, 주인 탁유진(17번)
// 도우미가 짠 안(다른 안 포함)에 약속이 두 개 이상이면 F5d s4 대신 이 화면. 다른 안을 골라 약속이 하나가 되면 한 분에게 맞춘 글.
// 회차, 금액, 자동 확인, 남은 횟수는 서버 값 그대로 보이고, 모자랄 돈은 서버가 준 그날 값으로 구한다(lackCard). 모르는 값의 줄은 그리지 않는다.
// 고쳐 쓴 말과 고른 안은 보내기를 취소하고 돌아와도 남게 F5dHelper 가 들고 있다(화면 기억에만, 저장하지 않음).

import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, Text, useWindowDimensions, View, type ScrollView } from 'react-native';

import { peerCall } from '@/domain/contractDetail';
import { blockedReason, draftOptionAt, HELPER_TEXT_MAX, isIncomeUnknown, optionKey, rejectedLine, warningView } from '@/domain/helper';
import { bundleCopy, lackCard, messageKey, withMessages, type MessageEdits } from '@/domain/helperBundle';
import { SendIcon } from '@/features/connect/shared/parts/ConnectIcons';
import { FitText } from '@/features/contract/shared/parts/FitText';
import type { AssistantDraft, AssistantDraftItem, AssistantLatest } from '@/types';
import { Button } from '@/ui/Button';
import { Field } from '@/ui/Field';
import { Otter } from '@/ui/Otter';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import type { HelperActions } from '../F5dHelper/hooks/useHelperActions';
import type { HelperData } from '../F5dHelper/hooks/useHelperData';
import { Notice } from '../F5dHelper/parts/HelperTiles';
import { BundleButtons } from '../../shared/parts/BundleParts';
import { BundlePage } from '../parts/BundlePage';
import { ConfirmCard } from './ConfirmCard';
import { MessageSheet } from './MessageSheet';
import { OptionSheet } from './OptionSheet';
import { MessageRow, PlanCard } from './PlanCard';
import { OTTER_WIDTH, SIDE_WIDTH, styles } from './R7jBundleSend.styles';

type Props = {
  data: HelperData;
  latest: AssistantLatest;
  draft: AssistantDraft;
  nameOf: (contractId: number) => string;
  /** 서버가 보낼 수 없다고 막은 안들의 optionKey(SCHEDULE_INVALID) */
  invalidKeys: readonly string[];
  busy: HelperActions['busy'];
  /** 지금 보는 안. 0 은 요청안, 1부터 「다른 안」 */
  index: number;
  onPick: (index: number) => void;
  edits: MessageEdits;
  onEditMessage: (key: string, text: string) => void;
  onSend: (items: AssistantDraftItem[]) => void;
  /** 날짜와 금액 직접 고치기 */
  onEdit: (contractId: number) => void;
  onRevise: (text: string) => void;
  onDiscard: () => void;
  onBack: () => void;
};

export function R7jBundleSend({ data, latest, draft, nameOf, invalidKeys, busy, index, onPick, edits, onEditMessage, onSend, onEdit, onRevise, onDiscard, onBack }: Props) {
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [writing, setWriting] = useState<number | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [ask, setAsk] = useState('');

  const option = draftOptionAt(draft, index);
  const items = withMessages(draft.draftId, option.items, edits);
  const names = items.map((item) => nameOf(item.contractId));
  const blocked = blockedReason(option) ?? (invalidKeys.includes(optionKey(draft.draftId, items)) ? '이대로는 보낼 수 없어요' : null);
  const refused = rejectedLine(latest, items);
  const refusedName = refused ? latest.contracts.find((item) => item.contractId === latest.lastRejection?.contractId)?.lenderName : undefined;
  const warning = warningView(latest.run?.warnings, latest.contracts, names, option.checks.payable);
  const incomeUnknown = isIncomeUnknown(latest.run?.warnings);
  const copy = bundleCopy(names, blocked !== null, refused ? peerCall(refusedName) : null);
  const lack = lackCard(latest.contracts, items, data.today);
  const locked = busy !== null;
  const wish = ask.trim();
  const sendAsk = () => {
    if (wish !== '' && !locked) onRevise(wish);
  };

  // 다른 안을 고르면 맨 위부터 보인다
  const shownIndex = useRef(index);
  useEffect(() => {
    if (shownIndex.current === index) return;
    shownIndex.current = index;
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [index]);

  const writingAt = items.findIndex((item) => item.contractId === writing);

  return (
    <BundlePage onBack={onBack} scrollRef={scrollRef}>
      <View style={styles.head}>
        <Otter pose="calendar" place="center" width={Math.min(OTTER_WIDTH, width - SIDE_WIDTH)} />
        <View style={styles.bubble} accessible accessibilityLabel={`${copy.bubble.lead}, ${copy.bubble.title.replace(/\n/g, ' ')}`}>
          <Text style={[styles.lead, keepAll]} {...hangulWord}>
            {copy.bubble.lead}
          </Text>
          <Text style={[styles.line, keepAll]} {...hangulWord}>
            {copy.bubble.title}
          </Text>
        </View>
      </View>
      {lack ? (
        <View style={styles.lackPlate}>
          <View style={styles.lack} accessible accessibilityLabel={`${lack.label}, ${lack.amount}`}>
            <Text style={[styles.lackLabel, keepAll]} {...hangulWord}>
              {keepUnits(lack.label)}
            </Text>
            <Text style={styles.lackAmount}>{keepUnits(lack.amount)}</Text>
          </View>
        </View>
      ) : null}
      <Text style={styles.section} accessibilityRole="header">
        {copy.section}
      </Text>
      <View style={styles.plate}>
        {warning ? <Notice title={warning.title} lines={warning.lines} /> : null}
        {refused ? <Notice quiet title={refused.title} lines={[refused.note]} /> : null}
        {items.map((item, at) => (
          <View key={item.contractId} style={styles.person}>
            <PlanCard item={item} name={names[at]} limits={data.detailOf(item.contractId)?.changeLimits ?? null} />
            <MessageRow name={names[at]} original={option.items[at].message} message={item.message} onPress={() => setWriting(item.contractId)} disabled={locked} />
          </View>
        ))}
      </View>
      <ConfirmCard names={names} copy={copy} option={option} incomeUnknown={incomeUnknown} />
      <View style={styles.links}>
        {draft.options.length > 0 ? <PlainLink label="다른 안 보기" onPress={() => setChoosing(true)} disabled={locked} /> : null}
        <PlainLink label="직접 고치기" onPress={() => onEdit(items[0].contractId)} disabled={locked} />
      </View>
      <View style={styles.ask}>
        <Field
          value={ask}
          onChangeText={setAsk}
          placeholder="도우미에게 다시 부탁하기"
          maxLength={HELPER_TEXT_MAX}
          disabled={locked}
          inputProps={{ returnKeyType: 'send', onSubmitEditing: sendAsk }}
          right={
            <Pressable
              onPress={sendAsk}
              disabled={wish === '' || locked}
              hitSlop={6}
              style={({ pressed }) => [styles.askButton, (wish === '' || locked) && styles.off, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="다시 부탁하기"
              accessibilityState={{ disabled: wish === '' || locked }}
            >
              <SendIcon size={16} color={colors.surface} />
            </Pressable>
          }
        />
      </View>
      <Text style={[styles.notes, keepAll]} {...hangulWord}>
        {copy.notes}
      </Text>
      <BundleButtons>
        {blocked ? (
          <Text style={[styles.reason, keepAll]} accessibilityLiveRegion="polite" {...hangulWord}>
            {blocked}
          </Text>
        ) : null}
        <Button
          label={copy.send}
          onPress={() => onSend(items)}
          busy={busy === 'send'}
          faded={blocked !== null || (locked && busy !== 'send')}
          accessibilityHint={blocked ?? undefined}
          // 좁은 화면이나 큰 글자에서 두 줄이 되면 높이가 정해진 버튼에서 위아래가 잘린다
          renderLabel={(style) => (
            <FitText style={style} boxStyle={styles.sendLabel}>
              {copy.send}
            </FitText>
          )}
        />
        <Button kind="text" danger label="요청안 버리기" onPress={onDiscard} disabled={locked} />
      </BundleButtons>
      <MessageSheet
        visible={writingAt >= 0 && data.focused}
        item={items[Math.max(0, writingAt)]}
        name={names[Math.max(0, writingAt)]}
        others={names.filter((_, at) => at !== writingAt)}
        onSave={(text) => {
          // 빈칸뿐이면 말 없이 보낸다(「말 없이 보내요」)
          if (writing !== null) onEditMessage(messageKey(draft.draftId, option.items, writing), text.trim() === '' ? '' : text);
          setWriting(null);
        }}
        onClose={() => setWriting(null)}
      />
      <OptionSheet
        visible={choosing && data.focused}
        draft={draft}
        index={index}
        incomeUnknown={incomeUnknown}
        nameOf={nameOf}
        onPick={(next) => {
          setChoosing(false);
          onPick(next);
        }}
        onEdit={() => {
          setChoosing(false);
          onEdit(items[0].contractId);
        }}
        onClose={() => setChoosing(false)}
      />
    </BundlePage>
  );
}

/** 「다른 안 보기 ›」 */
function PlainLink({ label, onPress, disabled }: { label: string; onPress: () => void; disabled: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.link, pressed && styles.pressed, disabled && styles.off]}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
    >
      <Text style={styles.linkText}>{`${label} ›`}</Text>
    </Pressable>
  );
}
