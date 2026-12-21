// F5c s2 도우미 켜기 동의(12.19 2243:1668): 판 제목 + 「AI 추천」, 할 일 타일 셋, 동의 줄, 안내 두 줄. 주인 탁유진
// 동의 줄을 켜야 「도우미 켜기」를 누를 수 있다(버튼은 화면 아래 고정 영역, F5cBorrowerDetail). 「자세히 ›」는 갈 곳이 정해지지 않아 그리지 않는다.

import { Pressable, Text, View } from 'react-native';

import { CheckMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { colors, size } from '@/ui/theme';

import { styles } from './HelperParts.styles';

type Props = { peer: string; agreed: boolean; onToggle: () => void };

export function HelperConsent({ peer, agreed, onToggle }: Props) {
  const tiles = [
    { title: '잔액 미리 보기', text: '갚는 날 전에 모자랄지 미리 봐요' },
    { title: '모자라면 변경 요청안 추천', text: '돈 들어오는 날에 맞춰 회차 나누기나\n날짜 미루기 안을 만들어 드려요' },
    { title: '보내기는 내가', text: `도우미는 ${peer}께 아무것도 보내지 않아요.\n${peer}이 수락해야 바뀌어요` },
  ];
  return (
    <StepCard header={{ index: 2, title: '도우미 켜기 동의' }}>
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
        accessibilityLabel="거래내역 읽기에 동의해요"
      >
        <View style={[styles.check, agreed && styles.checkOn]}>{agreed ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}</View>
        <Text style={styles.consentText}>거래내역 읽기에 동의해요</Text>
      </Pressable>
      <View style={styles.notes}>
        <Text style={styles.noteText}>{`${peer}에게는 켰는지 보이지 않아요`}</Text>
        <Text style={styles.noteText}>끄면 도우미가 기억한 답도 함께 지워요</Text>
      </View>
    </StepCard>
  );
}

/** 판 안 큰 제목 Jua 22 + 「AI 추천」 표시(2243:1673, 2243:2215) */
export function SectionTitle({ text }: { text: string }) {
  return (
    <View style={styles.titleRow}>
      <Text style={styles.title} accessibilityRole="header">
        {text}
      </Text>
      <View style={styles.mark}>
        <Text style={styles.markText}>AI 추천</Text>
      </View>
    </View>
  );
}
