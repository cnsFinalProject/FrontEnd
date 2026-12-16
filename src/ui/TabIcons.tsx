// 하단 탭 v2 아이콘 4개(홈, 도우미, 캘린더, 내 정보), 주인 진성민(src/ui), 12.16 탁유진이 만듦. 1397:629, 12.10 F1f 1649:347~358
// assets/icons/tab-v2-*.svg 와 같은 선이다. 그 파일은 안에 <svg x y> 를 겹쳐 둔 모양이라 react-native-svg 가
// 겹친 svg 의 x, y 를 읽지 못해 캘린더와 내 정보가 어긋나 그려진다. 그래서 같은 path 를 G translate 로 옮겨 그린다.
// 선 색은 받는다(비선택 tabIcon #59664D, 선택 action #4E5738). 선 1.74. 도우미 별은 노랑 면.
// 읽기 도구에서는 숨긴다(탭 이름은 감싼 칸이 읽는다).

import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { colors } from './theme';

export type TabIconName = 'home' | 'helper' | 'calendar' | 'me';

type Props = { name: TabIconName; size: number; color: string };

const LINE = { fill: 'none', strokeWidth: 1.74167, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export function TabIcon({ name, size, color }: Props) {
  return (
    <View aria-hidden>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {name === 'home' ? (
          <G transform="translate(2.5 3.41)">
            <Path
              {...LINE}
              stroke={color}
              d="M0.871094 7.28755L9.12109 0.87085L17.3711 7.28755M2.7044 6.92085V15.3541H6.8294V10.7708H11.4128V15.3541H15.5378V6.92085"
            />
          </G>
        ) : null}
        {name === 'helper' ? (
          <>
            <G transform="translate(1.5 3.2)">
              <Path
                d="M9.2706 0.87085C10.1706 6.37085 11.5706 7.87085 17.6706 9.67085C11.5706 11.4708 10.1706 12.9708 9.2706 18.4708C8.3706 12.9708 6.97061 11.4708 0.870605 9.67085C6.97061 7.87085 8.3706 6.37085 9.2706 0.87085Z"
                fill={colors.accentYellow}
                stroke={color}
                strokeWidth={1.74167}
                strokeLinejoin="round"
              />
            </G>
            <G transform="translate(16.2 1.2)">
              <Path d="M2.9998 0.800049V5.20005M0.799805 3.00005H5.1998" fill="none" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
            </G>
          </>
        ) : null}
        {name === 'calendar' ? (
          <>
            <G transform="translate(3.5 4.92)">
              <Path
                {...LINE}
                stroke={color}
                d="M3.62061 0.87085H12.7866C14.3056 0.87085 15.5366 2.10205 15.5366 3.62085V11.8708C15.5366 13.3896 14.3056 14.6208 12.7866 14.6208H3.62061C2.10161 14.6208 0.870605 13.3896 0.870605 11.8708V3.62085C0.870605 2.10205 2.10161 0.87085 3.62061 0.87085Z"
              />
            </G>
            <G transform="translate(3.5 3.28)">
              <Path {...LINE} stroke={color} d="M4.4456 0.87085V4.53755M11.7796 0.87085V4.53755M0.870605 7.01255H15.3546" />
            </G>
            <G transform="translate(7.45 13.02)">
              <Path {...LINE} stroke={color} strokeWidth={2.2} d="M1.1001 1.09998H2.01608M6.50809 1.09998H7.42509" />
            </G>
          </>
        ) : null}
        {name === 'me' ? (
          <>
            <G transform="translate(7.5 3.21)">
              <Path
                {...LINE}
                stroke={color}
                d="M7.56262 4.21665C7.56262 6.06455 6.06461 7.56255 4.21661 7.56255C2.36861 7.56255 0.870605 6.06455 0.870605 4.21665C0.870605 2.36885 2.36861 0.87085 4.21661 0.87085C6.06461 0.87085 7.56262 2.36885 7.56262 4.21665Z"
              />
            </G>
            <G transform="translate(4 11.5)">
              <Path
                {...LINE}
                stroke={color}
                d="M0.870605 7.92915C0.870605 6.05715 1.61462 4.26185 2.93762 2.93815C4.26162 1.61445 6.05662 0.87085 7.92862 0.87085C9.80062 0.87085 11.5966 1.61445 12.9196 2.93815C14.2436 4.26185 14.9876 6.05715 14.9876 7.92915"
              />
            </G>
          </>
        ) : null}
      </Svg>
    </View>
  );
}
