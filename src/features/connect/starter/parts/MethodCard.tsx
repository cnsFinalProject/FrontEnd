// F2a s1 대면, 비대면 고르기 카드: 칩(QR, ID) + 큰 제목 + 단계 3개 + 오른쪽 고른 표시, 주인 진성민
// 피그마 1208 프론트 F2a s1(12.10 사용자 수정판 C2): 제목 Jua 40 가운데, 대면 = 금색 면 + 단계 줄, 비대면 = 연파랑 면.
// 카드를 누르면 바로 다음으로 간다(피그마 s1 하단 고정 영역이 비어 있어 「다음」 버튼 없음).

import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { CheckMark } from '@/ui/Marks';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { styles } from './MethodCard.styles';

type Props = {
  kind: 'face' | 'nonFace';
  title: string;
  /** 단계 글 3개. 마지막 단계는 굵게(피그마 대면 「만나서 연결했다는 기록이 남아요」) */
  steps: readonly [string, string, string];
  selected: boolean;
  onPress: () => void;
  /** 요청 중. 도는 표시를 보이고 잠근다 */
  busy?: boolean;
  disabled?: boolean;
};

export function MethodCard({ kind, title, steps, selected, onPress, busy, disabled }: Props) {
  const face = kind === 'face';
  const locked = Boolean(busy || disabled);
  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${steps.map((step) => step.replace('\n', ' ')).join(', ')}`}
      accessibilityState={{ selected, disabled: locked, busy: Boolean(busy) }}
      style={({ pressed }) => [
        styles.card,
        face ? (selected ? styles.faceOn : styles.faceOff) : selected ? styles.nonFaceOn : styles.nonFaceOff,
        pressed && !locked && styles.pressed,
      ]}
    >
      <View style={[styles.chip, face ? styles.chipFace : styles.chipId]} aria-hidden>
        <Text style={[styles.chipText, !face && styles.chipTextId]}>{face ? 'QR' : 'ID'}</Text>
      </View>
      <View style={styles.mark} aria-hidden>
        {busy ? (
          <ActivityIndicator color={colors.action} />
        ) : selected ? (
          <View style={styles.check}>
            <CheckMark size={size.checkIcon} color={colors.surface} />
          </View>
        ) : (
          <View style={[styles.ring, !face && styles.ringId]} />
        )}
      </View>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.steps}>
        <View style={[styles.line, !face && styles.lineId]} />
        {steps.map((step, index) => {
          const last = index === steps.length - 1;
          return (
            <View key={step} style={styles.step}>
              <View style={[styles.num, face ? last && styles.numOn : styles.numId]}>
                <Text style={[styles.numText, !face && styles.numTextId]}>{index + 1}</Text>
              </View>
              <Text style={[styles.stepText, face && last && styles.stepTextStrong, keepAll]} {...hangulWord}>
                {step}
              </Text>
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}
