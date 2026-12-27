// F10a 「상환 알림」 줄: 글 자리를 누르면 F10h, 스위치는 켜고 끄기만, 주인 탁유진
// 피그마 1208 F10a 1649:75. 값과 잠금은 F10h 와 같다(hooks/useRepaymentAlert). 되면 스위치만 바뀌고, 안 되면 토스트.
// 설정을 못 읽으면 모르는 값을 켜짐으로 보이지 않고, 줄을 누르면 다시 읽는다(글은 새로 지음).

import { ALERT_READ_FAILED } from '@/domain/me';
import { colors } from '@/ui/theme';
import { Toggle } from '@/ui/Toggle';

import { useRepaymentAlert } from '../hooks/useRepaymentAlert';
import { AlertIcon } from './MeIcons';
import { MenuRow } from './MenuRow';

export function AlertRow({ onOpen }: { onOpen: () => void }) {
  const alert = useRepaymentAlert();
  const icon = <AlertIcon color={colors.action} />;
  if (alert.failed) return <MenuRow title="상환 알림" icon={icon} value={ALERT_READ_FAILED} onPress={alert.reload} />;
  return (
    <MenuRow
      title="상환 알림"
      icon={icon}
      pressLabel="상환 알림 설정 보기"
      onPress={onOpen}
      control={<Toggle value={alert.on} onValueChange={alert.change} accessibilityLabel="상환 알림" disabled={alert.locked} />}
    />
  );
}
