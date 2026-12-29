// 서명 저장 전에 본인 확인, 7m s4c(12.16 1971:937): 끝까지 읽은 원문과 포트원 본인인증. 손서명 줄은 없다(F297). 묶음 서명(BatchSign)도 쓴다. 주인 탁유진(18번, 27번)

import { Text, View } from 'react-native';

import { DocumentIcon, IdCardIcon } from '@/features/sign/shared/parts/SignIcons';
import { PORTONE_TEST_CHANNEL } from '@/lib/portoneWindow';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Row } from '@/ui/Row';
import { keepAll } from '@/ui/textWrap';

import { BundleButtons } from './BundleParts';
import { styles } from './PaperSign.styles';

type Props = { /** 원문 줄 제목. 여러 장이면 「새 차용증 원문 두 장」 */ title?: string; busy: boolean; disabled: boolean; onVerify: () => void; onBack: () => void };

export function PaperVerify({ title = '새 차용증 원문', busy, disabled, onVerify, onBack }: Props) {
  return (
    <>
      <Text style={[styles.verifyHeading, keepAll]} accessibilityRole="header">
        서명 저장 전에 본인 확인해요
      </Text>
      <View style={[styles.signPlate, styles.tilePlate]}>
        <Card>
          <Row icon={<DocumentIcon />} title={title} sub="끝까지 읽었어요" right="check" />
        </Card>
        <View style={styles.current}>
          <View style={styles.currentInside}>
            <Row icon={<IdCardIcon />} title="포트원 본인인증" sub="안 되면 서명은 저장되지 않아요" />
          </View>
        </View>
        {/* 테스트 채널로 인증하는 동안은 실제 인증이 아님을 보인다(처음 차용증 VerifyPlate 와 같음) */}
        {PORTONE_TEST_CHANNEL ? <Text style={[styles.testNote, keepAll]}>테스트 인증, 실제 본인인증이 아니에요</Text> : null}
      </View>
      <BundleButtons>
        <Button label="본인 확인하기" onPress={onVerify} disabled={disabled} busy={busy} />
        <View style={styles.under}>
          <Button label="원문으로 돌아가기" kind="text" onPress={onBack} disabled={busy} />
        </View>
      </BundleButtons>
    </>
  );
}
