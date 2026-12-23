// F4f 판과 줄, 피그마 「1208 프론트」 F4f s1, s1b, s4(긴 화면 1258:31810), 주인 진성민(4.4.5)
// 계좌는 은행 이름이나 번호 없이 「주계좌」로만 보인다(F-TR-02).

import { Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { formatDeadline, formatRemaining, parseDeadline } from '@/domain/remaining';
import { Card } from '@/ui/Card';
import { ClockMark, CrossMark } from '@/ui/Marks';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';
import { useNow } from '@/ui/useNow';

import { BankIcon, DocumentIcon } from '../../../../sign/shared/parts/SignIcons';
import { styles } from './FundPlates.styles';

function LineIcon({ d, width = size.icon }: { d: string; width?: number }) {
  return (
    <View aria-hidden>
      <Svg width={width} height={width} viewBox="0 0 24 24">
        <Path d={d} fill="none" stroke={colors.action} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

function Account({ label }: { label: string }) {
  return (
    <View style={styles.account}>
      <View style={styles.chip}>
        <BankIcon />
      </View>
      <Text style={[styles.accountName, keepAll]} {...hangulWord}>
        {label}
      </Text>
    </View>
  );
}

/** 내 주계좌 → 상대 주계좌, 보낼 돈 */
function RouteCard({ money, peerCall }: { money: string; peerCall: string }) {
  return (
    <Card>
      <View style={styles.route} accessible accessibilityLabel={`내 주계좌에서 ${peerCall} 주계좌로`}>
        <Account label="내 주계좌" />
        <View style={styles.arrow}>
          <LineIcon d="M3 12h17M14 6l6 6-6 6" />
        </View>
        <Account label={`${peerCall} 주계좌`} />
      </View>
      <View style={styles.amountRow} accessible accessibilityLabel={`보낼 돈 ${money}`}>
        <Text style={styles.amountLabel}>보낼 돈</Text>
        <Text style={styles.amount}>{money}</Text>
      </View>
    </Card>
  );
}

/** 남은 시간. 기한은 서버 값이고, 지나도 취소는 서버가 정한다(F-CTR-23) */
function DeadlineRow({ deadline }: { deadline: string | null | undefined }) {
  const now = useNow(30_000);
  const end = parseDeadline(deadline);
  const left = end === null ? null : end - now;
  return (
    <Card>
      <Row
        tone="warn"
        icon={<ClockMark size={size.icon} color={colors.dueText} />}
        title={left === null ? '24시간 안에 보내요' : left > 0 ? `${formatRemaining(left)} 남았어요` : '보낼 시간이 지났어요'}
        sub="안 보내면 자동으로 취소돼요"
        subMark="자동으로 취소"
      />
    </Card>
  );
}

/** s1, s1b(내 취소 요청), 상대 취소 요청의 판 */
export function SendPlate({ money, peerCall, deadline, cancel }: { money: string; peerCall: string; deadline: string | null | undefined; cancel: 'none' | 'asked' | 'received' }) {
  const icon = <CrossMark size={size.icon} color={colors.danger} />;
  return (
    <StepCard>
      {cancel === 'none' ? <RouteCard money={money} peerCall={peerCall} /> : null}
      {cancel === 'asked' ? (
        <Card>
          <Row icon={icon} title="취소 요청을 보냈어요" sub={`${peerCall} 답을 기다리는 중`} right="wait" />
        </Card>
      ) : null}
      {cancel === 'received' ? (
        <Card>
          <Row icon={icon} title={`${peerCall}이 취소를 요청했어요`} sub="동의하면 돈은 오가지 않아요" />
        </Card>
      ) : null}
      <DeadlineRow deadline={deadline} />
    </StepCard>
  );
}

/** 결과를 확인하는 중. accepted 면 서버가 받음(DISBURSING, 반환 보류도 이 상태로 온다), 아니면 답을 못 받아 닿았는지 모름 */
export function CheckingPlate({ money, peerCall, accepted }: { money: string; peerCall: string; accepted: boolean }) {
  return (
    <StepCard>
      <Card>
        <Row icon={<BankIcon />} title={`${money} 보내기`} sub={accepted ? `${peerCall} 주계좌에 들어갔는지 확인하는 중` : '요청이 잘 닿았는지 확인하는 중'} right="wait" />
      </Card>
      <Card>
        <Row icon={<ClockMark size={size.icon} color={colors.action} />} title={accepted ? '다시 보내지 않아도 돼요' : '지금은 다시 보낼 수 없어요'} sub={accepted ? '결과가 나오면 알려 드려요' : '몇 분 걸릴 수 있어요'} />
      </Card>
    </StepCard>
  );
}

/** s4. at 은 서버가 준 도착 시각. 아직 모르면 「도착했어요」만 */
export function ArrivedPlate({ at }: { at: string | null }) {
  return (
    <StepCard>
      <Card>
        <Row
          icon={<LineIcon d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />}
          title={parseDeadline(at) === null ? '도착했어요' : `${formatDeadline(at as string)} 도착`}
          sub="보낸 기록에 남았어요"
          right="check"
        />
      </Card>
      <Card>
        <Row icon={<DocumentIcon />} title="차용증" sub="이제 내려받을 수 있어요" right="check" />
      </Card>
    </StepCard>
  );
}
