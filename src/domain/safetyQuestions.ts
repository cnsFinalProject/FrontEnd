// 서명 전 안전 확인(F-CTR-15) 질문과 답 규칙(순수 함수), 주인 진성민
// 질문 문장과 답 글은 기능명세 F-CTR-15, 피그마 F4a 1848:1650, F4h 1258:32736 그대로.
// 답마다 다음 할 일이 다르다: 통과(pass), 서명 멈춤(stop), 합의를 풀고 다시 협상(renegotiate, 빌리는 사람 셋째 질문).
// questionCode 이름 6개는 명세 값이다(API-CTR-20, v0.6.59). 목업도 이 표로 답을 가른다.
// 답은 화면 안에만 둔다. 기기나 요청 기록에 남기지 않고(보낼 때 sealOnce), 화면을 나가면 처음부터 다시 묻는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { SafetyAnswer, SafetyAnswerValue } from '../types/index.ts';

/** 「네」면 서명을 멈추는 질문 */
export type StopQuestion = {
  code: string;
  title: string;
  /** 「아니요」 답 글 */
  no: string;
  /** 「네」 답 글. 고르면 서명을 멈춘다 */
  yes: string;
};

/** 「네」가 통과이고 「잘 모르겠어요」면 다시 협상하는 질문(빌리는 사람 「이 일정대로 갚을 수 있나요?」) */
export type RepayQuestion = {
  code: string;
  title: string;
  /** 「네」 답 글. 통과 */
  yes: string;
  /** 「잘 모르겠어요」 답 글. 고르면 합의를 풀고 다시 협상한다 */
  unsure: string;
};

export type SafetyQuestion = StopQuestion | RepayQuestion;

export const LENDER_QUESTIONS: readonly StopQuestion[] = [
  { code: 'LENDER_ASKED_BY_OTHER', title: '누가 대신 빌려주라고 시켰나요?', no: '아니요, 내 뜻이에요', yes: '네, 누가 시켰어요' },
  { code: 'LENDER_PROMISED_PROFIT', title: '빌려주면 수익을 준다는 말을 들었나요?', no: '아니요, 못 들었어요', yes: '네, 들었어요' },
  { code: 'LENDER_BORROWED_MONEY', title: '대출받거나 빌린 돈으로 빌려주나요?', no: '아니요, 내 돈이에요', yes: '네, 빌린 돈이에요' },
];

export const BORROWER_QUESTIONS: readonly [StopQuestion, StopQuestion, RepayQuestion] = [
  { code: 'BORROWER_ASKED_BY_OTHER', title: '누가 대신 빌리라고 시켰나요?', no: '아니요, 내 뜻이에요', yes: '네, 누가 시켰어요' },
  { code: 'BORROWER_TOLD_TO_FORWARD', title: '받은 돈을 다른 사람에게 보내라는 말을 들었나요?', no: '아니요, 못 들었어요', yes: '네, 들었어요' },
  { code: 'BORROWER_CAN_REPAY', title: '이 일정대로 갚을 수 있나요?', yes: '네, 갚을 수 있어요', unsure: '잘 모르겠어요' },
];

/** 답 하나. then = 이 답을 고르면 다음에 할 일 */
export type SafetyChoice = { value: SafetyAnswerValue; label: string; then: 'pass' | 'stop' | 'renegotiate' };

/** 화면에 그릴 답 두 줄. 통과하는 답이 위(피그마) */
export function choicesOf(question: SafetyQuestion): SafetyChoice[] {
  if ('unsure' in question)
    return [
      { value: 'YES', label: question.yes, then: 'pass' },
      { value: 'UNSURE', label: question.unsure, then: 'renegotiate' },
    ];
  return [
    { value: 'NO', label: question.no, then: 'pass' },
    { value: 'YES', label: question.yes, then: 'stop' },
  ];
}

/** 질문 code → 고른 답. 안 고른 질문은 없음 */
export type SafetyAnswers = Readonly<Record<string, SafetyAnswerValue>>;

/** 이 질문에 고른 답이 뜻하는 다음 할 일. 답이 없거나 이 질문에 없는 답이면 undefined */
export function outcomeOf(question: SafetyQuestion, answers: SafetyAnswers): SafetyChoice['then'] | undefined {
  return choicesOf(question).find((choice) => choice.value === answers[question.code])?.then;
}

export function allAnswered(questions: readonly SafetyQuestion[], answers: SafetyAnswers): boolean {
  return questions.every((question) => outcomeOf(question, answers) !== undefined);
}

/** 하나라도 멈춰야 하는 답이면 서명을 멈춘다(F-CTR-15) */
export function hasStopAnswer(questions: readonly SafetyQuestion[], answers: SafetyAnswers): boolean {
  return questions.some((question) => outcomeOf(question, answers) === 'stop');
}

/** 「잘 모르겠어요」를 골랐는지. 합의를 풀고 다시 협상한다(F-CTR-15). 멈춰야 하는 답이 함께 있으면 멈춤이 먼저다 */
export function hasRenegotiateAnswer(questions: readonly SafetyQuestion[], answers: SafetyAnswers): boolean {
  return questions.some((question) => outcomeOf(question, answers) === 'renegotiate');
}

/** 통과하는 답만 남긴다(알림창에서 답을 다시 고르기로 했을 때) */
export function passingAnswers(questions: readonly SafetyQuestion[], answers: SafetyAnswers): SafetyAnswers {
  return Object.fromEntries(questions.flatMap((question) => (outcomeOf(question, answers) === 'pass' ? [[question.code, answers[question.code]]] : [])));
}

/**
 * 요청에 실을 답. 질문 순서대로, 고른 것만(멈추는 답을 고른 때 멈추면 뒤 질문은 아직 답이 없다).
 * 「잘 모르겠어요」는 서버에 남기지 않기로 해(12.23 이우진 답) 싣지 않는다. 멈추기를 보내지 못한 뒤 셋째 질문을 바꾸면 「네」와 함께 남아 있을 수 있다
 */
export function answerList(questions: readonly SafetyQuestion[], answers: SafetyAnswers): SafetyAnswer[] {
  return questions.flatMap(({ code }) => (answers[code] && answers[code] !== 'UNSURE' ? [{ questionCode: code, answer: answers[code] }] : []));
}

/** 답을 고른 뒤 화면을 옮길 다음 질문 순서. 바로 다음 질문이 아직 답이 없을 때만(고친 답이면 그대로 둔다), 없으면 null */
export function nextQuestionIndex(questions: readonly SafetyQuestion[], answers: SafetyAnswers, answered: string): number | null {
  const next = questions.findIndex((question) => question.code === answered) + 1;
  return next > 0 && next < questions.length && answers[questions[next].code] === undefined ? next : null;
}
