// 서명 뒤쪽 판 셋, 주인 진성민. 피그마 「1208 프론트」 F4c 뒤쪽 A2 「아이콘 행 타일」(12.15 시안):
// - VerifyPlate: s5 「서명 저장 전에 본인 확인해요」(손서명 그렸어요, 포트원 본인인증). F4h s4 도 같은 판
// - SignWaitBody: s3 상대 서명 기다림(수달 + 「하 이하린 님 / 서명을 기다려요」, 두 사람 서명 줄). F4h s6 도 같은 판, F4e s1(비대면, 4.4.4)도 「F4c s3 판 그대로」
// - SignDonePlate: s4 「차용증을 만들었어요」(문서번호와 두 사람 서명 시각). F4e s2 도 같은 판
// 시각은 서버 signedAt(F-CTR-19). 문서 지문과 확인 번호는 보이지 않는다.

import { Text, View } from 'react-native';

import { signedAtOf, signedAtText } from '@/domain/signRecord';
import { PORTONE_TEST_CHANNEL } from '@/lib/portoneWindow';
import type { DocumentSignature, PartyRole } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Card } from '@/ui/Card';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';
import { keepAll } from '@/ui/textWrap';

import { DocumentIcon, IdCardIcon, PencilIcon } from './SignIcons';
import { styles } from './SignSteps.styles';

/** s5 머리 문장과 판. 포트원 줄은 지금 할 일이라 테두리를 둔다 */
export function VerifyPlate() {
  return (
    <View>
      <Text style={[styles.heading, keepAll]} accessibilityRole="header">
        서명 저장 전에 본인 확인해요
      </Text>
      <View style={styles.plate}>
        <StepCard>
          <Card>
            <Row title="손서명" sub="그렸어요" icon={<PencilIcon />} right="check" />
          </Card>
          <View style={styles.current}>
            <Card>
              <Row title="포트원 본인인증" sub="안 되면 서명은 저장되지 않아요" icon={<IdCardIcon />} />
            </Card>
          </View>
          {/* 테스트 채널로 인증하는 동안은 실제 인증이 아님을 보인다(F-USR-05, AGENTS.md. 포트원 창의 같은 글과 짝) */}
          {PORTONE_TEST_CHANNEL ? <Text style={[styles.note, keepAll]}>테스트 인증, 실제 본인인증이 아니에요</Text> : null}
        </StepCard>
      </View>
    </View>
  );
}

type People = { myRole: PartyRole; myName: string; peerName: string; signatures: readonly DocumentSignature[] | undefined };

function signRow(role: PartyRole, name: string, at: string | null, waiting: string) {
  return (
    <Card key={role}>
      <Row title={`${name} 서명`} sub={at ? signedAtText(at) : waiting} icon={<PencilIcon />} right={at ? 'check' : 'wait'} />
    </Card>
  );
}

const peerRole = (role: PartyRole): PartyRole => (role === 'LENDER' ? 'BORROWER' : 'LENDER');

/** s3 상대 서명 기다림: 머리 말풍선 + 두 사람 서명 줄 */
export function SignWaitBody({ myRole, myName, peerName, signatures }: People) {
  return (
    <View>
      <View style={styles.bubble}>
        <BubbleHeader otter="phone" lead={{ kind: 'person', name: peerName, text: '님' }} title="서명을 기다려요" />
      </View>
      <View style={styles.plate}>
        <StepCard>
          {signRow(myRole, myName, signedAtOf(signatures, myRole), '서명 전')}
          {signRow(peerRole(myRole), peerName, signedAtOf(signatures, peerRole(myRole)), '기다리는 중')}
        </StepCard>
      </View>
    </View>
  );
}

/** s4 체결: 「차용증을 만들었어요」 + 문서번호와 두 사람 서명 시각 */
export function SignDonePlate({ myRole, myName, peerName, signatures, contractNo }: People & { contractNo: string | null }) {
  return (
    <View>
      <Text style={[styles.heading, keepAll]} accessibilityRole="header">
        차용증을 만들었어요
      </Text>
      <View style={styles.plate}>
        <StepCard>
          <Card>
            <Row title="차용증" sub={contractNo ?? ''} icon={<DocumentIcon />} />
          </Card>
          {signRow(myRole, myName, signedAtOf(signatures, myRole), '서명 전')}
          {signRow(peerRole(myRole), peerName, signedAtOf(signatures, peerRole(myRole)), '서명 전')}
        </StepCard>
      </View>
    </View>
  );
}
