// 7m s4b 새 차용증 원문 읽기(12.16 1971:825, 끝까지 읽은 뒤 1971:924): s4 아래로 이어 펼친다. 주인 탁유진(18번)
// 원문 종이는 처음 차용증과 같은 부품(ui/sign/SignDocument)이고, 새 차용증에만 있는 「대체」 상자와 「바뀐 내용」 표를 서버 글로 더 그린다.

import { Text, View, type LayoutChangeEvent } from 'react-native';

import { signerLines } from '@/domain/originalPaper';
import type { OriginalState } from '@/features/sign/shared/hooks/originalState';
import type { OriginalDocument } from '@/types';
import { Button } from '@/ui/Button';
import { SignDocument } from '@/ui/sign/SignDocument';
import { keepAll } from '@/ui/textWrap';

import type { ReceivedData } from './hooks/useReceivedData';
import { styles } from './R7mBundleReceived.styles';

type Props = {
  data: ReceivedData;
  /** 상대가 아직 서명하지 않았을 때 서명 줄 글. 기본은 묶음(7m) 「모두 수락한 뒤」 */
  peerWait?: string;
  original: OriginalDocument | undefined;
  state: OriginalState;
  /** 원문을 다시 받는 중 */
  busy: boolean;
  onReload: () => void;
  /** 종이 바로 아래 표시의 자리(원문 묶음 안 y). 이 자리가 화면에 들어오면 끝까지 읽은 것이다 */
  onPaperEnd: (event: LayoutChangeEvent) => void;
  mobileWeb: boolean;
  /** 지문이 맞고 끝까지 읽음 */
  ready: boolean;
  disabled: boolean;
  onSign: () => void;
};

const MOBILE_WEB_CAPTION = '휴대폰 웹에서는 서명할 수 없어요. 앱에서 해 주세요';
const READ_CAPTION = '원문을 끝까지 보면 켜져요';

export function S4bRead({ data, peerWait = '모두 수락한 뒤', original, state, busy, onReload, onPaperEnd, mobileWeb, ready, disabled, onSign }: Props) {
  const { myRole, document } = data.detail;
  const content = state.kind === 'verified' ? original?.content : undefined;
  const caption = mobileWeb ? MOBILE_WEB_CAPTION : ready ? null : READ_CAPTION;
  // 새 판의 서명 상태만 쓴다. 옛 차용증의 서명을 새 서명으로 보이지 않게
  const signatures = document?.version === data.paperVersion ? (document?.signatures ?? []) : [];
  return (
    <>
      <View style={styles.band} />
      <Text style={[styles.heading, styles.readHeading, keepAll]} accessibilityRole="header">
        새 차용증 원문을 끝까지 읽어요
      </Text>
      {original && content ? (
        <>
          <View style={styles.readPaper}>
            <SignDocument
              contractNo={original.contractNo}
              terms={original.terms}
              content={content}
              signers={signerLines(content.parties, myRole, signatures).map((line) =>
                line.mine || signatures.some((one) => one.role === line.role) ? line : { ...line, state: peerWait },
              )}
            />
          </View>
          <View onLayout={onPaperEnd} />
        </>
      ) : (
        <PaperMessage state={state} busy={busy} onReload={onReload} />
      )}
      <View style={styles.readButton}>
        <Button label="인증하고 서명하기" onPress={onSign} disabled={!ready || mobileWeb || disabled} accessibilityHint={caption ?? undefined} />
        {caption ? <Text style={[styles.caption, keepAll]}>{caption}</Text> : null}
      </View>
    </>
  );
}

type Message = { title: string; sub?: string; reload?: boolean };

/** 원문을 그릴 수 없을 때(ReadAndSign 의 안내와 같은 글, 「계속 다르면」 뒤만 이 화면에 맞춤) */
const MESSAGES: Record<OriginalState['kind'], Message> = {
  loading: { title: '원문을 불러오는 중이에요' },
  checking: { title: '원문을 확인하고 있어요' },
  generating: { title: '원문을 만들고 있어요', sub: '다 만들면 바로 보여 드려요' },
  failed: { title: '원문을 받지 못했어요', sub: '인터넷 연결을 확인하고 다시 받아 주세요', reload: true },
  mismatch: { title: '받은 원문이 서버 원문과 달라요', sub: '다른 문서에 서명하지 않도록 다시 받아 주세요', reload: true },
  // 지문은 맞는데 원문 글이 오지 않음(실제 API 가 그 칸을 주기 전)
  verified: { title: '원문 글을 아직 보여 드릴 수 없어요', sub: '원문 확인은 마쳤어요' },
};

function PaperMessage({ state, busy, onReload }: Pick<Props, 'state' | 'busy' | 'onReload'>) {
  const { title, sub, reload } = MESSAGES[state.kind];
  return (
    <View style={styles.message} accessibilityLiveRegion="polite">
      <Text style={[styles.messageTitle, keepAll]}>{title}</Text>
      {sub ? <Text style={[styles.messageSub, keepAll]}>{sub}</Text> : null}
      {reload ? <Button label="다시 받기" kind="white" onPress={onReload} busy={busy} /> : null}
    </View>
  );
}
