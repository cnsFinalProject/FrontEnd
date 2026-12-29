// 7k 묶음 조정 진행 상황(12.16 1258:43809): s1 모두 기다림 → s2 일부 수락 → s3 모두 수락하고 내 서명만 남음. 빌린 사람, 주인 탁유진(17번)
// 답 상태와 기한은 묶음(API-CTR-37), 회차와 말은 약속 상세의 열린 요청에서 그린다. 못 읽은 약속은 요청안으로 채우지 않고 불러오는 중으로 둔다.
// 모두 수락했어도 상대 서명이 남았으면(명세 INVALID_STATE, 옛 이름 SIGN_ORDER, 수락한 사람이 먼저 서명) 받는 사람별 상태 그대로 두고 말풍선만 「서명을 기다려요」. 나까지 모두 서명해 바뀌는 중이면 「새 일정으로 바꾸고 있어요」.
// 서명은 여기서 하지 않고 /change-batch/[batchId]/sign(BatchSign, 27번)에서 한다. 한 장만 서명하고 끊겼으면 서명한 수와 남은 장 수를 그대로 보인다.
// 확정 전이면 언제든 묶음 전체를 취소할 수 있다(API-CTR-35).

import { Text, View } from 'react-native';

import { useMe } from '@/api/user';
import { sentItem } from '@/domain/helper';
import { answerCard, batchBubble, newPaper, signCopy, swapViews, waitNote } from '@/domain/helperBundle';
import type { ChangeBatch, ChangeBatchItem } from '@/types';
import { PencilIcon } from '@/features/connect/shared/parts/ConnectIcons';
import { FitText } from '@/features/contract/shared/parts/FitText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { CountdownRow } from '@/ui/CountdownRow';
import { CheckMark } from '@/ui/Marks';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors } from '@/ui/theme';

import type { HelperActions } from '../F5dHelper/hooks/useHelperActions';
import type { HelperData } from '../F5dHelper/hooks/useHelperData';
import { BundleHead, BundlePage } from '../parts/BundlePage';
import { AnswerChip, BundleButtons, BundleNote, PersonTag, SwapList } from '../../shared/parts/BundleParts';
import { styles as shared } from '../../shared/parts/BundleParts.styles';
import { useBatchNews } from './hooks/useBatchNews';
import { styles } from './R7kBundleProgress.styles';

type Props = {
  data: HelperData;
  /** 열린 묶음 */
  batch: ChangeBatch;
  busy: HelperActions['busy'];
  onHome: () => void;
  onCancel: () => void;
  /** 「원문 보고 두 장 서명하기」 */
  onSign: () => void;
  onBack: () => void;
};

export function R7kBundleProgress({ data, batch, busy, onHome, onCancel, onSign, onBack }: Props) {
  useBatchNews(batch, data.batchFresh);
  const { items } = batch;
  const { myTurn } = data;
  const count = items.length;
  const bubble = batchBubble(items, data.signStage);
  const locked = busy !== null;
  const cancel = <Button kind="text" danger label="요청 취소하기" onPress={onCancel} disabled={locked} />;

  if (!myTurn) {
    return (
      <BundlePage onBack={onBack}>
        <BundleHead otter="peek" lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} />
        <View style={shared.plate}>
          {items.map((item) => (
            <AnswerPart key={item.contractId} item={item} data={data} />
          ))}
        </View>
        <BundleNote text={waitNote(count)} />
        <BundleButtons>
          <Button label="홈으로" onPress={onHome} />
          {cancel}
        </BundleButtons>
      </BundlePage>
    );
  }

  const signed = items.filter((item) => data.signedByMe(item.contractId)).length;
  const copy = signCopy(count, count - signed);
  return (
    <BundlePage onBack={onBack}>
      <BundleHead otter="paper" lead={{ kind: 'note', text: bubble.lead }} title={bubble.title} />
      <View style={shared.plate}>
        <Card>
          <CountdownRow deadline={batch.signDueAt} note={copy.dueNote} now={data.now} />
        </Card>
      </View>
      <View style={styles.papers}>
        <Text style={styles.papersTitle} accessibilityRole="header">{`새 차용증 ${count}장`}</Text>
        {/* 인증 한 번에 이어서 서명하지만, 중간에 끊기면 일부만 서명돼 있다 */}
        <Text style={styles.progress} accessibilityLabel={`${count}장 중 ${signed}장 서명`}>
          <Text style={styles.progressDone}>{signed}</Text>
          {` / ${count}장 서명`}
        </Text>
      </View>
      <View style={shared.plate}>
        {items.map((item) => (
          <PaperPart key={item.contractId} item={item} data={data} />
        ))}
      </View>
      <BundleNote text={copy.notes} />
      <BundleButtons>
        <Button
          label={copy.button}
          onPress={onSign}
          busy={busy === 'sign'}
          faded={locked && busy !== 'sign'}
          renderLabel={(style) => (
            <FitText style={style} boxStyle={styles.buttonLabel}>
              {copy.button}
            </FitText>
          )}
        />
        <Button kind="text" label="나중에 하기" onPress={onHome} />
        {cancel}
      </BundleButtons>
    </BundlePage>
  );
}

