// 7d s2 약속 문서(피그마 1208 프론트 7d s2, 12.16): 지금 약속의 새 차용증과 대체된 이전 차용증. 두 역할이 같이 본다. 주인 진성민(4.6.4)
// 이전 차용증의 「PDF 보기」는 F4n 의 PDF 뷰어로 그 판을 연다. 지금 판은 새 차용증 보기(7n)로 가고, PDF 를 만드는 중이어도 열린다. 일정은 이미 바뀌었다고 말한다(F-CTR-28).

import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { BackHandler, Text, View } from 'react-native';

import type { ChangedPaper } from '@/domain/changedPapers';
import { BundleNote } from '@/features/helper/borrower/parts/BundleParts';
import { ReceivedPlate } from '@/features/helper/lender/R7mBundleReceived/parts/ReceivedParts';
import { PaperButton } from '@/features/sign/shared/F4nDocument/parts/PaperButton';
import { styles as paper } from '@/features/sign/shared/F4nDocument/parts/PaperCard.styles';
import { DocumentIcon } from '@/features/sign/shared/parts/SignIcons';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Card } from '@/ui/Card';
import { CheckMark } from '@/ui/Marks';
import { Page } from '@/ui/Page';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import { styles as shared } from './parts/ChangeParts.styles';
import { styles } from './R7dChanged.styles';

type Props = { papers: readonly ChangedPaper[]; onOpen: (version: number) => void; /** 7n 새 차용증 보기 */ onOpenLive: () => void; onBack: () => void };

export const STATE_TEXT = { GENERATING: 'PDF를 만드는 중이에요. 일정은 이미 바뀌었어요', FAILED: 'PDF를 만들지 못했어요. 일정은 이미 바뀌었어요' } as const;

export function R7dPapers({ papers, onOpen, onOpenLive, onBack }: Props) {
  // 주소가 같은 화면 안의 상태라 안드로이드 뒤로 키도 완료 화면으로 돌아가게 한다
  useFocusEffect(
    useCallback(() => {
      const listening = BackHandler.addEventListener('hardwareBackPress', () => {
        onBack();
        return true;
      });
      return () => listening.remove();
    }, [onBack]),
  );
  return (
    <Page title="약속 문서" onBack={onBack}>
      <View style={shared.bubbleHead}>
        <BubbleHeader otter="document" title={'지금 약속은\n새 차용증이에요'} />
      </View>
      <ReceivedPlate>
        {papers.map(({ key, version, live, docNo, signed, lines, status }) => (
          <View key={key} style={live ? null : styles.old}>
            <Card>
              <View style={paper.head}>
                <View style={paper.chip} aria-hidden>
                  <DocumentIcon />
                </View>
                <Text style={paper.name} accessibilityRole="header">
                  {live ? '새 차용증' : '이전 차용증'}
                </Text>
                <View style={[paper.pill, !live && paper.oldPill]}>
                  {live ? <CheckMark size={14} color={colors.action} /> : null}
                  <Text style={[paper.pillText, !live && paper.oldPillText]}>{live ? '지금 약속' : '대체됨'}</Text>
                </View>
              </View>
              <View style={paper.numbers}>
                <Text style={paper.docNo}>{docNo}</Text>
                <Text style={[paper.signed, keepAll]}>{signed}</Text>
              </View>
              {lines.map(({ label, value }) => (
                <View key={label} style={styles.line} accessible accessibilityLabel={`${label}, ${value}`}>
                  <Text style={styles.label}>{label}</Text>
                  <Text style={[styles.value, keepAll]}>{value}</Text>
                </View>
              ))}
              <View style={styles.button}>
                {live ? (
                  <PaperButton kind="primary" label="새 차용증 보기" accessibilityHint={docNo} onPress={onOpenLive} />
                ) : (
                  <PaperButton kind="primary" label="PDF 보기" accessibilityHint={docNo} off={status !== 'READY'} disabled={status !== 'READY' || version === null} onPress={() => version !== null && onOpen(version)} />
                )}
              </View>
              {status !== 'READY' && live ? (
                <Text style={[styles.making, keepAll]} accessibilityLiveRegion="polite" {...hangulWord}>
                  {STATE_TEXT[status]}
                </Text>
              ) : null}
            </Card>
          </View>
        ))}
      </ReceivedPlate>
      <BundleNote text="이전 차용증도 지우지 않고 언제든 열 수 있어요" />
    </Page>
  );
}
