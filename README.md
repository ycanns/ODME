# ODME · 기종점 통행량 추정

[합성 예제로 추정 전후 비교하기](https://ycanns.github.io/ODME/)

관측 링크 교통량과 초기 OD 행렬로 방향별 통행 수요를 추정한다. 기존 MATLAB 시나리오를 Python으로 이식했으며 MAT 파일을 읽고 쓴다. 웹페이지는 합성 예제의 계산 결과를 보여준다. 실제 추정은 로컬에서 실행한다.

## 설치와 실행

Python 3.12와 Windows PowerShell에서 검증했다. 첫 실행 시 Numba와 CUDA가 계산 코드를 컴파일한다.

~~~powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python odme.py --workers 4
python -m unittest -v
~~~

NVIDIA GPU를 쓰려면 같은 환경에서 다음을 실행한다. 구형 CUDA 경로가 충돌하면 현재 PowerShell 세션에서만 `$env:CUDA_PATH=$null`로 해제한다.

~~~powershell
python -m pip install "cupy-cuda12x[ctk]==14.3.0"
python odme.py --workers 4 --gpu --output results/demo.mat
$env:ODME_GPU="1"
python -m unittest -v
~~~

## 기존 시나리오 실행

압축을 푼 두 최상위 폴더를 로컬의 .private/src 아래에 둔다. 기존 결과를 보호하기 위해 매번 새 출력 파일이나 디렉터리를 지정한다.

~~~powershell
python odme.py ".private/src/Cho(partial)" --prior 5_OD.mat --volume MissingVolume10_.mat --sub MissingVolume10_SN.mat --workers 4 --gpu --output results/cho2.mat
python scenarios.py ".private/src/Cho(partial)" results/cho_1 --workers 1
python scenarios.py ".private/src/Cho(partial)" results/cho_4 --workers 4
python scenarios.py ".private/src/Cho(partial)" results/cho_cuda --workers 4 --gpu
python scenarios.py ".private/src/Turnquist & Gur" results/tg_cuda --workers 4 --gpu
~~~

단건 실행은 기본값인 `--model cho` 또는 실험용 `--model tg`를 사용한다. 배치는 두 최상위 Scenario_Test.m의 load와 save 선언을 읽어 실행 순번별 MAT와 summary.csv를 만든다. 원본 스크립트나 중첩 폴더의 다른 버전을 실행하지 않는다. 별도 64링크 Test2, LUBs 및 SMODEstimation 실험은 이식 범위에 포함하지 않았다.

| 입력 | 형식 |
|---|---|
| Network.mat의 Network | 링크 ID, 시작 노드, 끝 노드, 자유 통행시간, 용량 순서. 노드는 1부터 시작하고 처음 Z개가 존이다. |
| 초기 MAT의 ITT_2 | Z×Z, 행은 출발, 열은 도착, 대각은 0 |
| 관측 MAT의 OberV | Network 행 순서의 비음수 교통량. 기본 파일명은 원본 철자 ObervedVolume.mat |
| 선택 입력 Network_SN | 동일한 링크 ID 체계의 부분망. 여섯 번째 열은 관측 교통량 |
| ITT_1 | 평가용 참값. 배치 평가에 필요하며 추정에는 쓰지 않는다. |

Ti는 추정 OD, fi는 링크 교통량, OberV는 보정 후 관측량이다. history의 두 열은 갱신 전 비용 차이 합의 절댓값과 갱신 가중치다. converged는 원본 종료 기준 충족 여부다. Matrix_RMSE는 존 내부를 제외한 OD 오차의 제곱평균제곱근이다.

## 계산과 검증

BPR 비용식과 Dijkstra 최단경로, 전량 배정, Frank–Wolfe 초기 배정 100회, OD와 링크 교통량의 동시 갱신을 사용한다. CPU는 Numba로 출발지별 최단경로와 배정을 병렬화한다. CUDA는 출발지별 최단경로를 계산하고 Cho의 링크 비용도 계산한다. TG는 반올림 차이에 민감해 링크 비용을 CPU에서 계산한다. 두 모형 모두 배정과 선형 탐색은 CPU에서 처리한다. GPU는 출발지당 한 스레드를 사용하므로 소규모 네트워크에서는 전송 비용 때문에 느릴 수 있다. 성능 향상률은 측정하지 않았다.

| 모형 | 실행 건수 | 원본 저장 Ti와 fi 모두 일치 | 원본 종료 기준 충족 |
|---|---:|---:|---:|
| Cho(partial) / CMODEstimation | 22 | 22/22 | 21/22 |
| Turnquist & Gur / ODEstimation | 48 | 14/43 | 0/48 |

5존·74링크에서 단일 코어, 4코어, 4코어와 RTX 3080 Ti 조합을 대조했다. 70건 모두 두 출력의 최대 절대차가 1e-7 미만이었다. MATLAB 대조는 ZIP에 저장된 결과를 사용했다. Cho의 최대 절대차는 OD 2.28e-12 이하, 링크 4.55e-12 이하였다. #47은 999회 상한에 도달했다.

**TG는 실험용이다.** 원본에서 Scenario_1을 여섯 번 저장해 앞선 다섯 건은 대조에서 제외했다. 다른 29건의 차이 원인은 미확정이며 48건 모두 99회 상한에 도달했다. 최상위 findVij의 덧셈식을 따르며 하위 폴더의 곱셈식은 별도 버전이다.

기본 모드는 원본 minZxt의 값 재사용과 정렬된 링크에서 MissLink의 마지막 행 처리 방식을 보존한다. `--corrected`는 황금분할 탐색의 목적함수 값을 올바른 위치로 옮기고 전체 링크 ID 차집합을 사용한다. 두 모드 모두 분모 하한은 1e-12이고 종료 지표는 부호 있는 차이의 합에 절댓값을 취하므로 상쇄가 가능하다. 공개 저장소에는 연구 입력과 추정 결과를 포함하지 않는다.
