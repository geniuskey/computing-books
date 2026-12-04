# AlgoBook 챕터 작성 가이드

## 기여물의 라이선스

기여하는 코드는 MIT, 교재 콘텐츠는 CC BY 4.0으로 제공하는 데 동의해야 합니다. HTML 안에 코드와 콘텐츠가 함께 있어도 각 부분에 해당하는 라이선스를 적용합니다. 적용 범위는 [라이선스 안내](LICENSE.md)를 참고하세요.

`index.html` + `chapters/<slug>.html` + 공통 `css/style.css`, `js/common.js`(전역 `ST`), `js/algo.js`(전역 `AL`)로 된 정적 사이트다. classic script만 쓴다(ES module 금지). canonical·Open Graph·KaTeX·분석 태그는 서가의 `tools/build.mjs`가 만들므로 **소스에 쓰지 않는다.** 구조와 컴포넌트는 OSBook(`../os/`)·StatBook(`../stat/`)과 같다. 헷갈리면 OSBook의 장(예: `../os/chapters/scheduling.html`, `../os/chapters/replace.html`)을 본보기로 삼는다.

## 이 책의 약속: 읽기보다 돌려 보기
AlgoBook은 **인터랙티브 요소를 최대한 많이** 넣는 책이다. 독자는 알고리즘을 읽기만 하지 않고, 한 단계씩 돌리고, 다음 단계를 먼저 맞혀 보고, 입력을 바꿔 최악의 경우를 직접 만들어 본다.
- 장마다 시뮬레이터 **6~8개**(최소 5개, 구조 검사가 막는다). 그중 **직접 해보기**(아래)가 1~2개 있어야 한다.
- 알고리즘의 동작을 보여 주는 시뮬레이터는 **한 단계씩**(`ST.stepper`) 진행하고, 가능하면 **의사 코드의 현재 줄**을 강조하고(`.codebox.trace`), **변수 값**(`.vars`)을 함께 보여 준다.
- 성능을 보여 주는 시뮬레이터는 **입력 크기·입력 모양(무작위·정렬됨·역순·거의 정렬됨…)을 바꿔** 연산 횟수를 실제로 세고, 이론 곡선(n log n, n² …)과 겹쳐 그린다.
- 독자가 **입력을 직접 만들 수 있게** 한다: 배열 칸을 끌어 값 바꾸기, 그래프의 점·간선 추가와 가중치 바꾸기, 격자에 벽 그리기, 문자열 입력 칸 등. 독자가 만든 입력에서도 시뮬레이터가 바르게 동작해야 한다.
- 예측해 보기(`whatif`) 2~3개를 시뮬레이터 **앞**에 둔다.

### 직접 해보기(practice)
독자가 알고리즘의 **선택을 직접 하는** 시뮬레이터다. 예: 삽입 정렬에서 다음에 바꿀 두 칸을 누르기, 다익스트라에서 다음에 확정할 점을 고르기, DP 표의 칸에 값을 써 넣기, 힙에서 내려갈 자식을 고르기, 이분 탐색에서 다음 mid를 고르기.
- 머리 표시는 `<span class="sim-tag practice">직접 해보기</span>`(일반 시뮬레이터는 `<span class="sim-tag">SIMULATOR</span>`).
- 독자의 선택을 **알고리즘이 실제로 계산한 답과 비교**해 맞으면 진행하고, 틀리면 왜 틀렸는지 한 문장으로 알려 준다(`.practice-msg.ok` / `.practice-msg.bad`). 정답을 보여 주는 “힌트” 버튼과 “새 문제” 버튼을 둔다. 맞힌 수 / 시도 수를 `.sim-readout`에 보여 준다.
- 마우스와 손가락 모두로 할 수 있어야 한다(캔버스 클릭은 `ST.drag`의 `empty`나 `pointerdown`, 버튼이면 더 좋다).

