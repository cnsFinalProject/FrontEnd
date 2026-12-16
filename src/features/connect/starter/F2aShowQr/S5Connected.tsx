// F2a s5 연결됨, 피그마 1208 프론트 F2a 1258:23923 (12.10 틀, 확정 시안 C3), 빌려주는 사람
// 판 머리줄 「연결됨 5 / 5」, 「이하린님과 연결됐어요」, 연필 타일 「이제 하린님이 조건을 작성 중이에요」 + 「연결 18:40」, 「홈에서 기다리기」.
// 조건이 오면 하단 고정 영역(구역 5) 띠 「하린님이 조건을 보냈어요 바로 보기 ›」(F2aShowQr 의 footer).

import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { HomeIcon, PencilIcon } from '../../shared/parts/ConnectIcons';
import { styles } from './S5Connected.styles';

type Props = {
  peerName: string;
  peerCall: string;
  joinedClock: string | null;
  onHome: () => void;
};

export function S5Connected({ peerName, peerCall, joinedClock, onHome }: Props) {
  return (
    <StepCard header={{ index: 5, total: 5, title: '연결됨', done: true }} title={`${peerName}님과\n연결됐어요`}>
      <View style={styles.card}>
        <View style={styles.tile} aria-hidden>
          <PencilIcon size={size.icon + 4} color={colors.ink} />
        </View>
        {/* 피그마 글 「작성중이에요」는 띄어쓰기를 고쳐 쓴다(피그마는 나중에 같이 고침) */}
        <Text style={styles.big}>{`이제 ${peerCall}님이\n조건을 작성 중이에요`}</Text>
        {joinedClock ? (
          <Text style={styles.time} accessibilityLabel={`연결 ${joinedClock}`}>
            {'연결 '}
            <Text style={styles.timeValue}>{joinedClock}</Text>
          </Text>
        ) : null}
      </View>
      <Button kind="white" label="홈에서 기다리기" icon={<HomeIcon size={size.icon} color={colors.action} />} onPress={onHome} />
    </StepCard>
  );
}
