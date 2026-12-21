import assert from 'node:assert/strict';
import { test } from 'node:test';

import { allAnswered, answerList, hasStopAnswer, LENDER_QUESTIONS, nextQuestionIndex } from './safetyQuestions.ts';

const [one, two, three] = LENDER_QUESTIONS.map((question) => question.code);

test('빌려주는 사람 질문 3개는 기능명세 F-CTR-15 문장 그대로', () => {
  assert.deepEqual(
    LENDER_QUESTIONS.map((question) => question.title),
    ['누가 대신 빌려주라고 시켰나요?', '빌려주면 수익을 준다는 말을 들었나요?', '대출받거나 빌린 돈으로 빌려주나요?'],
  );
});

test('세 질문에 모두 답해야 다 답한 것이고, 하나라도 「네」면 멈춘다', () => {
  assert.equal(allAnswered(LENDER_QUESTIONS, {}), false);
  assert.equal(allAnswered(LENDER_QUESTIONS, { [one]: 'NO', [two]: 'NO' }), false);
  assert.equal(allAnswered(LENDER_QUESTIONS, { [one]: 'NO', [two]: 'NO', [three]: 'NO' }), true);
  assert.equal(hasStopAnswer(LENDER_QUESTIONS, { [one]: 'NO', [two]: 'NO', [three]: 'NO' }), false);
  for (const code of [one, two, three]) assert.equal(hasStopAnswer(LENDER_QUESTIONS, { [code]: 'YES' }), true);
  // 질문이 없으면(처음 맺는 약속이 아님) 답할 것도 없다
  assert.equal(allAnswered([], {}), true);
});

test('요청에는 고른 답만 질문 순서대로 싣는다', () => {
  assert.deepEqual(answerList(LENDER_QUESTIONS, { [two]: 'YES', [one]: 'NO' }), [
    { questionCode: one, answer: 'NO' },
    { questionCode: two, answer: 'YES' },
  ]);
});

test('답한 뒤에는 바로 다음 질문이 비었을 때만 옮긴다', () => {
  assert.equal(nextQuestionIndex(LENDER_QUESTIONS, { [one]: 'NO' }, one), 1);
  assert.equal(nextQuestionIndex(LENDER_QUESTIONS, { [one]: 'NO', [two]: 'NO' }, one), null);
  assert.equal(nextQuestionIndex(LENDER_QUESTIONS, { [three]: 'NO' }, three), null);
  assert.equal(nextQuestionIndex(LENDER_QUESTIONS, {}, '없는 질문'), null);
});
