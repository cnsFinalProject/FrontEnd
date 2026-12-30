// F5c 갚을 약속 상세, 피그마 1208 프론트 12.19 판 2243:1557(화면 2243:1558), 빌린 사람 화면, 주인 탁유진
// s1 약속 상세: 머리 말풍선 「도윤님과의 약속 / 갚을 돈이 13만원 남았어요」, 판(상태 타일, 약속 카드, 다음에 갚을 날 + 변경 요청 남은 횟수,
// 회차 원장, 상환 일정 도우미, 차용증), 「상환 알림 설정은 내 정보에서 ›」(F10h), 아래 고정 「일정 바꾸기 요청」(7a) + 「2-2회차 3만원 갚기」(F6a, F6g).
// 갚기 버튼은 서버 payable 로만 켠다. 꺼져 있으면 흐리게 + 이유(상환일 전 「3/5(금)부터 갚을 수 있어요」, 12.19 결정).
// 도우미 「열기 ›」: 켜져 있으면 F5d, 꺼져 있으면 s2 켜기 동의(→ a3 → 켜짐, F5d). s3 기억한 답은 도우미가 켜져 있을 때만 도우미 줄 바로 아래
// 「기억한 답 ›」로 연다(피그마에 화살표가 없어 12.27 팀이 정한 자리. 주소 값 section=memory 로도 열린다). 「고치기」 → 그 자리에서 고치기 창(MemoryEditSheet, 「1208 프론트」에 없음), 「지우기」 → 토스트 + 되돌리기, 「도우미 끄기」 → a4.
// 도우미는 빌려준 사람에게 보이지 않고 저절로 보내지 않는다. 상태: b1 오늘 갚는 날, b2 연체, b3 갚기 확인 중, b4 보낸 변경 요청 답 기다림.
// 연체인 동안은 늘 상태 타일 「어떻게 할까요? ›」 → 연체 안내 F8b. 갚을 날을 알렸으면 그 날과 상대의 답도 이 타일이 보인다(domain/overdue overdueTile).
// s2, s3 에서 상세로 돌아오면 그 답을 새로 읽는다. 같은 주소 안의 구역이라 화면이 다시 보일 때의 읽기가 돌지 않아서다(toDetail, PR #127 리뷰).
// 머리 수달: 평소 동전, 연체 긁적이며 땀, 갚는 날 당일은 서류와 돈다발을 건네는 수달 140(12.20 F6a s1 2308:135, F6g s1 2339:167).
// 한 번에 갚는 약속(살아 있는 회차가 하나, 12.20 F6b 2316:34 s1, b1 2316:1050, b2 2316:1236)은 글만 다르다(domain/contractDetail isOneShot):
// 말풍선 「오늘은 5만원⏎한 번에 갚는 날이에요」, 막대 아래 「한 번에 5만원」, 알약 옆 「한 번에 갚는 약속이에요」, 다음에 갚을 날 「한 번에」,
// 회차 원장 「한 번에 갚기」, 버튼 「5만원 갚기」, 연체면 버튼 위 「지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.」.
// 기억한 답(API-AI-09)은 빌려준 사람별 목록이라 이 약속 상대의 답만 보인다(peerMemories). 끄면 서버가 모든 답을 지우므로 a4 글은 전체 목록으로 정한다.

import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';

import { useAssistantMemories, useAssistantSettings, useUpdateAssistantSettings } from '@/api/assistant';
import { borrowerFooterReasons, changeBlockReason, peerMemories, repayBlockReason, repayLateNote } from '@/domain/contractDetail';
import { ASSISTANT_CONSENT_VERSION } from '@/domain/helper';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { AssistantMemory } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Page } from '@/ui/Page';
import type { RoleScreenProps } from '@/ui/RoleRoute';
import { roleText } from '@/ui/roleText';
import { size } from '@/ui/theme';
import { toast } from '@/ui/toast';

import { DetailFallback } from '../shared/DetailFallback';
import { useDetailData } from '../shared/hooks/useDetailData';
import { useDetailLinks } from '../shared/hooks/useDetailLinks';
import { DetailPlate } from '../shared/parts/DetailPlate';
import { LinkTile } from '../shared/parts/LinkTile';
import { A3TurnOnHelper, A4TurnOffHelper } from './F5cBorrowerDetail.dialogs';
import { styles } from './F5cBorrowerDetail.styles';
import { useMemoryDelete } from './hooks/useMemoryDelete';
import { BorrowerFooter } from './parts/BorrowerFooter';
import { HelperConsent } from './parts/HelperConsent';
import { HelperMemory } from './parts/HelperMemory';
import { MemoryEditSheet } from './parts/MemoryEditSheet';

