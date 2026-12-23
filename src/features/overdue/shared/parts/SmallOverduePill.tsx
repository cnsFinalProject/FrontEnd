// 작은 연체 알약 84x30 「연체 | 1일」: 알린 내용 표 줄 오른쪽(12.20 F8b s4 2342:366, F8d s2 2349:343), 주인 탁유진(12번)
// 색은 보는 사람 기준(갚을 쪽 #C9672A, 받을 쪽 #4A6DB5, theme statusPill overdue). 일수는 서버 값.

import { Text, View } from 'react-native';

import type { Role } from '@/types';
import { statusPill } from '@/ui/theme';

import { styles } from './SmallOverduePill.styles';

export function SmallOverduePill({ role, days }: { role: Role; days: number }) {
  const color = statusPill[role].overdue;
  return (
    <View style={[styles.root, { borderColor: color.line }]} accessible accessibilityLabel={`연체 ${days}일`}>
      <View style={[styles.cell, { backgroundColor: color.front }]}>
        <Text style={[styles.text, { color: color.frontText }]}>연체</Text>
      </View>
      <View style={[styles.cell, { backgroundColor: color.back }]}>
        <Text style={[styles.text, { color: color.backText }]}>{`${days}일`}</Text>
      </View>
    </View>
  );
}
