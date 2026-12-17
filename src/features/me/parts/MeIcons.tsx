// 내 정보(F10a) 줄 아이콘: 계좌, 알림, 카카오, 자물쇠, PIN, 기록과 F10c 잇기 고리, 주인 탁유진
// 피그마 1208 프론트 12.10 F10a 1649:34 의 선 그림(SVG 로 내보낸 path 그대로, 선 1.8). 색은 토큰으로 받는다.
// 읽기 도구에서는 숨긴다(줄 글이 읽힌다, src/ui/Marks.tsx 와 같은 방식).

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

type Props = { color: string };

function Icon({ color, width, height, d, strokeWidth = 1.8 }: Props & { width: number; height: number; d: string; strokeWidth?: number }) {
  return (
    <View aria-hidden>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        <Path d={d} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

/** 「계좌 변경」 카드 */
export function AccountIcon(props: Props) {
  return <Icon {...props} width={22} height={16} d="M0.9 5.9H20.9M14.65 10.9H17.15M0.9 0.9H20.9V14.65H0.9V0.9Z" />;
}

/** 「상환 알림」 종 */
export function AlertIcon(props: Props) {
  return (
    <Icon
      {...props}
      width={22}
      height={19}
      d="M8.76 18.04H13.04M3.76 11.61V5.19C3.76 -0.53 18.04 -0.53 18.04 5.19V11.61L20.9 14.47H0.9L3.76 11.61Z"
    />
  );
}

/** 「카카오 연결」 말풍선 */
export function KakaoIcon(props: Props) {
  return (
    <Icon
      {...props}
      width={22}
      height={20}
      d="M10.9 0.9C4.65 0.9 0.9 4.65 0.9 9.03C0.9 11.9 2.9 14.15 5.9 15.4L5.15 19.03L9.15 16.65C9.65 16.78 10.28 16.9 10.9 16.9C17.15 16.9 20.9 13.28 20.9 9.03C20.9 4.65 17.15 0.9 10.9 0.9Z"
    />
  );
}

/** 「비밀번호 바꾸기」 자물쇠 */
export function LockIcon(props: Props) {
  return <Icon {...props} width={19} height={22} d="M5.04 8.49V5.04C5.04 -0.48 13.31 -0.48 13.31 5.04V8.49M0.9 8.49H17.45V20.9H0.9V8.49Z" />;
}

/** 「PIN 바꾸기」 # */
export function PinIcon(props: Props) {
  return <Icon {...props} width={22} height={22} d="M0.9 6.61H20.9M0.9 15.19H20.9M7.33 0.9L5.9 20.9M15.9 0.9L14.47 20.9" />;
}

/** 「끝난 약속 보기」 체크한 종이 */
export function RecordIcon(props: Props) {
  return <Icon {...props} width={17} height={22} d="M4.65 11.53L7.53 14.4L12.53 8.15M0.9 0.9H15.9V20.9H0.9V0.9Z" />;
}

/** F10c 두 계정 사이 고리(아직 안 이어짐) */
export function LinkIcon(props: Props) {
  return <Icon {...props} width={20} height={8} d="M6.9 0.9H2.9C1.57 0.9 0.9 1.57 0.9 2.9V4.9C0.9 6.23 1.57 6.9 2.9 6.9H6.9M12.9 0.9H16.9C18.23 0.9 18.9 1.57 18.9 2.9V4.9C18.9 6.23 18.23 6.9 16.9 6.9H12.9" />;
}
