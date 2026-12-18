// F1b s5 인증 완료 판(5 / 5), 주인 탁유진
// 피그마 1208 F1b 새 판 1648:90 s5: 만세 수달 184, 「본인인증을 마쳤어요」, 회원 카드(이름 원 「도」, 박도윤, doyun99),
// 생년월일 「1999.**.**」, 휴대폰 「010-****-2280」(서버가 가린 값 그대로).

import { Text, View } from 'react-native';

import { callName } from '@/domain/people';
import { SIGNUP_STEP_TITLE } from '@/domain/signup';
import { styles as found } from '@/features/auth/F1hFindAccount/parts/FoundPlates.styles';
import { initialOf } from '@/ui/Avatar';
import { Otter } from '@/ui/Otter';
import { StepCard } from '@/ui/StepCard';

import { styles } from './SignupParts.styles';

/** 피그마 s5 만세 수달 184 */
const OTTER_DONE_WIDTH = 184;

type Props = {
  name: string;
  loginId: string;
  birthDateMasked: string;
  phoneMasked: string;
};

export function DoneStep({ name, loginId, birthDateMasked, phoneMasked }: Props) {
  return (
    <>
      <View style={styles.otterRow}>
        <Otter pose="handsUp" width={OTTER_DONE_WIDTH} place="center" />
      </View>
      <StepCard header={{ index: 5, total: 5, title: SIGNUP_STEP_TITLE.done, done: true }} title="본인인증을 마쳤어요">
        <View style={found.resultCard}>
          <View style={found.person}>
            <View style={found.avatar}>
              <Text style={found.initial}>{initialOf(callName(name))}</Text>
            </View>
            <View>
              <Text style={found.name}>{name}</Text>
              <Text style={found.lineKey}>{loginId}</Text>
            </View>
          </View>
          <View style={found.divider} />
          <View style={found.line}>
            <Text style={found.lineKey}>생년월일</Text>
            <Text style={found.lineValue}>{birthDateMasked}</Text>
          </View>
          <View style={found.line}>
            <Text style={found.lineKey}>휴대폰</Text>
            <Text style={found.lineValue}>{phoneMasked}</Text>
          </View>
        </View>
      </StepCard>
    </>
  );
}
