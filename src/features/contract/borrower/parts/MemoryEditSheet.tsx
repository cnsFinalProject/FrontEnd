// F5c s3 「고치기」: 기억한 답 고치기 창(API-AI-10). 「1208 프론트」에 없어 7j s2 보낼 말 시트(12.16 1258:43296, helper R7jBundleSend/MessageSheet)를 본떴다. 주인 탁유진
// 답은 「이 답으로 저장」을 눌러야 바뀐다. 답은 자유로운 글이라 200자까지만 보고 모양은 검사하지 않는다(ai-service AnswerValue 와 같음).
// 고친 것이 있는데 닫으면 이 창 위에 알림창으로 묻는다. 저장하는 동안에는 칸을 잠그고 닫지 않는다. 실패하면 적은 글을 그대로 두고, 토스트가 창 뒤에 가리므로 칸 아래 안내 글 자리에서 알린다.
// 실패했어도 서버에는 저장됐을 수 있어, 그 뒤에는 처음 답으로 되돌려 적어도 저장할 수 있다.
// 열 때 새로 그리고 닫으면 없앤다. 구역을 떠나 창이 없어지면 늦은 결과를 알리지 않는다(목록은 훅이 고친다). 답은 기록에 남기지 않는다.

import { useState } from 'react';
import { AccessibilityInfo, Keyboard, Platform, Pressable, Text, TextInput, View } from 'react-native';

import { useUpdateAssistantMemory } from '@/api/assistant';
import { peerCall } from '@/domain/contractDetail';
import { HELPER_TEXT_MAX } from '@/domain/helper';
import { BottomSheet } from '@/features/helper/shared/parts/BottomSheet';
import { sealOnce } from '@/lib/sealOnce';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { AssistantMemory } from '@/types';
import { Button } from '@/ui/Button';
import { charCount, countLabel } from '@/ui/fieldCount';
import { Sheet } from '@/ui/Sheet';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';
import { toast } from '@/ui/toast';

import { isMemoryGone } from '../hooks/memoryDeleteQueue';
import { styles } from './MemoryEditSheet.styles';

const TITLE = '기억한 답 고치기';
const OVER_NOTE = `${HELPER_TEXT_MAX}자까지 쓸 수 있어요`;
const NOTE = '다음에 도우미가 일정을 짤 때부터 이 답을 써요';
const FAILED_NOTE = '기억한 답을 고치지 못했어요\n잠시 뒤 다시 저장해 주세요';

export function MemoryEditSheet({ memory, onClose }: { memory: AssistantMemory; onClose: () => void }) {
  const { mutate, isPending: saving } = useUpdateAssistantMemory();
  const once = useSingleFlight();
  const [text, setText] = useState(memory.value);
  const [asking, setAsking] = useState(false);
  /** 이 창에서 저장에 실패한 적이 있음 */
  const [failed, setFailed] = useState(false);
  /** 실패 글을 보이는 중. 글을 고치거나 다시 저장하면 원래 안내로 */
  const [failedNote, setFailedNote] = useState(false);
  const value = text.trim();
  const changed = value !== memory.value.trim();
  const over = charCount(text) > HELPER_TEXT_MAX;
  const asked = memory.lenderName ? `${peerCall(memory.lenderName)}과의 약속에서 물은 것` : '도우미가 물은 것';

  const close = () => {
    if (saving) return;
    if (changed) setAsking(true);
    else onClose();
  };

  const save = () =>
    once((done) => {
      // 결과(칸 아래 글, 토스트)가 키보드에 가리지 않게
      Keyboard.dismiss();
      setFailedNote(false);
      mutate(
        { memoryId: memory.memoryId, value: sealOnce(value) },
        {
          onSuccess: () => {
            onClose();
            toast('기억한 답을 고쳤어요');
          },
          onError: (error) => {
            if (isMemoryGone(error)) {
              onClose();
              return toast('이미 지워진 답이에요');
            }
            // 저장이 시작되는 사이에 누른 닫기가 실패한 뒤에 묻지 않게
            setAsking(false);
            setFailed(true);
            setFailedNote(true);
            // iOS 에는 live region 이 없어 읽어 준다(ToastHost 와 같음)
            if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(FAILED_NOTE.replace('\n', ', '));
          },
          onSettled: () => done(),
        },
      );
    });

  return (
    <BottomSheet visible onClose={close} grab>
      <View style={styles.head}>
        <Text style={[styles.title, keepAll]} accessibilityRole="header" {...hangulWord}>
          {TITLE}
        </Text>
        <Pressable
          onPress={close}
          disabled={saving}
          hitSlop={2}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="닫기"
          accessibilityState={{ disabled: saving }}
        >
          <Text style={styles.closeMark}>×</Text>
        </Pressable>
      </View>
      <View style={styles.asked} accessible accessibilityLabel={`${asked}, ${memory.question}`}>
        <Text style={[styles.askedLabel, keepAll]} {...hangulWord}>
          {asked}
        </Text>
        <View style={styles.questionTile}>
          <Text style={[styles.question, keepAll]} {...hangulWord}>
            {memory.question}
          </Text>
        </View>
      </View>
      <View style={[styles.box, over && styles.boxOver]}>
        <View>
          {/* 웹 입력칸은 글에 맞춰 스스로 늘고 줄지 않는다. 같은 모양의 안 보이는 글이 높이를 정하고 입력칸이 그 위를 채운다.
              끝의 폭 없는 글자는 마지막 빈 줄의 높이를 지킨다 */}
          {Platform.OS === 'web' ? <Text style={[styles.input, styles.inputSize]} aria-hidden>{`${text}\u200b`}</Text> : null}
          <TextInput
            value={text}
            onChangeText={(next) => {
              setText(next);
              setFailedNote(false);
            }}
            editable={!saving}
            multiline
            placeholder="답을 적어 주세요"
            placeholderTextColor={colors.placeholder}
            accessibilityLabel={TITLE}
            accessibilityHint={over ? OVER_NOTE : undefined}
            style={[styles.input, Platform.OS === 'web' && styles.inputFill]}
          />
        </View>
        <View style={styles.foot}>
          {over ? (
            <Text style={[styles.count, styles.countOver, styles.overNote]} accessibilityLiveRegion="polite">
              {OVER_NOTE}
            </Text>
          ) : null}
          <Text style={[styles.count, over && styles.countOver]}>{countLabel(text, HELPER_TEXT_MAX)}</Text>
        </View>
      </View>
      <Text style={[styles.note, failedNote && styles.noteFailed, keepAll]} accessibilityLiveRegion="polite" {...hangulWord}>
        {failedNote ? FAILED_NOTE : NOTE}
      </Text>
      <View style={styles.button}>
        <Button label="이 답으로 저장" onPress={save} busy={saving} faded={value === '' || over || !(changed || failed)} />
      </View>
      <Sheet
        visible={asking && !saving}
        title="고친 답을 지울까요?"
        body="지금 닫으면 고친 답이 사라져요."
        primary={{ label: '계속 쓰기', onPress: () => setAsking(false) }}
        secondary={{ label: '지우고 닫기', onPress: onClose }}
        onClose={() => setAsking(false)}
      />
    </BottomSheet>
  );
}
