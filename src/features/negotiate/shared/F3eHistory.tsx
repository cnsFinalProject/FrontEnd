// F3e 협상 기록, 피그마 1208 프론트 F3e 1258:15154(끝난 협상 1258:46295, 맺은 약속 2032:23, 거둔 역제안 2032:52, a1 2032:347), 주인 진성민
// 두 사람이 같이 쓴다. 말풍선 좌우만 보는 사람 기준(내 제안 오른쪽). 기능명세 F-CTR-13, API-CTR-02, API-CTR-17.
// 들어오는 곳: 협상 종료 F3c, F3d, F3f 「마지막 조건 보기 ›」, 맺은 약속은 차용증 보기 F4n(4.4.10 에서 잇는다).
// 읽기만 하는 화면이라 정해진 간격으로 다시 읽지 않는다. 기록이 없는 단계의 주소로 열면 맞는 화면으로 보내되, 이 화면에 들어온 뒤 한 번 읽은 상세로만 보낸다.
// 지우는 날이 지났으면 기록을 부르지 않고 a1 을 띄운다. 화면을 열어 둔 채 지나도 읽어 둔 기록을 치우고 a1 로 바꾼다.

import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useContract } from '@/api/contract';
import { useOfferRecord } from '@/api/negotiate';
import { callName } from '@/domain/people';
import { parseDeadline } from '@/domain/remaining';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import { Sheet } from '@/ui/Sheet';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { errorCode } from '../../connect/shared/connectErrors';
import { styles } from './F3eHistory.styles';
import { historyPlace, historyView, isPurged, purgedBody } from './hooks/historyView';
import { FinalTermsCard, HistoryTalk } from './parts/HistoryTalk';

const NOT_FOUND = new Set(['CONTRACT_NOT_FOUND', 'NOT_PARTY']);

/** 지우는 때를 기다리며 시계를 다시 보는 가장 긴 간격. 30일을 한 번에 기다리면 타이머 한도를 넘고, 기기가 잠들었다 깨도 곧 다시 본다 */
const PURGE_CHECK_MS = 60_000;

/** 지우는 때가 지났는지. 상세를 받은 때(readAt)와, 열어 둔 동안에는 그 시각에 맞춰 다시 본다 */
function usePurged(offersPurgeAt: string | null | undefined, readAt: number): boolean {
  const [now, setNow] = useState(() => Date.now());
  const purged = isPurged(offersPurgeAt, Math.max(now, readAt));
  useEffect(() => {
    // 없거나 읽을 수 없는 날짜면 기다릴 때가 없다(isPurged 와 같은 읽기)
    const purgeTime = parseDeadline(offersPurgeAt);
    if (purgeTime === null || purged) return;
    const id = setTimeout(() => setNow(Date.now()), Math.min(Math.max(purgeTime - Date.now(), 0), PURGE_CHECK_MS));
    return () => clearTimeout(id);
  }, [offersPurgeAt, purged, now]);
  return purged;
}

export function F3eHistory({ contractId }: { contractId: number | undefined }) {
  const router = useRouter();
  const focused = useIsFocused();
  const go = useNavigateOnce();
  const contract = useContract(contractId, { networkMode: 'always' });
  const detail = contract.data;
  const place = detail ? historyPlace(detail) : null;
  const shown = place === 'ended' || place === 'agreed' ? place : null;
  const purged = usePurged(shown === 'ended' ? detail?.offersPurgeAt : null, contract.dataUpdatedAt);
  const record = useOfferRecord(contractId, purged ? null : shown);

  // 들어올 때 캐시에 남아 있던 상세의 시각(없으면 0, NegotiateRoute 와 같은 방식). 바뀌면 들어온 뒤 읽은 값이다
  const [entryUpdatedAt] = useState(contract.dataUpdatedAt);
  const elsewhere = place !== null && shown === null && !contract.isFetching && !contract.isError ? place : null;
  const readSinceEntry = contract.dataUpdatedAt !== entryUpdatedAt;
  // 캐시가 아직 새것이면 저절로 다시 읽지 않으므로, 다른 화면으로 보내기 전에 한 번 읽는다
  const needsRead = elsewhere !== null && !readSinceEntry;
  const { refetch } = contract;
  useEffect(() => {
    if (focused && needsRead) void refetch();
  }, [focused, needsRead, refetch]);

  // 협상 중, 서명 중, 연결 단계면 맞는 주소로
  const redirect = readSinceEntry ? elsewhere : null;
  useEffect(() => {
    if (!focused || !redirect || contractId === undefined) return;
    const params = { id: String(contractId) };
    if (redirect === 'negotiate') router.replace({ pathname: '/contract/[id]/negotiate', params });
    else if (redirect === 'sign') router.replace({ pathname: '/contract/[id]/sign', params });
    else router.replace({ pathname: '/contract/[id]', params });
  }, [focused, redirect, contractId, router]);

  const goHome = () => go(() => router.dismissTo('/(tabs)/home'));
  // 뒤로 = 열었던 화면. 주소로 바로 열어 돌아갈 곳이 없으면 협상 종료(끝난 협상) 또는 약속 상세(맺은 약속)
  const goBack = () =>
    go(() => {
      if (router.canGoBack()) router.back();
      else if (contractId === undefined || !shown) router.dismissTo('/(tabs)/home');
      else router.replace({ pathname: shown === 'ended' ? '/contract/[id]/negotiate' : '/contract/[id]', params: { id: String(contractId) } });
    });

  const codes = [errorCode(contract.error), errorCode(record.error)];
  if (contractId === undefined || codes.some((code) => code !== undefined && NOT_FOUND.has(code))) {
    return (
      <Page title="협상 기록" onBack={goHome}>
        <View style={styles.message}>
          <Text style={styles.messageTitle}>약속을 찾을 수 없어요</Text>
          <Button label="홈으로" onPress={goHome} />
        </View>
      </Page>
    );
  }

  if (purged && detail?.offersPurgeAt) {
    return (
      <Page title="협상 기록" onBack={goBack}>
        <Sheet
          visible={focused}
          tag={null}
          title="협상 기록이 지워졌어요"
          body={purgedBody(detail.offersPurgeAt)}
          primary={{ label: '홈으로', onPress: goHome }}
          onClose={goBack}
        />
      </Page>
    );
  }

  if (!detail || !shown || !record.data) {
    const read = shown ? record : contract;
    return (
      <Page title="협상 기록" onBack={goBack}>
        <View style={styles.message}>
          {read.isError ? (
            <>
              <Text style={styles.messageTitle}>불러오지 못했어요</Text>
              <Button label="다시 불러오기" onPress={() => void read.refetch()} busy={read.isFetching} />
            </>
          ) : (
            <Text style={styles.messageText}>불러오는 중이에요</Text>
          )}
        </View>
      </Page>
    );
  }

  const peerName = detail.peer?.name ?? '상대';
  const view = historyView({ place: shown, detail, history: record.data, peerName, peerCall: callName(peerName) });
  return (
    <Page title="협상 기록" onBack={goBack}>
      <View style={styles.body}>
        <BubbleHeader otter="peek" lead={{ kind: 'person', ...view.lead }} title={view.title} foot={view.foot} />
        <HistoryTalk entries={view.entries} />
        {view.final ? <FinalTermsCard card={view.final} /> : null}
        <Text style={[styles.note, keepAll]} {...hangulWord}>
          {view.note}
        </Text>
        <View style={styles.actions}>
          {shown === 'ended' ? <Button label="홈으로" onPress={goHome} /> : <Button label="차용증으로 돌아가기" onPress={goBack} />}
        </View>
      </View>
    </Page>
  );
}
