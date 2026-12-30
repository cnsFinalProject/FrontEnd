// 7j 확인 판: 「두 분 모두 수락해야 바뀌어요」, 자동 확인 셋, 답 기한. 주인 탁유진(17번)

import { Text, View } from 'react-native';

import { CHECK_WORD } from '@/domain/helper';
import { bundleChecks, type BundleCopy } from '@/domain/helperBundle';
import type { AssistantDraftOption } from '@/types';
import { CheckMark, ClockMark } from '@/ui/Marks';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { CheckRing } from '../F5dHelper/parts/HelperTiles';
import { NameCircle } from '../../shared/parts/BundleParts';
import { styles } from './ConfirmCard.styles';

type Props = { names: readonly string[]; copy: BundleCopy; option: Pick<AssistantDraftOption, 'items' | 'checks'>; incomeUnknown: boolean };

export function ConfirmCard({ names, copy, option, incomeUnknown }: Props) {
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={styles.faces} aria-hidden>
          {names.map((name, index) => (
            <View key={`${index}-${name}`} style={[styles.face, index > 0 && styles.faceNext]}>
              <NameCircle name={name} size="lg" />
            </View>
          ))}
        </View>
        <View style={styles.texts}>
          <Text style={[styles.title, keepAll]} accessibilityRole="header" {...hangulWord}>
            {copy.accept}
          </Text>
          <Text style={[styles.note, keepAll]} {...hangulWord}>
            {copy.acceptNote}
          </Text>
        </View>
      </View>
      <View style={styles.checks}>
        {bundleChecks(option, incomeUnknown).map(({ key, state, text }) => (
          <View key={key} style={styles.check} accessible accessibilityLabel={`${CHECK_WORD[state]}, ${text}`}>
            <View style={styles.mark}>{state === 'ok' ? <CheckMark size={16} color={colors.action} /> : <CheckRing state={state === 'bad' ? 'bad' : 'off'} />}</View>
            <Text style={[styles.checkText, state === 'bad' && styles.checkBad, keepAll]} {...hangulWord}>
              {keepUnits(text)}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.due} accessible accessibilityLabel={`${copy.due}보낸 때부터 24시간이에요`}>
        <ClockMark size={20} color={colors.action} />
        <Text style={[styles.dueText, keepAll]} {...hangulWord}>
          {copy.due}
          <Text style={styles.dueStrong}>보낸 때부터 24시간</Text>
          이에요
        </Text>
      </View>
    </View>
  );
}
