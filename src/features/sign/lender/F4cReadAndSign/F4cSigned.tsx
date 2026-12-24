// F4c 내 서명 뒤, 피그마 「1208 프론트」 F4c s3 상대 서명 기다림(1859:2068 둘레), s4 체결(1859:2089 둘레), 대면 계약, 빌려주는 사람, 주인 진성민
// SignRoute 가 상세로 고른다: 서명 단계에서 내 서명이 있으면(WAIT_PEER_SIGN) s3, 이 화면을 보는 동안 두 사람 서명이 끝나면(CONCLUDED) s4.
// 비대면 계약(초대)은 F4e(lender/F4eSignProgress.tsx)가 이 화면에 앱바 제목과 약속 취소 글만 바꿔 넘긴다(피그마 F4e 메모 「F4c s3 s4 판 그대로」).
// s3 화면은 빌리는 사람(F4h s6)과 같은 shared/ReadAndSign/SignWait.tsx. 약속 취소 글만 다르다(a2 「약속을 그만둘까요?」 1258:31329).
// s4: 「30만 원 보내러 가기」 → /contract/[id]/fund (F4f, 4.4.5). 차용증은 아직 내려받을 수 없어 저장 버튼이 없다(F-CTR-21).

import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useMyName } from '@/api/sign';
import { moneyText } from '@/domain/money';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { StepProgress } from '@/ui/StepProgress';

import { CONNECT_STEPS } from '../../../connect/shared/connectSteps';
import type { QuitFailure } from '../../shared/hooks/useSafetyFlow';
import type { CancelCopy } from '../../shared/parts/SignDialogs';
import { SignDonePlate } from '../../shared/parts/SignSteps';
import { styles } from '../../shared/ReadAndSign/ReadAndSign.styles';
import { SIGN_PAGE_TITLE, SignWait } from '../../shared/ReadAndSign/SignWait';
import type { SignScreenProps } from '../../shared/signScreen';

/** a2 내 서명 뒤 약속을 그만둘까요(1258:31329) */
const quitCopy = (peerCall: string): CancelCopy => ({
  title: '약속을 그만둘까요?',
  body: `${peerCall}님이 아직 서명 전이라 그만둘 수 있어요. 내 서명도 효력이 없어져요.`,
  confirm: '약속 그만두기',
  keep: '계속 기다리기',
});

type Props = SignScreenProps & {
  phase: 'wait' | 'done';
  /** F4e 가 바꿔 넘기는 것. 없으면 대면 계약(F4c)의 것 */
  title?: string;
  cancelCopy?: (peerCall: string) => CancelCopy;
  onQuitFailed?: (found: QuitFailure) => void;
};

export function F4cSigned({ phase, title = SIGN_PAGE_TITLE, cancelCopy = quitCopy, onQuitFailed, ...props }: Props) {
  const router = useRouter();
  const go = useNavigateOnce();
  const { contractId, detail, onHome } = props;
  const myName = useMyName(detail.myRole);
  if (phase === 'wait') return <SignWait {...props} title={title} cancelCopy={cancelCopy} onQuitFailed={onQuitFailed} />;

  const amount = detail.latestOffer?.terms.amount;
  return (
    <Page title={title} progress={<StepProgress steps={CONNECT_STEPS} current={2} />} onBack={onHome}>
      <SignDonePlate myRole={detail.myRole} myName={myName} peerName={detail.peer?.name ?? '상대'} signatures={detail.document?.signatures} contractNo={detail.contractNo} />
      <View style={styles.after}>
        <Button
          label={amount === undefined ? '돈 보내러 가기' : `${moneyText(amount)} 보내러 가기`}
          onPress={() => go(() => router.replace({ pathname: '/contract/[id]/fund', params: { id: String(contractId) } }))}
        />
      </View>
    </Page>
  );
}
