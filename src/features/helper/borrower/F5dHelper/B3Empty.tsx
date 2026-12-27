// F5d b3 빌린 약속이 없음(12.22 2444:1798). 빌려준 약속만 있어도 같은 화면이다(도우미는 빌린 사람만 쓴다). 주인 탁유진

import { Text, View } from 'react-native';

import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';

import { styles } from './B3Empty.styles';
import { HelperFrame } from './parts/HelperFrame';
import { Footer, Tile } from './parts/HelperTiles';

export function B3Empty({ tabSpace, onHome }: { tabSpace: number; onHome: () => void }) {
  return (
    <HelperFrame
      bubble={{ lead: '상환 일정 도우미', title: '빌린 약속이\n없어요' }}
      pose="peek"
      tabSpace={tabSpace}
      footer={
        <Footer>
          <Button label="홈으로" onPress={onHome} />
        </Footer>
      }
    >
      <StepCard header={{ title: '내가 빌린 약속' }}>
        <Tile>
          <View style={styles.empty}>
            <Text style={[styles.title, keepAll]} {...hangulWord}>
              도우미가 챙길 약속이 없어요
            </Text>
            <Text style={[styles.text, keepAll]} {...hangulWord}>
              {'누군가에게 돈을 빌리면\n갚는 날을 여기서 같이 챙겨요'}
            </Text>
          </View>
        </Tile>
      </StepCard>
    </HelperFrame>
  );
}
