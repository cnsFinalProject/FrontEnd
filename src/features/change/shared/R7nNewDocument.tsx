// 7n 새 차용증 보기(피그마 1208 프론트 1258:16882, 지금 판 1993:23, 대체된 판 1993:222, 만드는 중 1993:389). 두 사람 같음, 주인 진성민(4.6.12)
// 주소는 차용증 보기(F4n)와 같다(/contract/[id]/sign/document). F4nDocument 가 문서 목록을 읽어, 갚는 중 바꾼 약속이면 이 모양으로 그린다. 읽기, 볼 수 없음, 내려받기, 준비 토스트는 F4nDocument 가 맡는다.
// 칩으로 판을 고른다. 서명이 끝난 판만 있고, 고른 판의 돈과 일정은 그 판의 조건(API-DOC-01 terms)이다. 무엇을 바꿨는지는 변경 이력(API-CTR-33)이 그 조건과 맞을 때만 그린다.
// 대체된 판도 언제든 열고 내려받는다(F-CTR-20). 문서확인번호는 두지 않는다(F-CTR-19).

import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { useMyName } from '@/api/sign';
import { changedLedger, changedPapers, changeOf, newPaperTitle, paperName, replacedText, replacesText } from '@/domain/changedPapers';
import { moneyText } from '@/domain/money';
import { BROKEN_PAPER, isLiveContract, NEW_PAPER_WAITS, scheduleItems, signatureText } from '@/domain/signedPaper';
import { styles as paper } from '@/features/sign/shared/F4nDocument/F4nDocument.styles';
import { PaperCard, type PaperDownload } from '@/features/sign/shared/F4nDocument/parts/PaperCard';
import { styles as record } from '@/features/sign/shared/F4nDocument/parts/RecordCard.styles';
import type { ChangeHistory, ContractDetail, DocumentItem, DocumentList, Installment, SignedDocument } from '@/types';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { InstallmentList } from '@/ui/InstallmentList';
import { ClockMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { SumRow } from '@/ui/SumRow';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { BeforeAfter } from './parts/BeforeAfter';
import { STATE_TEXT } from './R7dPapers';
import { styles } from './R7nNewDocument.styles';

export const NEW_PAPER_TITLE = '새 차용증 보기';

/** 두 문장이면 줄을 나눈다 */
const twoLines = (text: string): string => text.replace('. ', '.\n');

type Props = {
  contract: ContractDetail;
  list: DocumentList;
  /** 못 읽었으면 undefined. 그때는 차용증의 조건만 그린다 */
  history: ChangeHistory | undefined;
  installments: readonly Installment[] | undefined;
  /** 두 사람이 서명한 판들. 지금 판이 맨 앞 */
  papers: readonly DocumentItem[];
  /** 고른 판 */
  item: DocumentItem;
  /** 고른 판의 내용. 읽는 중이거나 못 읽었으면 undefined, 만드는 중(409)이면 null */
  doc: SignedDocument | null | undefined;
  /** 고른 판을 못 읽음 */
  failed: boolean;
  /** 고른 판의 보관된 PDF 가 서명한 원문과 다름. 내용과 버튼을 감추고 「다시 불러오기」도 두지 않는다 */
  broken: boolean;
  /** 서명을 기다리는 새 차용증이 또 있음 */
  waits: boolean;
  download: PaperDownload;
  saving: boolean;
  onPick: (version: number | null) => void;
  onRetry: () => void;
  onView: () => void;
  onDownload: () => void;
  /** 처음 차용증의 체결 기록(연결, 협상, 송금) */
  firstRecord: ReactNode;
};

export function R7nNewDocument({ contract, list, history, installments, papers, item, doc, failed, broken, waits, download, saving, onPick, onRetry, onView, onDownload, firstRecord }: Props) {
  const myName = useMyName(contract.myRole);
  const peerName = contract.peer?.name ?? '상대';
  const lender = contract.myRole === 'LENDER';

  const live = item === papers[0];
  const change = changeOf(history, item);
  const names = lender ? { LENDER: myName, BORROWER: peerName } : { LENDER: peerName, BORROWER: myName };
  const signatures = signatureText(list.signatureRecord, item);
  const lines = (change && changedPapers(list, change, names).find(({ version }) => version === item.version)?.lines) ?? (signatures ? [{ label: '서명', value: signatures }] : []);
  const current = live && isLiveContract(contract.status);
  const ledger = doc && current ? changedLedger(doc.terms, change, installments) : null;
  const state: PaperDownload = broken
    ? { kind: 'failed', text: BROKEN_PAPER }
    : doc === undefined ? { kind: 'reading' } : download.kind !== 'making' ? download : item.status === 'FAILED' ? { kind: 'failed', text: live ? twoLines(STATE_TEXT.FAILED) : 'PDF를 만들지 못했어요' } : live ? { kind: 'making', text: twoLines(STATE_TEXT.GENERATING) } : download;
  return (
    <View style={paper.body}>
      <BubbleHeader
        otter={live ? 'peek' : 'glassesRead'}
        lead={{ kind: 'note', text: live ? '이전 차용증을 대체한 문서예요' : '지금은 효력이 없어요' }}
        title={live ? newPaperTitle(change, item) : '대체된\n이전 차용증이에요'}
      />
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="차용증 고르기">
        {papers.map((one) => {
          const on = one === item;
          const name = paperName(papers, one);
          return (
            <Pressable
              key={one.documentId}
              onPress={() => onPick(one.version)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${name}, ${one.docNo}`}
              style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
      {live ? null : (
        <View style={styles.band}>
          <ClockMark size={size.backIcon} color={colors.muted} />
          <Text style={[styles.bandText, keepAll]}>{replacedText(papers, item)}</Text>
        </View>
      )}
      {live && waits ? (
        <Text style={[paper.newPaper, keepAll]} {...hangulWord}>
          {NEW_PAPER_WAITS}
        </Text>
      ) : null}
      <PaperCard
        name={paperName(papers, item)}
        docNo={item.docNo}
        signedAt={item.signedAt}
        live={current}
        replaced={!live}
        replaces={live ? replacesText(papers, item) : null}
        download={state}
        saving={saving}
        onView={onView}
        onDownload={onDownload}
      />
      {doc ? (
        <>
          <Text style={paper.heading} accessibilityRole="header">
            {ledger ? '남은 일정' : '이 차용증의 일정'}
          </Text>
          <StepCard>
            <Card>
              <SumRow label="빌린 돈" amount={moneyText(doc.terms.amount)} ok okText="이자 없음" />
            </Card>
            {ledger && change ? (
              <BeforeAfter change={change} installments={ledger} paidWord={lender ? '받았어요' : '냈어요'} giving={change.requesterRole === 'LENDER'} done />
            ) : (
              <InstallmentList items={scheduleItems(doc.terms)} />
            )}
          </StepCard>
        </>
      ) : doc === undefined && !broken ? (
        <View style={styles.reading} accessibilityLiveRegion="polite">
          {failed ? null : <ActivityIndicator color={colors.action} />}
          <Text style={[styles.readingText, keepAll]}>{failed ? '이 차용증을 불러오지 못했어요' : '차용증을 불러오는 중이에요'}</Text>
          {failed ? <Button kind="white" label="다시 불러오기" onPress={onRetry} /> : null}
        </View>
      ) : null}
      {item.changeId == null || lines.length > 0 ? (
        <Text style={paper.heading} accessibilityRole="header">
          체결 기록
        </Text>
      ) : null}
      {item.changeId == null ? (
        firstRecord
      ) : lines.length > 0 ? (
        <StepCard>
          <Card divided>
            {lines.map(({ label, value }) => (
              <View key={label} style={record.line} accessible accessibilityLabel={`${label}, ${value}`}>
                <Text style={record.label}>{label}</Text>
                <Text style={[record.value, keepAll]}>{value}</Text>
              </View>
            ))}
          </Card>
        </StepCard>
      ) : null}
    </View>
  );
}
