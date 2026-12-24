// 판 「체결 기록」: 연결, 서명, 협상 기록(→ F3e). 피그마 F4n 2027:100, 주인 진성민
// 문서 지문, 확인번호, 기기는 보이지 않는다(F-CTR-19, 12.08 피드백). 「송금 기록」 줄은 갈 화면 F4o(4.4.11)와 함께 더한다.

import { Pressable, Text, View } from 'react-native';

import { Card } from '@/ui/Card';
import { StepCard } from '@/ui/StepCard';
import { keepAll } from '@/ui/textWrap';

import { styles } from './RecordCard.styles';

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line} accessible accessibilityLabel={`${label}, ${value}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={[styles.value, keepAll]}>{value}</Text>
    </View>
  );
}

type Props = {
  connect: string;
  /** 서명 기록이 없으면 null */
  signatures: string | null;
  /** 「1~3차 제안」. 못 읽었으면 null(줄은 그대로) */
  offers: string | null;
  onHistory: () => void;
};

export function RecordCard({ connect, signatures, offers, onHistory }: Props) {
  return (
    <StepCard>
      <Card divided>
        <Line label="연결" value={connect} />
        {signatures ? <Line label="서명" value={signatures} /> : null}
        <Pressable
          onPress={onHistory}
          accessibilityRole="button"
          accessibilityLabel={['협상 기록', offers].filter(Boolean).join(', ')}
          style={({ pressed }) => [styles.link, pressed && styles.pressed]}
        >
          <View style={styles.linkText}>
            <Text style={styles.linkTitle}>협상 기록</Text>
            {offers ? <Text style={styles.linkSub}>{offers}</Text> : null}
          </View>
          <Text style={styles.chevron} aria-hidden>
            ›
          </Text>
        </Pressable>
      </Card>
    </StepCard>
  );
}
