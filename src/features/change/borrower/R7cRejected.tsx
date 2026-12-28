// 7c 거절 결과와 다시 제안(피그마 1208 프론트 1258:11467, s1 1904:5006, 12.16). 빌린 사람 화면, 주인 진성민(4.6.3)
// 주소 없이 /contract/[id]/change 안의 상태다. 거절 이유, 다시 제안할 수 있는 마지막 날, 요청 횟수는 서버 이력(API-CTR-33) 값이고 없는 줄은 그리지 않는다.
// 다시 제안 기한이 지났으면 a1, 요청 3번을 다 썼으면 a2 로 알린다. 닫으면 거절 이유를 볼 수 있고 다시 제안만 꺼져 있다. 다시 제안은 7a 를 거절된 안으로 채워 연다.
// 요청 뒤 일정이 달라졌으면(끝난 변경을 번호로 열었을 때) 지금 회차를 「지금 일정」으로, 요청의 일정과 거절된 안은 「요청을 보낼 때의 일정」으로 따로 보인다.
// 「지금 일정대로 갚을게요」는 변경을 끝내는 API 가 없어 서버에 아무것도 보내지 않는다. 기한이 지나면 서버가 끝낸다(src/api/MISSING.md).

import { useState } from 'react';
import { Text, View } from 'react-native';

import { appToday } from '@/api/repay';
import { keepCopy, openSchedule, REASON_LABEL, reproposeBlock, reproposeBlockCopy, sameSchedule, type RejectedResult } from '@/domain/changeRequest';
import { peerCall } from '@/domain/contractDetail';
import { longDate } from '@/domain/dates';
import { FitText } from '@/features/contract/shared/parts/FitText';
import { BundleButtons, BundleNote } from '@/features/helper/borrower/parts/BundleParts';
import { ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { CalendarMark } from '@/features/overdue/shared/parts/CalendarMark';
import type { Contract, InstallmentList } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Page } from '@/ui/Page';
import { Row } from '@/ui/Row';
import { keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';
import { useNow } from '@/ui/useNow';

import { BeforeAfter } from '../shared/parts/BeforeAfter';
import { CenterHead, ChangeSheet, MessageCard, SEND_TITLE, type DialogSpec } from '../shared/parts/ChangeParts';
import { styles } from '../shared/parts/ChangeParts.styles';

/** 가운데 수달 폭(피그마 1904:5006) */
const OTTER_WIDTH = 124;
/** 날짜가 바뀌는 것(다시 제안 기한)을 보는 간격 */
const CLOCK_MS = 60_000;

type Props = {
  contractId: number;
  detail: Contract;
  list: InstallmentList;
  result: RejectedResult;
  /** 거절된 안을 고치러 7a s1 로 */
  onRevise: () => void;
  /** 약속 상세로 */
  onLeave: () => void;
  onBack: () => void;
};

export function R7cRejected({ contractId, detail, list, result, onRevise, onLeave, onBack }: Props) {
  const { change, reproposeUntil } = result;
  const call = peerCall(detail.peer?.name);
  const requestsMax = detail.changeLimits?.requestsMax ?? 3;
  const block = reproposeBlock(result, requestsMax, appToday(useNow(CLOCK_MS), contractId));
  const [asking, setAsking] = useState(false);
  /** 막힌 까닭(a1, a2)을 읽고 닫음. 거절 이유를 볼 수 있게 화면에 남는다 */
  const [read, setRead] = useState(false);
  const reason = change.rejectReasonCode ? REASON_LABEL[change.rejectReasonCode] : null;
  const said = change.rejectMessage?.trim() || null;
  const until = reproposeUntil && longDate(reproposeUntil);
  const label = `고쳐서 다시 제안하기 (${change.requestNo}/${requestsMax})`;

  const now = openSchedule(list.installments);
  /** 요청을 보낼 때와 지금의 안 끝난 회차가 다름 */
  const moved = !sameSchedule(now, change.before);

  const close = () => setAsking(false);
  const stay = () => setRead(true);
  const spec: DialogSpec | null = block
    ? read
      ? null
      : { ...reproposeBlockCopy(block, result, requestsMax), tag: '예외', primary: { label: '약속 보기', onPress: onLeave }, secondary: { label: '닫기', onPress: stay }, onClose: stay }
    : asking
      ? { ...keepCopy(reproposeUntil), tag: '확인', primary: { label: '지금 일정대로 갚기', onPress: onLeave }, secondary: { label: '돌아가기', onPress: close }, onClose: close }
      : null;

  return (
    <>
      <Page title={SEND_TITLE} onBack={onBack}>
        <CenterHead pose="comfort" width={OTTER_WIDTH} title={`${call}이 거절했어요`} sub={block === 'ended' ? '이번 변경은 끝났어요' : block ? '지금 일정 그대로예요' : '고쳐서 다시 보내 볼까요?\n지금 일정 그대로예요'} />
        {reason || said || until ? (
          <ReceivedPlate>
            {reason || said ? <MessageCard label={`${call}이 남긴 이유`} name={detail.peer?.name ?? undefined} chip={reason} text={said} /> : null}
            {until && !block ? (
              <Card>
                <Row icon={<CalendarMark size={size.icon} color={colors.action} />} title={`${until}까지 다시 제안할 수 있어요`} sub="같은 조건 그대로는 보낼 수 없어요" />
              </Card>
            ) : null}
          </ReceivedPlate>
        ) : null}
        <Text style={[styles.heading, keepAll]} accessibilityRole="header">
          지금 일정
        </Text>
        <ReceivedPlate>
          <BeforeAfter change={moved ? { before: now, after: now } : change} installments={list.installments} paidWord="냈어요" rejected />
        </ReceivedPlate>
        {moved ? (
          <>
            <Text style={[styles.heading, keepAll]} accessibilityRole="header">
              요청을 보낼 때의 일정
            </Text>
            <ReceivedPlate>
              <BeforeAfter change={change} installments={undefined} paidWord="냈어요" rejected />
            </ReceivedPlate>
          </>
        ) : null}
        {until && !block ? <BundleNote text={`고치지 않으면 ${until}이 지나고 이번 변경이 끝나요`} /> : null}
        <BundleButtons>
          <Button
            label={label}
            onPress={onRevise}
            disabled={block !== null}
            renderLabel={(style) => (
              <FitText style={style} boxStyle={styles.fitLabel}>
                {label}
              </FitText>
            )}
          />
          <View style={styles.under}>
            <Button label="지금 일정대로 갚을게요" kind="text" onPress={() => (block ? onLeave() : setAsking(true))} />
          </View>
        </BundleButtons>
      </Page>
      <ChangeSheet spec={spec} />
    </>
  );
}
