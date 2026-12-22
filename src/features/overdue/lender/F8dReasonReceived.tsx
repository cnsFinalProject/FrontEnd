// F8d 사정 알림 받기, 피그마 1208 프론트 12.20 F8d 2349:49, 빌려준 사람 화면, 주인 탁유진(12번)
// 기능: F-TR-10 날짜만 알리기(받는 쪽). API: API-CTR-02 상세, API-TR-03 회차, API-TR-10 날짜 알림 내역, API-TR-09 답하기.
// 구역: s1 하린님이 알렸어요 → 「알겠어요」 → s2 알겠다고 했어요 / 「거절하기」 → a1 → s3 거절했어요. 답해도 약속 조건과 연체는 그대로다.
// 보는 알림: 내역의 가장 최근 알림(고쳐서 다시 보낸 알림이 최신, 옛 알림은 「지난 알림」 줄로 흐리게 = b1).
// 상태: b2 이미 답한 알림(답 버튼 대신 회색 상태 줄), b3 그 사이 그 회차를 받음(답 버튼 흐리게 + 이유, 기준은 알림의 회차가 모두 PAID, 12-22 총괄 결정 5).
//   받은 알림이 없으면(피그마에 없음) 말풍선과 「약속 보기」만 두는 빈 모습. 불러오는 중은 빈 틀, a3 불러오지 못함(DetailFallback).
//   답 보내기 실패 a2(고른 답은 보내지 않은 채, 「다시 보내기」로만 다시), 그 밖의 거절은 공통 알림창.
// 결과를 모르면(연결 끊김) 다시 보내기 전에 내역부터 읽어, 그 알림에 고른 답이 이미 있으면 보낸 것으로 본다.
// 들어오는 길은 알림뿐이다(12-22 총괄 결정 1, 알림함 15번에서 잇는다). 화면이 다시 보이면 상세, 회차, 내역을 새로 읽는다.

import { useQueryClient } from '@tanstack/react-query';
import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Text, View } from 'react-native';

import { contractKeys, useInstallments } from '@/api/contract';
import { answerOverdueNote, appToday, listOverdueNotes, overdueKeys, useOverdueNotes } from '@/api/repay';
import { useMe } from '@/api/user';
import { detailCard, peerCall, type DetailCardView } from '@/domain/contractDetail';
import {
  ackedBubble,
  answeredText,
  compareView,
  declinedBubble,
  dayOf,
  greeting,
  latestNote,
  nextScheduled,
  noteSettled,
  noticeTime,
  olderNotes,
  olderNoteText,
  overdueView,
  owedText,
  receivedBubble,
  receivedChipText,
  sendOutcome,
  SETTLED_REASON,
  settledBand,
} from '@/domain/overdue';
import type { OverdueAnswer, OverdueNote } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import type { RoleScreenProps } from '@/ui/RoleRoute';
import { StepCard } from '@/ui/StepCard';
import { size } from '@/ui/theme';

import { DetailFallback } from '../../contract/shared/DetailFallback';
import { PeerHeader } from '../../contract/shared/parts/PeerHeader';
import { BigDateTile } from '../shared/parts/BigDateTile';
import { InfoRow } from '../shared/parts/InfoRow';
import { MessageBox } from '../shared/parts/MessageBox';
import { NoticeChip } from '../shared/parts/NoticeChip';
import { SmallOverduePill } from '../shared/parts/SmallOverduePill';
import { styles as shared } from '../shared/overdue.styles';
import { useOverdueLinks } from '../shared/useOverdueLinks';
import { AnswerSheets, type AnswerAlert } from './F8dReasonReceived.dialogs';
import { styles } from './F8dReasonReceived.styles';
import { CompareTile } from './parts/CompareTile';
import { OlderNoteRow } from './parts/OlderNoteRow';
import { SettledBand } from './parts/SettledBand';

/** 앱바 제목(2349:68) */
export const F8D_TITLE = '사정 알림';
/** 판 수(「n / 3」) */
const STEP_COUNT = 3;

