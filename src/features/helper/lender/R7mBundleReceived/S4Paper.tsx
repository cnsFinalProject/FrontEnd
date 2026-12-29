// 7m s4 새 차용증 서명(12.16 1971:722): 서명 기한, 새 번호와 대체하는 번호, 두 사람 서명 줄, 바뀐 일정. 주인 탁유진(18번)
// 빌려준 사람이 먼저 서명하고, 빌린 사람은 모두 수락한 뒤 7k 에서 서명한다. 서버가 기한이나 번호를 주지 않으면 그 행을 그리지 않는다.

import { Text, View } from 'react-native';

import { useMyName } from '@/api/sign';
import { signDueTitle } from '@/domain/bundleReceived';
import { FitText } from '@/features/contract/shared/parts/FitText';
import { DocumentIcon, PencilIcon } from '@/features/sign/shared/parts/SignIcons';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ClockMark } from '@/ui/Marks';
import { Row, RowPill } from '@/ui/Row';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { BundleButtons } from '../../shared/parts/BundleParts';
import type { ReceivedData } from './hooks/useReceivedData';
import { ReceivedHead, ReceivedPlate, RequestSchedule } from './parts/ReceivedParts';
import { styles } from '../../shared/parts/PaperSign.styles';

/** 문서 번호는 이 크기 아래로 줄이지 않고 하이픈 뒤에서 줄을 바꾼다 */
const PAPER_NO_MIN = 11;

type Props = {
  data: ReceivedData;
  disabled: boolean;
  /** 「원문 보고 서명하기」 */
  onRead: () => void;
  /** 「나중에 하기」 */
  onLater: () => void;
  /** 「수락 취소하기」(진성민 12-24 답). 서명을 보내는 중이거나 결과를 모르면 잠근다 */
  onUndo: () => void;
  undoLocked: boolean;
};

export function S4Paper({ data, disabled, onRead, onLater, onUndo, undoLocked }: Props) {
  const { change, paper, call, peerName } = data;
  const myName = useMyName(data.detail.myRole);
  const due = signDueTitle(change.signDueAt);
  return (
    <>
      <View style={styles.paperHead}>
        <ReceivedHead look="paperOnly" title={'새 차용증에\n서명해 주세요'} />
      </View>
      <View style={styles.signPlate}>
        {due ? (
          <Card>
            <Row icon={<ClockMark size={size.icon} color={colors.action} />} title={due} sub="지나면 지금 일정 그대로예요" />
          </Card>
        ) : null}
        {paper ? (
          <Card>
            <View style={styles.paperRow} accessible accessibilityLabel={['새 차용증', paper.docNo, paper.replaces].filter(Boolean).join(', ')}>
              <View style={styles.chip}>
                <DocumentIcon />
              </View>
              <View style={styles.paperText}>
                <Text style={styles.paperTitle}>새 차용증</Text>
                <FitText style={styles.paperNo} minFontSize={PAPER_NO_MIN} wrapAfter="-">
                  {paper.docNo}
                </FitText>
                {paper.replaces ? (
                  <Text style={[styles.paperOld, keepAll]} {...hangulWord}>
                    {paper.replaces}
                  </Text>
                ) : null}
              </View>
            </View>
          </Card>
        ) : null}
        <Card>
          <Row icon={<PencilIcon />} title={`${myName} 서명`} sub="먼저 서명해요" right={<RowPill label="내 차례" />} />
        </Card>
        <Card>
          <Row icon={<PencilIcon />} title={`${peerName} 서명`} sub="모두 수락한 뒤" right="wait" />
        </Card>
      </View>
      <Text style={[styles.heading, styles.changedHeading, keepAll]} accessibilityRole="header">
        바뀐 일정
      </Text>
      <ReceivedPlate>
        <RequestSchedule change={change} withTotal />
      </ReceivedPlate>
      <Text style={[styles.note, keepAll]} {...hangulWord}>
        {`모두 수락하고 ${call}이 서명하면 새 일정이에요\n지금 차용증은 「대체됨」으로 남아요`}
      </Text>
      <BundleButtons>
        <Button label="원문 보고 서명하기" onPress={onRead} disabled={disabled} />
        <View style={styles.under}>
          <Button label="나중에 하기" kind="text" onPress={onLater} />
          <Button label="수락 취소하기" kind="text" danger onPress={onUndo} disabled={undoLocked} />
        </View>
      </BundleButtons>
    </>
  );
}
