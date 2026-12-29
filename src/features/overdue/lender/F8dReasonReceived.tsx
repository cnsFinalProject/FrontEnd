// F8d 사정 알림 받기, 피그마 1208 프론트 12.20 F8d 2349:49, 빌려준 사람 화면, 주인 탁유진(12번)
// 기능: F-TR-10 갚을 날 남기기(받는 쪽). API: API-CTR-02 상세, API-TR-03 회차, API-TR-10 날짜 알림 내역, API-TR-09 답하기.
// 구역: s1 하린님이 알렸어요 → 「알겠어요」 → s2 알겠다고 했어요 / 「거절하기」 → a1 → s3 거절했어요. 답해도 약속 조건과 연체는 그대로다.
// 보는 알림: 내역의 가장 최근 알림(고쳐서 다시 보낸 알림이 최신, 옛 알림은 「지난 알림」 줄로 흐리게 = b1).
// 상태: b2 이미 답한 알림(답 버튼 대신 회색 상태 줄), b3 그 사이 그 회차를 받음(답 버튼 흐리게 + 이유, 기준은 알림의 회차가 모두 PAID, 12-22 총괄 결정 5).
//   받은 알림이 없으면(피그마에 없음) 말풍선과 「약속 보기」만 두는 빈 모습. 불러오는 중은 빈 틀, a3 불러오지 못함(DetailFallback).
//   답 보내기 실패 a2(고른 답은 보내지 않은 채, 「다시 보내기」로만 다시), 그 밖의 거절은 공통 알림창.
//   서버가 INVALID_STATE 로 거절하면 내역을 먼저 읽어 이미 답했으면 그 모습(s2, s3, b2), 답이 없거나 못 읽으면 공통 알림창을 띄우고 회차와 약속을 새로 읽는다.
// 결과를 모르면(연결 끊김) 내역부터 읽어, 그 알림에 고른 답이 이미 있으면 보낸 것으로 본다. 확인하지 못했으면 기억해 두고,
//   다시 누를 때 보내기보다 먼저 내역을 읽는다: 못 읽으면 보내지 않고 a2 그대로, 다른 답이 있으면 「그 사이 답함」, 답이 없을 때만 다시 보낸다.
//   a2 가 떠 있는 동안 새로 읽은 내역에 그 알림의 답이 보이면 창을 닫는다: 고른 답이면 s2, s3, 다른 답이면 b2.
// a1 이 떠 있는 동안 새 알림이 오거나, 그 알림에 이미 답했거나(b2), 회차를 받으면(b3) 창을 닫는다(보내지 않음).
// 보내는 동안에는 앱바 뒤로와 하드웨어 뒤로를 모두 받지 않는다.
// 들어오는 길: 약속 상세 F5a 의 연체 타일 「보기 ›」(F-TR-10 은 알림을 보내지 않아 상세를 열 때 본다). 알림함의 사정 알림이 오면 그것도(domain/inboxOpen). 화면이 다시 보이면 상세, 회차, 내역을 새로 읽는다.

import { useQueryClient, type QueryClient } from '@tanstack/react-query';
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
import { sessionGeneration } from '@/lib/session';
import type { OverdueAnswer, OverdueNote, OverdueNoteList } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import type { RoleScreenProps } from '@/ui/RoleRoute';
import { StepCard } from '@/ui/StepCard';
import { size } from '@/ui/theme';

import { DetailFallback } from '../../contract/shared/DetailFallback';
import { useRereadOnFocus } from '../../contract/shared/hooks/useRereadOnFocus';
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

/**
 * 내역에서 그 알림의 답을 읽는다. 답이 없으면 null, 내역을 못 읽으면 undefined.
 * 읽은 내역은 캐시에도 둔다: 뒤이은 새로 읽기가 실패해도 확인한 답(b2)이 보이고 답 버튼이 다시 켜지지 않게(PR #161 코드래빗).
 * 읽는 사이 로그아웃하거나 다른 계정으로 로그인했으면 두지 않는다
 */
