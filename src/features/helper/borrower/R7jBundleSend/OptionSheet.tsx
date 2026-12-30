// 7j s6 다른 안 시트(12.16 1258:43296 세 번째): 안을 고르고 「고른 안으로 돌아가기」를 눌러야 바뀐다. 주인 탁유진(17번)

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { optionView } from '@/domain/helperBundle';
import type { AssistantDraft } from '@/types';
import { Button } from '@/ui/Button';
import { CheckMark } from '@/ui/Marks';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { BottomSheet } from '../../shared/parts/BottomSheet';
import { styles as shared } from '../../shared/parts/BundleParts.styles';
import { styles } from './OptionSheet.styles';

type Props = {
  draft: AssistantDraft;
  /** 지금 7j 에 보이는 안 */
  index: number;
  /** 낼 수 있는지 확인하지 못한 실행(isIncomeUnknown) */
  incomeUnknown: boolean;
  nameOf: (contractId: number) => string;
  onPick: (index: number) => void;
  /** 날짜와 금액 직접 고치기 */
  onEdit: () => void;
  onClose: () => void;
};

const OPTION_MARK = { ok: '✓', bad: '!', unknown: '?' } as const;

export function OptionSheet({ visible, ...form }: Props & { visible: boolean }) {
  return (
    <BottomSheet visible={visible} onClose={form.onClose} grab>
      <OptionForm {...form} />
    </BottomSheet>
  );
}

function OptionForm({ draft, index, incomeUnknown, nameOf, onPick, onEdit }: Omit<Props, 'onClose'>) {
  const [picked, setPicked] = useState(index);
  return (
    <>
      <Text style={styles.title} accessibilityRole="header">
        다른 안도 있어요
      </Text>
      <View style={shared.plate} accessibilityRole="radiogroup">
        <View style={styles.tile}>
          {[draft, ...draft.options].map((option, at) => {
            const view = optionView(option, at, nameOf, incomeUnknown);
            const on = at === picked;
            const label = [view.title, at === index ? '지금 안' : null, ...view.lines, ...view.checks.map((check) => check.text), view.onlyTo].filter(Boolean).join(', ');
            return (
              <Pressable
                key={at}
                onPress={() => setPicked(at)}
                style={({ pressed }) => [styles.option, at > 0 && styles.optionNext, pressed && styles.pressed]}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: on }}
              >
                <View style={[styles.ring, on && styles.ringOn]}>{on ? <CheckMark size={14} color={colors.surface} /> : null}</View>
                <View style={styles.texts}>
                  <View style={styles.titleLine}>
                    <Text style={[styles.name, on && styles.nameOn, keepAll]} {...hangulWord}>
                      {view.title}
                    </Text>
                    {at === index ? <Text style={styles.now}>지금 안</Text> : null}
                  </View>
                  {view.lines.map((line) => (
                    <Text key={line} style={[styles.line, keepAll]} {...hangulWord}>
                      {keepUnits(line)}
                    </Text>
                  ))}
                  <View style={styles.checks}>
                    {view.checks.map((check) => (
                      <Text key={check.key} style={[styles.check, check.state === 'bad' && styles.checkBad, keepAll]} {...hangulWord}>
                        <Text style={check.state === 'ok' ? styles.checkMark : null}>{OPTION_MARK[check.state]}</Text>
                        {` ${check.text}`}
                      </Text>
                    ))}
                  </View>
                  {view.onlyTo ? <Text style={[styles.only, keepAll]}>{view.onlyTo}</Text> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      <View style={styles.buttons}>
        <Button label="고른 안으로 돌아가기" onPress={() => onPick(picked)} />
        <Button kind="text" label="날짜와 금액 직접 고치기" onPress={onEdit} />
      </View>
    </>
  );
}
