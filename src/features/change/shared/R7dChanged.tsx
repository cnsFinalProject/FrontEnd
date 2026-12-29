// 7d 변경 완료(피그마 1208 프론트 7d s1, 12.15): 두 사람 서명이 끝나 새 일정이 됨. 두 역할이 같이 보고 글만 다르다. 주인 진성민(4.6.4)
// 주소 없이 change(보낸 쪽)와 change/review(받은 쪽) 안의 완료 상태다. 요청이 적용됨(APPLIED)일 때만 부르고, 나중에 요청 번호로 다시 열어도 같은 화면이다.
// 다음 날은 이 화면이 새로 읽은 회차(API-TR-03)로만 말한다. 막 바뀐 바로 뒤 캐시에는 옛 회차가 있을 수 있다.
// 새 차용증 PDF 를 만드는 중이어도 일정은 이미 바뀌어 있다(F-CTR-28). 다 만들어지면 토스트로만 알린다.

import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { contractKeys, useContract, useInstallments } from '@/api/contract';
import { documentKeys, useContractDocuments } from '@/api/document';
import { appToday } from '@/api/repay';
import { useMyName } from '@/api/sign';
import { changedTitle, nextDayRow, usedText } from '@/domain/changeRequest';
import { changedPapers } from '@/domain/changedPapers';
import { formatDeadline, parseDeadline } from '@/domain/remaining';
import { DetailFallback } from '@/features/contract/shared/DetailFallback';
import { goHome } from '@/features/contract/shared/hooks/useDetailLinks';
import { BellIcon } from '@/features/connect/shared/parts/ConnectIcons';
import { useSeenRead } from '@/features/done/shared/hooks/useSeenRead';
import { BundleButtons, BundleNote } from '@/features/helper/borrower/parts/BundleParts';
import { ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { CalendarMark } from '@/features/overdue/shared/parts/CalendarMark';
import { ORIGINAL_GENERATING_POLL_MS } from '@/features/sign/shared/hooks/originalState';
import { DocumentIcon } from '@/features/sign/shared/parts/SignIcons';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import type { ChangeRequest, Contract } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Page } from '@/ui/Page';
import { Row } from '@/ui/Row';
import { colors, size } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { useNow } from '@/ui/useNow';

import { BeforeAfter } from './parts/BeforeAfter';
import { CenterHead, SEND_TITLE } from './parts/ChangeParts';
import { styles as shared } from './parts/ChangeParts.styles';
import { styles } from './R7dChanged.styles';
import { R7dPapers } from './R7dPapers';

/** 가운데 수달 폭(피그마 7d s1) */
const OTTER_WIDTH = 120;
const CLOCK_MS = 60_000;

type Props = {
  contractId: number;
  /** 부르는 화면이 읽은 약속. 뒤에는 이 화면이 다시 읽은 것을 쓴다 */
  detail: Contract;
  /** 적용된 요청 */
  change: ChangeRequest;
  /** 앱바 글. 받은 쪽은 「일정 바꾸기 요청」 */
  title?: string;
  onBack: () => void;
};