const TITLE = roleText.borrower.detailTitle;

type Section = 'detail' | 'consent' | 'memory';

export function F5cBorrowerDetail({ contract }: RoleScreenProps) {
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<Section>(params.section === 'memory' ? 'memory' : 'detail');
  const data = useDetailData(contract);
  const links = useDetailLinks(contract.contractId);
  const settings = useAssistantSettings();
  const memories = useAssistantMemories(section === 'memory');
  const update = useUpdateAssistantSettings();
  const removal = useMemoryDelete(section === 'memory');
  const once = useSingleFlight();
  const [agreed, setAgreed] = useState(false);
  const [dialog, setDialog] = useState<'on' | 'off' | null>(null);
  /** 「고치기」를 누른 답(고치기 창) */
  const [editing, setEditing] = useState<AssistantMemory | null>(null);
  const { view, installments, blocked, rereadNotes } = data;
  // 구역을 떠나거나 도우미가 꺼지거나 약속을 볼 수 없게 되면 고치기 창도 닫는다(React 「이전 값으로 상태 고치기」, 효과 대신)
  if (editing && (section !== 'memory' || settings.data?.enabled === false || blocked)) setEditing(null);
  /** s2, s3 에서 상세 구역으로. 그사이 상대가 답했을 수 있어 날짜 알림을 새로 읽는다 */
  const toDetail = useCallback(() => {
    setSection('detail');
    rereadNotes();
  }, [rereadNotes]);

  // s2, s3 에서는 안드로이드 뒤로 키도 앱바 뒤로처럼 상세 구역으로. 상세 구역과 불러오지 못함, 볼 수 없음에서는 기기 기본 동작 그대로
  const inSection = section !== 'detail' && !blocked && Boolean(view);
  useFocusEffect(
    useCallback(() => {
      if (!inSection) return undefined;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        toDetail();
        return true;
      });
      return () => sub.remove();
    }, [inSection, toDetail]),
  );

  // 볼 수 없음(403, 404)이 먼저: 예전 data 로 그리지 않는다
  if (blocked || !view) {
    return (
      <DetailFallback
        title={TITLE}
        error={installments.isError ? installments.error : null}
        onRetry={() => void installments.refetch()}
        retrying={installments.isFetching}
      />
    );
  }

  // 설정을 읽는 중이면 누름을 무시하고, 읽기에 실패했을 때만 다시 읽으며 알린다
  const openHelper = () => {
    if (settings.data?.enabled) return links.helper();
    if (settings.data) {
      setAgreed(false);
      return setSection('consent');
    }
    if (!settings.isError) return;
    void settings.refetch();
    // 실패 토스트들은 피그마에 없는 임시 문구(src/api/MISSING.md)
    toast('도우미를 불러오지 못했어요', { sub: '잠시 뒤 다시 열어 주세요' });
  };

  const turnOn = () =>
    once((done) => {
      update.mutate(
        { enabled: true, consentVersion: ASSISTANT_CONSENT_VERSION },
        {
          onSuccess: () => {
            setDialog(null);
            setSection('detail');
            links.helper();
          },
          onError: () => toast('도우미를 켜지 못했어요', { sub: '잠시 뒤 다시 켜 주세요' }),
          onSettled: () => done(),
        },
      );
    });

  const turnOff = () =>
    once((done) => {
      update.mutate(
        { enabled: false },
        {
          onSuccess: () => {
            // 서버가 기억한 답을 다 지웠으므로 기다리던 지우기는 보내지 않는다
            removal.cancelAll();
            setDialog(null);
            toDetail();
            toast('도우미를 껐어요');
          },
          onError: () => toast('도우미를 끄지 못했어요', { sub: '잠시 뒤 다시 꺼 주세요' }),
          onSettled: () => done(),
        },
      );
    });

  const remainingMemories = memories.data?.filter((memory) => !removal.hidden.includes(memory.memoryId));
  const shownMemories = remainingMemories ? peerMemories(remainingMemories, data.peerName) : undefined;
  const next = view.next;
  const repayReason = repayBlockReason(next, data.today);
  const changeReason = changeBlockReason({
    role: 'borrower',
    peerName: data.peerName,
    confirming: data.confirming,
    change: contract.pendingChange,
    limits: contract.changeLimits,
  });

  const footer =
    section === 'detail' ? (
      <BorrowerFooter
        reasons={borrowerFooterReasons({ confirming: data.confirming, repay: repayReason, change: changeReason, note: repayLateNote(next) })}
        next={next}
        changeFaded={changeReason !== null}
        repayFaded={!next?.payable || data.confirming}
        onChange={links.change}
        onRepay={links.repay}
      />
    ) : section === 'consent' ? (
      <View style={styles.footer}>
        <Button label="도우미 켜기" onPress={() => setDialog('on')} disabled={!agreed} />
        {/* 「다음에 할게요」는 밑줄 없는 Bold 14 #5B6150(2243:2310). 공통 글자 버튼 모양은 그대로 두고 이 자리만 맞춘다 */}
        <Pressable
          onPress={toDetail}
          style={({ pressed }) => [styles.later, pressed && styles.laterPressed]}
          accessibilityRole="button"
          accessibilityLabel="다음에 할게요"
        >
          <Text style={styles.laterText}>다음에 할게요</Text>
        </Pressable>
      </View>
    ) : (
      <Button label="약속 상세로" onPress={toDetail} />
    );

  // 구역을 바꾸면 맨 위부터 보이게 틀을 새로 그린다(key)
  return (
    <Page key={section} title={TITLE} footer={footer} onBack={section === 'detail' ? links.back : toDetail}>
      <View style={styles.content}>
        <BubbleHeader
          lead={{ kind: 'note', text: `${data.peer}과의 약속` }}
          title={view.headline}
          otter={view.late ? 'scratchSweat' : view.payDay ? 'handMoney' : 'coin'}
          otterWidth={view.payDay ? size.otterHand : undefined}
          otterSide="right"
        />
        {section === 'detail' ? (
          <>
            <DetailPlate
              role="borrower"
              peerName={data.peerName}
              view={view}
              links={links}
              notesRetry={data.notesRetry}
              extra={
                <View>
                  <LinkTile
                    icon="calendar"
                    title="상환 일정 도우미"
                    mark="AI 도우미"
                    lines={['갚는 날이 빠듯하면', '미리 챙겨 드려요']}
                    action="열기 ›"
                    actionLabel="상환 일정 도우미 열기"
                    onPress={openHelper}
                  />
                  {/* 꺼져 있으면 기억한 답도, 끌 것도 없다 */}
                  {settings.data?.enabled ? (
                    <Pressable onPress={() => setSection('memory')} style={styles.link} accessibilityRole="button" accessibilityLabel="기억한 답 보기">
                      <Text style={styles.linkText}>기억한 답 ›</Text>
                    </Pressable>
                  ) : null}
                </View>
              }
            />
            <Pressable onPress={links.notifications} style={styles.link} accessibilityRole="link" accessibilityLabel="상환 알림 설정은 내 정보에서">
              <Text style={styles.linkText}>상환 알림 설정은 내 정보에서 ›</Text>
            </Pressable>
          </>
        ) : null}
        {section === 'consent' ? <HelperConsent peer={data.peer} agreed={agreed} onToggle={() => setAgreed((value) => !value)} /> : null}
        {section === 'memory' ? (
          <HelperMemory
            memories={shownMemories}
            loading={memories.isPending}
            failed={memories.isError}
            onRetry={() => void memories.refetch()}
            onEdit={setEditing}
            onDelete={(memory) => removal.hide(memory.memoryId)}
            onTurnOff={settings.data?.enabled ? () => setDialog('off') : null}
          />
        ) : null}
      </View>
      {editing ? <MemoryEditSheet memory={editing} onClose={() => setEditing(null)} /> : null}
      <A3TurnOnHelper visible={dialog === 'on'} busy={update.isPending} onTurnOn={turnOn} onClose={() => setDialog(null)} />
      <A4TurnOffHelper
        visible={dialog === 'off'}
        busy={update.isPending}
        memory={remainingMemories?.length === 1 ? remainingMemories[0].value : null}
        onTurnOff={turnOff}
        onClose={() => setDialog(null)}
      />
    </Page>
  );
}
