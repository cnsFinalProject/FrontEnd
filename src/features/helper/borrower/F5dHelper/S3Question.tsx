// F5d s3 도우미 질문(12.22 2444:200)과 b12 두 번째 질문(2445:388). 주인 탁유진
// 칩은 고른 것 없이 시작하고 고르기 전에는 「답하기」가 흐리다. 「직접 쓸게요」 칩은 서버가 주지 않아도 늘 끝에 있고(answerChips), 누르면 바로 아래에 입력칸(200자)을 연다(피그마에 없어 새로 지음).
// 「이 답 기억하기」는 꺼진 채 시작하고 첫 질문에만 있다. 답은 서버로만 보내고 앱 저장소와 기록에는 남기지 않는다.

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { answerChips, answerSentence, HELPER_TEXT_MAX, incomeView, twoLines, WRITE_CHIP } from '@/domain/helper';
import { HelperMark } from '@/features/contract/borrower/parts/HelperConsent';
import type { AssistantAnswer, AssistantQuestion } from '@/types';
import { Button } from '@/ui/Button';
import { DashedLine } from '@/ui/DashedLine';
import { Field } from '@/ui/Field';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { HelperFrame } from './parts/HelperFrame';
import { CheckRing, Stack, Tile } from './parts/HelperTiles';
import { styles } from './S3Question.styles';

type Props = {
  question: AssistantQuestion;
  /** 앞 질문에 한 답. 있으면 두 번째 질문 모양(b12) */
  previousAnswer: string | null;
  /** 두 번째 질문 아래 줄 「유나님 약속도 3/9(화)에 4만원 갚을 날이에요」 */
  note: string | null;
  tabSpace: number;
  sending: boolean;
  stopping: boolean;
  onAnswer: (answer: AssistantAnswer) => void;
  onManual: () => void;
};

export function S3Question({ question, previousAnswer, note, tabSpace, sending, stopping, onAnswer, onManual }: Props) {
  const [chip, setChip] = useState<string | null>(null);
  const [written, setWritten] = useState('');
  const [remember, setRemember] = useState(false);
  const second = previousAnswer !== null;
  const writing = chip === WRITE_CHIP;
  const value = (writing ? written : (chip ?? '')).trim();
  const locked = sending || stopping;
  const income = incomeView(question);

  return (
    <HelperFrame
      bubble={{ lead: second ? '하나 더 물어볼게요' : '하나만 물어볼게요', title: twoLines(question.text) }}
      pose="coin"
      tabSpace={tabSpace}
      footer={
        <View style={styles.buttons}>
          <View style={styles.fill}>
            <Button kind="white" compact label="직접 채울게요" onPress={onManual} busy={stopping} faded={sending} />
          </View>
          <View style={styles.send}>
            <Button
              label="답하기"
              onPress={() => onAnswer({ questionId: question.questionId, value, remember: !second && remember })}
              busy={sending}
              faded={value === '' || stopping}
              accessibilityHint={value === '' ? '답을 골라 주세요' : undefined}
            />
          </View>
        </View>
      }
    >
      <StepCard header={{ index: 3, total: 5, title: '도우미 질문', strong: true, mark: <HelperMark /> }}>
        <Stack>
          {second ? (
            <Tile label="첫 번째 답">
              <Text style={[styles.answer, keepAll]} {...hangulWord}>
                {answerSentence(previousAnswer)}
              </Text>
            </Tile>
          ) : income ? (
            <Tile label="최근 3달 들어온 돈">
              {income.title ? (
                <Text style={[styles.income, keepAll]} {...hangulWord}>
                  {income.title}
                </Text>
              ) : null}
              <Text style={styles.incomeDates}>{income.dates}</Text>
            </Tile>
          ) : null}
          <Tile>
            <Text style={[styles.question, keepAll]} accessibilityRole="header" {...hangulWord}>
              {question.text}
            </Text>
            {second && note ? (
              <Text style={[styles.note, keepAll]} {...hangulWord}>
                {note}
              </Text>
            ) : null}
            <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={question.text}>
              {answerChips(question.chips).map((text) => {
                const on = chip === text;
                return (
                  <Pressable
                    key={text}
                    onPress={() => setChip(text)}
                    disabled={locked}
                    hitSlop={{ top: 4, bottom: 4 }}
                    style={[styles.chip, on && styles.chipOn, locked && !on && styles.chipOff]}
                    accessibilityRole="radio"
                    aria-checked={on}
                    accessibilityState={{ checked: on, disabled: locked }}
                    accessibilityLabel={text}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn, keepAll]} {...hangulWord}>
                      {text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {writing ? (
              <View style={styles.write}>
                <Field value={written} onChangeText={setWritten} multiline maxLength={HELPER_TEXT_MAX} showCount disabled={locked} inputProps={{ accessibilityLabel: question.text, autoFocus: true }} />
              </View>
            ) : null}
            {second ? null : (
              <>
                <View style={styles.line}>
                  <DashedLine />
                </View>
                <Pressable
                  onPress={() => setRemember((now) => !now)}
                  disabled={locked}
                  style={styles.remember}
                  accessibilityRole="checkbox"
                  aria-checked={remember}
                  accessibilityState={{ checked: remember, disabled: locked }}
                  accessibilityLabel="이 답 기억하기, 다음에는 묻지 않고 이 답으로 짜요"
                >
                  <CheckRing state={remember ? 'on' : 'off'} />
                  <View style={styles.rememberTexts}>
                    <Text style={styles.rememberTitle}>이 답 기억하기</Text>
                    <Text style={[styles.rememberNote, keepAll]} {...hangulWord}>
                      다음에는 묻지 않고 이 답으로 짜요
                    </Text>
                  </View>
                </Pressable>
              </>
            )}
          </Tile>
        </Stack>
      </StepCard>
    </HelperFrame>
  );
}