## 독자와 문체
- 독자는 **프로그래밍 기초(변수·조건·반복·함수·배열)를 아는 사람**이다: 컴퓨터공학 1~2학년, 코딩 테스트를 준비하는 사람, 알고리즘을 제대로 배운 적 없는 주니어 개발자. 수학은 고등학교 수준(지수·로그·수열의 합)을 가정하고, 그 이상은 그 자리에서 설명한다.
- **한국어 평서문(‘~다’)**. 짧고 구체적인 문장으로 쓴다. 과장, 감탄, 상투적인 도입(“알고리즘은 현대 소프트웨어의 핵심이다”)과 기계적인 나열을 피한다. 각 절은 구체적인 장면이나 질문에서 시작하고, 앞 문단이 다음 문단을 부르게 쓴다.
- 새 개념은 **장면·질문 → 직관(그림이나 시뮬레이션) → 정확한 정의 → 동작 원리(의사 코드·코드) → 정확성의 이유(불변식·귀납·교환 논증) → 비용 분석(실제 숫자 예) → 흔한 오해와 실무 판단** 순서로 설명한다. 정의는 쉬우면서도 **정확해야** 한다. 직관을 위해 틀린 말을 하지 않는다. 비유를 쓰면 비유가 어디서 깨지는지도 한 줄 적는다.
- **왜 맞는지**를 빼먹지 않는다. 알고리즘마다 정확성의 핵심(루프 불변식, 귀납, 교환 논증, 컷 성질 등)을 한두 문단으로 보인다. 엄밀한 증명이 길면 핵심 단계만 쓰고 `.callout.deep`으로 넘긴다.
- 용어가 처음 나오면 `<span class="term">분할 상환 분석</span><span class="en">(amortized analysis)</span>`처럼 원어를 함께 쓴다. 용어는 대학 교재에서 널리 쓰는 말을 따른다: 시간 복잡도, 공간 복잡도, 점근적 표기, 빅오, 최악의 경우, 평균적인 경우, 분할 상환, 재귀, 기저 사례, 점화식, 분할 정복, 안정 정렬, 제자리 정렬, 역순쌍, 피벗, 해시 함수, 충돌, 체이닝, 개방 주소법, 적재율, 우선순위 큐, 이진 힙, 이진 탐색 트리, 회전, 정점(또는 점)과 간선, 인접 리스트, 너비 우선 탐색(BFS), 깊이 우선 탐색(DFS), 위상 정렬, 강한 연결 요소, 완화, 최소 신장 트리, 서로소 집합, 증가 경로, 잔여 그래프, 탐욕 알고리즘, 동적 계획법, 메모이제이션, 최적 부분 구조, 백트래킹, 가지치기, 분기 한정법, 실패 함수, 롤링 해시, 환원, NP-완전, 근사 비율. 그래프의 꼭짓점은 본문에서 **정점**으로 쓴다(시뮬레이터의 짧은 표시는 ‘점’도 괜찮다).
- 로그의 밑은 따로 말이 없으면 2다(본문에 한 번 밝힌다). log₂ 100만 ≈ 19.9, log₂ 10억 ≈ 29.9.
- **속도 가정**: “간단한 연산을 1초에 10⁹번 한다고 하자”처럼 **가정한 값**임을 밝힌다. 실제 기계의 속도는 캐시·분기 예측·언어에 따라 자릿수가 달라진다. 실제 측정값을 지어내지 않는다.
- 이 책의 공통 사례는 **가상의 동네 지도·배달 앱 ‘골목지도’**다. 장마다 필요한 만큼만 쓰고, 억지로 끼워 넣지 않는다(검색·게임·문서 편집·주식 차트·컴파일러 사례도 섞는다). 골목지도의 기준 숫자: 서비스 지역의 교차로 50,000곳과 도로 구간 130,000개, 등록 가게 30,000곳, 하루 주문 약 200,000건, 피크 시간 배달 기사 2,000명, 가게 이름 자동 완성 사전 30,000개, 사용자 3,000,000명. 가상의 서비스라고 처음 쓰는 장에서 밝힌다.
- **실제 사건·연구·제품·수치를 인용하면 연도와 출처를 정확히 쓴다.** 확신이 없는 사실·수치·인용은 쓰지 않거나 가상의 예로 바꾼다. 원자료가 없는 “어느 연구에 따르면”은 금지한다. 역사(다익스트라 1959, 크루스칼 1956, 프림 1957, 벨만 1958, 포드-풀커슨 1956, 에드먼즈-카프 1972, KMP 1977, 라빈-카프 1987, 허프만 1952, 쿡-레빈 1971, 카프의 21개 문제 1972, 호어의 퀵 정렬 1961년 발표, 폰 노이만의 병합 정렬 1945, 아델슨-벨스키·란디스의 AVL 1962, 바이어-맥크레이트의 B-트리 1972, 블룸 필터 1970, 타잔 1972, 카라츠바 1962(발표 1962) 등)는 확신하는 것만 쓴다. 프로그래밍 언어 라이브러리의 구현(예: 파이썬 `sorted`는 Timsort, 파이썬 3.11부터 Timsort의 병합 규칙이 powersort로 바뀜 같은 세부)은 확실할 때만 버전과 함께 쓴다.
- 자주 틀리는 표현을 조심한다:
  - “O(n)은 n번 실행된다는 뜻” ✗ → 상한일 뿐이며 상수와 낮은 차수 항을 버린 증가율이다. 정확히 n번이라면 Θ(n)이 더 정확한 말이다 ○
  - “빅오는 최악의 경우, 빅오메가는 최선의 경우” ✗ → 표기(O·Ω·Θ)는 함수의 상한·하한이고, 최악·평균·최선은 어떤 입력을 보느냐다. 둘은 서로 독립이다 ○
  - “O(n log n) 알고리즘은 O(n²)보다 항상 빠르다” ✗ → n이 작을 때는 상수 때문에 거꾸로일 수 있다(그래서 라이브러리 정렬은 작은 구간에 삽입 정렬을 쓴다) ○
  - “해시 테이블 찾기는 O(1)” ✗ → 좋은 해시 함수와 적재율 제한을 가정한 **평균** O(1)이고, 최악은 O(n)이다 ○
  - “퀵 정렬은 O(n log n)” ✗ → 평균(또는 무작위 피벗의 기대값)이 O(n log n)이고 최악은 O(n²)이다 ○
  - “다익스트라는 음수 간선에서도 최단 경로를 찾는다” ✗ → 음수 간선이 있으면 틀릴 수 있다. 벨만-포드를 쓴다 ○
  - “탐욕 알고리즘은 근사해만 준다” ✗ → 어떤 문제(회의실 배정, MST, 허프만)에서는 최적해를 보장한다. 보장하려면 증명이 필요하다 ○
  - “재귀는 느리다” ✗ → 호출 비용은 상수다. 느려지는 진짜 이유는 같은 부분 문제를 반복해서 푸는 것(피보나치)이다 ○
  - “NP는 ‘다항 시간에 풀 수 없는(Non-Polynomial)’ 문제” ✗ → NP는 비결정적 다항 시간(Nondeterministic Polynomial)으로, 답을 주면 다항 시간에 검증할 수 있는 문제들이다. P ⊆ NP이고 P = NP인지는 아직 모른다 ○
  - “이분 탐색은 정렬된 배열에서만 쓴다” ✗ → 조건이 단조(어느 지점부터 계속 참)이면 답의 범위에서도 쓴다 ○
