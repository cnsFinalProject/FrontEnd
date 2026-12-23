// 「앱이 확인한 것」(F4a s4 1848:1707)과 「서명 전에 알아둘 것」(F4a s5 1848:1745) 판, 주인 진성민. F4a 와 F4h s5(1258:32736)가 같이 쓴다.
// 알아둘 것은 역할마다 글이 다르다(보내는 사람은 24시간 안에 보내기, 받는 사람은 안 오면 자동 취소).
// 확인한 값은 서버 checks(API-CTR-02) 그대로. 확인되지 않은 줄은 체크를 붙이지 않고 「아직 확인하지 못했어요」로 둔다(피그마 없음).

import { moneyText } from '@/domain/money';
import type { ContractDetail, PartyRole } from '@/types';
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

type Fact = { title: string; sub: string; subMark?: string };

function thingsToKnow(role: PartyRole, amount: number | undefined): { due: Fact; paper: Fact; note: string } {
  const money = amount === undefined ? undefined : moneyText(amount);
  if (role === 'BORROWER')
    return {
      due: { title: '24시간 안에 안 오면', sub: '자동으로 취소돼요', subMark: '자동으로 취소' },
      paper: { title: '차용증은 받은 뒤에', sub: money ? `${money}이 들어오면 내려받아요` : '돈이 들어오면 내려받아요' },
      note: '돈이 오기 전 취소는 서로 동의해야 해요',
    };
  return {
    due: { title: '24시간 안에 보내기', sub: '안 보내면 자동으로 취소돼요', subMark: '자동으로 취소' },
    paper: { title: '차용증은 보낸 뒤에', sub: money ? `${money}을 보내면 내려받아요` : '돈을 보내면 내려받아요' },
    note: '보내기 전 취소는 서로 동의해야 해요',
  };
}

/** amount = 오갈 돈(원). 모르면 금액을 뺀다 */
export function ThingsToKnowPlate({ role, amount }: { role: PartyRole; amount: number | undefined }) {
  const { due, paper, note } = thingsToKnow(role, amount);
  return (
    <StepCard title="서명 전에 알아둘 것">
      <Card>
        <Row {...due} icon={<ClockMark size={size.icon} color={colors.dueText} />} tone="warn" />
      </Card>
      <Card>
        <Row {...paper} icon={<DocumentIcon />} />
      </Card>
      <Text style={styles.note}>{note}</Text>
    </StepCard>
  );
}
