// 상환 알림 켜고 끄기(API-NTF-05, 06). F10a 줄과 F10h 가 같은 값과 같은 잠금을 본다, 주인 탁유진
// 저장하는 동안은 누른 값을 보이고 두 화면의 스위치를 모두 잠근다. 저장 중에 다른 화면으로 옮겨도 어긋나지 않는다(api/notice.ts useSavingRepaymentAlert).
// 실패하면 앞 값으로 돌아가고 토스트. 읽는 중과 못 읽었을 때는 잠근다.

import { useAlertSettings, useSavingRepaymentAlert, useUpdateAlertSettings } from '@/api/notice';
import { toast } from '@/ui/toast';

type Options = {
  /** 저장되면 토스트 「상환 알림을 켰어요」, 「상환 알림을 껐어요」(피그마 F10h). F10a 는 스위치만 바뀐다 */
  announce?: boolean;
};

export function useRepaymentAlert({ announce = false }: Options = {}) {
  const settings = useAlertSettings();
  const saving = useSavingRepaymentAlert();
  const save = useUpdateAlertSettings({
    onSaved: announce ? (enabled) => toast(enabled ? '상환 알림을 켰어요' : '상환 알림을 껐어요') : undefined,
    onFailed: () => toast('상환 알림을 바꾸지 못했어요', { sub: '잠시 뒤 다시 눌러 주세요' }),
  });
  const locked = !settings.data || saving !== null;
  return {
    /** 저장하는 동안은 누른 값, 아니면 서버 값. 아직 못 읽었으면 켜짐으로 두고 잠근다 */
    on: saving ?? settings.data?.repaymentAlertEnabled ?? true,
    locked,
    /** 한 번도 읽지 못함(앞에 읽은 값이 있으면 그 값을 그대로 보인다) */
    failed: settings.isError && !settings.data,
    /** 읽는 중(처음, 다시 읽기) */
    loading: settings.isFetching && !settings.data,
    /** 며칠 전에 알릴지(서버 값). 아직 못 읽었으면 undefined */
    daysBefore: settings.data?.daysBefore,
    reload: () => void settings.refetch(),
    change: (next: boolean) => {
      if (!locked) save({ repaymentAlertEnabled: next });
    },
  };
}
