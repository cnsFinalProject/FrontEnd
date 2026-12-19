// 연결(F2) 화면의 작은 그림: 바꾸기 화살표, 연필, 종, 은행, 집, 종이비행기, 휴대폰, 지우기 X, 편지 봉투, 펼침 화살표, 주인 진성민
// 피그마 F2a 12.10 아이콘과 같은 선 그림. 색은 토큰으로 받는다. 읽기 도구에서는 숨긴다(src/ui/Marks.tsx 와 같은 방식).

import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

type Props = { size: number; color: string };

function Icon({ size, color, d }: Props & { d: readonly string[] }) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {d.map((path) => (
          <Path key={path} d={path} fill="none" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </Svg>
    </View>
  );
}

/** 「비대면 계약으로 바꾸기」 ⇄ (F2a s2) */
export function SwapIcon(props: Props) {
  return <Icon {...props} d={['M5 9h13l-3.5-3.5', 'M19 15H6l3.5 3.5']} />;
}

/** 조건을 써요 연필 (F2a s5) */
export function PencilIcon(props: Props) {
  return <Icon {...props} d={['M5 19l1-4.5L15.5 5a2.1 2.1 0 0 1 3 3L9 17.5z', 'M13.5 7l3 3']} />;
}

/** 도착 띠 종 (F2a s5 구역 5) */
export function BellIcon(props: Props) {
  return <Icon {...props} d={['M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z', 'M10 20.5a2 2 0 0 0 4 0']} />;
}

/** 내 주계좌 은행 (F2a s4) */
export function BankIcon(props: Props) {
  return <Icon {...props} d={['M4 9.5L12 5l8 4.5', 'M6 10v7M10 10v7M14 10v7M18 10v7', 'M4 19.5h16']} />;
}

/** 「홈에서 기다리기」 집 (F2a s5) */
export function HomeIcon(props: Props) {
  return <Icon {...props} d={['M4.5 11L12 4.5l7.5 6.5', 'M6.5 9.5V19.5h4v-5h3v5h4V9.5']} />;
}

/** 초대 보냄 종이비행기 (F2b s2) */
export function SendIcon(props: Props) {
  return <Icon {...props} d={['M20.5 3.5L3.5 10.5l6.5 3.5 3.5 6.5z', 'M20.5 3.5L10 14']} />;
}

/** 찾은 사람 휴대폰 (F2b s1) */
export function PhoneIcon(props: Props) {
  return <Icon {...props} d={['M8 3.5h8a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19V5A1.5 1.5 0 0 1 8 3.5z', 'M11 17.5h2']} />;
}

/** 아이디 지우기 X (F2b s1) */
export function ClearIcon(props: Props) {
  return <Icon {...props} d={['M7 7l10 10', 'M17 7L7 17']} />;
}

/** 받은 초대 편지 봉투 (F2c s1) */
export function MailIcon(props: Props) {
  return <Icon {...props} d={['M5 6h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 6z', 'M4 7.5l8 6 8-6']} />;
}

/** 「아이디로 로그인」 펼침 화살표 (F2c s1b) */
export function DownIcon(props: Props) {
  return <Icon {...props} d={['M6 9.5l6 6 6-6']} />;
}