export function F8dReasonReceived({ contract }: RoleScreenProps) {
  const { contractId } = contract;
  const client = useQueryClient();
  const links = useOverdueLinks(contractId);
  const installments = useInstallments(contractId, { networkMode: 'always' });
  const notes = useOverdueNotes(contractId);
  const me = useMe();

  /** 이번에 답한 결과(답한 알림 번호와 답). 있으면 s2, s3 */
  const [done, setDone] = useState<{ noteId: number; answer: OverdueAnswer } | null>(null);
  const [alert, setAlert] = useState<AnswerAlert>(null);
  const [sending, setSending] = useState(false);
  const lock = useRef(false);
  /** 보내는 중이거나 a2 에서 다시 보낼 답과 그 알림 번호(다시 보낼 때 그 사이 새로 온 알림이 아니라 처음 고른 알림에 답함) */
  const [chosen, setChosen] = useState<{ noteId: number; answer: OverdueAnswer } | null>(null);

  const peerName = contract.peer?.name ?? null;
  const peer = peerCall(peerName);
  const today = appToday(undefined, contractId);
  const list = installments.data;
  const items = notes.data?.items;
  const note = items ? latestNote(items) : null;

  useFocusEffect(
    useCallback(() => {
      void client.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
      void client.invalidateQueries({ queryKey: contractKeys.installments(contractId) });
      void client.invalidateQueries({ queryKey: overdueKeys.notes(contractId) });
    }, [client, contractId]),
  );

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!lock.current) links.back();
        return true;
      });
      return () => sub.remove();
    }, [links]),
  );

  const answer = async (noteId: number, value: OverdueAnswer) => {
    if (lock.current) return;
    lock.current = true;
    setChosen({ noteId, answer: value });
    setSending(true);
    try {
      await answerOverdueNote(noteId, value);
      setDone({ noteId, answer: value });
      setAlert(null);
    } catch (error) {
      const outcome = sendOutcome(error);
      if (outcome.kind === 'reload') {
        // 그 사이 답함(다른 기기): 내역을 새로 읽으면 b2 로 바뀐다
        setAlert(null);
      } else if (outcome.kind === 'blocked') {
        setAlert({ kind: 'blocked', message: outcome.message });
      } else {
        // 결과를 모름: 내역부터 확인. 그 알림에 고른 답이 이미 있으면 보낸 것으로 본다
        let confirmed = false;
        try {
          const fresh = await listOverdueNotes(contractId);
          confirmed = fresh.items.some((item) => item.noteId === noteId && item.answer === value);
        } catch {
          confirmed = false;
        }
        if (confirmed) {
          setDone({ noteId, answer: value });
          setAlert(null);
        } else {
          setAlert({ kind: 'failed' });
        }
      }
    } finally {
      lock.current = false;
      setSending(false);
      void client.invalidateQueries({ queryKey: overdueKeys.notes(contractId) });
    }
  };

  const homeAndDetail = (
    <View style={shared.buttons}>
      <View style={shared.sideButton}>
        <Button kind="white" compact label="홈으로" onPress={links.home} />
      </View>
      <View style={shared.mainButton}>
        <Button label="약속 보기" onPress={links.detail} />
      </View>
    </View>
  );

  let body: ReactNode;
  if (!list || !items) {
    const error = installments.isError ? installments.error : notes.isError ? notes.error : null;
    body = (
      <DetailFallback
        error={error}
        onRetry={() => {
          void installments.refetch();
          void notes.refetch();
        }}
        retrying={installments.isFetching || notes.isFetching}
        title={F8D_TITLE}
      />
    );
  } else if (!note) {
    // 받은 알림이 없음(피그마에 없는 모습): 말풍선과 약속 보기만
    body = (
      <Page title={F8D_TITLE} onBack={links.back} footer={homeAndDetail}>
        <View style={shared.content}>
          <BubbleHeader lead={{ kind: 'note', text: `${peer}과의 약속` }} title={'받은 날짜 알림이\n없어요'} otter="glassesRead" otterSide="right" />
        </View>
      </Page>
    );
  } else {
    const late = overdueView(list);
    const days = late?.days ?? 0;
    const owed = owedText(note);
    const pill = days > 0 ? <SmallOverduePill role="lender" days={days} /> : undefined;
    const owedRow = <InfoRow label={owed} value="" right={pill} accessibilityLabel={days > 0 ? `${owed}, 연체 ${days}일` : owed} />;
    const answered = done && done.noteId === note.noteId ? done.answer : null;
    if (answered === 'ACK') {
      const bubble = ackedBubble(note, peerName);
      body = (
        <Page title={F8D_TITLE} onBack={links.back} footer={homeAndDetail}>
          <View style={shared.content}>
            <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="peek" otterWidth={size.otterHand} otterSide="right" />
            <StepCard header={{ index: 2, total: STEP_COUNT, title: '알겠다고 했어요' }}>
              <BigDateTile title="갚기로 한 날" big={compareView(note).after}>
                <InfoRow label="원래 받을 날" value={compareView(note).before} late noLine />
                <InfoRow label={`${peer}이 알린 날`} value={dayOf(note.createdAt)} />
                {owedRow}
              </BigDateTile>
              <Text style={shared.plateNote}>{`${peer}이 날짜를 고치면 옛 알림도 남아요`}</Text>
            </StepCard>
          </View>
        </Page>
      );
    } else if (answered === 'DECLINE') {
      const bubble = declinedBubble(note);
      const next = nextScheduled(list, today);
      body = (
        <Page title={F8D_TITLE} onBack={links.back} footer={homeAndDetail}>
          <View style={shared.content}>
            <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="peekSweat" otterWidth={size.otterHand} otterSide="right" />
            <StepCard header={{ index: 3, total: STEP_COUNT, title: '거절했어요' }}>
              <BigDateTile title={`${peer}께 알렸어요`} big="약속 조건은 그대로예요" kind="sentence">
                <InfoRow label={`${peer}이 갚겠다고 한 날`} value={compareView(note).after} noLine />
                {owedRow}
                {next ? <InfoRow label={next.name} value={next.value} /> : null}
              </BigDateTile>
              <Text style={shared.plateNote}>{'일정을 바꿔 주려면 약속 상세에서\n「일정 바꾸자고 하기」를 눌러요'}</Text>
            </StepCard>
          </View>
        </Page>
      );
    } else {
      // s1 (b1 다시 알림, b2 이미 답함, b3 그 사이 받음)
      const older = olderNotes(items);
      const settled = noteSettled(note, list);
      const status = note.answer ? answeredText(note) : null;
      const bubble = receivedBubble(note, greeting(me.data?.name, peerName), peerName);
      const band = settled ? settledBand(note, list, peerName) : null;
      let footer: ReactNode;
      if (status) {
        footer = (
          <View style={shared.footer}>
            <View style={styles.answered} accessible accessibilityLabel={status}>
              <Text style={styles.answeredText}>{status}</Text>
            </View>
            <Button label="약속 보기" onPress={links.detail} />
          </View>
        );
      } else if (settled) {
        footer = (
          <View style={shared.footer}>
            <Text style={shared.footerReason}>{SETTLED_REASON}</Text>
            <View style={shared.buttons}>
              <View style={shared.halfButton}>
                <Button label="알겠어요" onPress={() => undefined} faded />
              </View>
              <View style={shared.halfButton}>
                <Button kind="white" compact label="거절하기" onPress={() => undefined} faded />
              </View>
            </View>
            <Button label="약속 보기" onPress={links.detail} />
          </View>
        );
      } else {
        footer = (
          <View style={shared.footer}>
            <Button label="알겠어요" onPress={() => void answer(note.noteId, 'ACK')} busy={sending && chosen?.answer === 'ACK'} disabled={sending} />
            <Button kind="white" compact label="거절하기" onPress={() => setAlert({ kind: 'decline' })} disabled={sending} />
          </View>
        );
      }
      body = (
        <Page title={F8D_TITLE} onBack={links.back} footer={footer}>
          <View style={shared.content}>
            <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="glassesRead" otterSide="right" />
            <StepCard header={{ index: 1, total: STEP_COUNT, title: `${peer}이 알렸어요` }}>
              <NoticeChip time={noticeTime(note.createdAt)} text={receivedChipText(peerName, older.length > 0)} />
              {band ? <SettledBand title={band.title} sub={band.sub} /> : null}
              {older.length > 0 && !settled ? (
                <BigDateTile title="새로 알린 날" big={compareView(note).after}>
                  {older.map((item) => (
                    <OlderNoteRowItem key={item.noteId} note={item} />
                  ))}
                </BigDateTile>
              ) : note.message ? (
                <MessageBox label={`${peer}이 보낸 말`} text={note.message} side={contract.peer?.loginId ?? null} />
              ) : null}
              {settled ? null : <CompareTile view={compareView(note)} />}
              <PeerHeader role="lender" peerName={peerName} card={plainCard(detailCard(list, 'lender', today))} />
              {settled ? null : <Text style={shared.plateNote}>알림만 받은 거라 약속 조건과 연체는 그대로예요</Text>}
            </StepCard>
          </View>
        </Page>
      );
    }
  }

  return (
    <View style={shared.root}>
      <Stack.Screen options={{ gestureEnabled: !sending }} />
      {body}
      <AnswerSheets
        alert={alert}
        note={note}
        peerName={peerName}
        sending={sending}
        onDecline={() => {
          if (note) void answer(note.noteId, 'DECLINE');
        }}
        onRetry={() => {
          if (chosen) void answer(chosen.noteId, chosen.answer);
        }}
        onClose={() => {
          if (!sending) setAlert(null);
        }}
      />
    </View>
  );
}

function OlderNoteRowItem({ note }: { note: OverdueNote }) {
  return <OlderNoteRow text={olderNoteText(note)} />;
}

/**
 * 이 화면의 약속 카드 작은 알약은 「상환 중」 한 칸만(12.20 F8d 2349:311, b3 2349:1208, 「D-30」 없음). 약속 상세 F5a 카드는 그대로 둔다
 */
function plainCard(card: DetailCardView): DetailCardView {
  const small = card.smallPill;
  if (small.kind !== 'status' || !small.pill.back) return card;
  return { ...card, smallPill: { kind: 'status', pill: { ...small.pill, back: null } } };
}
