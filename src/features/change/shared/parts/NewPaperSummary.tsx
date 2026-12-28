// 새 차용증 요약(7a s4, 7b s3): 새 번호와 대체하는 번호, 두 사람 서명 줄, 바뀐 일정, 「원문 보고 서명하기」. 주인 진성민(4.6.1, 4.6.2)
// 피그마 1208 프론트 7a s4 1889:1878, 7b s3 1898:3453. 원문 읽기(s4b)와 본인 확인(s4c)은 묶음 조정(7m)의 SignNewPaper 를 그대로 쓰고 이 요약만 끼운다.
// 서명은 수락한 사람(상대)이 먼저다. 서명한 시각은 서버의 새 판(document.version = 새 판)에서만 읽어, 옛 차용증의 서명을 새 서명으로 보이지 않게 한다.
// 서명 기한 행은 피그마에 없지만 명세(F-CTR-28, 수락부터 24시간)에 있어 서버가 기한을 주면 보인다.

import { Text, View } from 'react-native';

import { useMyName } from '@/api/sign';
import { signDueTitle } from '@/domain/bundleReceived';
import { formatDeadline, parseDeadline } from '@/domain/remaining';
import { FitText } from '@/features/contract/shared/parts/FitText';
import { BundleButtons, BundleNote } from '@/features/helper/borrower/parts/BundleParts';
import type { ReceivedData } from '@/features/helper/lender/R7mBundleReceived/hooks/useReceivedData';
import { ReceivedHead, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { DocumentIcon, PencilIcon } from '@/features/sign/shared/parts/SignIcons';
import type { Installment, PartyRole } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ClockMark } from '@/ui/Marks';
import { Row, RowPill } from '@/ui/Row';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { BeforeAfter } from './BeforeAfter';
import { styles } from './ChangeParts.styles';

/** 새 번호 「L-20261119-0042-2」를 한 줄에 둘 때 가장 작은 글자 */
const PAPER_NO_MIN = 12;

export type SummaryText = {
  installments: readonly Installment[] | undefined;
  title: string;
  /** 낸 회차 글 「냈어요」, 「받았어요」 */
  paidWord: string;
  /** 빌려준 사람이 낸 안(7h) */
  giving?: boolean;
  /** 바뀐 일정 아래 안내 */
  note: string;
};

type Props = SummaryText & {
  data: ReceivedData;
  /** 서명할 차례가 아니면(서명하고 기다림) 「홈으로」만 */
  waiting?: boolean;
  disabled: boolean;
  onRead?: () => void;
  /** 「나중에 하기」, 기다리는 중이면 「홈으로」 */
  onLater: () => void;
};

export function NewPaperSummary({ data, installments, title, paidWord, giving, note, waiting = false, disabled, onRead, onLater }: Props) {
  const { detail, change, paper, paperVersion, call, peerName } = data;
  const { myRole, document } = detail;
  const myName = useMyName(myRole);
  const due = signDueTitle(change.signDueAt);
  /** 새 판에 서명한 시각 */
  const signedAt = (role: PartyRole) => (document?.version === paperVersion ? document?.signatures.find((one) => one.role === role)?.signedAt : undefined);
  const bothSigned = Boolean(signedAt('LENDER') && signedAt('BORROWER'));
  const row = (role: PartyRole) => {
    const at = parseDeadline(signedAt(role));
    const mine = role === myRole;
    const name = `${mine ? myName : peerName} 서명`;
    // 서명했는지는 할 일로도 안다(domain/changeSigned, waiting). 상세의 문서가 아직 옛 판이면 시각 없이 서명함만 보인다
    if (mine && waiting && at === null) return <Row icon={<PencilIcon />} title={name} sub="서명했어요" right="check" />;
    if (at !== null) return <Row icon={<PencilIcon />} title={name} sub={formatDeadline(at)} right="check" />;
    // 내가 나중에 서명하는 차례면 상대는 이미 서명했다
    if (!mine && !waiting && change.requesterRole === myRole) return <Row icon={<PencilIcon />} title={name} sub="서명했어요" right="check" />;
    // 수락한 사람이 먼저다. 내가 먼저면 「먼저 서명해요」와 「내 차례」 알약, 내가 나중이면 「내 차례」
    if (mine && change.requesterRole !== myRole) return <Row icon={<PencilIcon />} title={name} sub="먼저 서명해요" right={<RowPill label="내 차례" />} />;
    if (mine) return <Row icon={<PencilIcon />} title={name} sub="내 차례" right="wait" />;
    return <Row icon={<PencilIcon />} title={name} sub={waiting ? `${call} 서명을 기다려요` : '내 서명 다음'} right="wait" />;
  };
  const first: PartyRole = change.requesterRole === 'BORROWER' ? 'LENDER' : 'BORROWER';
  return (
    <>
      <View style={styles.paperHead}>
        <ReceivedHead look="paperOnly" title={title} />
      </View>
      <View style={styles.signPlate}>
        {due && !bothSigned ? (
          <Card>
            <Row icon={<ClockMark size={size.icon} color={colors.action} />} title={waiting ? due.replace('서명해요', '서명하면 돼요') : due} sub="지나면 지금 일정 그대로예요" />
          </Card>
        ) : null}
        {paper ? (
          <Card>
            <View style={styles.paperRow} accessible accessibilityLabel={['새 차용증', paper.docNo, paper.replaces].filter(Boolean).join(', ')}>
              <View style={styles.chip}>
                <DocumentIcon />
              </View>
              <View style={styles.paperText}>
                <Text style={styles.paperTitle}>새 차용증</Text>
                <FitText style={styles.paperNo} minFontSize={PAPER_NO_MIN} wrapAfter="-">
                  {paper.docNo}
                </FitText>
                {paper.replaces ? (
                  <Text style={[styles.paperOld, keepAll]} {...hangulWord}>
                    {paper.replaces}
                  </Text>
                ) : null}
              </View>
            </View>
          </Card>
        ) : null}
        <Card>{row(first)}</Card>
        <Card>{row(change.requesterRole)}</Card>
      </View>
      <Text style={[styles.heading, keepAll]} accessibilityRole="header">
        바뀐 일정
      </Text>
      <ReceivedPlate>
        <BeforeAfter change={change} installments={installments} paidWord={paidWord} giving={giving} />
      </ReceivedPlate>
      <BundleNote text={note} />
      <BundleButtons>
        {waiting ? (
          <Button label="홈으로" onPress={onLater} />
        ) : (
          <>
            <Button label="원문 보고 서명하기" onPress={() => onRead?.()} disabled={disabled} />
            <View style={styles.under}>
              <Button label="나중에 하기" kind="text" onPress={onLater} />
            </View>
          </>
        )}
      </BundleButtons>
    </>
  );
}
