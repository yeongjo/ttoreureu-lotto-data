# 또르르 로또 당첨 번호 데이터

로또 6/45와 연금복권720+의 역대 당첨 번호를 JSON으로 모아 둔 저장소예요.
GitHub Actions가 추첨 뒤에 동행복권 사이트에서 새 회차를 받아 자동으로 갱신해요.

- 로또 6/45: 토요일 20:45, 21:30, 23:30, 일요일 09:00 (한국 시간)
- 연금복권720+: 목요일 19:40 (한국 시간)

동행복권 공식 데이터가 아니고, 공식 결과는 [동행복권](https://www.dhlottery.co.kr)에서 확인해 주세요.

## 파일

### `draws.json` 로또 6/45

```json
{ "source": "dhlottery.co.kr", "updated": "ISO 시각", "draws": [
  { "n": 1150, "d": "2024-12-14", "w": [8, 9, 18, 35, 39, 45], "b": 25,
    "p": [[17, 1570620309], [226, 19690668], [3413, 1303865], [166846, 50000], [2626598, 5000]],
    "f": [14, 3, 0], "s": 57076017000 }
] }
```

- `n` 회차, `d` 추첨일, `w` 당첨 번호 6개(오름차순), `b` 보너스 번호
- `p` 1~5등의 `[당첨자 수, 1인당 당첨금(원)]`
- `f` 1등의 `[자동, 수동, 반자동]` 수, `s` 그 회차 판매액(원)

### `pension.json` 연금복권720+

```json
{ "source": "dhlottery.co.kr", "updated": "ISO 시각", "draws": [
  { "n": 346, "d": "2026-12-17", "group": 2, "num": "658144", "bonus": "733563" }
] }
```

- `group` 1등 조, `num` 1등 여섯 자리, `bonus` 보너스 여섯 자리(모든 조)

## 받는 주소

```
https://raw.githubusercontent.com/yeongjo/ttoreureu-lotto-data/main/draws.json
https://raw.githubusercontent.com/yeongjo/ttoreureu-lotto-data/main/pension.json
```

## 직접 돌리기

Node 22가 필요해요. 바깥 패키지는 쓰지 않아요.

```
OUT_DIR=. node scripts/collect.mjs
```

새 회차만 받아요. `FULL=1`을 붙이면 처음부터 다시 받아요.
저장하기 전에 회차가 빠지지 않았는지, 번호가 1~45 사이인지 등을 `scripts/validate.mjs`로 검사하고, 문제가 있으면 파일을 바꾸지 않아요.
