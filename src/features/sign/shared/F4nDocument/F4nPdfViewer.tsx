// F4n s4 PDF 뷰어, 피그마 1208 프론트 2027:134(12.16 A1. 7n, 7d s2 가 같이 쓰는 부품), 주인 진성민
// 주소 /contract/[id]/sign/document?pdf=판번호. 지금 판과 대체된 판을 모두 연다(F-CTR-20). ✕ 와 뒤로는 연 화면으로, 없으면 차용증 보기로.
// PDF 는 받은 바이트로 그린다(src/ui/PdfView). 그릴 수 없는 곳(휴대폰 웹, 그리는 부품이 없는 안드로이드 앱)은 받지 않고 안내만 보인다(src/lib/pdfFile.ts).
// 보관한 PDF 가 서명한 원문과 다르면(DOCUMENT_INTEGRITY_FAILED) PDF 를 그리지 않고 안내만 보인다(가안).
// 아래 「PDF 내려받기」는 차용증 보기의 「내려받기」와 같다(송금 전 잠김). 이유 글을 버튼 아래에 두고, 보고 있는 동안 송금이 끝나면 풀린다.

import { useIsFocused, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContractDocuments } from '@/api/document';
import { BROKEN_PAPER, isMaking, lockText, paperNote } from '@/domain/signedPaper';
import { canShowPdf, isMobileWeb } from '@/lib/pdfFile';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { Button } from '@/ui/Button';
import { PdfView } from '@/ui/PdfView';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size, spacing } from '@/ui/theme';

import { DetailFallback } from '../../../contract/shared/DetailFallback';
import { SaveFailed } from './F4nDocument.dialogs';
import { styles } from './F4nPdfViewer.styles';
import { usePaperPdf } from './hooks/usePaperPdf';
import { useSavePaper } from './hooks/useSavePaper';
import { usePaperBlock, usePaperContract, useReadOnReturn, useSignedPaper } from './hooks/useSignedPaper';
import { CloseMark, DownloadMark } from './parts/PaperIcons';

/** 문서 자리 가운데 글(불러오는 중, 만드는 중, 못 불러옴, 그릴 수 없는 기기) */
function Notice({ text, busy, onRetry }: { text: string; busy?: boolean; onRetry?: () => void }) {
  return (
    <View style={styles.notice} accessibilityLiveRegion="polite">
      {busy ? <ActivityIndicator color={colors.action} /> : null}
      <Text style={[styles.noticeText, keepAll]} {...hangulWord}>
        {text}
      </Text>
      {onRetry ? <Button kind="white" label="다시 불러오기" onPress={onRetry} /> : null}
    </View>
  );
}

