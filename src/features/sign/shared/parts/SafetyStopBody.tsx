// 안전 확인 멈춤 본문: 수달, 「서명을 멈추고 협상을 끝냈어요」, 도움받을 곳, 「홈으로」. 피그마 F4b 1856:2007, F4m 1878:1453(상대 이름만 다름), 주인 진성민.
// 번호는 글로만 안내하고 앱에서 전화를 걸지 않는다(F-CTR-15). 서버가 준 도움받을 곳(helpLines)을 그리고, 없으면(다시 열었을 때) 명세의 두 곳.

import { Text, View } from 'react-native';

import type { HelpLine } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Otter } from '@/ui/Otter';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';
import { keepAll } from '@/ui/textWrap';
import { size } from '@/ui/theme';

import { styles } from './SafetyStopBody.styles';
import { BankIcon, ShieldIcon } from './SignIcons';

const DEFAULT_HELP_LINES: HelpLine[] = [
  { name: '경찰', number: '112' },
  { name: '금융감독원', number: '1332' },
];

/** 원래 큰 글(제목 30, 번호 28)은 큰 글자 설정에서 여기까지만 키운다. 더 키우면 「끝냈어/요」, 「금융감독원」이 글자마다 꺾인다 */
const LARGE_TEXT_MAX = 1.3;

type Props = { peerCall: string; helpLines?: HelpLine[] | null; onHome: () => void };

export function SafetyStopBody({ peerCall, helpLines, onHome }: Props) {
  const lines = helpLines?.length ? helpLines : DEFAULT_HELP_LINES;
  return (
    <View style={styles.body}>
      <Otter pose="comfort" place="center" width={size.otterEnd} />
      <View style={styles.head}>
        <Text style={styles.title} maxFontSizeMultiplier={LARGE_TEXT_MAX} accessibilityRole="header">
          {'서명을 멈추고\n협상을 끝냈어요'}
        </Text>
        <Text style={[styles.sub, keepAll]}>{`${peerCall}님에게는 이유를 알리지 않아요`}</Text>
      </View>
      <StepCard label="도움이 필요하면 직접 연락하세요">
        <Card divided>
          {lines.map((line) => (
            <Row key={line.number} title={line.name} icon={line.number === '112' ? <ShieldIcon /> : <BankIcon />} right={<Text style={styles.number} maxFontSizeMultiplier={LARGE_TEXT_MAX}>{line.number}</Text>} />
          ))}
        </Card>
      </StepCard>
      <Button label="홈으로" onPress={onHome} />
    </View>
  );
}
