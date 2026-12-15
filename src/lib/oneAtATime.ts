// 같은 일을 한 번에 하나만 하게 하는 잠금, 주인 탁유진
// 화면이 닫혔다 다시 열려도(화면마다 따로인 ref 로는 못 막음) 앱 전체에서 하나만 돈다.
// 로그인(src/api/auth.ts)이 요청부터 토큰 저장까지 이 잠금 안에서 한다. 두 계정의 응답 순서가 뒤바뀌어 앞 계정 토큰이 뒤 계정을 덮어쓰지 않게.
// React Native 를 불러오지 않는 순수 함수라 옆의 oneAtATime.test.ts 로 검사한다.

/**
 * fn 을 감싸, 앞 호출이 끝나기 전(성공이든 실패든)의 새 호출은 시작하지 않고 busyError() 를 던진다.
 * 앞 호출이 끝나면 잠금이 풀려 다시 할 수 있다.
 */
export function oneAtATime<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
  busyError: () => unknown,
): { run: (...args: A) => Promise<R>; isRunning: () => boolean } {
  let running = false;
  return {
    isRunning: () => running,
    run: async (...args: A) => {
      if (running) throw busyError();
      running = true;
      try {
        return await fn(...args);
      } finally {
        running = false;
      }
    },
  };
}