- 앞뒤 장의 개념은 `<a href="hash.html">9장</a>`처럼 링크로 잇는다. **다른 장으로 가는 링크에는 `#위치`를 붙이지 않는다**(장마다 따로 쓰므로 id를 미리 알 수 없다). 이미 다룬 개념을 다시 길게 설명하지 않는다. 다른 책은 `../../os/chapters/paging.html`, `../../computer/chapters/memory.html`처럼 서가 안 주소로 잇는다(그 파일이 실제로 있는지 확인한다).

## 장 목록과 범위
01 intro · 02 complexity · 03 recursion · 04 search · 05 sort · 06 fastsort · 07 linearsort · 08 linear · 09 hash · 10 heap · 11 tree · 12 graph · 13 dag · 14 shortest · 15 mst · 16 flow · 17 greedy · 18 dp · 19 seqdp · 20 backtrack · 21 string · 22 hard · 23 glossary. 제목과 설명은 `js/common.js`의 `CHAPTERS`에 있다. 장끼리 겹치지 않게 아래 경계를 지킨다(다른 장의 주제는 한두 문장으로 언급하고 링크한다).

| 장 | 다루는 것 | 다른 장으로 넘기는 것 |
|---|---|---|
| 01 intro | 문제·입력·출력·알고리즘의 정의(유한성·명확성), 같은 문제의 세 가지 풀이(예: 1부터 n까지 합, 최대 부분 배열 합 O(n³)·O(n²)·O(n) 카데인), 정확성(반례와 테스트), 연산 횟수 세기, 실행 시간 측정의 함정(입력 크기·모양, 기계, 상수), 가정한 속도로 걸리는 시간 어림 | 점근 표기(02), 분할 정복 풀이(03) |
| 02 complexity | 빅오·빅오메가·빅세타의 정의(c와 n₀), 성장률의 서열과 “n이 10배가 되면”, 다항식의 최고차항, 루프 세기(중첩·로그 루프·조화급수), 최악·평균·최선, 공간 복잡도, 분할 상환 분석(동적 배열 두 배 확장의 회계법, 이진 카운터), 입력 크기 한계 표(10⁸ 연산/초 가정) | 재귀의 분석(03), 동적 배열 구현(08) |
| 03 recursion | 재귀의 구조(기저 사례·진행), 호출 스택과 깊이, 꼬리 재귀, 재귀 트리, 점화식 풀기(반복 대입·재귀 트리), 마스터 정리 세 경우, 분할 정복(최대 부분 배열을 분할 정복으로, 빠른 거듭제곱, 카라츠바 곱셈), 하노이 탑 2ⁿ − 1, 재귀를 반복으로 | 병합·퀵 정렬(06), 메모이제이션(18), 백트래킹(20) |
| 04 search | 선형 탐색과 이분 탐색, 반열린 구간 [lo, hi)와 루프 불변식, 흔한 버그(무한 루프·off-by-one·(lo+hi)/2 넘침), lower_bound·upper_bound와 개수 세기, 답에 대한 이분 탐색(매개 변수 탐색: 최소 최대 시간, 배달 기사 배정), 실수 범위 이분 탐색과 반복 횟수, 삼분 탐색, 지수 탐색, 보간 탐색 | 이진 탐색 트리(11) |
| 05 sort | 정렬 문제와 비교 모형, 선택·삽입·버블 정렬, 비교·교환 횟수, 역순쌍과 삽입 정렬의 관계, 거의 정렬된 입력, 안정성과 다중 키 정렬, 제자리 정렬, 셸 정렬과 간격 수열 | n log n 정렬(06), 하한(07) |
| 06 fastsort | 병합 정렬(병합 과정, 비교 횟수, 보조 공간, 상향식), 퀵 정렬(로무토·호어 분할, 피벗 고르기: 처음·무작위·세 값의 중앙값, 최악 O(n²)과 기대 O(n log n)의 직관, 같은 값이 많을 때 3-way 분할, 재귀 깊이), 힙 정렬(힙 정렬로서만, 힙 자체는 10장), 하이브리드(작은 구간 삽입 정렬, 인트로 정렬, Timsort의 런 개념) | 결정 트리 하한(07), 힙 자료구조(10) |
| 07 linearsort | 비교 정렬의 하한 log₂ n! ≈ n log n − 1.44n(결정 트리), 계수 정렬(누적합·안정성), 기수 정렬(LSD·자리마다 안정 정렬·기수 고르기), 버킷 정렬(균등 분포 가정), 선택 문제(퀵셀렉트의 기대 O(n), 중앙값의 중앙값 O(n)), 상위 k개를 정렬 없이 | 힙으로 상위 k개(10) |
| 08 linear | 배열과 메모리(연속성·캐시), 동적 배열(두 배 확장, 확장 비율과 낭비, 줄이기의 함정), 연결 리스트(단일·이중, 삽입·삭제, 캐시 비친화), 스택(괄호 검사, 후위 표기 계산, 호출 스택과의 관계), 큐(원형 버퍼, 두 스택으로 큐), 덱, 단조 스택(다음 큰 원소, 히스토그램 최대 직사각형)과 단조 덱(슬라이딩 윈도 최댓값) | 해시(09), 힙(10) |
| 09 hash | 키를 칸 번호로, 해시 함수의 조건(결정적·고른 분포), 나눗셈법·곱셈법·문자열 다항식 해시, 충돌과 생일 문제, 체이닝, 개방 주소법(선형·이차·이중 해싱), 군집, 적재율과 탐사 수(성공·실패의 기대값), 재해싱의 분할 상환, 삭제와 묘비, 최악의 경우와 해시 공격, 집합·사전으로 쓰기(중복 찾기, 두 수의 합), 블룸 필터(거짓 양성률) | 롤링 해시(21) |
| 10 heap | 우선순위 큐 ADT, 완전 이진 트리를 배열로(부모·자식 번호), 올리기(sift-up)·내리기(sift-down), 삽입·삭제 O(log n), 힙 만들기 O(n)의 이유, 상위 k개(크기 k 최소 힙), k개 정렬된 목록 병합, 중앙값 유지(두 힙), 이벤트 시뮬레이션(골목지도 배달 시각), d-진 힙 | 힙 정렬(06), 다익스트라(14), 허프만(17) |
| 11 tree | 트리 용어, 이진 탐색 트리의 탐색·삽입·삭제(후속자로 바꾸기), 순회(전위·중위·후위·레벨), 높이와 삽입 순서(정렬된 순서로 넣으면 연결 리스트), 무작위 삽입의 기대 높이, AVL(균형 인수, LL·LR·RL·RR 회전), 레드-블랙 트리의 규칙과 높이 보장(구현은 개요만), B-트리(디스크 블록과 차수, 분할), 순서 통계와 구간 질의는 짧게 | 트라이(21), 힙(10) |
| 12 graph | 그래프 용어(방향·무방향·가중치·차수), 인접 행렬과 인접 리스트(공간·시간), BFS(큐, 최단 간선 수, 레벨), DFS(스택·재귀, 방문 시각, 간선 분류는 짧게), 연결 요소 세기(섬 개수), 이분 그래프 판정(두 색칠), 격자 미로를 그래프로, 다중 출발 BFS, 0-1 BFS는 한 줄 | 위상 정렬·SCC(13), 가중치 최단 경로(14) |
| 13 dag | DAG와 선후 관계(선수 과목·빌드 의존성), 위상 정렬(칸 알고리즘·DFS 끝난 순서의 역순), 사이클 찾기(세 가지 색), DAG에서 최장 경로와 임계 경로(프로젝트 일정), 강한 연결 요소(코사라주의 두 번 DFS·타잔의 low 값), 축약 그래프, 2-SAT는 한 문단 | 최단 경로 일반(14) |
| 14 shortest | 최단 경로 문제와 완화, 다익스트라(우선순위 큐, 정확성의 이유, O((V+E) log V)), 음수 간선의 반례, 벨만-포드(V−1 라운드, 음수 사이클 찾기), DAG 최단 경로는 13장 링크, 플로이드-워셜(모든 쌍, 경유 정점 k), A*(허용 가능한 휴리스틱, 탐색한 정점 수 비교), 양방향 탐색은 짧게, 골목지도의 길 찾기 | 최소 신장 트리(15) |
| 15 mst | 신장 트리와 최소 신장 트리, 컷 성질과 사이클 성질, 크루스칼(간선 정렬 + 유니온-파인드), 서로소 집합(합치기 규칙: 크기·랭크, 경로 압축, 거의 상수 시간의 직관과 아커만 역함수), 프림(우선순위 큐), 두 알고리즘의 비교(희소·밀집), 최소 신장 트리 ≠ 최단 경로 트리, 클러스터링(가장 긴 간선 끊기) | 탐욕의 일반론(17) |
| 16 flow | 흐름 네트워크(용량·보존), 증가 경로와 잔여 그래프(역방향 간선의 뜻), 포드-풀커슨, 나쁜 경로 선택의 예(용량 큰 간선 사이를 1씩 왕복), 에드먼즈-카프(BFS, O(VE²)), 최대 흐름 최소 컷 정리, 최소 컷 찾기, 이분 매칭을 흐름으로(배달 기사와 주문), 쾨니그 정리·헝가리안은 한 줄 | — |
| 17 greedy | 탐욕 선택과 최적 부분 구조, 회의실 배정(끝나는 시각 순, 교환 논증), 거스름돈(최적인 동전 체계와 반례), 분할 가능 배낭(가치 밀도) vs 0/1 배낭, 작업 마감 스케줄링(지연 최소화), 허프만 부호(접두사 부호, 최적성), 탐욕이 실패하는 예를 찾는 법, 매트로이드는 이름만 | 0/1 배낭 DP(18), MST(15) |
| 18 dp | 피보나치의 중복 호출과 메모이제이션, 하향식·상향식, 상태·전이·기저를 세우는 법, 계단 오르기, 거스름돈 최소 동전과 경우의 수, 격자 경로(장애물), 0/1 배낭(표 채우기, 1차원으로 줄이기, 의사 다항 시간 O(nW)), 최적 부분 구조와 겹치는 부분 문제, 답 복원 | 수열·문자열 DP(19) |
| 19 seqdp | 최장 공통 부분 수열(표와 역추적), 편집 거리(삽입·삭제·대체, 맞춤법 검사·diff), 최장 증가 부분 수열(O(n²) DP와 O(n log n) 꼬리 배열), 구간 DP(행렬 곱셈 순서 또는 팰린드롬 분할), 공간 줄이기(두 줄만 쓰기)와 그때 잃는 것 | — |
| 20 backtrack | 상태 공간 트리, 백트래킹의 틀(선택·탐색·되돌리기), N-퀸(열·대각선 표시, 탐색한 노드 수), 부분집합의 합·순열·조합 생성, 스도쿠(제약 전파와 가장 적은 후보부터), 가지치기의 효과를 숫자로, 분기 한정법(0/1 배낭 상한으로 가지치기), 반복 깊이 증가는 한 문단 | NP-완전(22) |
| 21 string | 문자열 탐색 문제, 단순 탐색의 최악 O(nm), KMP(실패 함수 만들기와 탐색, O(n+m)), 라빈-카프(롤링 해시, 거짓 일치와 mod), 보이어-무어의 나쁜 문자 규칙은 짧게, 트라이(삽입·탐색·접두사 자동 완성, 공간), 아호-코라식은 한 문단, 접미사 배열은 이름만 | — |
| 22 hard | 다항 시간과 지수 시간의 벽, 결정 문제, P와 NP(검증), 환원(“B를 풀면 A도 푼다”), NP-완전(쿡-레빈, SAT → 3-SAT → …), 대표 문제(외판원, 부분집합의 합, 그래프 색칠, 배낭), 의사 다항 시간과 강한 NP-완전, 대처법: 작은 n 전수·DP(헬드-카프), 근사(외판원 2-근사: MST 두 번 돌기), 휴리스틱(최근접 이웃, 2-opt), 지역 탐색과 담금질 기법, 골목지도의 배달 경로 | — |

