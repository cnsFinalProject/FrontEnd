// F10a 내 정보, 피그마 1208 프론트 12.10 판 1649:29(화면 1649:34), 주인 탁유진
// 머리 「내 정보」 → 수달(프로필 배지) + 말풍선 「도윤님, 안녕하세요」 → 프로필 카드(이름, 아이디, 주계좌)
// → 판 「돈과 알림」(계좌 변경, 상환 알림 스위치) → 판 「로그인과 계정」(카카오 연결, 비밀번호 바꾸기, PIN 바꾸기)
// → 판 「지난 기록」(끝난 약속 보기 n건) → 「로그아웃」, 「회원 탈퇴」 → 하단 탭.
// 데이터: 내 정보(API-USR-19), 상환 알림(API-NTF-05, 06), 끝난 약속 건수(API-CTR-01 CLOSED 의 totalCount).
// 끝난 약속 건수는 화면이 보일 때마다 새로 읽는다(탭은 닫히지 않아 옛 건수가 남음, useRereadClosedLists, PR #83 리뷰).
// 정한 것(12.17 사용자): 상환 알림은 줄 안 스위치(글 자리를 누르면 F10h, 12.23), 로그아웃은 확인 창 a1 을 먼저 띄운다(피그마에 없는 창).
// 피그마 미정 메모 「계좌 변경」과 「계좌 관리」 중 메뉴 이름은 시안 글 「계좌 변경」 그대로 둔다.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLogout } from '@/api/auth';
import { isApiError } from '@/api/client';
import { useContracts } from '@/api/contract';
import { useMe } from '@/api/user';
import { closedCountText, kakaoStateText } from '@/domain/me';
import { callName } from '@/domain/people';
import { returnToLogin } from '@/lib/sessionEnd';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { useTabBarSpace } from '@/ui/TabBar';
import { colors, size, spacing } from '@/ui/theme';
import { toast } from '@/ui/toast';

import { useRereadClosedLists } from '../done/shared/hooks/useRereadClosedLists';
import { A1Logout } from './F10aMe.dialogs';
import { styles } from './F10aMe.styles';
import { AlertRow } from './parts/AlertRow';
import { AccountIcon, KakaoIcon, LockIcon, PinIcon, RecordIcon } from './parts/MeIcons';
import { MenuRow } from './parts/MenuRow';
import { MePlate } from './parts/MePlate';
import { ProfileCard } from './parts/ProfileCard';

export function F10aMe() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const go = useNavigateOnce();
  const me = useMe();
  const closed = useContracts('CLOSED');
  useRereadClosedLists('list');
  const [logoutOpen, setLogoutOpen] = useState(false);
  const logout = useLogout({ onLoggedOut: () => returnToLogin() });

  const confirmLogout = () =>
    logout.mutate(undefined, {
      onError: (error) => {
        setLogoutOpen(false);
        toast(isApiError(error) ? error.message : '로그아웃하지 못했어요');
      },
    });

  const name = me.data?.name;
  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: tabSpace + spacing.gutter }}
    >
      <Text style={styles.title} accessibilityRole="header">
        내 정보
      </Text>
      <View style={styles.hero}>
        <Otter pose="profile" place="center" width={size.otterProfile} />
        <View style={styles.bubble}>
          <Text style={styles.bubbleText}>{name ? `${callName(name)}님,\n안녕하세요` : '안녕하세요'}</Text>
        </View>
      </View>
      <ProfileCard me={me.data} loading={me.isPending} onRetry={() => void me.refetch()} />

      <View style={styles.plates}>
        <MePlate title="돈과 알림">
          <MenuRow
            title="계좌 변경"
            icon={<AccountIcon color={colors.action} />}
            onPress={() => go(() => router.push('/(tabs)/me/account'))}
          />
          <AlertRow onOpen={() => go(() => router.push('/(tabs)/me/notifications'))} />
        </MePlate>
        <MePlate title="로그인과 계정">
          <MenuRow
            title="카카오 연결"
            icon={<KakaoIcon color={colors.action} />}
            value={me.data ? kakaoStateText(me.data.kakaoLinked) : undefined}
            onPress={() => go(() => router.push('/(tabs)/me/kakao'))}
          />
          <MenuRow
            title="비밀번호 바꾸기"
            icon={<LockIcon color={colors.action} />}
            onPress={() => go(() => router.push('/(tabs)/me/password'))}
          />
          <MenuRow title="PIN 바꾸기" icon={<PinIcon color={colors.action} />} onPress={() => go(() => router.push('/(tabs)/me/pin'))} />
        </MePlate>
        <MePlate title="지난 기록">
          <MenuRow
            title="끝난 약속 보기"
            icon={<RecordIcon color={colors.action} />}
            count={closedCountText(closed.data?.totalCount)}
            onPress={() => go(() => router.push('/(tabs)/me/closed'))}
          />
        </MePlate>
      </View>

      <View style={styles.bottom}>
        <Button kind="white" danger label="로그아웃" onPress={() => setLogoutOpen(true)} />
        <Pressable
          onPress={() => go(() => router.push('/(tabs)/me/withdraw'))}
          accessibilityRole="button"
          style={({ pressed }) => [styles.withdraw, pressed && styles.pressed]}
        >
          <Text style={styles.withdrawLabel}>회원 탈퇴</Text>
        </Pressable>
      </View>

      <A1Logout visible={logoutOpen} busy={logout.isPending} onClose={() => setLogoutOpen(false)} onLogout={confirmLogout} />
    </ScrollView>
  );
}
