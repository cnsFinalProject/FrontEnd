// 7p 머리 말풍선: 수달과 「이하린 님께 보냈어요 / 답을 기다리고 있어요 / 2월 10일 20:14」. 주인 진성민(4.6.14)

import { View } from 'react-native';

import { BubbleHeader } from '@/ui/BubbleHeader';

import { styles } from './R7pLenderChange.styles';

/** 수달 폭, 왼쪽, 말풍선 위끝보다 아래로(피그마 1994:23, 1994:127) */
const OTTER = {
  phone: { otterWidth: 98, otterLeft: 15, otterTop: 10 },
  comfort: { otterWidth: 100, otterLeft: 14, otterTop: 8 },
} as const;

export function SentHead({ pose, name, lead, title, foot }: { pose: keyof typeof OTTER; name: string; /** 이름 뒤 「님께 보냈어요」 */ lead: string; title: string; foot?: string | null }) {
  return (
    <View style={styles.head}>
      <BubbleHeader otter={pose} {...OTTER[pose]} lead={{ kind: 'person', name, text: lead }} title={title} foot={foot} />
    </View>
  );
}