## 장의 분량
- 본문 절 5~8개(각 절은 깊이 있게), 시뮬레이터 6~8개(그중 직접 해보기 1~2개), 개념 그림(SVG) 3~5개, 예측해 보기 2~3개, 핵심 정리 6~8개, 확인 퀴즈 6~8문항.
- 알고리즘마다 **의사 코드 또는 파이썬 코드**를 `<pre class="codebox">`로 싣는다. 파이썬은 3.x의 실제 문법·표준 라이브러리(`heapq`, `bisect`, `collections.deque`, `functools.lru_cache` 등)만 쓴다. 코드는 실제로 돌아가야 한다(짧은 예는 손으로 확인하고, 시뮬레이터의 계산과 같은 결과를 내야 한다).
- 실무와 이어지는 곳에는 **판단 순서**(`ol.steps-box`)를 넣는다(예: “정렬 알고리즘 고르기”, “해시 테이블과 트리 중 고르기”, “최단 경로 알고리즘 고르기”).

## head 템플릿
```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<title>최단 경로 · AlgoBook</title>
<meta name="description" content="한 문장 설명(30~180자, 이 줄은 혼자 있어야 한다)">
<link rel="stylesheet" href="../css/style.css">
<script src="../js/common.js"></script>
<script src="../js/algo.js"></script>
<style>/* 이 장에만 필요한 스타일(없으면 생략) */</style>
<link rel="stylesheet" href="../../shared/css/book-shell.css">
<script defer src="../../shared/js/book-shell.js" data-book="algo"></script>
</head>
<body data-chapter="shortest">
<main class="chapter">
  <header class="chapter-hero">
    <div class="eyebrow">Chapter 14</div>
    <h1>최단 경로</h1>
    <p class="lead">구체적인 장면이나 질문으로 시작하는 3~5문장</p>
    <ul class="objectives"><li>할 수 있게 되는 일</li>…</ul>
  </header>
  <section id="영문-id"><h2>제목</h2> … </section>   <!-- h2 번호와 목차는 자동 생성. 모든 section에 id를 준다 -->
  <section class="keypoints" id="summary"><h2>핵심 정리</h2><ol><li>…</li></ol></section>
  <section class="quiz-sec" id="quiz"><h2>확인 퀴즈</h2><div class="quiz">…</div></section>
</main>
<script>
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  // 절마다 블록 { … }으로 나눠 이름이 부딪히지 않게 한다
})();
</script>
</body>
</html>
```
`<title>`은 `CHAPTERS`의 제목과 글자가 같아야 한다(`&`는 `&amp;`).

