// 7p s1 변형 「하린님이 거절했어요」(피그마 1208 프론트 1994:127). 빌려준 사람 화면, 주인 진성민(4.6.14)
// 거절 이유, 다시 보낼 수 있는 마지막 날, 요청 횟수는 서버 값이고 없는 줄은 그리지 않는다. 규칙은 7c 와 같다(reproposeBlock).
// 다시 보낼 수 없으면(기한 지남, 3번 다 씀, 끝난 변경) 버튼 대신 까닭을 적는다. 「고쳐서 다시 보내기」는 7f 를 거절된 안으로 채워 연다.
// 요청 뒤 일정이 달라졌으면 지금 회차와 요청을 보낼 때의 일정을 나눠 보인다.

import { Text, View } from 'react-native';

import { appToday } from '@/api/repay';
import { messageOf } from '@/domain/bundleReceived';
import { blockedLine, openSchedule, REASON_LABEL, reproposeBlock, sameSchedule, type RejectedResult } from '@/domain/changeRequest';
import { peerCall } from '@/domain/contractDetail';
import { longDate } from '@/domain/dates';
import { BundleButtons, NameCircle } from '@/features/helper/borrower/parts/BundleParts';
import { ReceivedPage, ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import type { Contract, InstallmentList } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Highlight } from '@/ui/Highlight';
import { InfoPill } from '@/ui/InfoPill';
import { ClockMark, CrossMark } from '@/ui/Marks';
import { hangulWord, keepAll, keepUnits } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';
import { useNow } from '@/ui/useNow';

import { BeforeAfter } from '../../shared/parts/BeforeAfter';
import { MessageCard, SEND_STEPS, SEND_TITLE } from '../../shared/parts/ChangeParts';
import { styles as shared } from '../../shared/parts/ChangeParts.styles';
import { styles } from './R7pLenderChange.styles';
import { SentHead } from './SentHead';

/** 날짜가 바뀌는 것(다시 보내기 기한)을 보는 간격 */
const CLOCK_MS = 60_000;

type Props = {
  contractId: number;
  detail: Contract;
  list: InstallmentList | undefined;
  result: RejectedResult;
  /** 이력을 읽는 중이라 다시 보낼 수 있는지 아직 모름 */
  reading?: boolean;
  /** 거절된 안을 고치러 7f 로 */
  onRevise: (result: RejectedResult) => void;
  /** 약속 상세로 */
  onLeave: () => void;
  onBack: () => void;
};

export function R7pRejected({ contractId, detail, list, result, reading = false, onRevise, onLeave, onBack }: Props) {
  const { change, reproposeUntil } = result;
  const call = peerCall(detail.peer?.name);
  const peerName = detail.peer?.name ?? '상대';
  const requestsMax = detail.changeLimits?.requestsMax ?? 3;
  const block = reproposeBlock(result, requestsMax, appToday(useNow(CLOCK_MS), contractId));
  const left = requestsMax - change.requestNo;
  const reason = change.rejectReasonCode ? REASON_LABEL[change.rejectReasonCode] : null;
  const said = change.rejectMessage?.trim() || null;
  const message = messageOf(change);
  const now = list && openSchedule(list.installments);
  /** 요청을 보낼 때와 지금의 안 끝난 회차가 다름 */
  const moved = now !== undefined && !sameSchedule(now, change.before);
  const pill = !block && !reading ? <InfoPill text={`다시 보내기 ${left}번 남음`} /> : null;
  return (
    <ReceivedPage title={SEND_TITLE} steps={SEND_STEPS} step={2} onBack={onBack}>
      <SentHead pose="comfort" name={peerName} lead="님이 답했어요" title="지금 일정대로 받아요" />
      <ReceivedPlate>
        <Card>
          <View style={styles.rejected}>
            <View style={styles.rejectedHead}>
              <View style={styles.cross}>
                <CrossMark size={size.checkIcon} color={colors.danger} />
              </View>
              <Text style={[styles.rejectedTitle, keepAll]} accessibilityRole="header" {...hangulWord}>
                {`${call}이 거절했어요`}
              </Text>
            </View>
            {reason || pill ? (
              <View style={styles.chips}>
                {reason ? (
                  <View style={shared.reasonChip} accessible accessibilityLabel={`거절 이유, ${reason}`}>
                    <Text style={shared.reasonText}>{reason}</Text>
                  </View>
                ) : null}
                {pill}
              </View>
            ) : null}
            {said ? (
              <View style={[shared.messageBox, styles.said]} accessible accessibilityLabel={`${call}이 남긴 말, ${said}`}>
                <View style={shared.messageHead}>
                  <NameCircle name={peerName} size="xs" />
                  <Text style={shared.messageLabel}>{`${call}이 남긴 말`}</Text>
                </View>
                <Text style={[shared.messageText, keepAll]} {...hangulWord}>
                  {keepUnits(said)}
                </Text>
              </View>
            ) : null}
            {block ? (
              <Text style={[styles.blocked, keepAll]} {...hangulWord}>
                {blockedLine(block, requestsMax)}
              </Text>
            ) : (
              <>
                {reproposeUntil ? (
                  <View style={styles.until}>
                    <ClockMark size={size.checkIcon} color={colors.action} />
                    <Text style={[styles.untilText, keepAll]} {...hangulWord}>
                      <Highlight>{`${longDate(reproposeUntil)}까지`}</Highlight> 고쳐서 다시 보낼 수 있어요
                    </Text>
                  </View>
                ) : null}
                <Button label="고쳐서 다시 보내기" onPress={() => onRevise(result)} disabled={reading || !list} />
              </>
            )}
          </View>
        </Card>
        <BeforeAfter change={moved ? { before: now, after: now } : change} installments={list?.installments} paidWord="받았어요" rejected />
        {message && !moved ? <MessageCard label="보낸 말" text={message} /> : null}
      </ReceivedPlate>
      {moved ? (
        <>
          <Text style={[shared.heading, keepAll]} accessibilityRole="header">
            요청을 보낼 때의 일정
          </Text>
          <ReceivedPlate>
            <BeforeAfter change={change} installments={undefined} paidWord="받았어요" rejected />
            {message ? <MessageCard label="보낸 말" text={message} /> : null}
          </ReceivedPlate>
        </>
      ) : null}
      <BundleButtons>
        <Button label="약속 보기" onPress={onLeave} />
      </BundleButtons>
    </ReceivedPage>
  );
}
