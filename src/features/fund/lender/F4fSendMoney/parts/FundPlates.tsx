// F4f 판과 줄, 피그마 「1208 프론트」 F4f s1, s1b, s4(긴 화면 1258:31810), 주인 진성민(4.4.5)
// 계좌는 은행 이름이나 번호 없이 「주계좌」로만 보인다(F-TR-02).

import { formatDeadline, parseDeadline } from '@/domain/remaining';
import { Card } from '@/ui/Card';
import { ClockMark, CrossMark } from '@/ui/Marks';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { BankIcon, DocumentIcon } from '../../../../sign/shared/parts/SignIcons';
import { DeadlineRow, InIcon, RouteCard } from '../../../shared/parts/FundTiles';

/** s1, s1b(내 취소 요청), 상대 취소 요청의 판 */
export function SendPlate({ money, peerCall, deadline, cancel }: { money: string; peerCall: string; deadline: string | null | undefined; cancel: 'none' | 'asked' | 'received' }) {
  const icon = <CrossMark size={size.icon} color={colors.danger} />;
  return (
    <StepCard>
      {cancel === 'none' ? <RouteCard from="내 주계좌" to={`${peerCall} 주계좌`} label="보낼 돈" money={money} /> : null}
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
      <DeadlineRow deadline={deadline} unknown="24시간 안에 보내요" sub="안 보내면 자동으로 취소돼요" />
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
          icon={<InIcon />}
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
