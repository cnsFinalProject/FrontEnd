# API 명세 v0.5 에 없는 것

목업에 먼저 만든 응답 중 명세 v0.5 에 없는 것을 한 줄씩 적는다. 백엔드와 맞출 때 이 목록을 넘긴다.

| 무엇 | 목업에서 쓰는 모양 | 쓰는 화면 | 넘길 사람 | 적은 사람 |
| --- | --- | --- | --- | --- |
| 변경 요청 남은 횟수 | `contract.change.used`, `contract.change.limit`(3) | F5c, F6a, 7번, F5d | 이우진·최다인 | 진성민 |
| 새 차용증 대체 | `contract.docNo` 끝 번호 증가, `contract.replacedDocNos` | 7d, 7n, F4n | 이우진 | 진성민 |
| 도우미 상태 | 도우미 켜짐/꺼짐(devState `helperOff`) | F5d | 현준혁 | 진성민 |
| 카카오 로그인·연동 요청 값 | API-USER-08(로그인)·09(연동) 둘 다 v0.5 는 `authorizationCode`+`redirectUri` 를 받는데 앱 SDK 흐름은 카카오 액세스 토큰을 보냄 — 08·09 둘 다 백엔드와 맞출 것(담당 탁유진). `KAKAO_NOT_LINKED`(404)는 v0.5 에 있음. 토큰 만료·실패 구분은 아직 `KAKAO_AUTH_FAILED` 하나 | F1a, F10c | 손수연 | 진성민 |
| 회차 나누기 한도(남은 나누기 횟수) | `contract.change.split`(`{ used, limit }`, limit 은 숫자 미정이라 null 가능). 두 사람 공용, 다 쓰면 날짜 미루기만(F-CTR-27) | F5a, F5c, 7a, 7o | 이우진·최다인 | 진성민 |
| 요청 거두기 횟수 | `contract.change.withdraw`(`{ used, limit }`). 거둔 요청 셈 팀 확인 필요(피그마 = 변경 요청 1번 씀, 기능명세 12-09 = 거두기 3번 별도) | 7a, 7f, 7p, F5d | 이우진 | 진성민 |
| 거래 내역 증명서 PDF | 완납 확인서와 함께 내려받는 PDF(F-TR-24). v0.5 에 내려받기 API 없음 | F9c | 최다인·이우진 | 진성민 |
| 「주계좌 없음」 상태 | 주계좌를 등록하지 않은 사람의 응답 모양(devState `noMainAccount`, 후보) | F2a a0 | 손수연 | 진성민 |