## 수식
- 정적 HTML에만 쓴다: 인라인 `\( … \)`, 블록 `<div class="formula">\[ … \]<div class="where">기호 설명</div></div>`. 빌드가 KaTeX로 그린다. **스크립트가 만드는 글자에는 TeX를 쓰지 않는다**(유니코드 ×, ÷, ≤, ≥, ², ⁿ, √, ⌈⌉, ⌊⌋, Θ, Ω, log₂를 쓴다).
- 수식 안의 `<`는 `\lt`, `&`는 `&amp;`로 쓴다. 한글은 `\text{비교 횟수}`처럼 감싼다. 달러 기호는 쓰지 않는다.
- SVG `<text>`, `<code>`, `<pre>`, 버튼(`.opt`) 안에는 TeX를 쓰지 않는다.
- `node algo/tools/math-check.mjs <slug>`로 빌드와 같은 KaTeX가 수식을 읽는지 확인한다.

## 컴포넌트
- 그림: `<figure class="diagram"><svg viewBox="0 0 800 300" role="img" aria-label="그림 설명">…</svg><figcaption><b>그림 14-1.</b> 설명</figcaption></figure>`
  - 글자가 많은 넓은 그림은 `<div style="overflow-x:auto"><svg style="min-width:560px" …></svg></div>`로 감싼다. width/height 속성은 쓰지 않는다.
  - SVG 클래스: 글자 `.t .t-dim .t-mono .t-acc`, 선 `.s-line .s-axis .s-acc .s-acc2`, 면 `.f-surface .f-elev .f-acc .f-acc2 .f-acc-soft .f-acc2-soft .f-ok-soft .f-warn-soft .f-bad-soft`. 다른 색은 `var(--c1)`~`var(--c5)`, `var(--on-accent)`. **색을 16진수로 쓰지 않는다**(구조 검사가 막는다).
  - 그림 속 트리·그래프·배열·표의 값도 대충 그리지 말고 계산한 값을 쓴다(예: 다익스트라 그림의 거리는 `AL.dijkstra` 결과와 같아야 하고, 검사 스크립트가 확인한다).
