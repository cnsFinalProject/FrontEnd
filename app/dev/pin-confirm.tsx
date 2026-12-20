// F1i PIN 확인 시험(개발용), 주인 탁유진
// 개발 모드(__DEV__)에서만 열린다. 배포 빌드에서 이 주소로 들어오면 홈으로 보낸다(부품 갤러리 app/dev/ui.tsx 와 같은 조건).
// 시험 화면 코드는 __DEV__ 일 때만 불러와서 배포 번들에는 들어가지 않는다.
// 웹에서 http://localhost:8081/dev/pin-confirm

import { Redirect } from 'expo-router';

/* eslint-disable @typescript-eslint/no-require-imports -- 개발 모드에서만 불러오려고 import 대신 require */
const Trial: (() => React.JSX.Element) | null = __DEV__ ? require('@/dev/PinConfirmTrial').PinConfirmTrial : null;
/* eslint-enable @typescript-eslint/no-require-imports */

export default function PinConfirmTrialScreen() {
  if (!Trial) return <Redirect href="/(tabs)/home" />;
  return <Trial />;
}
