// 판 「차용증」: 문서번호, 서명 끝난 시각, 고칠 수 없음, 「PDF 보기」 「내려받기」. 피그마 F4n 2027:41, 송금 전 2027:232, 만드는 중 2027:404, 주인 진성민
// 7n(피그마 1993:29, 1993:222)도 쓴다: 이름 「새 차용증」, 대체 문구 칸, 「대체됨」 알약.

import { Text, View } from 'react-native';

import { signedLine } from '@/domain/signedPaper';
import { canShowPdf } from '@/lib/pdfFile';
import { Card } from '@/ui/Card';
import { CheckMark, ClockMark, LockMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { DocumentIcon } from '../../parts/SignIcons';
import { PaperButton } from './PaperButton';
import { styles } from './PaperCard.styles';
import { DownloadMark, PencilMark } from './PaperIcons';

/** 내려받기 자리: 열림, 잠김(이유 글), PDF 를 만드는 중, 만들지 못함, 이 판을 읽는 중이거나 못 읽음(7n 에서 판을 바꿈) */
export type PaperDownload = { kind: 'open' } | { kind: 'locked'; line: string } | { kind: 'making'; text?: string } | { kind: 'failed'; text: string } | { kind: 'reading' };

type Props = {
  docNo: string;
  signedAt: string | null;
  /** 「지금 약속」 알약 */
  live: boolean;
  /** 기본 「차용증」 */
  name?: string;
  /** 대체된 판: 「대체됨」 알약 */
  replaced?: boolean;
  /** 7n: 「서명이 끝나 고칠 수 없어요」 대신 대체 문구. null 이면 칸이 없다 */
  replaces?: { lead: string; docNo: string; rest: string } | null;
  download: PaperDownload;
  saving: boolean;
  onView: () => void;
  onDownload: () => void;
};

/** 줄과 버튼 앞 아이콘(피그마 17~18), 알약 안 체크 14 */
const MARK = 18;
const PILL_MARK = 14;

export function PaperCard({ docNo, signedAt, live, name = '차용증', replaced = false, replaces, download, saving, onView, onDownload }: Props) {
  const making = download.kind === 'making';
  const locked = download.kind === 'locked';
  const off = making || download.kind === 'failed' || download.kind === 'reading';
  return (
    <StepCard>
      <Card>
        <View style={styles.head}>
          <View style={styles.chip} aria-hidden>
            <DocumentIcon />
          </View>
          <Text style={styles.name} accessibilityRole="header">
            {name}
          </Text>
          {live ? (
            <View style={styles.pill}>
              <CheckMark size={PILL_MARK} color={colors.action} />
              <Text style={styles.pillText}>지금 약속</Text>
            </View>
          ) : null}
          {replaced ? (
            <View style={[styles.pill, styles.oldPill]}>
              <Text style={[styles.pillText, styles.oldPillText]}>대체됨</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.numbers}>
          <Text style={styles.docNo}>{docNo}</Text>
          <Text style={[styles.signed, keepAll]}>{signedLine(signedAt)}</Text>
        </View>
        <View style={styles.inner}>
          {replaces === undefined ? (
            <View style={styles.fixed}>
              <PencilMark size={MARK} color={colors.muted} />
              <Text style={[styles.fixedText, keepAll]}>서명이 끝나 고칠 수 없어요</Text>
            </View>
          ) : replaces ? (
            <View style={styles.fixed}>
              <Text style={[styles.replaces, keepAll]} {...hangulWord}>
                {`${replaces.lead}\n`}
                <Text style={styles.replacesNo}>{replaces.docNo}</Text>
                {replaces.rest}
              </Text>
            </View>
          ) : null}
          {making || download.kind === 'failed' ? (
            <View style={styles.making} accessibilityLiveRegion="polite">
              <ClockMark size={MARK} color={colors.dueText} />
              <Text style={[styles.makingText, keepAll]} {...hangulWord}>
                {download.text ?? (canShowPdf() ? 'PDF를 만드는 중이에요. 다 되면 여기서 열 수 있어요' : 'PDF를 만드는 중이에요')}
              </Text>
            </View>
          ) : null}
          <View style={styles.buttons}>
            <PaperButton kind="primary" label={making ? 'PDF 만드는 중' : 'PDF 보기'} onPress={onView} off={off} disabled={off} />
            <PaperButton
              label="내려받기"
              onPress={onDownload}
              off={off || locked}
              disabled={off}
              busy={saving}
              accessibilityHint={locked ? download.line : undefined}
              icon={locked ? <LockMark size={MARK} color={colors.mutedSoft} /> : <DownloadMark size={MARK} color={off ? colors.disabledText : colors.action} />}
            />
          </View>
          {locked ? (
            <View style={styles.lock}>
              <LockMark size={MARK} color={colors.mutedSoft} />
              <Text style={[styles.lockText, keepAll]} {...hangulWord}>
                {download.line}
              </Text>
            </View>
          ) : null}
        </View>
      </Card>
    </StepCard>
  );
}
