// 실패하면 다시 해 볼 수 있는 한 번 읽기, 주인 탁유진
// 성공한 결과는 기억해 두고 다시 쓰고, 실패하면 기억을 지워 다음 부름에서 처음부터 다시 한다.
// 포트원 SDK 는 스크립트 읽기 실패도 기억해 두어, 연결이 돌아온 뒤 다시 눌러도 창이 열리지 않았다(PR #50 리뷰, portone.web.ts).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

/** load 를 감싼다. 동시에 부르면 같은 진행을 나눠 쓰고, 실패한 뒤 부르면 load 를 새로 부른다 */
export function retryOnFail<T>(load: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return () => {
    if (pending === null) {
      pending = load().catch((error: unknown) => {
        pending = null;
        throw error;
      });
    }
    return pending;
  };
}
