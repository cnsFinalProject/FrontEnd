// F1b s3 본인인증 안내 판(3 / 5), 주인 탁유진
// 피그마 1208 F1b 새 판 1648:90 s3: 「본인인증이 필요해요」, 번호 줄 1 「휴대폰으로 한 번만 하면 돼요」, 2 「만 19세 이상만 가입할 수 있어요」.

import { Text, View } from 'react-native';

import { SIGNUP_STEP_TITLE } from '@/domain/signup';
import { StepCard } from '@/ui/StepCard';

import { styles } from './SignupParts.styles';

const LINES = ['휴대폰으로 한 번만 하면 돼요', '만 19세 이상만 가입할 수 있어요'] as const;

export function GuideStep() {
  return (
    <StepCard header={{ index: 3, total: 5, title: SIGNUP_STEP_TITLE.guide }} title="본인인증이 필요해요">
      <View style={styles.tile}>
        {LINES.map((line, index) => (
          <View key={line} style={styles.numRow}>
            <View style={styles.num}>
              <Text style={styles.numText}>{index + 1}</Text>
            </View>
            <Text style={styles.numLine}>{line}</Text>
          </View>
        ))}
      </View>
    </StepCard>
  );
}