export function R7dChanged({ contractId, detail: first, change, title = SEND_TITLE, onBack }: Props) {
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const contract = useContract(contractId, { networkMode: 'always' });
  const list = useInstallments(contractId, { networkMode: 'always', refetchOnMount: 'always' });
  const documents = useContractDocuments(contractId, {
    refetchOnMount: 'always',
    refetchInterval: (query) => (focused && query.state.data?.items.some((item) => item.changeId === change.changeId && item.status === 'GENERATING') ? ORIGINAL_GENERATING_POLL_MS : false),
  });
  const seenContract = useSeenRead(contract, contractKeys.detail(contractId));
  const seenList = useSeenRead(list, contractKeys.installments(contractId));
  const seenDocuments = useSeenRead(documents, documentKeys.list(contractId));
  const denied = seenContract.denied ?? seenList.denied ?? seenDocuments.denied;
  const detail = seenContract.data ?? first;
  const today = appToday(useNow(CLOCK_MS), contractId);
  const myName = useMyName(detail.myRole);
  const peerName = detail.peer?.name ?? '상대';
  const lender = detail.myRole === 'LENDER';
  const [showPapers, setShowPapers] = useState(false);

  const leave = () => go(() => router.dismissTo({ pathname: '/contract/[id]', params: { id: String(contractId) } }));
  const openPdf = useCallback((version: number) => go(() => router.push({ pathname: '/contract/[id]/sign/document', params: { id: String(contractId), pdf: String(version) } })), [contractId, go]);
  const openLive = useCallback(() => go(() => router.push({ pathname: '/contract/[id]/sign/document', params: { id: String(contractId) } })), [contractId, go]);
  const closePapers = useCallback(() => setShowPapers(false), [setShowPapers]);

  // 두 사람 서명이 끝나기 전에 읽어 둔 목록에는 새 판의 서명 시각이 없고 이전 판이 지금 차용증이라, 새로 읽을 때까지 쓰지 않는다
  const item = seenDocuments.data?.items.find((one) => one.kind === 'SIGNED' && one.changeId === change.changeId && one.signedAt != null);
  const status = item?.status;
  const version = item?.version ?? null;
  const making = useRef(false);
  useEffect(() => {
    if (status === 'GENERATING') making.current = true;
    if (status !== 'READY' || !making.current || !focused) return;
    making.current = false;
    toast('새 차용증 PDF가 준비됐어요', version === null ? {} : { action: { label: 'PDF 보기', onPress: () => openPdf(version) } });
  }, [focused, openPdf, status, version]);

  if (denied)
    return (
      <DetailFallback
        title={title}
        error={denied}
        retrying={contract.isFetching || list.isFetching || documents.isFetching}
        onBack={onBack}
        onRetry={() => {
          void contract.refetch();
          void list.refetch();
          void documents.refetch();
        }}
      />
    );

  if (showPapers && seenDocuments.data) {
    const names = lender ? { LENDER: myName, BORROWER: peerName } : { LENDER: peerName, BORROWER: myName };
    return <R7dPapers papers={changedPapers(seenDocuments.data, change, names)} onOpen={openPdf} onOpenLive={openLive} onBack={closePapers} />;
  }

  const appliedAt = parseDeadline(change.appliedAt);
  const fresh = list.isFetchedAfterMount && !list.isError ? seenList.data?.installments : undefined;
  const next = fresh ? nextDayRow(fresh, detail.myRole, today) : null;
  const replaced = seenDocuments.data?.items.some((one) => one.kind === 'SIGNED' && one.superseded) ?? false;
  const limits = detail.changeLimits;
  return (
    <Page title={title} onBack={onBack}>
      <CenterHead large pose="pinkyFull" width={OTTER_WIDTH} title={changedTitle(change)} sub={`${appliedAt === null ? '' : `${formatDeadline(appliedAt)} `}두 분 모두 서명했어요`} />
      <ReceivedPlate>
        {next ? (
          <Card>
            <Row icon={<CalendarMark size={size.icon} color={colors.action} />} title={next.title} sub={next.sub} />
          </Card>
        ) : null}
        <BeforeAfter change={change} installments={fresh} paidWord={lender ? '받았어요' : '냈어요'} giving={change.requesterRole === 'LENDER'} done />
      </ReceivedPlate>
      <View style={styles.second}>
        <ReceivedPlate>
          {item ? (
            <Card>
              <Row icon={<DocumentIcon />} title="새 차용증 보기" sub={[item.docNo, replaced ? '이전 차용증은 「대체됨」으로 남아요' : null].filter(Boolean).join('\n')} right="chevron" onPress={() => setShowPapers(true)} />
            </Card>
          ) : documents.isError || (documents.isFetchedAfterMount && !documents.isFetching) ? (
            <Card>
              <Row icon={<DocumentIcon />} title="새 차용증을 불러오지 못했어요" sub="눌러서 다시 불러와요" right="chevron" onPress={() => void documents.refetch()} />
            </Card>
          ) : null}
          <Card>
            <Row icon={<BellIcon size={size.icon} color={colors.action} />} title="새 일정에 맞췄어요" sub="회차 목록, 캘린더, 상환 알림" />
          </Card>
        </ReceivedPlate>
      </View>
      {limits ? <BundleNote text={usedText(limits)} /> : null}
      <BundleButtons>
        <Button label="약속 보기" onPress={leave} />
        <View style={shared.under}>
          <Button label="홈으로" kind="text" onPress={() => go(goHome)} />
        </View>
      </BundleButtons>
    </Page>
  );
}
