// 묶음 서명의 장 목록(7m s4 모양): 서명 기한, 새 차용증 한 장마다 번호와 바뀌는 회차, 내 서명 상태. 주인 탁유진(27번)
// 이미 서명한 장은 「서명했어요」로 두고 남은 장만 센다. 서명할 수 없으면 말풍선이 무엇을 기다리는지 말하고, 버튼을 막고 까닭과 진행 상황(7k)으로 가는 길을 준다.
// 나까지 모두 서명했으면 서명 버튼을 뺀다.

import { Text, View } from 'react-native';

import { signDueTitle } from '@/domain/bundleReceived';
import { isSigned, signBlockReason, signDueNote, signListNote, signListTitle } from '@/domain/bundleSign';
import { sentItem } from '@/domain/helper';
import { signCopy, swapViews } from '@/domain/helperBundle';
import { FitText } from '@/features/contract/shared/parts/FitText';
import { DocumentIcon } from '@/features/sign/shared/parts/SignIcons';
import { BubbleHeader } from '@/ui/BubbleHeader';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { ClockMark } from '@/ui/Marks';
import { Row, RowPill } from '@/ui/Row';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import { AnswerChip, BundleButtons, SwapList } from '../../shared/parts/BundleParts';
import { styles as shared } from '../../shared/parts/PaperSign.styles';
import { styles } from './BatchList.styles';
import type { BatchPaper, BatchSignData } from './hooks/useBatchSignData';
import { BATCH_SIGN_STEP, BatchSignPage } from './parts/BatchSignPage';

/** 문서 번호는 이 크기 아래로 줄이지 않고 하이픈 뒤에서 줄을 바꾼다(7m s4 와 같음) */
const PAPER_NO_MIN = 11;

type Props = {
  data: BatchSignData;
  disabled: boolean;
  /** 「원문 보고 두 장 서명하기」 */
  onRead: () => void;
  /** 「나중에 하기」 */
  onLater: () => void;
  /** 「진행 상황 보기」 7k */
  onProgress: () => void;
  onBack: () => void;
};

export function BatchList({ data, disabled, onRead, onLater, onProgress, onBack }: Props) {
  const { batch, papers, left, stage } = data;
  const count = papers.length;
  const items = batch?.items ?? [];
  /** 나까지 모두 서명해 바뀌는 중. 더 할 일이 없어 서명 버튼, 기한, 안내를 뺀다 */
  const changing = stage === 'signed' || stage === 'applied';
  const due = changing ? null : signDueTitle(batch?.signDueAt);
  const reason = signBlockReason(stage, items);
  const { button } = signCopy(count, left.length || count);
  return (
    <BatchSignPage step={BATCH_SIGN_STEP.list} onBack={onBack}>
      <View style={styles.head}>
        {/* 수달 자리와 말풍선은 7m s4 와 같다 */}
        <BubbleHeader otter="paper" otterWidth={102} otterLeft={13} otterTop={12} title={signListTitle(stage, items, count, left.length)} />
      </View>
      <View style={shared.signPlate}>
        {due ? (
          <Card>
            <Row icon={<ClockMark size={size.icon} color={colors.action} />} title={due} sub={signDueNote(count)} />
          </Card>
        ) : null}
        {papers.map((one) => (
          <PaperCard key={one.contractId} paper={one} waiting={stage !== 'sign'} />
        ))}
      </View>
      {changing ? null : (
        <Text style={[shared.note, keepAll]} {...hangulWord}>
          {signListNote(count)}
        </Text>
      )}
      <BundleButtons reason={reason}>
        {changing ? null : (
          <Button
            label={button}
            onPress={onRead}
            disabled={disabled || stage !== 'sign'}
            accessibilityHint={reason ?? undefined}
            renderLabel={(style) => (
              <FitText style={style} boxStyle={styles.buttonLabel}>
                {button}
              </FitText>
            )}
          />
        )}
        {stage === 'wait' ? (
          <View style={styles.progress}>
            <Button label="진행 상황 보기" kind="white" onPress={onProgress} />
          </View>
        ) : null}
        <View style={shared.under}>
          <Button label="나중에 하기" kind="text" onPress={onLater} />
        </View>
      </BundleButtons>
    </BatchSignPage>
  );
}

/** 새 차용증 한 장: 누구와의 약속인지, 새 번호와 대체하는 번호, 바뀌는 회차, 내 서명 */
function PaperCard({ paper: { call, paper, change, turn }, waiting }: { paper: BatchPaper; waiting: boolean }) {
  const signed = isSigned(turn);
  const sent = sentItem(change);
  const title = `${call} 약속`;
  const status = signed ? '서명했어요' : waiting ? null : '내 차례';
  return (
    <Card>
      <View style={shared.paperRow}>
        <View style={shared.chip}>
          <DocumentIcon />
        </View>
        {/* 내 서명 상태는 아래 칩이 읽는다 */}
        <View style={shared.paperText} accessible accessibilityLabel={[title, '새 차용증', paper?.docNo, paper?.replaces].filter(Boolean).join(', ')}>
          <Text style={[shared.paperTitle, keepAll]} {...hangulWord}>
            {title}
          </Text>
          {paper ? (
            <FitText style={shared.paperNo} minFontSize={PAPER_NO_MIN} wrapAfter="-">
              {paper.docNo}
            </FitText>
          ) : null}
          {paper?.replaces ? (
            <Text style={[shared.paperOld, keepAll]} {...hangulWord}>
              {paper.replaces}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.schedule}>
        <SwapList views={sent && swapViews(sent)} />
        {status ? <View style={styles.status}>{signed ? <AnswerChip text={status} tone="ok" /> : <RowPill label={status} />}</View> : null}
      </View>
    </Card>
  );
}