async function readAnswer(client: QueryClient, contractId: number, noteId: number): Promise<OverdueAnswer | null | undefined> {
  const generation = sessionGeneration();
  try {
    const list = await listOverdueNotes(contractId);
    if (generation === sessionGeneration()) client.setQueryData<OverdueNoteList>(overdueKeys.notes(contractId), list);
    return list.items.find((item) => item.noteId === noteId)?.answer ?? null;
  } catch {
    return undefined;
  }
}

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
  /** a1 을 열 때 본 알림. 창이 닫히는 동안에도 본문 글이 비거나 새 알림 글로 바뀌지 않게 닫은 뒤에도 남긴다 */
  const [asked, setAsked] = useState<OverdueNote | null>(null);
  /** 답을 보냈는데 됐는지 모르는 알림 번호. 다시 보내기 전에 내역부터 읽는다 */
  const unsure = useRef<number | null>(null);

  const peerName = contract.peer?.name ?? null;
  const peer = peerCall(peerName);
  const today = appToday(undefined, contractId);
  const list = installments.data;
  const items = notes.data?.items;
  const note = items ? latestNote(items) : null;
  // 새로 읽은 값에 맞춰 알림창을 닫는다(React 「이전 값으로 상태 고치기」, 효과 대신). 보내는 중이면 그대로 둔다
  if (alert?.kind === 'decline' && !sending) {
    // a1: 새 알림이 최신이 됐거나, 그 알림에 이미 답했거나, 회차를 받아 답할 필요가 없어짐
    const open = note?.noteId === alert.noteId && !note.answer && !(list && noteSettled(note, list));
    if (!open) setAlert(null);
  } else if (alert?.kind === 'failed' && !sending && chosen) {
    // a2: 결과를 몰랐던 답이 내역에 보임. 고른 답이면 완료(s2, s3), 다른 답이면 그 사이 답함(b2)
    const saved = items?.find((item) => item.noteId === chosen.noteId)?.answer;
    if (saved) {
      if (saved === chosen.answer) setDone(chosen);
      setAlert(null);
    }
  }

  // 상세는 이 화면이 그려질 때 이미 값이 있어 무효로 만들기만 해도 새로 읽는다. 회차와 내역은 첫 값이 오기 전일 수 있다
  useFocusEffect(
    useCallback(() => {
      void client.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
    }, [client, contractId]),
  );
  useRereadOnFocus(contractKeys.installments, contractId);
  useRereadOnFocus(overdueKeys.notes, contractId);

  /** 앱바 뒤로와 하드웨어 뒤로. 답을 보내는 동안은 떠나지 않는다 */
  const back = useCallback(() => {
    if (!lock.current) links.back();
  }, [links]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        back();
        return true;
      });
      return () => sub.remove();
    }, [back]),
  );

  const answer = async (noteId: number, value: OverdueAnswer) => {
    if (lock.current) return;
    lock.current = true;
    setChosen({ noteId, answer: value });
    setSending(true);
    /** 서버에 있는 답으로 끝낸다. 고른 답이면 s2, s3, 다른 답이면 그 사이 답함(아래에서 내역을 새로 읽어 b2 로 바뀐다) */
    const finish = (saved: OverdueAnswer) => {
      unsure.current = null;
      if (saved === value) setDone({ noteId, answer: value });
      setAlert(null);
    };
    try {
      if (unsure.current === noteId) {
        // 앞에 보낸 답이 됐는지 모름: 보내기보다 먼저 내역을 읽는다
        const saved = await readAnswer(client, contractId, noteId);
        if (saved === undefined) {
          setAlert({ kind: 'failed' });
          return;
        }
        if (saved) {
          finish(saved);
          return;
        }
        unsure.current = null;
      }
      try {
        const generation = sessionGeneration();
        const answered = await answerOverdueNote(noteId, value);
        // 이미 읽어 둔 내역의 그 알림만 바꾼다: 뒤이은 새로 읽기가 실패한 채 나갔다 다시 열어도 답 버튼이 켜지지 않게(readAnswer 와 같은 까닭과 로그인 확인)
        if (generation === sessionGeneration()) {
          client.setQueryData<OverdueNoteList>(
            overdueKeys.notes(contractId),
            (list) => list && { ...list, items: list.items.map((item) => (item.noteId === noteId ? { ...item, ...answered, answer: value } : item)) },
          );
        }
        finish(value);
      } catch (error) {
        const outcome = sendOutcome(error);
        if (outcome.kind === 'reload') {
          // 서버가 받지 않음: 그 사이 답했는지(다른 기기) 내역부터 본다. 답이 있으면 s2, s3, b2.
          // 답이 없거나 내역을 못 읽으면 공통 알림창. 서버가 확실히 거절했으니 「연결이 끊겨서」 다시 보내는 a2 가 아니다.
          // 회차와 약속도 새로 읽어, 그 사이 받은 회차면 알림창 뒤가 b3 로 바뀐다(내역은 아래 finally 가 새로 읽음)
          const saved = await readAnswer(client, contractId, noteId);
          if (saved) {
            finish(saved);
          } else {
            void client.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
            void client.invalidateQueries({ queryKey: contractKeys.installments(contractId) });
            setAlert({ kind: 'blocked', message: outcome.message });
          }
        } else if (outcome.kind === 'blocked') {
          setAlert({ kind: 'blocked', message: outcome.message });
        } else {
          // 결과를 모름: 기억해 두고 내역부터 확인
          unsure.current = noteId;
          const saved = await readAnswer(client, contractId, noteId);
          if (saved) finish(saved);
          else setAlert({ kind: 'failed' });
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
      <Page title={F8D_TITLE} onBack={back} footer={homeAndDetail}>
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
        <Page title={F8D_TITLE} onBack={back} footer={homeAndDetail}>
          <View style={shared.content}>
            <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="peek" otterWidth={size.otterHand} otterSide="right" />
            <StepCard header={{ index: 2, total: STEP_COUNT, title: '알겠다고 했어요' }}>
              <BigDateTile title="갚기로 한 날" big={compareView(note).after}>
                <InfoRow label="원래 받을 날" value={compareView(note).before} late noLine />
                <InfoRow label={`${peer}이 알린 날`} value={dayOf(note.createdAt)} />
                {owedRow}
              </BigDateTile>
              <Text style={shared.plateNote}>{`${peer}이 날짜를 고쳐도 옛 기록은 남아요`}</Text>
            </StepCard>
          </View>
        </Page>
      );
    } else if (answered === 'DECLINE') {
      const bubble = declinedBubble(note);
      const next = nextScheduled(list, today);
      body = (
        <Page title={F8D_TITLE} onBack={back} footer={homeAndDetail}>
          <View style={shared.content}>
            <BubbleHeader lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} otter="peekSweat" otterWidth={size.otterHand} otterSide="right" />
            <StepCard header={{ index: 3, total: STEP_COUNT, title: '거절했어요' }}>
              <BigDateTile title={`${peer} 화면에도 보여요`} big="약속 조건은 그대로예요" kind="sentence">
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
            <Button
              kind="white"
              compact
              label="거절하기"
              onPress={() => {
                setAsked(note);
                setAlert({ kind: 'decline', noteId: note.noteId });
              }}
              disabled={sending}
            />
          </View>
        );
      }
      body = (
        <Page title={F8D_TITLE} onBack={back} footer={footer}>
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
              {settled ? null : <Text style={shared.plateNote}>날짜만 남긴 거라 약속 조건과 연체는 그대로예요</Text>}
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
        note={asked}
        peerName={peerName}
        sending={sending}
        onDecline={() => {
          if (alert?.kind === 'decline') void answer(alert.noteId, 'DECLINE');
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
