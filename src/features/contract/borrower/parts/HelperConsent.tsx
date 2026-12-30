// 도우미 켜기 동의(F5c s2 12.19 2243:1668, F5d b1 12.22 2444:1670): 판 제목 + 「AI 도우미」, 할 일 타일 셋, 동의 줄, 안내 두 줄. 주인 탁유진
// 기본 글은 F5c. F5d 는 상대가 정해지지 않아 다른 글만 copy 로 받고 번호 배지를 뺀다(numbered).
// 동의 줄을 켜야 「도우미 켜기」를 누를 수 있다(버튼은 화면 아래 고정 영역, F5cBorrowerDetail). 「자세히 ›」는 갈 곳이 정해지지 않아 그리지 않는다.
// 동의 문구를 바꾸면 서버에 남는 동의 버전(domain/helper ASSISTANT_CONSENT_VERSION)도 v2, v3 으로 올린다.

import { Pressable, Text, View } from 'react-native';

import { CheckMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { styles } from './HelperParts.styles';

/** 화면마다 다른 글 */
export type HelperConsentCopy = {
  makeTitle: string;
  send: string;
  hidden: string;
  /** 동의 줄 둘째 줄. 없으면 그리지 않는다 */
  consentNote?: string;
};

type Props = {
  /** 상대 부름말(F5c). copy 를 주면 쓰지 않는다 */
  peer?: string;
  agreed: boolean;
  onToggle: () => void;
  copy?: HelperConsentCopy;
  /** 판 번호 배지 2 (F5c). 기본 true */
  numbered?: boolean;
};

const peerCopy = (peer: string): HelperConsentCopy => ({
  makeTitle: '모자라면 변경 요청안 추천',
  send: `도우미는 ${peer}께 아무것도 보내지 않아요.\n${peer}이 수락해야 바뀌어요`,
  hidden: `${peer}에게는 켰는지 보이지 않아요`,
});

export function HelperConsent({ peer = '상대방', agreed, onToggle, copy = peerCopy(peer), numbered = true }: Props) {
  const tiles = [
    { title: '잔액 미리 보기', text: '갚는 날 전에 모자랄지 미리 봐요' },
    { title: copy.makeTitle, text: '돈 들어오는 날에 맞춰 회차 나누기나\n날짜 미루기 안을 만들어 드려요' },
    { title: '보내기는 내가', text: copy.send },
  ];
  return (
    <StepCard header={{ index: numbered ? 2 : undefined, title: '도우미 켜기 동의' }}>
      <SectionTitle text={'갚는 날이 빠듯하면\n미리 챙겨 드릴까요?'} />
      {tiles.map((tile) => (
        <View key={tile.title} style={styles.tile} accessible accessibilityLabel={`${tile.title}, ${tile.text}`}>
          <Text style={styles.tileTitle}>{tile.title}</Text>
          <Text style={styles.tileText}>{tile.text}</Text>
        </View>
      ))}
      <Pressable
        onPress={onToggle}
        style={styles.consent}
        accessibilityRole="checkbox"
        aria-checked={agreed}
        accessibilityState={{ checked: agreed }}
        accessibilityLabel={copy.consentNote ? `거래내역 읽기에 동의해요, ${copy.consentNote}` : '거래내역 읽기에 동의해요'}
      >
        <View style={[styles.check, agreed && styles.checkOn]}>{agreed ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}</View>
        <View style={styles.consentTexts}>
          <Text style={styles.consentText}>거래내역 읽기에 동의해요</Text>
          {copy.consentNote ? <Text style={styles.noteText}>{copy.consentNote}</Text> : null}
        </View>
      </Pressable>
      <View style={styles.notes}>
        <Text style={styles.noteText}>{copy.hidden}</Text>
        <Text style={styles.noteText}>끄면 도우미가 기억한 답도 함께 지워요</Text>
      </View>
    </StepCard>
  );
}

/** 노란 표시 「AI 도우미」(12.22 F5d 2444:166) */
export function HelperMark() {
  return (
    <View style={styles.mark}>
      <Text style={styles.markText}>AI 도우미</Text>
    </View>
  );
}

/** 판 안 큰 제목 Jua 22 + 「AI 도우미」 표시(2243:1673, 2243:2215, F5d 2444:240) */
export function SectionTitle({ text }: { text: string }) {
  return (
    <View style={styles.titleRow}>
      <Text style={styles.title} accessibilityRole="header">
        {text}
      </Text>
      <View style={styles.titleMark}>
        <HelperMark />
      </View>
    </View>
  );
}
