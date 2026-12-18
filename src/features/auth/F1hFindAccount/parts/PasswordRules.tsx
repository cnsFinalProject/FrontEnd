// 새 비밀번호 규칙 알약 4개(F1h 이어서 s1 「8자 이상 / 영문 소문자 / 숫자 / 특수문자」), 주인 탁유진
// 피그마 12.10 1649:819, 1649:979: 지킨 규칙 = 초록 알약 + 체크, 아직 = 흰 알약 + 회색 점, 보내려다 어긋남 = 빨강 알약 + 빨강 점.
// look 'solid' 는 F10d 1649:677 모양: 지킨 규칙 = 올리브 면 + 흰 글과 체크, 아직 = 흰 알약 + 회색 글(점 없음), 높이 28, 사이 4(한 줄에 4개).

import { Text, View } from 'react-native';

import { PASSWORD_RULES, passwordRuleState } from '@/domain/passwordRules';
import { CheckMark } from '@/ui/Marks';
import { colors, size } from '@/ui/theme';

import { styles } from './PasswordRules.styles';

/** showMissing 이면 아직 못 지킨 규칙을 빨강으로 */
type Props = {
  password: string;
  showMissing: boolean;
  /** soft = F1h 모양(기본), solid = F10d 모양 */
  look?: 'soft' | 'solid';
};

export function PasswordRules({ password, showMissing, look = 'soft' }: Props) {
  const state = passwordRuleState(password);
  const solid = look === 'solid';
  return (
    <View style={[styles.row, solid && styles.rowSolid]}>
      {PASSWORD_RULES.map(({ rule, label }) => {
        const ok = state[rule];
        const bad = !ok && showMissing;
        return (
          <View
            key={rule}
            style={[styles.pill, solid && styles.pillSolid, ok ? (solid ? styles.pillOkSolid : styles.pillOk) : bad ? styles.pillBad : null]}
            accessible
            accessibilityLabel={`${label}, ${ok ? '지켰어요' : '아직이에요'}`}
          >
            {ok ? (
              <CheckMark size={size.checkIcon} color={solid ? colors.surface : colors.ok} />
            ) : solid && !bad ? null : (
              <View style={[styles.dot, bad && styles.dotBad]} />
            )}
            <Text style={[styles.text, solid && styles.textSolid, ok ? (solid ? styles.textOkSolid : styles.textOk) : bad ? styles.textBad : null]}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}