- 시뮬레이터:
```html
<div class="sim" id="sim-dijkstra">
  <div class="sim-head"><span class="sim-tag">SIMULATOR</span><h3>다익스트라를 한 단계씩</h3></div>
  <div class="sim-body split">                        <!-- 그림 + 의사 코드를 나란히(좁은 화면에서는 위아래) -->
    <div class="sim-view"><canvas id="cv-dj"></canvas></div>
    <pre class="codebox trace" id="dj-code"><span class="ln">dist[s] ← 0</span><span class="ln">while 큐가 비지 않음:</span>…</pre>
  </div>
  <div class="vars" id="dj-vars"></div>             <!-- 지금 단계의 변수 값 -->
  <div class="legend"><span><i style="background:var(--c1)"></i>확정</span>…</div>
  <div class="sim-controls">
    <div class="ctrl"><span>그래프</span><div class="seg" id="dj-g"><button data-value="book" class="on">교과서 예</button><button data-value="rand">무작위</button></div></div>
    <div class="stepper" id="dj-step"></div>        <!-- ST.stepper가 처음·뒤로·한 단계·자동 재생·속도·진행 막대를 만든다 -->
  </div>
  <div class="sim-readout"><div class="stat"><span class="k">완화 횟수</span><span class="v" id="dj-o1">—</span></div></div>
  <div class="sim-note"><b>해볼 것:</b> 구체적인 조작 → 관찰할 점. 모형의 가정이나 단순화한 점.</div>
</div>
```
  - `.codebox.trace` 안의 줄은 `<span class="ln">…</span>`으로 하나씩 감싸고(줄바꿈 문자 없이 이어 써도 된다), 스크립트가 지금 줄에 `on` 클래스를 붙인다. 의사 코드는 한국어와 기호(←, ≤, ∞)를 섞어 짧게 쓴다.
  - 넓은 화면에서 조작부를 오른쪽에 두려면 `.sim-view`와 `.sim-controls`를 `<div class="sim-body side">`로 감싼다. 시뮬레이터 id는 `sim-`으로 시작하고, 다른 id는 장 안에서 짧은 접두어로 구분한다. 추가 표는 `.sim-panel`에 넣는다. 실행 기록은 `.log`, 배열 칸은 `.cells`·`.cell`(`.hot .hot2 .ok .bad .warn`)을 쓸 수 있다.
- 콜아웃: `.callout`(기본) `.tip` `.warn` `.analogy`(비유) `.deep`(더 알아보기). 모두 `<div class="callout tip"><strong>제목</strong><p>…</p></div>` 형태.
- 표 `<div class="table-wrap"><table>…</table></div>`(숫자 칸 `td.num`), 판단 순서 `<ol class="steps-box"><li>…</li></ol>`, 코드 `<pre class="codebox">…</pre>`(`<span class="k">` 키워드, `.c` 주석, `.s` 문자열, `.n` 숫자. `<`는 `&lt;`, `&`는 `&amp;`).
- 예측해 보기: 시뮬레이터 **앞**에 두어 먼저 예측하고 확인하게 한다.
```html
<div class="whatif quiz-q"><div class="wi-head">예측해 보기</div><p class="wi-q">질문</p><p class="wi-hint">어느 시뮬레이터로 확인할지</p><div class="opts">
  <button class="opt">…</button><button class="opt" data-correct>…</button>
</div><div class="quiz-exp">해설</div></div>
```
- 퀴즈: `<div class="quiz-q"><p>질문</p><div class="opts"><button class="opt">…</button>…</div><div class="quiz-exp">해설(왜 다른 보기가 틀렸는지도)</div></div>`. 보기는 4개, 정답은 `data-correct` 하나다. **정답 위치를 고루 섞고, 정답만 유난히 길지 않게 쓴다.** 용어 암기보다 상황 판단, 짧은 손 계산(비교 횟수, 표의 칸, 다음에 고를 정점), 코드의 버그 찾기를 묻는다.

