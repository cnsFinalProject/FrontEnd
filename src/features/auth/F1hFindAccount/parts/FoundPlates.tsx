// F1h s2 아이디 확인, s3 비밀번호 판, 주인 탁유진
// 피그마 12.10 F1h 1649:543.
// s2: 「가입한 아이디를 찾았어요」 + 결과 카드(이름 원 48, 이름, 「아이디」 doy**** Do Hyeon 46, 「가입한 날」) + 「아이디는 일부를 가려서 보여 드려요」.
// s3: 「비밀번호도 새로 설정할까요?」 + 타일(아이디 doy****, 본인인증 「방금 마쳤어요」). 막대 밖 구역이라 「n / N」이 없다.

import { Text, View } from 'react-native';

import { initialOf } from '@/ui/Avatar';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './FoundPlates.styles';
import { PassChip } from './PassChip';

type Found = { name: string; maskedLoginId: string; joinedText: string };

export function FoundPlate({ name, maskedLoginId, joinedText }: Found) {
  return (
    <StepCard header={{ index: 2, total: 2, title: '아이디 확인' }} title="가입한 아이디를 찾았어요">
      <View style={styles.resultCard}>
        <View style={styles.person}>
          <View style={styles.avatar} aria-hidden>
            <Text style={styles.initial}>{initialOf(name)}</Text>
          </View>
          <Text style={styles.name}>{name}</Text>
        </View>
        <View accessible accessibilityLabel={`아이디 ${maskedLoginId}, 일부를 가렸어요`}>
          <Text style={styles.smallLabel}>아이디</Text>
          <Text style={styles.loginId}>{maskedLoginId}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.line}>
          <Text style={styles.lineKey}>가입한 날</Text>
          <Text style={styles.lineValue}>{joinedText}</Text>
        </View>
      </View>
      <Text style={[styles.note, keepAll]} {...hangulWord}>
        아이디는 일부를 가려서 보여 드려요
      </Text>
    </StepCard>
  );
}

export function ResetOfferPlate({ maskedLoginId }: { maskedLoginId: string }) {
  return (
    <StepCard header={{ index: 3, title: '비밀번호' }} title="비밀번호도 새로 설정할까요?">
      <View style={styles.tile}>
        <View style={styles.line}>
          <Text style={styles.lineKey}>아이디</Text>
          <Text style={styles.lineStrong}>{maskedLoginId}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.line}>
          <Text style={styles.lineKey}>본인인증</Text>
          <PassChip text="방금 마쳤어요" />
        </View>
      </View>
    </StepCard>
  );
}
