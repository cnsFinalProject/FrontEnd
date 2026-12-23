// F10a 내 정보, 피그마 1208 프론트 12.10 판 1649:29(화면 1649:34), 주인 탁유진
// 머리 「내 정보」 → 수달(프로필 배지) + 말풍선 「도윤님, 안녕하세요」 → 프로필 카드(이름, 아이디, 주계좌)
// → 판 「돈과 알림」(계좌 변경, 상환 알림 스위치) → 판 「로그인과 계정」(카카오 연결, 비밀번호 바꾸기, PIN 바꾸기)
// → 판 「지난 기록」(끝난 약속 보기 n건) → 「로그아웃」, 「회원 탈퇴」 → 하단 탭.
// 데이터: 내 정보(API-USR-19), 상환 알림(API-NTF-05, 06), 끝난 약속 건수(API-CTR-01 CLOSED 의 totalCount).
// 끝난 약속 건수는 화면이 보일 때마다 새로 읽는다(탭은 닫히지 않아 옛 건수가 남음, useRereadClosedLists, PR #83 리뷰).
// 정한 것(12.17 사용자): 상환 알림은 줄 안 스위치(F10h 화면은 자리만), 로그아웃은 확인 창 a1 을 먼저 띄운다(피그마에 없는 창).
// 피그마 미정 메모 「계좌 변경」과 「계좌 관리」 중 메뉴 이름은 시안 글 「계좌 변경」 그대로 둔다.

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useLogout } from '@/api/auth';
import { isApiError } from '@/api/client';
import { useContracts } from '@/api/contract';
import { useAlertSettings, useUpdateAlertSettings } from '@/api/notice';
import { useMe } from '@/api/user';
import { closedCountText, kakaoStateText } from '@/domain/me';
import { callName } from '@/domain/people';
import { useNavigateOnce } from '@/lib/useNavigateOnce';
import { Button } from '@/ui/Button';
import { Otter } from '@/ui/Otter';
import { useTabBarSpace } from '@/ui/TabBar';
import { colors, size, spacing } from '@/ui/theme';
import { toast } from '@/ui/toast';
import { Toggle } from '@/ui/Toggle';

import { useRereadClosedLists } from '../done/shared/hooks/useRereadClosedLists';
import { A1Logout } from './F10aMe.dialogs';
import { styles } from './F10aMe.styles';
import { AccountIcon, AlertIcon, KakaoIcon, LockIcon, PinIcon, RecordIcon } from './parts/MeIcons';
import { MenuRow } from './parts/MenuRow';
import { MePlate } from './parts/MePlate';
import { ProfileCard } from './parts/ProfileCard';

export function F10aMe() {
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const go = useNavigateOnce();
  const me = useMe();
  const closed = useContracts('CLOSED');
  useRereadClosedLists();
  const alert = useAlertSettings();
  const saveAlert = useUpdateAlertSettings();
  const alertFailed = alert.isError && !alert.data;
  const [logoutOpen, setLogoutOpen] = useState(false);
  const logout = useLogout({ onLoggedOut: () => router.replace('/(auth)/login') });

  // 저장하는 동안은 누른 값, 아니면 서버 값. 설정을 못 읽었으면 스위치를 잠근다(기본값 켜짐으로 보인다)
  const alertOn = saveAlert.isPending ? (saveAlert.variables?.repaymentAlertEnabled ?? true) : (alert.data?.repaymentAlertEnabled ?? true);
  const changeAlert = (next: boolean) =>
    saveAlert.mutate(
      { repaymentAlertEnabled: next },
      { onError: () => toast('상환 알림을 바꾸지 못했어요', { sub: '잠시 뒤 다시 눌러 주세요' }) },
    );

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
          {/* 설정을 못 읽으면 모르는 값을 켜짐으로 보이지 않고, 줄을 누르면 다시 읽는다(글은 새로 지음) */}
          <MenuRow
            title="상환 알림"
            icon={<AlertIcon color={colors.action} />}
            value={alertFailed ? '불러오지 못했어요' : undefined}
            onPress={alertFailed ? () => void alert.refetch() : undefined}
            control={
              alertFailed ? undefined : (
                <Toggle
                  value={alertOn}
                  onValueChange={changeAlert}
                  accessibilityLabel="상환 알림"
                  disabled={!alert.data || saveAlert.isPending}
                />
              )
            }
          />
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
