// 알림을 처음 읽는 동안과 못 읽었을 때(a1)의 빈 틀(피그마 F9a 2353:563), 주인 탁유진(16번)

import { View } from 'react-native';

import { StepCard } from '@/ui/StepCard';

import { styles as page } from '../F9Inbox.styles';
import { HeadOtter } from './HeadOtter';
import { styles } from './InboxSkeleton.styles';

export function InboxSkeleton({ loading }: { loading: boolean }) {
  return (
    <View accessible accessibilityLabel={loading ? '불러오는 중이에요' : undefined}>
      <View style={page.head}>
        <View style={[page.bubble, styles.bubble]}>
          <View style={styles.lead} />
          <View style={styles.line} />
          <View style={[styles.line, styles.lineLong]} />
        </View>
        <HeadOtter glasses />
      </View>
      <View style={page.plate}>
        <StepCard header={{ title: '내 알림' }}>
          <View style={styles.title} />
          <View style={styles.list} />
        </StepCard>
      </View>
    </View>
  );
}
