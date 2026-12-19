// F1h s1, F1b s4 본인인증 판, 주인 탁유진
// 12.19 결정: 앱 안 입력칸과 문자 6자리 대신 포트원 본인인증 창을 연다(src/lib/identity.ts).
// 판에는 한 줄 안내만 두고, 창을 여는 「본인인증 하기」는 화면 아래 버튼이다. 인증을 마치면 「본인인증 완료」 칩.
// 목업 모드, 또는 개발 모드 「테스트 본인인증 통과」로 마친 때는 판 위에 「테스트 인증, 실제 본인인증이 아니에요」를 보인다(AGENTS.md).
// 테스트 통과 뒤 서버 확인이 실패해 「본인인증 완료」로 남아도 이 글은 그대로 둔다(PR #50 리뷰).
// 가입 F1b s4 도 같은 판을 머리줄만 바꿔 쓴다(header).

import { Text, View } from 'react-native';

import { USE_MOCK } from '@/api/client';
import { StepCard, type StepCardHeader } from '@/ui/StepCard';

import { PassChip } from './PassChip';
import { styles } from './IdentityPlate.styles';

type Props = {
  /** 창에서 인증을 마쳤는지(서버 확인이 실패해도 다시 창을 열지 않고 같은 ID 로 확인만 다시 함) */
  verified: boolean;
  /** 판 머리줄. 기본은 F1h 「1 / 2 본인인증」, 가입(F1b s4)은 「4 / 5 본인인증」 */
  header?: StepCardHeader;
  /** 개발 모드 「테스트 본인인증 통과」로 마쳤는지(창 없이 시험 ID) */
  test?: boolean;
};

const DEFAULT_HEADER: StepCardHeader = { index: 1, total: 2, title: '본인인증' };

export function IdentityPlate({ verified, header = DEFAULT_HEADER, test = false }: Props) {
  return (
    <StepCard header={header}>
      {USE_MOCK || test ? <Text style={styles.testNote}>테스트 인증, 실제 본인인증이 아니에요</Text> : null}
      <View style={styles.tile}>
        {verified ? (
          <PassChip text="본인인증 완료" />
        ) : (
          <Text style={styles.line}>{'본인인증 창이 열리면\n휴대폰으로 인증해 주세요'}</Text>
        )}
      </View>
    </StepCard>
  );
}
