// 상태 알약: 두 칸(「연체 | 12일」, 「상환 중 | D-17」) 또는 한 칸(「서명 대기」, 「완납」), 주인 진성민
// 홈 약속 카드에서 이름 알약과 같은 자리(118x46)에 번갈아 보인다(디자인 규칙 3.7, 12.10 F1f 상태 알약 예시 1649:399).
// 색은 보는 사람 기준 받을 파랑, 갚을 살구(theme statusPill). 두께 없이 1.5 테두리만(12.01 결정).
// 글은 화면이 정한다(src/domain/homeCards.ts pillOf). 이 부품은 그리기만 하고, 읽기 도구 글은 감싼 카드가 준다.

import { Text, View } from 'react-native';

import type { PillTone } from '@/domain/homeCards';
import type { Role } from '@/types';

import { styles } from './StatusPill.styles';
import { statusPill } from './theme';

type Props = {
  role: Role;
  tone: PillTone;
  /** 앞칸(한 칸 알약이면 전부). 예: 「연체」, 「상환 중」, 「서명 대기」 */
  front: string;
  /** 뒤칸. 예: 「12일」, 「D-17」. 없으면 한 칸 */
  back?: string | null;
};

export function StatusPill({ role, tone, front, back }: Props) {
  const color = statusPill[role][tone];
  return (
    <View style={[styles.root, { borderColor: color.line }]}>
      <View style={[styles.cell, tone === 'repaying' && back ? styles.frontWide : null, { backgroundColor: color.front }]}>
        <Text style={[styles.text, { color: color.frontText }]} numberOfLines={1}>
          {front}
        </Text>
      </View>
      {back ? (
        <View style={[styles.cell, { backgroundColor: color.back }]}>
          <Text style={[styles.text, { color: color.backText }]} numberOfLines={1}>
            {back}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