## 시뮬레이터 원칙
- **진짜로 계산한다.** 정렬은 실제로 배열을 정렬하며 비교를 세고, 다익스트라는 실제 우선순위 큐로 정점을 확정하고, DP는 실제로 표를 채운다. 결과를 미리 정해 둔 애니메이션은 금지한다. 한 단계씩 보여 줄 때는 **알고리즘을 끝까지 한 번 실행하며 사건 목록(trace)을 기록하고, 단계 k의 상태는 기록을 k번째까지 재생해 만든다**(`AL.sortTrace`+`AL.replay`, `AL.dijkstra(...).trace`가 그 예다). 그래야 뒤로 가기가 쉽고 결과가 계산과 어긋나지 않는다.
- 여러 장이 쓰는 계산은 `AL`(아래)을 쓴다. 난수는 `AL.rng(seed)`만 쓰고 `Math.random`은 쓰지 않는다. “다시 뽑기”는 시드를 1 올린다. 페이지를 열면 빈 화면이 아니라 의미 있는 첫 장면이 보여야 한다.
- 단계 진행은 `ST.stepper`로 한다(직접 버튼을 만들지 않는다). 자동 재생은 화면 밖에서 멈추고, `prefers-reduced-motion`이면 스스로 시작하지 않는다(`ST.stepper`가 처리한다). 그 밖의 애니메이션은 `ST.loop`를 쓴다.
- 슬라이더를 움직일 때마다 다시 계산하므로 한 번의 계산은 50 ms 안팎으로 끝나게 한다. 큰 n의 연산 횟수 곡선은 `record: false`로 세거나, 버튼으로 실행하거나 `ST.loop`로 나눠 누적한다.
- 슬라이더와 입력의 **모든 값**에서 NaN·Infinity·undefined가 나오지 않아야 한다(원소 0개·1개, 정점 1개, 닿을 수 없는 정점, 빈 문자열, 패턴이 본문보다 긴 경우 처리. 무한대가 맞는 값이면 “∞”, “닿을 수 없음”처럼 글자로 쓴다). 독자가 직접 만든 입력(끌기·클릭·타자)도 마찬가지다.
- 점을 끌 때는 `ST.drag`, 값을 읽을 때는 `ST.tip`을 쓴다. 손가락으로도 조작할 수 있어야 한다.
- 색: `ST.palette()`의 `c1`~`c5`를 **항상 같은 순서·같은 의미**로 쓴다. 비교할 알고리즘·방법이 둘 이상이면 첫째 = `c1`, 둘째 = `c2`, 셋째 = `c3`…. 한 단계씩 보여 주는 그림에서는 **지금 보는(비교 중인) 칸 = `accent`**, **확정된(정렬된·방문을 마친) 칸 = `ok`**, **후보·큐에 든 것 = `c2`**, 아직 손대지 않은 것 = `faint`/`surface`로 통일한다. 좋고 나쁨(맞음/틀림, 성공/충돌)은 `ok`/`warn`/`bad`로 표시하되 글자나 모양도 함께 쓴다. 글자는 `text`/`dim` 색으로 쓴다. 막대 축은 0에서 시작하고, 축 이름과 단위를 쓴다. 연산 횟수처럼 범위가 큰 값은 로그 축을 쓰고 밝힌다.
- 모바일(폭 약 330px)에서도 글자가 겹치지 않게 `w < 480`을 확인하고, 배열 칸·그래프·표처럼 가로로 긴 그림은 글자를 줄이거나 원소 수를 줄인다.

## JS 헬퍼
`js/common.js`(전역 `ST`) — OSBook·StatBook과 같고 `ST.stepper`가 더해졌다.
- `ST.canvas("#id" 또는 요소, (ctx, w, h) => {}, {aspect, height, minHeight, maxHeight})` → `{redraw()}`. 만들 때 즉시 한 번 그리므로, **그리기에 쓰는 변수와 컨트롤을 먼저 만든다.**
- `ST.stepper("id", {total: () => 단계 수, onStep: (k) => {}, speed: 초당 단계, autoplay})` → `{k(), set(k), reset(), refresh(), play(), pause(), playing()}`. 만들 때 `onStep(0)`을 부른다. 입력이 바뀌면 기록을 다시 만들고 `sp.reset()`(처음부터) 또는 `sp.refresh()`(같은 단계 유지)를 부른다. **`onStep`이 캔버스를 다시 그리므로 `ST.canvas`를 먼저 만들거나, 그리기 함수가 아직 없는 경우를 견디게 쓴다.**
- `ST.chart(ctx, box|null, {x:[a,b], y:[a,b], logX, logY, xLabel, yLabel, xTicks, yTicks, xFmt, yFmt, series:[{data:[[x,y]], color, width, dash, fill}], vlines:[{x,color,label,dash}], hlines:[{y,…}], points:[{x,y,color,r,label}], bands:[{x0,x1,color}]})` → `{X, Y, box}`(데이터→픽셀). box는 `{x,y,w,h}`이며 아래쪽에 46px, 왼쪽에 58px 여백이 필요하다.
- `ST.bars(ctx, ch, [[x0, x1, y], …], {color | (i, bar) => color, alpha, gap})`, `ST.interval(ctx, ch, y, lo, hi, mid, {color, cap, r, width})`
- `ST.tip("#id", (x, y) => html|null)`, `ST.drag("#id", {hit(x, y) → 대상|null, move(대상, x, y), end, empty(x, y)})`(픽셀 좌표)
- `ST.loop(요소, (dt, t) => {})` → `{start, stop, toggle, running}`(화면에 보일 때만 돈다. 만들면 바로 시작한다)
- `ST.range(id, v => 글자, v => {})` → `get()`, `get.set(v)`. `ST.seg(id, v => {})` → `get()`, `get.set(v)`. `ST.stat(id, html)`
- 그리기 `ST.text(ctx, 글, x, y, {align, size, bold, color, mono, base})`, `ST.arrow(ctx, x1, y1, x2, y2, {color, lw, dash, head})`, `ST.box(ctx, x, y, w, h, {fill, stroke, text, size, bold, mono, color, r})`, `ST.rrect`
- 표기 `ST.fmt(x, 유효자리)`, `ST.num(x, 소수)`(천 단위 쉼표), `ST.pct(비율, 소수)`, `ST.kn(큰 수)`(만·억). 기타 `ST.palette()`(text, dim, faint, grid, axis, accent, accent2, ok, warn, bad, c1~c5, surface, border, onAccent …), `ST.color("accent")`, `ST.clamp/lerp/map`, `ST.onTheme(cb)`

