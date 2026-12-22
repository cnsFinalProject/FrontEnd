// 끝난 약속 화면(F9c, F9d, F9e)이 같이 쓰는 작은 조각, 주인 탁유진(13번)
// 아래 고정 영역(주 버튼 + 글자 버튼 「홈으로」), PDF 버튼 묶음과 「만드는 중」 한 줄, 기다림 타일, 아래 안내 글,
// 문서 미리보기 자리를 읽는 중과 읽지 못함 타일.

import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { colors, size } from '@/ui/theme';

import { styles } from './ClosedParts.styles';

type Action = { label: string; onPress: () => void };

/** 밑줄 없는 글자 버튼 40. muted = 「홈으로」(#5B6150), olive = 빈 결과 타일 안 「다시 찾기」, 「기간 다시 고르기」(#4E5738) */
export function QuietButton({ label, onPress, tone = 'muted', busy = false }: Action & { tone?: 'muted' | 'olive'; busy?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy, busy }}
      style={({ pressed }) => [styles.quiet, tone === 'olive' && styles.quietInline, pressed && !busy && styles.quietPressed]}
    >
      {busy ? (
        <ActivityIndicator color={colors.action} accessibilityLabel="처리 중" />
      ) : (
        <Text style={[styles.quietText, tone === 'olive' && styles.quietOlive]}>{label}</Text>
      )}
    </Pressable>
  );
}

/** 아래 고정 영역: 주 버튼 + 글자 버튼(F9c 「끝난 약속 보기」 + 「홈으로」, F9e 「끝난 약속 목록」 + 「홈으로」) */
export function ClosedFooter({ primary, quiet }: { primary: Action; quiet: Action }) {
  return (
    <View style={styles.footer}>
      <Button label={primary.label} onPress={primary.onPress} />
      <QuietButton label={quiet.label} onPress={quiet.onPress} />
    </View>
  );
}

export type PdfButtonItem = {
  key: string;
  /** 「완납 확인서 PDF 저장」 */
  label: string;
  /** 서버가 PDF 를 만드는 중(흐린 「PDF 만드는 중」) */
  generating: boolean;
  saving: boolean;
  onPress: () => void;
  /** 만드는 중일 때 버튼 아래 한 줄(F9c 「PDF를 만드는 중이에요」, F9e 「완납 확인서 PDF를 만드는 중이에요」) */
  makingLine: string;
};

/**
 * 흰 PDF 버튼 342x52 r16(피그마 F9c 2362:251, 글 Bold 15). 공통 Button(진성민)에는 높이 값이 없어 여기 둔다.
 * 잠금, 처리 중, 흐림, 읽기 도구 글은 Button 과 같다: busy 면 도는 표시 + 잠금, faded 면 40% 흐림 + 잠금
 */
export function PdfButton({ label, onPress, busy, faded, accessibilityHint }: { label: string; onPress: () => void; busy: boolean; faded: boolean; accessibilityHint?: string }) {
  const locked = busy || faded;
  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: locked, busy }}
      style={({ pressed }) => [styles.pdfButton, faded && !busy && styles.pdfFaded, pressed && !locked && styles.pdfPressed]}
    >
      {busy ? <ActivityIndicator color={colors.action} accessibilityLabel="처리 중" /> : <Text style={styles.pdfLabel}>{label}</Text>}
    </Pressable>
  );
}

/** 흰 PDF 버튼 묶음. 만드는 중인 버튼만 흐리게 잠그고, 그 아래(F9e 는 묶음 아래)에 한 줄 */
export function PdfButtons({ items, linesBelow = false }: { items: readonly PdfButtonItem[]; linesBelow?: boolean }) {
  const lines = items.filter((item) => item.generating).map((item) => item.makingLine);
  return (
    <View style={styles.pdfButtons}>
      {items.map((item) => (
        <View key={item.key}>
          <PdfButton
            label={item.generating ? 'PDF 만드는 중' : item.label}
            onPress={item.onPress}
            busy={item.saving}
            faded={item.generating}
            accessibilityHint={item.generating ? item.makingLine : undefined}
          />
          {!linesBelow && item.generating ? (
            <Text style={styles.making} accessibilityLiveRegion="polite">
              {item.makingLine}
            </Text>
          ) : null}
        </View>
      ))}
      {linesBelow
        ? lines.map((line) => (
            <Text key={line} style={styles.making} accessibilityLiveRegion="polite">
              {line}
            </Text>
          ))
        : null}
    </View>
  );
}

/** 문서 미리보기 자리를 읽는 중(피그마에 없는 상태). 도는 표시만 두고 글은 읽기 도구에만 */
export function DocLoadingTile() {
  return (
    <View style={styles.docLoading} accessible accessibilityLabel="문서를 불러오는 중">
      <ActivityIndicator color={colors.action} />
    </View>
  );
}

/**
 * 글 한 줄 + 글자 버튼 「다시 불러오기」 타일(피그마에 없는 상태, 가안 글). 문서 내용을 읽지 못함(DocFailedTile),
 * 확인서 기다리기가 멈춤(「확인서가 아직 안 나왔어요」), 끝난 약속 목록 거르기 실패(F9d)에 쓴다
 */
export function RetryTile({ title, onRetry, retrying }: { title: string; onRetry: () => void; retrying: boolean }) {
  return (
    <View style={styles.docFailed}>
      <Text style={styles.waitingTitle} accessibilityLiveRegion="polite">
        {title}
      </Text>
      <QuietButton tone="olive" label="다시 불러오기" onPress={onRetry} busy={retrying} />
    </View>
  );
}

/** 문서 목록은 읽혔는데 그 문서 내용(API-DOC-03)을 읽지 못함(가안 글). 「다시 불러오기」는 그 문서 하나만 다시 읽는다 */
export function DocFailedTile({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  return <RetryTile title="문서를 불러오지 못했어요" onRetry={onRetry} retrying={retrying} />;
}

/**
 * 기다림 타일(F9c b2 2362:1013). otter 면 편안한 수달 140 을 위에 그린다(큰 타일), 아니면 글만(작은 타일 84).
 * empty 는 빈 결과 타일(F9d b2, b3, b6 2366:259): 위아래 여백이 더 크고 작은 글이 Regular 13 lh19, 아래 글자 버튼(children)
 */
export function WaitingTile({ title, sub, otter = false, empty = false, children }: { title: string; sub: string; otter?: boolean; empty?: boolean; children?: ReactNode }) {
  return (
    <View style={otter ? styles.waiting : empty ? styles.empty : styles.waitingSmall} accessible={!children} accessibilityLabel={`${title}, ${sub}`}>
      {otter ? (
        <View style={styles.otter}>
          <Otter pose="peek" place="center" width={size.otterHand} />
        </View>
      ) : null}
      <Text style={styles.waitingTitle}>{title}</Text>
      <Text style={empty ? styles.emptySub : styles.waitingSub}>{sub}</Text>
      {children}
    </View>
  );
}

/** 판 아래 가운데 안내(F9e 「약속한 두 사람만 볼 수 있어요⏎…」) */
export function ClosedNote({ text, loose = true }: { text: string; loose?: boolean }) {
  return <Text style={loose ? styles.note : styles.noteBody}>{text}</Text>;
}
