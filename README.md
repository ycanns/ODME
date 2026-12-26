# Origin-Destination Matrix Estimation (ODME) · 기종점 통행량 추정

**한국어** · [English](README.en.md) · [작업 지침](AGENTS.md)

**[한국어 시뮬레이터 열기](https://ycanns.github.io/ODME/?lang=ko)** · [Open English simulator](https://ycanns.github.io/ODME/?lang=en)

**[KTDB 247존 전국망 대시보드](https://ycanns.github.io/ODME/ktdb/?lang=ko)** · [National dashboard in English](https://ycanns.github.io/ODME/ktdb/?lang=en)

- **전국망** — KTDB 247존의 OD 갱신별 검증 RMSE와 통행배정 수렴도 비교
- **지도** — 회차별 양방향 배정 인통행이 많을수록 굵고 밝은 도로 선. 모든 회차에 동일한 5단계 기준 적용. 2D 육각형과 3D 기둥은 구역별 검지기 5~30곳의 지점당 평균
- **도로만 보기** — 기본 지도와 확대창에서 구역 표시 숨기기·복원하기. 회차와 3D 시점 유지
- **자동 재생** — FW 1000의 초기 OD → 1차 → 2차 → 3차 순으로 3초씩 반복. 2D·3D와 도로만 보기에서 지도와 지표 동시 갱신
- **일시정지·재생** — 회차 직접 선택 시 일시정지. 동작 줄이기 설정 시 검증 RMSE 최저 회차에서 정지 상태로 시작. FW 20·100은 최종 지도만 표시
- **해석** — 인통행과 관측 차량 수를 환산 없이 비교한 실험 지표. 검증 지점을 회차 선택에 사용

- **목표** — 도로별 관측 교통량과 초기 기종점(OD) 행렬을 이용한 출발지·도착지별 통행량 추정
- **공개 화면** — 브라우저에서 가상망과 입력값을 즉시 생성해 Cho 모형 실행
- **원래 연구망** — 원본 ZIP 보유자의 로컬 실행 전용, 아래 절차로 준비
- **공개 범위** — 코드·문서·검증 집계만 공개, 연구 데이터와 예제 파일 배포 제외

## 시뮬레이터 사용

| 실행 방식 | 시작 방법 | 새로고침 결과 |
|---|---|---|
| 공개 가상망 | [시뮬레이터](https://ycanns.github.io/ODME/?lang=ko) 접속 | 가상망으로 시작 |
| 연구망 불러오기 | 공개 화면의 파일 선택 창에서 로컬 `odme-local.json` 선택 | 메모리의 연구 입력 해제 후 가상망 복귀 |
| 연구망 오프라인 실행 | 내 컴퓨터의 `ODME.html` 열기 | 파일에 포함된 연구망 자동 로드 |

1. **입력 선택** — 초기 OD 조건 4종(5·10·20·30%)과 결측률 6종(0~50%, 10%p 간격) 조합
2. **OD 행렬 비교** — 초기값·추정값·변화량·참값 전환, 행은 출발지, 열은 도착지, 대각선 제외 20개 OD 쌍
3. **도로망 탐색** — 배정량·관측량·용량 대비 교통량(V/C) 전환, 동일 구간의 정방향·역방향 링크 비교
4. **결과 해석** — OD 오차와 반복 종료 상태를 별도로 확인, 결측 보정량은 실제 관측값과 구분

### 가상망과 연구망

- 공통 규모 — 5개 존과 도로 노드 21개, 방향별 도로 링크 64개와 존 연결 링크 10개
- 가상망 — 정사각형 직교 격자에서 생성한 도로망과 합성 수요, 초기 OD 변동 폭 최대 ±5·10·20·30%
- 연구망 — `BasicNetworks.prn`의 EMME 모형 좌표, `Network.mat`의 노드 번호·방향·자유통행시간·용량 적용
- 좌표 해석 — 모형 내 상대적 배치, 실제 지리 좌표계와 도시명 미확인
- 결측률 — 도로 방향 링크 64개 기준의 시나리오 명칭, 링크 수의 정수 처리에 따라 실제 비율과 차이 가능
- 연구망 조합 24개 — 원본 Cho의 일반 결측 시나리오 20개와 결측 0% 비교 실험 4개
- 브라우저 범위 밖 — 원본의 결측·오차 결합 시나리오 #47·#48과 Turnquist & Gur(TG)
- 브라우저 검증 — Chrome에서 원본 연구망의 일반 결측 20건 모두 MATLAB 저장 OD와 링크 교통량 재현, 최대 절대차 `1e-7` 미만

## 원본 ZIP으로 연구망 준비

- 사전 준비 — 저장소를 내려받은 뒤 프로젝트 루트에서 PowerShell 실행, Python 3.12 기준
- 원본 파일 — 직접 보유한 `ODME_all_code.zip` 사용, 별도 압축 해제 불필요
- 아래 경로 — 원본 ZIP을 로컬 `.private/`에 둔 경우의 예시

~~~powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python tools/prepare_local.py ".private/ODME_all_code.zip"
~~~

- `results/network/odme-local.json` — 공개 화면에서 선택할 로컬 입력, 서버 전송 없이 브라우저 메모리에서만 처리
- `results/network/ODME.html` — 연구 데이터가 포함된 오프라인 실행 파일, 외부 공유·커밋 금지
- JSON만 필요할 때 — 준비 명령에 `--json-only` 추가
- 다른 원본으로 다시 생성할 때 — 기존 출력 파일을 별도 비공개 폴더에 보관한 뒤 실행

## Python 추정과 검증

- 브라우저와 별도 실행 — 로컬 CPU 또는 NVIDIA GPU, MATLAB 호환 MAT 입출력
- 브라우저 계산 코드 별도 검사 — 프로젝트 루트에서 Node.js로 `node test_solver.cjs` 실행
- 기본 검사 — 입력 폴더 없이 실행 시 독립적인 3존 합성 예제 사용
- 최초 실행 — Numba 및 선택한 CUDA 코드의 컴파일 시간 포함

~~~powershell
python odme.py --workers 4
python -m unittest -v
~~~

### NVIDIA GPU 추가 설정

~~~powershell
python -m pip install "cupy-cuda12x[ctk]==14.3.0"
python odme.py --workers 4 --gpu --output results/demo.mat
$env:ODME_GPU="1"
python -m unittest -v
~~~

- 구형 CUDA 경로 충돌 시 — 현재 PowerShell 세션에서 `$env:CUDA_PATH=$null` 적용
- CPU — Numba로 출발지별 최단경로와 전량 배정 병렬 처리
- CUDA — 출발지별 최단경로와 Cho 링크 비용 계산, TG 링크 비용은 반올림 차이를 줄이기 위해 CPU에서 계산
- 공통 — 배정과 선형 탐색은 CPU에서 처리, GPU 전송 비용에 따른 소규모 네트워크의 속도 저하 가능성, 가속률 미측정

### 원본 시나리오 단건·일괄 실행

- **Python 배치용 준비** — 두 최상위 폴더 `Cho(partial)`과 `Turnquist & Gur`를 `.private/src/`에 압축 해제
- 매번 새로운 출력 파일·폴더 지정, CPU 전용 실행 시 `--gpu` 생략

~~~powershell
python odme.py ".private/src/Cho(partial)" --prior 5_OD.mat --volume MissingVolume10_.mat --sub MissingVolume10_SN.mat --workers 4 --gpu --output results/cho2.mat
python scenarios.py ".private/src/Cho(partial)" results/cho_1 --workers 1
python scenarios.py ".private/src/Cho(partial)" results/cho_4 --workers 4
python scenarios.py ".private/src/Cho(partial)" results/cho_cuda --workers 4 --gpu
python scenarios.py ".private/src/Turnquist & Gur" results/tg_cuda --workers 4 --gpu
~~~

- 단건 모형 — 기본 `--model cho`, 실험용 `--model tg`
- 일괄 실행 — 최상위 `Scenario_Test.m`의 `load`·`save` 선언만 해석, 실행 순번별 MAT와 `summary.csv` 생성
- 이식 범위 밖 — 하위 폴더 동명 함수, 64링크 `Test2`, `LUBs`, `SMODEstimation` 실험

| MAT 변수 | 입력·출력 정의 |
|---|---|
| `Network` | 링크 ID, 시작 노드, 끝 노드, 자유통행시간, 용량 순서. 노드 번호는 1부터 시작, 첫 Z개가 존 |
| `ITT_2` | 초기 Z×Z OD 행렬, 대각선 0 |
| `OberV` | 링크 순서의 비음수 관측량, 기본 파일명은 원본 철자 `ObervedVolume.mat`, 출력 시 보정값 |
| `Network_SN` | 선택 입력인 부분망, 원래 링크 ID 유지, 6열은 관측량 |
| `ITT_1` | 평가용 기준 OD, 배치 평가에 필요, 추정 과정에서는 미사용 |
| `Ti`, `fi` | 추정 OD 행렬, 배정 링크 교통량 |
| `history`, `converged` | 갱신 전 비용 차이 합의 절댓값과 갱신 가중치, 원본 종료 기준 충족 여부 |
| `Matrix_RMSE` | 존 내부 통행을 제외한 OD 오차의 제곱평균제곱근 |

### 원본 저장 결과 대조 · Python

| 모형 | 실행 건수 | 원본 `Ti`와 `fi` 모두 재현 | 원본 종료 기준 충족 |
|---|---:|---:|---:|
| Cho(partial) · CMODEstimation | 22 | 22/22 | 21/22 |
| Turnquist & Gur · ODEstimation | 48 | 14/43 | 0/48 |

- 비교 기준 — ZIP에 저장된 MATLAB 결과와 Python 출력, 브라우저 검증과 별도 집계
- 실행 방식 — 단일 코어, 4코어, 4코어와 RTX 3080 Ti 조합 간 70건 모두 최대 절대차 `1e-7` 미만
- Cho — 저장값 대비 최대 절대차 OD `2.28e-12` 이하, 링크 `4.55e-12` 이하, #47은 999회 상한 도달
- **TG 실험용** — `Scenario_1` 중복 저장으로 5건 대조 불가, 나머지 43건 중 29건 불일치 원인 미확정, 48건 모두 99회 상한 도달

### 계산 방식과 주의점

- BPR 통행비용 → Dijkstra 최단경로 → 전량 배정 → Frank–Wolfe 초기 배정 100회 → OD와 링크 교통량 동시 갱신
- 기본 호환 모드 — `minZxt` 값 재사용, 정렬된 링크에 대한 `MissLink`의 후미 처리, 최상위 TG `findVij`의 덧셈식 유지
- Python `--corrected` — 황금분할 탐색의 목적함수 값 위치 수정, 전체 링크 ID 차집합 적용
- 두 모드 공통 — 분모 하한 `1e-12`, 부호가 있는 비용 차이를 합산한 뒤 절댓값 적용, 양·음 오차 간 상쇄 가능
