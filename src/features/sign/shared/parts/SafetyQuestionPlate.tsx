// 안전 확인 질문 판 하나: 「질문 1」 + 질문 + 흰 타일 안 답 두 줄, 피그마 F4a s1~s3 1848:1651, F4h s1 1258:32736, 주인 진성민. F4a, F4h 가 같이 쓴다.
// 답 두 줄의 글과 순서는 domain/safetyQuestions.ts choicesOf(통과하는 답이 위).
// 처음에는 아무 답도 고르지 않은 채로 둔다(피그마는 다 답한 모습).

import { Pressable, Text, View, type ViewProps } from 'react-native';

import { choicesOf, type SafetyQuestion } from '@/domain/safetyQuestions';
import type { SafetyAnswerValue } from '@/types';
import { Card } from '@/ui/Card';
import { CheckMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { styles } from './SafetyQuestionPlate.styles';

type Props = {
  /** 1부터 */
  index: number;
  question: SafetyQuestion;
  /** 질문 아래 한 줄. 예: 「1월 31일부터 10만 원씩 3번」(F4h 질문 3) */
  hint?: string;
  answer: SafetyAnswerValue | undefined;
  onAnswer: (answer: SafetyAnswerValue) => void;
  disabled: boolean;
};

/** 웹에서 radio 를 Space 로 고르기. react-native-web 의 Pressable 은 radio 에서 Enter 만 받는다. 휴대폰 앱은 이 값을 쓰지 않는다 */
function spaceKey(onSelect: () => void): ViewProps {
  const onKeyDown = (event: { key: string; preventDefault: () => void }) => {
    if (event.key !== ' ') return;
    event.preventDefault();
    onSelect();
  };
  return { onKeyDown } as unknown as ViewProps;
}

export function SafetyQuestionPlate({ index, question, hint, answer, onAnswer, disabled }: Props) {
  return (
    <StepCard>
      <View style={styles.head}>
        <Text style={styles.number}>{`질문 ${index}`}</Text>
        <Text style={[styles.title, keepAll]} {...hangulWord} accessibilityRole="header">
          {question.title}
        </Text>
        {hint ? <Text style={[styles.hint, keepAll]}>{hint}</Text> : null}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={question.title}>
        <Card divided>
          {choicesOf(question).map(({ value, label }) => {
            const on = answer === value;
            return (
              <View key={value} testID={label} {...spaceKey(() => onAnswer(value))}>
                <Pressable
                  onPress={() => onAnswer(value)}
                  disabled={disabled}
                  accessibilityRole="radio"
                  accessibilityLabel={label}
                  accessibilityState={{ checked: on, disabled }}
                  // accessibilityState 는 웹에서 aria 로 그려지지 않는다
                  aria-checked={on}
                  style={({ pressed }) => [styles.answer, pressed && styles.pressed]}
                >
                  <View style={[styles.ring, on ? styles.ringOn : styles.ringOff]}>{on ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}</View>
                  <Text style={[styles.answerText, on && styles.answerTextOn, keepAll]} {...hangulWord}>
                    {label}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </Card>
      </View>
    </StepCard>
  );
}
