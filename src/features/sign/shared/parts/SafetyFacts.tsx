// 「앱이 확인한 것」(F4a s4 1848:1707)과 「서명 전에 알아둘 것」(F4a s5 1848:1745) 판, 주인 진성민. 앞의 것은 F4h s5(4.4.6)도 쓴다.
// 확인한 값은 서버 checks(API-CTR-02) 그대로. 확인되지 않은 줄은 체크를 붙이지 않고 「아직 확인하지 못했어요」로 둔다(피그마 없음).

import { moneyText } from '@/domain/money';
import type { ContractDetail } from '@/types';
import { Card } from '@/ui/Card';
import { ClockMark } from '@/ui/Marks';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';
import { Text } from 'react-native';

import { styles } from './SafetyFacts.styles';
import { BankIcon, DocumentIcon, IdCardIcon } from './SignIcons';

const NOT_CHECKED = '아직 확인하지 못했어요';

/** round = 합의한 제안의 차수(「3차 합의안」). 모르면 차수를 뺀다 */
export function AppChecksPlate({ checks, round }: { checks: ContractDetail['checks']; round: number | undefined }) {
  const rows = [
    { title: '본인인증', sub: '두 사람 모두 마쳤어요', ok: checks?.bothIdentityVerified === true, icon: <IdCardIcon /> },
    { title: '주계좌', sub: '두 사람 모두 등록했어요', ok: checks?.bothPrimaryAccount === true, icon: <BankIcon /> },
    { title: '원문', sub: round ? `${round}차 합의안 그대로예요` : '합의안 그대로예요', ok: checks?.documentMatchesOffer === true, icon: <DocumentIcon /> },
  ];
  return (
    <StepCard title="앱이 확인한 것" checked={rows.every((row) => row.ok)}>
      {rows.map(({ title, sub, ok, icon }) => (
        <Card key={title}>
          <Row title={title} sub={ok ? sub : NOT_CHECKED} icon={icon} tone={ok ? 'default' : 'warn'} right={ok ? 'check' : undefined} />
        </Card>
      ))}
    </StepCard>
  );
}

/** amount = 빌려줄 돈(원). 모르면 금액을 뺀다 */
export function ThingsToKnowPlate({ amount }: { amount: number | undefined }) {
  return (
    <StepCard title="서명 전에 알아둘 것">
      <Card>
        <Row title="24시간 안에 보내기" sub="안 보내면 자동으로 취소돼요" subMark="자동으로 취소" icon={<ClockMark size={size.icon} color={colors.dueText} />} tone="warn" />
      </Card>
      <Card>
        <Row title="차용증은 보낸 뒤에" sub={amount === undefined ? '돈을 보내면 내려받아요' : `${moneyText(amount)}을 보내면 내려받아요`} icon={<DocumentIcon />} />
      </Card>
      <Text style={styles.note}>보내기 전 취소는 서로 동의해야 해요</Text>
    </StepCard>
  );
}
