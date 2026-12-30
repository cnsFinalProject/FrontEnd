// F5c s3 기억한 답 보기, 고치기(12.19 2243:1718): 「도우미가 기억한 답」 + 「AI 도우미」, 답마다 타일(「고치기」 → 고치기 창 MemoryEditSheet, 「지우기」),
// 「도우미 끄기」 줄(빨강, → a4). 주인 탁유진. 빈 목록, 불러오는 중, 실패도 같은 판 안에 한 줄로 보인다.
// 보이는 글은 피그마 그대로(2243:2313 답, 물은 것)이고, 읽기 도구 글에는 누구와의 약속에 대한 답인지(빌려준 사람 「도윤님」)를 앞에 붙인다. 나 자신에 대한 답이면 붙일 이름이 없다.

import { Pressable, Text, View } from 'react-native';

import { peerCall } from '@/domain/contractDetail';
import type { AssistantMemory } from '@/types';
import { Badge } from '@/ui/Badge';
import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';

import { SectionTitle } from './HelperConsent';
import { styles } from './HelperParts.styles';

type Props = {
  memories: readonly AssistantMemory[] | undefined;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onEdit: (memory: AssistantMemory) => void;
  onDelete: (memory: AssistantMemory) => void;
  /** 도우미가 켜져 있을 때만 「도우미 끄기」 */
  onTurnOff: (() => void) | null;
};

export function HelperMemory({ memories, loading, failed, onRetry, onEdit, onDelete, onTurnOff }: Props) {
  return (
    <StepCard header={{ index: 3, title: '기억한 답 보기, 고치기' }}>
      <SectionTitle text="도우미가 기억한 답" />
      {memories && memories.length > 0
        ? memories.map((memory) => {
            const lender = memory.lenderName ? [peerCall(memory.lenderName)] : [];
            const spoken = [...lender, memory.value];
            return (
              <View key={memory.memoryId} style={[styles.tile, styles.memory]}>
                <View style={styles.memoryText} accessible accessibilityLabel={[...spoken, memory.question].join(', ')}>
                  <Text style={styles.memoryValue}>{memory.value}</Text>
                  <Text style={styles.memoryQuestion}>{memory.question}</Text>
                </View>
                <Badge label="고치기" onPress={() => onEdit(memory)} accessibilityLabel={[...spoken, '고치기'].join(' ')} />
                <Badge label="지우기" onPress={() => onDelete(memory)} accessibilityLabel={[...spoken, '지우기'].join(' ')} />
              </View>
            );
          })
        : null}
      {memories && memories.length === 0 ? <Text style={styles.empty}>아직 기억한 답이 없어요</Text> : null}
      {!memories && loading ? <Text style={styles.empty}>불러오는 중이에요</Text> : null}
      {!memories && failed && !loading ? (
        <View style={styles.failed}>
          <Text style={styles.empty}>기억한 답을 불러오지 못했어요</Text>
          <Button kind="text" label="다시 불러오기" onPress={onRetry} />
        </View>
      ) : null}
      {onTurnOff ? (
        <Pressable onPress={onTurnOff} style={styles.tile} accessibilityRole="button" accessibilityLabel="도우미 끄기" accessibilityHint="도우미를 끄면 이 답도 지워져요">
          <Text style={styles.offTitle}>도우미 끄기</Text>
          <Text style={styles.tileText}>도우미를 끄면 이 답도 지워져요</Text>
        </Pressable>
      ) : null}
    </StepCard>
  );
}
