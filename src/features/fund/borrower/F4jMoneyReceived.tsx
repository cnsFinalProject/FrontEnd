// F4j 돈 받았어요, 피그마 「1208 프론트」 F4j 1258:6200(본문 1880:1475, 12.15 A2), 빌리는 사람(이하린), 주인 진성민(4.4.8)
// 기능: F-TR-03, F-CTR-21. API: API-TR-03(도착 시각 disbursedAt, 갚을 일정). F4i 를 보는 도중 약속이 REPAYING 이 되면 F4iWaitMoney 가 그린다.
// 송금 전에 읽어 둔 빈 회차가 남아 있을 수 있어 열 때 꼭 다시 읽고, 회차나 도착 시각이 아직 없으면 3초마다 30초(가안)까지 다시 읽는다.
// 회차를 볼 수 없다고 하면(403, 404) 새로 읽힐 때까지 받은 돈과 일정을 감춘다(FundRoute, F9e 와 같은 useSeenRead).
// 도착 시각을 모르면 휴대폰 시계로 채우지 않고 「도착했어요」만 보인다.

import { type ReactNode, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { contractKeys, useInstallments } from '@/api/contract';
import { installmentName, isOneShot, ONE_SHOT_TURN, visibleInstallments } from '@/domain/contractDetail';
import { longDate } from '@/domain/dates';
import { moneyText } from '@/domain/money';
import { formatDeadline, parseDeadline } from '@/domain/remaining';
import type { InstallmentList } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Otter } from '@/ui/Otter';
import { Page } from '@/ui/Page';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';

import { useSeenRead } from '../../done/shared/hooks/useSeenRead';
import { DocumentIcon } from '../../sign/shared/parts/SignIcons';
import { repaySplit } from '../shared/hooks/repaySplit';
import { FundProgress, InIcon, RECEIVE_TITLE } from '../shared/parts/FundTiles';
import { NoContract } from '../shared/parts/NoContract';
import { styles } from './F4jMoneyReceived.styles';

const REREAD_MS = 3_000;
const REREAD_LIMIT_MS = 30_000;

const complete = (list: InstallmentList | undefined) => Boolean(list && list.installments.length > 0 && parseDeadline(list.disbursedAt) !== null);

type Props = {
  contractId: number;
  /** 「30만 원」 */
  money: string;
  /** 「도윤님」 */
  peerCall: string;
  onPromise: () => void;
  onDocument: () => void;
  onHome: () => void;
  /** 위에 띄우는 알림창(a6). 볼 수 없는 약속이면 같이 감춘다 */
  children?: ReactNode;
};

export function F4jMoneyReceived({ contractId, money, peerCall, onPromise, onDocument, onHome, children }: Props) {
  /** 다시 읽기를 그만둠. 「다시 불러오기」를 누르면 처음부터 */
  const [gaveUp, setGaveUp] = useState(false);
  /** 한 번이라도 그만둠. 다시 읽는 동안에도 안내와 버튼을 일정이 올 때까지 남긴다 */
  const [late, setLate] = useState(false);
  const read = useInstallments(contractId, {
    networkMode: 'always',
    refetchOnMount: 'always',
    refetchInterval: (query) => (gaveUp || complete(query.state.data) ? false : REREAD_MS),
  });
  const { denied } = useSeenRead(read, contractKeys.installments(contractId));
  /** 마지막 읽기가 실패함. isError 는 받은 적 없는 값을 다시 읽는 동안 풀려, 3초마다 「불러오는 중」으로 깜빡인다 */
  const failed = read.errorUpdatedAt > read.dataUpdatedAt;
  const settled = complete(read.data);
  useEffect(() => {
    if (settled || gaveUp) return;
    const timer = setTimeout(() => {
      setGaveUp(true);
      setLate(true);
    }, REREAD_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [settled, gaveUp]);
  const reload = () => {
    setGaveUp(false);
    void read.refetch();
  };

  if (denied) return <NoContract title={RECEIVE_TITLE} onHome={onHome} />;
  const items = visibleInstallments(read.data?.installments ?? []);
  const turnName = (label: string) => (isOneShot(items) ? ONE_SHOT_TURN : installmentName(label));
  const at = parseDeadline(read.data?.disbursedAt);
  return (
    <>
      <Page title={RECEIVE_TITLE} progress={<FundProgress />} onBack={onHome}>
        <View style={styles.head}>
          <Otter pose="peek" place="center" width={116} />
          <Text style={styles.title} accessibilityRole="header">
            {`${money}이\n내 주계좌에 들어왔어요`}
          </Text>
        </View>
        <View style={styles.plate}>
          <StepCard>
            <Card>
              <Row icon={<InIcon />} title={at === null ? '도착했어요' : `${formatDeadline(at)} 도착`} sub={`${peerCall} 주계좌에서 왔어요`} right="check" />
            </Card>
            <Card>
              <View style={styles.schedule}>
                <View style={styles.scheduleHead}>
                  <Text style={styles.scheduleTitle} accessibilityRole="header">
                    갚을 일정
                  </Text>
                  <Text style={styles.scheduleSplit}>{repaySplit(items.map((item) => item.amount))}</Text>
                </View>
                {items.map((item, index) => (
                  <View
                    key={item.installmentId}
                    style={[styles.line, index > 0 && styles.divided]}
                    accessible
                    accessibilityLabel={`${turnName(item.label)}, ${longDate(item.dueDate)}${index === 0 ? ', 첫 갚는 날' : ''}, ${moneyText(item.amount)}`}
                  >
                    <Text style={styles.round}>{turnName(item.label)}</Text>
                    <View style={styles.when}>
                      <Text style={styles.date}>{longDate(item.dueDate)}</Text>
                      {index === 0 ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>첫 갚는 날</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.amount}>{moneyText(item.amount)}</Text>
                  </View>
                ))}
                {items.length > 0 ? null : late || failed ? (
                  <>
                    <Text style={styles.loading}>갚을 일정을 불러오지 못했어요</Text>
                    <Button kind="text" label="다시 불러오기" onPress={reload} />
                  </>
                ) : (
                  <Text style={styles.loading}>불러오는 중이에요</Text>
                )}
              </View>
            </Card>
            <Card>
              <Row icon={<DocumentIcon />} title="차용증" sub="이제 내려받을 수 있어요" right="chevron" onPress={onDocument} />
            </Card>
          </StepCard>
        </View>
        <View style={styles.actions}>
          <Button label="갚을 약속 보기" onPress={onPromise} />
          <Button kind="text" label="홈으로" onPress={onHome} />
        </View>
      </Page>
      {children}
    </>
  );
}
