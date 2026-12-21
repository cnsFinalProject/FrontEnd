// 한 번만 꺼낼 수 있게 감싼 값, 주인 탁유진
// PIN 이 든 요청을 TanStack 요청 기록(mutation 의 variables)에 남기지 않으려고 쓴다(PR #52 코드레빗).
// 화면은 본문 대신 sealOnce(본문)을 mutate 에 넘기고, 요청 함수가 처음 부를 때 본문을 꺼낸다. 꺼낸 뒤에는 감싼 함수가 본문을 놓아
// 요청 기록에는 빈 함수만 남는다(요청이 끝나기 전, 화면이 가려진 때에도).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/** 한 번 꺼내면 비는 값. 두 번째로 꺼내면 던진다(같은 PIN 을 두 번 보내지 않게) */
export type Sealed<T> = () => T;

export function sealOnce<T>(value: T): Sealed<T> {
  let held: { value: T } | null = { value };
  return () => {
    if (held === null) throw new Error('이미 꺼낸 값이에요.');
    const { value: out } = held;
    held = null;
    return out;
  };
}
