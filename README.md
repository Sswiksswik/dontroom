# 0못방 (cantroom)

"0 하지 않으면 나갈 수 없는 방" — 2인 RP 웹게임. 친구끼리 각자 기기에서 링크/코드로 접속해 플레이한다.

- 플레이: `https://cantroom.gimkimgim10.workers.dev/` (예비: `https://sswiksswik.github.io/dontroom/`)
- 기획서: [DESIGN.md](DESIGN.md) · 진행 상황: [PROGRESS.md](PROGRESS.md)

## 구조
```
index.html          화면 틀
css/style.css       테마(무채색/러브호텔/가정집/어린이방), 모바일 레이아웃
js/data.js          아이템, 신체 부위, 방 18종, TV/창문/휴대폰/엔딩 텍스트, 수치 상수
js/engine.js        규칙 엔진: reduce(state, pid, action, now) → 새 state + 로그 (순수 함수)
js/endings.js       엔딩 문장 조립
js/net.js           Firebase Realtime DB 연결 (트랜잭션으로 reduce 실행), 로컬 테스트 모드
js/sound.js         WebAudio 합성 효과음 (외부 음원 없음)
js/ui.js            화면 전부
js/config.js        Firebase 설정값
database.rules.json Realtime Database 보안 규칙 (Firebase 콘솔 → 규칙 탭에 붙여넣기)
```

## 테스트
- `?dev=1` : 방 만들 때 "하루 1분", "방 지정" 옵션이 보인다.
- `?local=1&dev=1` : Firebase 없이 같은 브라우저의 두 탭으로 2인 테스트.
- 엔진만: `node` 에서 `js/engine.js`를 import 해서 reduce 를 직접 호출.

## Firebase 규칙
콘솔 → Realtime Database → 규칙 탭에 `database.rules.json` 내용을 붙여넣고 게시.

## 검수
- `node tests/rooms.mjs` — 방마다 화면에 뜨는 버튼만 눌러 처음부터 끝까지 진행하고, 두 사람 화면 문장을 출력한다. 방 하나만: `node tests/rooms.mjs kiss p1`. 수위·과정 RP: `RATING=15 RP=1 node tests/rooms.mjs sex`.
- 출력 끝에 `문제:`가 나오면 그 부분을 확인한다.

## 이용 안내
- 지인끼리 플레이하기 위해 만든 게임이라 코드를 공개해 두었을 뿐, 오픈소스로 배포하는 것이 아닙니다.
- 허락 없이 복제·재배포하거나 다른 주소에 올려 운영하지 말아 주세요.
- 폭력, 죽음, 성적인 암시가 나옵니다. @gimkimgim10 계정의 2차 지인 페어까지만 플레이할 수 있습니다.
