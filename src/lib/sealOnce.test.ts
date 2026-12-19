import assert from "node:assert/strict";
import { test } from "node:test";

import { sealOnce } from "./sealOnce.ts";

test("sealOnce: 처음 꺼내면 값을 주고 두 번째는 던진다", () => {
  const take = sealOnce({ purpose: "CHANGE_PIN" });
  assert.deepEqual(take(), { purpose: "CHANGE_PIN" });
  assert.throws(() => take());
});

test("sealOnce: 꺼낸 뒤에는 감싼 함수가 값을 들고 있지 않다(요청 기록에 남는 것은 빈 함수)", () => {
  const body = { purpose: "REPAY", targetId: 7 };
  const take = sealOnce(body);
  take();
  // 함수 문자열이나 열거 가능한 속성에 값이 드러나지 않는다
  assert.deepEqual(Object.keys(take), []);
  assert.equal(JSON.stringify({ variables: take }), "{}");
});
