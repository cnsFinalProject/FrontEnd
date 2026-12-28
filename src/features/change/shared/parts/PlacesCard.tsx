// 견준 곳 칸: 7e 「지난 안에서 바뀐 곳」, 7h 「바뀐 곳」. 주인 진성민(4.6.5, 4.6.7)
// 모양은 7m 의 「바뀐 곳」과 같아 그 값을 쓰고, 줄은 domain/changeRequest(comparedPlaces, changedPlaces)가 만든다.

import { Text, View } from 'react-native';

import type { PlaceLine } from '@/domain/changeRequest';
import { styles } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts.styles';
import { Card } from '@/ui/Card';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';

const spoken = ({ label, lead, old, next, tail }: PlaceLine) => [label, lead, old && next ? `${old}에서 ${next}로 바뀜` : next, tail].filter(Boolean).join(', ');

export function PlacesCard({ title, lines }: { title: string; lines: readonly PlaceLine[] }) {
  if (lines.length === 0) return null;
  return (
    <Card>
      <View style={styles.changed}>
        <Text style={styles.changedHead} accessibilityRole="header">
          {title}
        </Text>
        {lines.map((line, index) => (
          <View key={line.key} style={[styles.changedLine, index > 0 && styles.changedNext]} accessible accessibilityLabel={spoken(line)}>
            <Text style={styles.changedLabel}>{line.label}</Text>
            <View style={styles.changedValues}>
              {line.lead ? <Text style={styles.changedText}>{keepUnits(line.lead)}</Text> : null}
              {line.old ? (
                <>
                  <Text style={[styles.changedOld, styles.strike]}>{keepUnits(line.old)}</Text>
                  <Text style={styles.changedOld}>→</Text>
                </>
              ) : null}
              {line.next ? <Text style={styles.changedMark}>{keepUnits(line.next)}</Text> : null}
              {line.tail ? (
                <Text style={[styles.changedText, keepAll]} {...hangulWord}>
                  {keepUnits(line.tail)}
                </Text>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}
