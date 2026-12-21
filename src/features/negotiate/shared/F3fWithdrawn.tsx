// F3f s3 역제안 거둠, 다시 내 차례, 피그마 1208 프론트 F3f 2029:227, 제안을 거둔 사람만(F3a, F3b 같이 씀), 주인 진성민
// 협상이 끝난 것이 아니라 협상 화면(앱바 「조건 협상」) 안 구역이다. 보일지는 hooks/negotiateStage.ts withdrawnByMe 가 서버 상세로 정해서, 홈에 나갔다 와도 같다.
// 「역제안 다시 쓰기」 → 거둔 조건을 채운 쓰기 칸(주소는 그대로), 「홈으로」 → 홈(협상은 그대로).
// 첫 제안을 거뒀으면(빌리는 사람) 글이 「제안」이고 남은 역제안 줄은 없다(첫 제안은 역제안 5번에 들지 않음). 남은 수는 서버 counterRemaining 그대로, 없으면 숨긴다.

import { View } from 'react-native';

import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { ClearIcon } from '../../connect/shared/parts/ConnectIcons';
import { styles } from './F3fWithdrawn.styles';
import { AgainIcon } from './parts/NegotiateIcons';

type Props = {
  peerName: string;
  peerCall: string;
  /** 거둔 것이 역제안인지(아니면 첫 제안) */
  counter: boolean;
  counterRemaining: number | null | undefined;
  /** 요청 중이거나 들어와서 첫 다시 읽기를 기다리는 중 */
  busy: boolean;
  onRewrite: () => void;
  onHome: () => void;
};

export function F3fWithdrawn({ peerName, peerCall, counter, counterRemaining, busy, onRewrite, onHome }: Props) {
  const what = counter ? '역제안' : '제안';
  return (
    <View style={styles.section}>
      <BubbleHeader otter="phone" lead={{ kind: 'person', name: peerName, text: '님에게 다시 보내요' }} title={'다시\n내 차례예요'} />
      <StepCard>
        <Card>
          <Row
            title={`거둔 ${what}은 ${peerCall}님이 볼 수 없어요`}
            sub="협상과 연결은 그대로예요"
            icon={<ClearIcon size={size.icon} color={colors.action} />}
          />
        </Card>
        {counter && typeof counterRemaining === 'number' ? (
          <Card>
            <Row title={`역제안 ${counterRemaining}번 남았어요`} sub="두 분 합쳐 5번까지" icon={<AgainIcon size={size.icon} color={colors.action} />} />
          </Card>
        ) : null}
      </StepCard>
      <View style={styles.actions}>
        <Button label={`${what} 다시 쓰기`} onPress={onRewrite} disabled={busy} />
        {/* 「홈으로」는 busy 여도 잠그지 않는다(「홈에서 기다리기」와 같음). busy 는 목록까지 다시 읽어야 풀려서, 그사이 인터넷이 끊기면 다시 이어질 때까지 갇힌다. 먼저 나가면 거둠 토스트만 못 본다 */}
        <Button kind="text" label="홈으로" onPress={onHome} />
      </View>
    </View>
  );
}
