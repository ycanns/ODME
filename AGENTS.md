# ODME 작업 지침

- 공개 범위는 Python 변환 코드, 합성 예제, 검증 방법과 집계 결과다. 원본 ZIP, MATLAB 연구 코드, MAT 입력과 추정 결과, 절대 경로, 인증 정보는 커밋하지 않는다. 로컬 자료는 .private/ 아래에 두고 산출물은 results/에 저장한다.
- 대상은 Cho(partial)의 CMODEstimation과 Turnquist & Gur 최상위 ODEstimation이다. 중첩된 동명 함수는 갱신식과 종료 조건이 다르므로 섞지 않는다.
- odme.py는 추정과 입출력, routes.py는 최단경로와 배정, scenarios.py는 두 Scenario_Test.m의 실행 순서를 담당한다. MATLAB 파일은 명령으로 실행하지 않는다.
- 기본 동작은 원본 호환용이다. MissLink의 후미 누락, minZxt의 좌우 목적함수 갱신, TG 덧셈식, 부호가 있는 잔차의 합을 임의로 바꾸지 않는다. 수정 실험은 --corrected로 분리한다.
- 변경 후 python -m unittest -v를 실행한다. GPU 환경은 ODME_GPU=1로 추가 검증한다. 연구 자료가 있으면 README의 배치를 새 폴더에서 실행해 단일 코어, 다중 코어, CUDA의 Ti와 fi를 각각 비교한다. 절대오차 기준은 1e-7이다. 수렴 여부와 저장값 재현 여부를 분리해 기록한다.
- TG의 Scenario_1은 여러 번 덮어쓴다. 실행 순번을 보존하고 최종 저장 건만 대조한다. TG는 재현 검증이 끝나지 않았으므로 실증 결과로 인용하지 않는다.
- GitHub Pages는 main의 docs/에서 배포한다. demo()를 변경하면 docs/index.html의 숫자와 설명도 갱신한다. 배포 뒤 모바일과 데스크톱에서 세 버튼과 방향을 확인한다. git diff --cached --stat로 공개 범위를 확인한다.
