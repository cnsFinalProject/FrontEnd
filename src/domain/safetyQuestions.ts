// 서명 전 안전 확인(F-CTR-15) 질문과 답 규칙(순수 함수), 주인 진성민
// 질문 문장과 답 글은 기능명세 F-CTR-15, 피그마 F4a 1848:1650 그대로. 빌리는 사람 질문은 F4h(4.4.6)에서 더한다.
// questionCode 이름은 명세에 없어 앱 가안이다(src/api/MISSING.md). 목업도 이 표로 답을 가른다.
// 답은 화면 안에만 둔다. 기기나 요청 기록에 남기지 않고(보낼 때 sealOnce), 화면을 나가면 처음부터 다시 묻는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { SafetyAnswer } from '../types/index.ts';

export type SafetyQuestion = {
  code: string;
  title: string;
  /** 「아니요」 답 글 */
  no: string;
  /** 「네」 답 글. 고르면 서명을 멈춘다 */
  yes: string;
};

export const LENDER_QUESTIONS: readonly SafetyQuestion[] = [
  { code: 'LENDER_ASKED_BY_OTHER', title: '누가 대신 빌려주라고 시켰나요?', no: '아니요, 내 뜻이에요', yes: '네, 누가 시켰어요' },
  { code: 'LENDER_PROMISED_PROFIT', title: '빌려주면 수익을 준다는 말을 들었나요?', no: '아니요, 못 들었어요', yes: '네, 들었어요' },
  { code: 'LENDER_BORROWED_MONEY', title: '대출받거나 빌린 돈으로 빌려주나요?', no: '아니요, 내 돈이에요', yes: '네, 빌린 돈이에요' },
];

/** 질문 code → 고른 답. 안 고른 질문은 없음 */
export type SafetyAnswers = Readonly<Record<string, 'YES' | 'NO'>>;

export function allAnswered(questions: readonly SafetyQuestion[], answers: SafetyAnswers): boolean {
  return questions.every((question) => answers[question.code] !== undefined);
}

/** 하나라도 「네」면 서명을 멈춘다(F-CTR-15) */
export function hasStopAnswer(questions: readonly SafetyQuestion[], answers: SafetyAnswers): boolean {
  return questions.some((question) => answers[question.code] === 'YES');
}

/** 요청에 실을 답. 질문 순서대로, 고른 것만(「네」를 고른 때 멈추면 뒤 질문은 아직 답이 없다) */
export function answerList(questions: readonly SafetyQuestion[], answers: SafetyAnswers): SafetyAnswer[] {
  return questions.flatMap(({ code }) => (answers[code] ? [{ questionCode: code, answer: answers[code] }] : []));
}

/** 답을 고른 뒤 화면을 옮길 다음 질문 순서. 바로 다음 질문이 아직 답이 없을 때만(고친 답이면 그대로 둔다), 없으면 null */
export function nextQuestionIndex(questions: readonly SafetyQuestion[], answers: SafetyAnswers, answered: string): number | null {
  const next = questions.findIndex((question) => question.code === answered) + 1;
  return next > 0 && next < questions.length && answers[questions[next].code] === undefined ? next : null;
}