`js/algo.js`(전역 `AL`) — 정확한 서명과 규칙은 파일의 주석을 본다. `scripts/check-algo.cjs`가 전수 탐색·교과서 예제·불변식으로 검사한다.
- 난수 `rng(seed)`: `r()`, `r.n r.exp r.int r.bern r.shuffle r.sample r.boot` 등 / 요약 `sum mean max min quantile median histogram`, 도우미 `range linspace sorted`
- 수와 표기 `log2`, `sup(n)`(위첨자), `big(x)`(1e9부터 a×10ⁿ), `dur(초)`(ns…년), `growth`(성장 함수 표), `factorial`, `binom`
- 배열 `makeArray(n, "random"|"perm"|"sorted"|"reversed"|"nearly"|"few"|"organ"|"sawtooth", seed, {max})`, `inversions`, `isSorted`, `val`
- 정렬 `sortTrace(arr, "selection"|"insertion"|"bubble"|"shell"|"merge"|"quick"|"heap"|"counting"|"radix", {pivot, scheme, cutoff, gaps, base, early, record, seed})` → `{ops, cmp, swaps, writes, out, maxDepth}`, `replay(arr, ops, k)` → `{a, sorted, range, pivot, last, gap, digit}`, `shellGaps(n, kind)`
- 탐색 `lowerBound(a, x, upper)` → `{idx, steps}`
- 자료구조 `PQ(cmp)`(이진 힙), `UF(n, {rank, compress})`(서로소 집합)
- 그래프(`{n, edges:[[u,v,w]], directed, xy}`) `adj`, `geoGraph(n, seed, {k, scale})`(연결된 무작위 도로망), `path(parent, t)`, `bfs`, `dfs(g, s, {all})`, `dijkstra(g, s, {target})`, `bellmanFord`, `floyd`, `topo`, `scc`, `kruskal`, `prim`, `maxflow(n, edges, s, t, {method})`
- DP `lcs`, `editDistance(a, b, {ins, del, sub})`, `knapsack(items, W)`, `coinChange(coins, amount)`, `lis`
- 문자열 `naiveSearch`, `kmpFail`, `kmpSearch`, `rabinKarp(t, p, {base, mod})`
- 기타 `huffman(freqs)`, `tourLength`, `nearestNeighbor`, `twoOpt`, `heldKarp`(n ≤ 13), `layoutBinary(root, {left, right})`(이진 트리 그리기 좌표)
- 한 장에서만 쓰는 계산(AVL 회전, 해시 테이블 탐사, KMP 단계 기록의 변형, N-퀸 탐색, 트라이, A* 등)은 그 장의 스크립트에 **최상위에서 두 칸 들여 쓴 이름 있는 함수**(`\n  function name(…) { … \n  }`)로 쓴다. 그래야 검사 스크립트가 `c.fn("name")`으로 꺼내 검증할 수 있다. 이 함수들은 DOM을 건드리지 않는 순수 계산이어야 하고, 쓸 수 있는 전역은 `AL`과 `ST.clamp/lerp/map`뿐이다. `js/algo.js`는 장을 쓰면서 고치지 않는다(필요한 공통 계산이 있으면 장 안에 두고 보고한다).

## 검사
본문에 적은 **모든 예제 계산값**(비교·교환 횟수, 표의 칸 값, 최단 거리, 흐름의 값, 해시 탐사 수, 거짓 양성률, 탐색한 노드 수, 시간 어림…)은 `scripts/check-<slug>.cjs`가 다시 계산해 확인한다. `scripts/lib/chapter.cjs`의 `check(slug)`를 쓴다(사용법은 파일 머리말). 본문 숫자를 바꾸면 검사도 같이 바뀌어야 한다. 장 안에서 새로 만든 계산 함수는 독립적인 방법(전수 탐색, 손으로 푼 작은 예, 정의대로 다시 짠 느린 구현, `AL`의 같은 기능)으로 검증한다. 직접 해보기의 정답 판정 함수도 검사한다.

```bash
node algo/scripts/check-structure.cjs shortest   # 구조 검사(slug를 빼면 전체)
node algo/scripts/check-shortest.cjs             # 숫자 검사
node algo/tools/math-check.mjs shortest          # 수식
node tools/browser-check.cjs algo/chapters/shortest   # 데스크톱·모바일 오류, 가로 넘침, NaN (저장소 루트에서)
npm test && npm run build                        # 서가 전체
```

검사가 걸려 넘어지기 쉬운 곳:
- `check-structure.cjs`는 스크립트가 찾는 id를 글자 그대로 읽는다. `$("cp-c" + i)`처럼 이어 붙인 id는 `#cp-c`로 읽혀 실패하므로 id 배열을 직접 적는다.
- 퀴즈 해설은 태그 앞에 평문이 10자 이상 있어야 한다.
- `chapter.cjs`의 `text`는 태그만 지우고 TeX 구분자(`\(`, `\[`)는 남긴다. 수식 안의 숫자는 `c.html.includes(...)`나 원문으로 확인한다.
- `ST.chart`는 y축 이름을 x = 14에 그린다. 왼쪽 여백이 좁으면 눈금 숫자와 겹친다.

## 용어집과 종합 퀴즈
`js/terms.js`의 `BOOK_GLOSSARY.terms`에 `{"ko","en","abbr","def","chapters":["slug"]}`로 추가한다. 본문의 용어에 뜻풀이가 자동으로 붙는다. 정의는 1~2문장으로, 그 자체로 이해되게 쓴다. 흔한 일반어(배열, 값, 함수 등 한 낱말)는 본문 곳곳에 밑줄이 생기므로 표제어로 넣지 않는다. 본문에서 다르게 쓰는 표기는 `ALGO_TERM_ALIAS`에 적는다.
종합 퀴즈는 `js/quiz.js`의 `ALGO_QUIZ`에 `[장 slug, 질문, 보기 4개, 정답 번호(0부터), 해설]`로 장마다 4문항씩 넣는다. 장 끝 확인 퀴즈와 겹치지 않는 문제로 쓴다.