export function F4nPdfViewer({ contractId, version }: { contractId: number; version: number }) {
  const router = useRouter();
  const go = useNavigateOnce();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const contract = usePaperContract(contractId);
  // 캐시의 문서 목록은 이 판에 서명하기 전 것일 수 있어 들어올 때 꼭 다시 읽는다
  const documents = useContractDocuments(contractId, { refetchOnMount: 'always' });
  const item = documents.data?.items.find((one) => one.kind === 'SIGNED' && one.version === version);
  const paper = useSignedPaper(contractId, version, contract.data?.status);
  useReadOnReturn(contractId, version);
  const { denied, stop } = usePaperBlock(contractId, version, { contract, documents, paper });
  const shows = canShowPdf();
  const doc = stop ? undefined : paper.data;
  const making = isMaking(doc);
  const pdf = usePaperPdf(contractId, version, shows && doc !== undefined && !making, stop === 'broken');
  const saver = useSavePaper(contractId, version);
  /** 받았지만 그리지 못한 바이트(앱). 다시 받은 것은 새 바이트라 다시 그려 본다 */
  const [brokenBytes, setBrokenBytes] = useState<typeof pdf.data>(undefined);
  const broken = brokenBytes !== undefined && brokenBytes === pdf.data;

  const close = () =>
    go(() => {
      if (router.canGoBack()) router.back();
      else router.replace({ pathname: '/contract/[id]/sign/document', params: { id: String(contractId) } });
    });

  // 없는 판 번호이거나 아직 두 사람이 서명하지 않은 판이면 지금 차용증으로 보낸다. 서명 전인지는 들어와서 새로 읽은 목록으로만 본다
  const listRead = documents.isSuccess && documents.isFetchedAfterMount && !documents.isFetching;
  const noPaper = (!denied && stop === 'gone') || (listRead && item !== undefined && item.signedAt == null);
  useEffect(() => {
    if (noPaper && focused) router.replace({ pathname: '/contract/[id]/sign/document', params: { id: String(contractId) } });
  }, [noPaper, focused, router, contractId]);

  if (denied) return <DetailFallback title="차용증 보기" error={denied} onRetry={() => undefined} retrying={false} onBack={close} />;
  if (noPaper) return <DetailFallback title="차용증 보기" error={null} onRetry={() => undefined} retrying={false} onBack={close} />;

  const reload = () => {
    if (doc === undefined) void paper.refetch();
    else void pdf.refetch();
  };
  const failed = !making && ((paper.isError && doc === undefined && !paper.isFetching) || (pdf.isError && !pdf.isFetching) || (broken && !pdf.isFetching));
  const locked = Boolean(doc && !doc.downloadable);
  const lock = doc && locked && contract.data ? lockText(contract.data.status, doc.terms.amount, shows) : null;
  const docNo = doc?.contractNo ?? item?.docNo;

  const view = () => {
    // 다시 받아도 같은 PDF 라 「다시 불러오기」를 두지 않는다
    if (stop === 'broken') return <Notice text={BROKEN_PAPER} />;
    if (failed) return <Notice text="PDF를 불러오지 못했어요" onRetry={reload} />;
    if (making) return <Notice busy text={shows ? 'PDF를 만드는 중이에요. 다 되면 여기에 보여요' : 'PDF를 만드는 중이에요'} />;
    if (doc && isMobileWeb()) {
      return <Notice text={locked ? '휴대폰 웹에서는 PDF를 볼 수 없어요' : '휴대폰 웹에서는 PDF를 볼 수 없어요. 아래 버튼을 누르면 내려받아요'} />;
    }
    if (doc && !shows) {
      return <Notice text={locked ? '이 휴대폰에서는 앱 안에서 PDF를 볼 수 없어요' : '이 휴대폰에서는 앱 안에서 PDF를 볼 수 없어요. 아래 버튼을 누르면 다른 앱으로 열어요'} />;
    }
    if (!pdf.data || broken) return <Notice busy text="PDF를 불러오는 중이에요" />;
    return <PdfView bytes={pdf.data} label="차용증 PDF" hideToolbar={locked} onError={() => setBrokenBytes(pdf.data)} />;
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <View style={styles.bar}>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="닫기" hitSlop={4} style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
          <CloseMark size={size.backIcon} color={colors.action} />
        </Pressable>
        <View style={styles.titles}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            {docNo ? `${docNo}.pdf` : '차용증 PDF'}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {paperNote(item)}
          </Text>
        </View>
      </View>
      <View style={styles.paper}>{view()}</View>
      <View style={[styles.footer, { paddingBottom: spacing.gutter + insets.bottom }]}>
        <Button
          label="PDF 내려받기"
          onPress={saver.save}
          busy={saver.saving}
          disabled={!doc || making || locked}
          accessibilityHint={lock?.line}
          icon={<DownloadMark size={size.icon} color={!doc || making || locked ? colors.disabledText : colors.surface} />}
        />
        {lock ? <Text style={[styles.lock, keepAll]}>{lock.line}</Text> : null}
      </View>
      <SaveFailed visible={focused && saver.failed} busy={saver.saving} onRetry={saver.save} onClose={saver.close} />
    </View>
  );
}