type PartProps = { item: ChangeBatchItem; data: HelperData };

/** 받는 사람 한 분: 답 상태, 바꿀 회차, 보낸 말 */
function AnswerPart({ item, data }: PartProps) {
  const card = answerCard(item, data.now);
  const sent = sentItem(data.changeOf(item.contractId));
  const message = sent?.message.trim();
  return (
    <Card>
      <View style={styles.card}>
        <View style={styles.head}>
          <PersonTag name={card.name} />
          <View style={styles.answer}>
            <AnswerChip {...card.pill} />
            {card.left ? <Text style={styles.left}>{card.left}</Text> : null}
          </View>
        </View>
        <SwapList views={sent && swapViews(sent)} />
        {message ? (
          <View style={styles.message} accessible accessibilityLabel={`보낸 말, ${message}`}>
            <Text style={styles.messageLabel}>보낸 말</Text>
            <Text style={styles.messageText} numberOfLines={1}>
              {message.replace(/\s+/g, ' ')}
            </Text>
          </View>
        ) : null}
      </View>
    </Card>
  );
}

/** 새 차용증 한 장: 번호, 바꿀 회차, 서명 두 칸 */
function PaperPart({ item, data }: PartProps) {
  const me = useMe().data?.name;
  const change = data.changeOf(item.contractId);
  const sent = sentItem(change);
  const paper = newPaper(data.documentsOf(item.contractId), change?.changeId);
  return (
    <Card>
      <View style={styles.card}>
        <View style={styles.head}>
          <PersonTag name={item.lenderName} />
        </View>
        {paper ? (
          <View>
            <FitText style={styles.paperNo} minFontSize={11} wrapAfter="-">{`새 차용증 ${paper.docNo}`}</FitText>
            {paper.replaces ? (
              <Text style={[styles.replaces, keepAll]} {...hangulWord}>
                {paper.replaces}
              </Text>
            ) : null}
          </View>
        ) : null}
        <SwapList views={sent && swapViews(sent)} />
        <View style={styles.signs}>
          <View style={[styles.sign, styles.signDone]} accessible accessibilityLabel={`${item.lenderName} 서명함`}>
            <CheckMark size={16} color={colors.answerOkText} />
            <View style={styles.signTexts}>
              <Text style={[styles.signText, styles.signDoneText]}>{item.lenderName}</Text>
              <Text style={[styles.signText, styles.signDoneText]}>서명</Text>
            </View>
          </View>
          {data.signedByMe(item.contractId) ? (
            <View style={[styles.sign, styles.signDone]} accessible accessibilityLabel="내가 서명함">
              <CheckMark size={16} color={colors.answerOkText} />
              <View style={styles.signTexts}>
                {me ? <Text style={[styles.signText, styles.signDoneText]}>{me}</Text> : null}
                <Text style={[styles.signText, styles.signDoneText]}>서명</Text>
              </View>
            </View>
          ) : (
            <View style={[styles.sign, styles.signMine]} accessible accessibilityLabel="내가 서명할 차례">
              <PencilIcon size={16} color={colors.ink} />
              <View style={styles.signTexts}>
                {me ? <Text style={styles.signText}>{me}</Text> : null}
                <Text style={styles.signText}>내 차례</Text>
              </View>
            </View>
          )}
        </View>
      </View>
    </Card>
  );
}
