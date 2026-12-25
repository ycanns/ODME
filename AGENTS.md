# ODME 작업 지침

**한국어** · [English](AGENTS.en.md) · [README](README.md) · [한국어 시뮬레이터](https://ycanns.github.io/ODME/?lang=ko) · [English simulator](https://ycanns.github.io/ODME/?lang=en)

## 공개 범위

- 전국망 대시보드 — `docs/ktdb/`에 공개용 화면, 반올림한 집계 지표와 일반화한 지도 이미지만 배포. 구역당 검지기 5곳 이상. 전국망 계산 코드, 연구용 HTML, 지점·OD별 수치, 원자료, 결과 파일은 비공개 유지

- 공개 대상 — 실행 코드, 사용 설명, 검증 방법과 집계 결과
- GitHub 및 Pages에 데이터 게시 금지 — 원본·변환본·예제 파일, 노드·링크·좌표·속성, OD·교통량·추정 결과, 코드에 포함한 데이터 배열 등
- 기본 화면 — 실행 시 가상망과 입력값 생성, 원본 연구망과 구분
- 공개 페이지에서 연구망 사용 시 — 로컬 파일 선택으로만 불러오기, 브라우저 메모리에서 계산, 업로드·영구 저장 금지, 새로고침 시 가상망 복귀
- 비공개 오프라인 실행 — `results/network/ODME.html`에 내장한 연구 입력 자동 로드, 해당 파일과 `odme-local.json` 모두 외부 공유·게시 금지
- 추가 비공개 대상 — 원본 ZIP, MATLAB 연구 코드, MAT 입력, 로컬 절대 경로, 인증 정보
- 작업 위치 — 연구 자료는 `.private/`, 로컬 산출물은 `results/`
- 공개 전 점검 — `git diff --cached --stat`과 `git diff --cached`로 추적 파일 및 포함 데이터 확인

## 모형과 데이터

| 범위 | 담당 파일 | 유지할 동작 |
|---|---|---|
| 브라우저 | `docs/index.html`, `docs/app.js`, `docs/style.css` | 한국어·영어 전환, 화면 표시와 로컬 입력 관리 |
| 가상망과 추정 | `docs/demo.js`, `docs/solver.js` | 가상 입력 생성, 5존 Cho 추정, 양방향 링크 구분 |
| 연구망 준비 | `tools/prepare_local.py` | 원본 ZIP에서 로컬 전용 입력 생성, 결과물 커밋 금지 |
| Python 추정 | `odme.py` | MAT 입출력, Cho와 실험용 TG |
| 경로와 배정 | `routes.py` | 출발지별 최단경로, 전량 배정, CPU·CUDA 결과 대조 |
| 일괄 실행 | `scenarios.py` | 두 최상위 `Scenario_Test.m`의 선언 순서 유지, MATLAB 명령 실행 금지 |

- 기준 코드 — `Cho(partial)/CMODEstimation.m` 및 `Turnquist & Gur/ODEstimation.m`
- 중첩 폴더의 동명 함수 혼용 금지 — 갱신식과 종료 조건 차이
- 기본 호환 모드 — `MissLink`의 후미 누락, `minZxt`의 좌우 목적함수 갱신, TG 덧셈식, 부호 있는 잔차 합의 절댓값 유지
- 수정 실험 — Python의 `--corrected`로 분리
- 연구망 검증 — EMME 모형 좌표와 MATLAB 노드 번호 대응, 존 연결 링크 속성은 MATLAB 기준

## 검증

- Python 기본 검사 — `python -m unittest -v`
- GPU 추가 검사 — PowerShell에서 `$env:ODME_GPU="1"` 설정 후 동일 명령 실행
- 브라우저 계산 검사 — `node test_solver.cjs`, OD와 링크 교통량, 종료 조건 확인
- 대시보드 JS·CSS 변경 후 — `python tools/version_assets.py`로 HTML의 파일 버전 갱신 후 `python tools/version_assets.py --check` 실행. 새 탭과 기존 탭 새로고침에서 한·영 제목, 지표, OD 표, 도로망 표시 확인
- 연구 자료 보유 시 — [README](README.md)의 일괄 실행 예시를 새 출력 폴더에 적용
  - 단일 코어·다중 코어·CUDA의 `Ti`와 `fi` 각각 대조, 최대 절대차 기준 `1e-7`
  - 실행 방식 간 일치, 원본 저장값 재현, 종료 기준 충족 여부를 별도 기록
  - TG의 `Scenario_1`은 실행 순번 보존 후 마지막 저장 건만 대조
  - 재현 검증 미완료인 TG 결과의 실증 근거 사용 금지

## 문서와 배포

- 한국어·영어 동시 갱신 — `README.md` ↔ `README.en.md`, `AGENTS.md` ↔ `AGENTS.en.md`, 대시보드 양 언어
- 공통 형식 — 짧은 개조식 항목과 표, 동일한 수치·단위·검증 범위, 상호 언어 링크 유지
- 화면 점검 — 파란색과 무채색, 색상 외에도 텍스트로 선택 상태와 방향 표시
- GitHub Pages 배포 경로 — `main` 브랜치의 `docs/`
- 배포 후 확인 — 원격 커밋, Pages 배포 버전, 실제 제공 중인 화면·계산 코드 대조
- 비공개 처리 확인 — 외부 전송 및 영구 저장 여부 점검, 새로고침 후 공개 페이지의 가상망 복귀와 비공개 오프라인 파일의 연구망 재로딩 확인
- 모바일·데스크톱 점검 — `?lang=ko` 및 `?lang=en` 직접 열기, 언어 전환, 입력 변경과 재계산, OD 방향과 링크별 결과, 잘림·가로 넘침 확인

## KTDB 247존 도로망 표시

- 기본 보기 — 도로망 강조, 구역별 평균을 2D 육각형과 3D 기둥으로 표시. 3D 기둥 높이는 500인통행/일 단위 반올림
- 도로 선 — 선택한 회차의 양방향 배정 인통행/일 기준. 2천·1만·3만·6만부터 상위 등급 적용. 모든 회차에 동일한 5단계 굵기와 밝기 적용, 밀집 지역의 선 겹침 완화
- **도로만 보기 / Roads only** — 기본값 해제. 구역 표시와 해당 범례만 숨김. 도로 선, 회차, 시점과 지표 유지. 기본 화면과 확대창의 선택 상태 동기화
- 공개 지도 — 저장 상태 6개(FW 20·100 최종, FW 1000 초기·1~3차) × 시점 4개(2D, 3D 기본·좌·우) × 표시 2개. 기본 `s{번호}-{시점}.webp`, 도로만 `roads-s{번호}-{시점}.webp`로 구분
- 배포 전 — 일반화한 1,200×1,020 WebP 48장 확인. 메타데이터와 원자료 제외. 두 표시 모드를 모두 캐시 버전에 포함. 한·영 모바일과 데스크톱에서 회차·시점·확대·표시 복원 점검
