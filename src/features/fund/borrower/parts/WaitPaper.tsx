// F4i s3 차용증(송금 전, 보기만), 피그마 「1208 프론트」 F4i 1258:5285 s3, 주인 진성민(4.4.7). 기능 F-CTR-19, F-CTR-21
// 문서번호, 금액, 서명 시각은 약속 상세(API-CTR-02)의 서버 값이다. 내려받기는 송금이 끝난 뒤 F4n, F4j 에서 열린다.
// 주소가 따로 없어 안드로이드 뒤로는 s1 로 돌리고, 주소를 통째로 닫는 iOS 밀어서 뒤로는 끈다.

import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, Text, View } from 'react-native';

import { useMyName } from '@/api/sign';
import { signedAtOf, signedAtText } from '@/domain/signRecord';
import type { Contract, PartyRole } from '@/types';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Page } from '@/ui/Page';
import { Row } from '@/ui/Row';
import { StepCard } from '@/ui/StepCard';

import { DocumentIcon, PencilIcon } from '../../../sign/shared/parts/SignIcons';
import { repaySplit } from '../../shared/hooks/repaySplit';
import { FundProgress, RECEIVE_TITLE } from '../../shared/parts/FundTiles';
import { styles } from '../F4iWaitMoney.styles';

type Props = { detail: Contract; money: string; peerCall: string; onDocument: () => void; onBack: () => void };

export function WaitPaper({ detail, money, peerCall, onDocument, onBack }: Props) {
  const myName = useMyName(detail.myRole);
  const back = useRef(onBack);
  useEffect(() => {
    back.current = onBack;
  });
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        back.current();
        return true;
      });
      return () => sub.remove();
    }, []),
  );
  const split = repaySplit((detail.latestOffer?.terms.installments ?? []).map((item) => item.amount));
  const signature = (role: PartyRole, name: string) => {
    const at = signedAtOf(detail.document?.signatures, role);
    return (
      <Card>
        <Row icon={<PencilIcon />} title={`${name} 서명`} sub={at ? signedAtText(at) : undefined} right="check" />
      </Card>
    );
  };
  return (
    <>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <Page title={RECEIVE_TITLE} progress={<FundProgress />} onBack={onBack}>
        <Text style={styles.heading} accessibilityRole="header">
          차용증
        </Text>
        <View style={styles.plate}>
          <StepCard>
            <Card>
              <Row icon={<DocumentIcon />} title={detail.contractNo ?? '차용증'} sub={split ? `${money}, ${split} 갚기` : money} />
            </Card>
            {signature('LENDER', detail.peer?.name ?? '상대')}
            {signature('BORROWER', myName)}
          </StepCard>
        </View>
        <View style={styles.actions}>
          <Button label="원문 보기" onPress={onDocument} />
          <Button label="내려받기" onPress={() => undefined} disabled />
          <Text style={styles.why}>{`${peerCall} 송금이 끝나면 열려요`}</Text>
        </View>
      </Page>
    </>
  );
}
