// F5d s2 살펴보는 중(12.22 2444:156): 단계 다섯과 「화면을 나가도 계속 만들어요」. 주인 탁유진
// 단계가 끝났는지는 서버 값(2초마다 다시 읽음). 「다른 일 하기」는 홈으로 가고 만들기는 서버가 계속한다. 「그만두기」는 a2 로 묻는다.

import { Text, View } from 'react-native';

import { runLead, stepViews, type StepView } from '@/domain/helper';
import { HelperMark } from '@/features/contract/borrower/parts/HelperConsent';
import { styles as steps } from '@/features/repay/borrower/F6aRepay/parts/CheckingSteps.styles';
import type { AssistantContract, AssistantRun } from '@/types';
import { Button } from '@/ui/Button';
import { CheckMark } from '@/ui/Marks';
import { StepCard } from '@/ui/StepCard';
import { hangulWord, keepAll } from '@/ui/textWrap';
import { colors, size } from '@/ui/theme';

import type { HelperData } from './hooks/useHelperData';
import { HelperFrame } from './parts/HelperFrame';
import { CenterNote, Footer, LinkButton } from './parts/HelperTiles';
import { styles } from './S2Running.styles';

type Props = {
  data: HelperData;
  run: AssistantRun;
  contracts: readonly AssistantContract[];
  nameOf: (contractId: number) => string;
  tabSpace: number;
  locked: boolean;
  onLeave: () => void;
  onStop: () => void;
};

const STATE_TEXT: Record<StepView['state'], string> = { done: '끝남', current: '지금', todo: '아직' };

export function S2Running({ data, run, contracts, nameOf, tabSpace, locked, onLeave, onStop }: Props) {
  const picked = run.contractIds.map((id) => ({
    name: nameOf(id),
    items: data.listOf(id)?.installments,
    lackDate: contracts.find((item) => item.contractId === id)?.shortfall?.date,
    limits: data.detailOf(id)?.changeLimits,
  }));
  const views = stepViews(run.steps, picked);
  return (
    <HelperFrame
      bubble={{ lead: runLead(picked), title: '요청안을\n만들고 있어요' }}
      pose="glassesRead"
      tabSpace={tabSpace}
      footer={
        <Footer>
          <Button label="다른 일 하기" onPress={onLeave} />
          <LinkButton label="그만두기" onPress={onStop} disabled={locked} />
        </Footer>
      }
    >
      <StepCard header={{ index: 2, total: 5, title: '살펴보는 중', strong: true, mark: <HelperMark /> }}>
        <View style={steps.root}>
          {views.map((step, index) => (
            <StepLine key={step.title} step={step} last={index === views.length - 1} />
          ))}
        </View>
        <View style={styles.stay}>
          <CenterNote strong text="화면을 나가도 계속 만들어요" />
          <CenterNote muted text="다 되면 알려 드릴게요" />
        </View>
      </StepCard>
    </HelperFrame>
  );
}

function StepLine({ step, last }: { step: StepView; last: boolean }) {
  const { state } = step;
  return (
    <View style={steps.step} accessible accessibilityLabel={[STATE_TEXT[state], step.title, step.sub].filter(Boolean).join(', ')}>
      <View style={steps.rail}>
        <View style={[steps.mark, state === 'done' ? steps.markDone : state === 'current' ? steps.markNow : steps.markTodo]}>
          {state === 'done' ? <CheckMark size={size.checkIcon} color={colors.surface} /> : null}
          {state === 'current' ? <View style={steps.dot} /> : null}
        </View>
        {last ? null : <View style={[steps.link, state === 'done' ? steps.linkDone : steps.linkLater]} />}
      </View>
      <View style={[steps.texts, last && steps.textsLast]}>
        <Text style={[steps.title, state === 'current' && steps.titleNow, state === 'todo' && steps.titleTodo, keepAll]} {...hangulWord}>
          {step.title}
        </Text>
        {step.sub ? (
          <Text style={[styles.sub, keepAll]} {...hangulWord}>
            {step.sub}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
