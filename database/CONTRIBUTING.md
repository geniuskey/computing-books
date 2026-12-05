# DatabaseBook 챕터 작성 가이드

## 기여물의 라이선스

기여하는 코드는 MIT, 교재 콘텐츠는 CC BY 4.0으로 제공하는 데 동의해야 합니다. HTML 안에 코드와 콘텐츠가 함께 있어도 각 부분에 해당하는 라이선스를 적용합니다. 적용 범위는 [라이선스 안내](LICENSE.md)를 참고하세요.

`index.html` + `chapters/<slug>.html` + 공통 `css/style.css`, `js/common.js`(전역 `ST`), `js/db.js`(전역 `DB`), `js/sql.js`(`DB`에 SQL 엔진과 예제 데이터를 붙인다)로 된 정적 사이트다. classic script만 쓴다(ES module 금지). canonical·Open Graph·KaTeX·분석 태그는 서가의 `tools/build.mjs`가 만들므로 **소스에 쓰지 않는다.** 구조와 컴포넌트는 AlgoBook(`../algo/`)·OSBook(`../os/`)과 같다. 헷갈리면 AlgoBook의 장(예: `../algo/chapters/shortest.html`, `../algo/chapters/tree.html`)을 본보기로 삼는다.

## 이 책의 약속: 읽기보다 돌려 보기
DatabaseBook은 **인터랙티브 요소를 최대한 많이** 넣는 책이다. 독자는 SQL을 읽기만 하지 않고 직접 고쳐 돌리고, 인덱스가 쪼개지는 순간을 한 단계씩 보고, 두 트랜잭션을 엇갈려 실행해 이상 현상을 직접 만들어 본다.
- 장마다 시뮬레이터 **6~8개**(최소 5개, 구조 검사가 막는다). 그중 **직접 해보기**(아래)가 1~2개 있어야 한다.
- 동작을 보여 주는 시뮬레이터(B+트리 분할, 조인 알고리즘, 2단계 잠금, ARIES 회복…)는 **한 단계씩**(`ST.stepper`) 진행하고, 가능하면 **의사 코드의 현재 줄**을 강조하고(`.codebox.trace`), **변수 값·상태 표**(`.vars`)를 함께 보여 준다.
- 성능을 보여 주는 시뮬레이터는 **행 수·선택도·버퍼 크기·동시 사용자 수 등을 바꿔** 페이지 I/O, 비교 횟수, 대기 시간을 실제로 세고, 이론 식과 겹쳐 그린다.
- 독자가 **입력을 직접 만들 수 있게** 한다: SQL 입력 칸(아래 `DB.sql`), 표의 칸을 눌러 값 바꾸기, 트랜잭션 연산 순서를 끌어 바꾸기, 키를 넣고 지우기, 함수 종속을 입력하기 등. 독자가 만든 입력에서도 시뮬레이터가 바르게 동작해야 한다(잘못된 SQL이면 오류 위치를 한국어로 알린다).
- 예측해 보기(`whatif`) 2~3개를 시뮬레이터 **앞**에 둔다.

### 직접 해보기(practice)
독자가 데이터베이스 시스템의 **선택을 직접 하는** 시뮬레이터다. 예: 질의 결과가 몇 행일지 맞히기, SQL을 직접 써서 요구한 결과표 만들기(결과를 정답 질의의 결과와 비교), B+트리에서 다음에 내려갈 자식 고르기, 이 스케줄이 충돌 직렬 가능한지 판정하기, 2PL에서 다음에 기다릴 트랜잭션 고르기, ARIES에서 재실행할 로그 레코드 고르기, 함수 종속으로 후보 키 찾기, 조인 순서 고르기.
- 머리 표시는 `<span class="sim-tag practice">직접 해보기</span>`(일반 시뮬레이터는 `<span class="sim-tag">SIMULATOR</span>`).
- 독자의 선택을 **실제로 계산한 답과 비교**해 맞으면 진행하고, 틀리면 왜 틀렸는지 한 문장으로 알려 준다(`.practice-msg.ok` / `.practice-msg.bad`). 정답을 보여 주는 “힌트” 버튼과 “새 문제” 버튼을 둔다. 맞힌 수 / 시도 수를 `.sim-readout`에 보여 준다.
- SQL을 써서 푸는 문제는 **결과 집합**을 정답 질의의 결과와 비교한다(ORDER BY가 없는 문제는 행 순서를 무시하고 비교한다). 다른 SQL이라도 결과가 같으면 정답이다.
- 마우스와 손가락 모두로 할 수 있어야 한다(캔버스 클릭은 `ST.drag`의 `empty`나 `pointerdown`, 버튼이면 더 좋다).

## 독자와 문체
- 독자는 **프로그래밍 기초를 알고 데이터베이스를 제대로 배운 적 없는 사람**이다: 컴퓨터공학 2~3학년, SQL을 대충 쓰고 있는 주니어 백엔드 개발자, 데이터 분석가. SQL을 처음 보는 사람도 4장부터 따라올 수 있게 쓴다. 자료구조(해시, 트리)는 AlgoBook에서 다뤘다고 보고 링크한다.
- **한국어 평서문(‘~다’)**. 짧고 구체적인 문장으로 쓴다. 과장, 감탄, 상투적인 도입(“데이터는 21세기의 석유다”)과 기계적인 나열을 피한다. 각 절은 구체적인 장면이나 질문에서 시작하고, 앞 문단이 다음 문단을 부르게 쓴다.
- 새 개념은 **장면·질문 → 직관(그림이나 시뮬레이션) → 정확한 정의 → 동작 원리(SQL·의사 코드) → 왜 맞는지(불변식·증명의 핵심) → 비용(실제 숫자 예) → 흔한 오해와 실무 판단** 순서로 설명한다. 정의는 쉬우면서도 **정확해야** 한다. 직관을 위해 틀린 말을 하지 않는다. 비유를 쓰면 비유가 어디서 깨지는지도 한 줄 적는다.
- 용어가 처음 나오면 `<span class="term">기본 키</span><span class="en">(primary key)</span>`처럼 원어를 함께 쓴다. 용어는 국내 대학 교재에서 널리 쓰는 말을 따른다: 데이터베이스 관리 시스템(DBMS), 스키마, 인스턴스, 데이터 독립성, 릴레이션, 튜플(행), 속성(열), 도메인, 차수, 슈퍼키, 후보 키, 기본 키, 대체 키, 외래 키, 개체 무결성, 참조 무결성, 널(NULL), 3값 논리, 관계 대수, 선택, 투영, 카티션 곱, 자연 조인, 세타 조인, 외부 조인, 세미 조인, 안티 조인, 나눗셈, 집계 함수, 그룹화, 서브쿼리, 상관 서브쿼리, 뷰, 윈도 함수, 공통 테이블 식(CTE), 개체-관계(ER) 모델, 개체, 약한 개체, 관계, 카디널리티 비율, 참여 제약, 함수 종속, 암스트롱 공리, 속성 폐포, 최소 커버, 정규형(1NF·2NF·3NF·BCNF), 이상 현상, 무손실 분해, 종속성 보존, 비정규화, 페이지, 슬롯 페이지, 힙 파일, 버퍼 풀, 더티 페이지, 교체 정책, B+트리, 팬아웃, 클러스터형 인덱스, 보조 인덱스, 커버링 인덱스, 선택도, LSM 트리, 멤테이블, SSTable, 컴팩션, 쓰기 증폭, 반복자 모델, 외부 병합 정렬, 중첩 루프 조인, 해시 조인, 정렬 병합 조인, 비용 모델, 히스토그램, 카디널리티 추정, 실행 계획, 트랜잭션, 원자성·일관성·격리성·지속성(ACID), 격리 수준, 갱신 손실, 더티 읽기, 반복 불가능 읽기, 팬텀, 스케줄, 직렬 가능성, 충돌 직렬 가능, 우선순위 그래프, 2단계 잠금(2PL), 공유 잠금, 배타 잠금, 교착 상태, 대기 그래프, 다중 버전 동시성 제어(MVCC), 스냅숏 격리, 쓰기 치우침, 선행 기록 로그(WAL), 로그 순서 번호(LSN), 체크포인트, 재실행, 취소, 복제, 리더·팔로워, 복제 지연, 정족수, 파티셔닝, 샤딩, 일관 해싱, 2단계 커밋, 합의.
- **‘카디널리티’는 두 뜻**으로 쓰인다(ER 모델의 대응 수 1:N, 최적화의 행 수). 처음 쓸 때 어느 뜻인지 밝힌다. **‘일관성’도 두 뜻**이다(ACID의 C는 제약을 지키는 것, CAP의 C는 선형화 가능성). 섞어 쓰지 않는다.
- **SQL 방언**: 본문 SQL은 표준 SQL에 가깝게, 문법이 갈리는 곳은 **PostgreSQL**을 기준으로 쓰고 다른 DBMS(MySQL·SQLite·Oracle·SQL Server)의 차이는 확실한 것만 한 줄로 덧붙인다. 키워드는 대문자, 테이블·열 이름은 소문자 snake_case. 이 책의 시뮬레이터가 돌리는 SQL은 `DB.sql`(js/sql.js)이 지원하는 부분 집합이다. 본문의 SQL 예제는 가능하면 `DB.sql`로 실제로 돌려 결과를 확인하고, 검사 스크립트에서도 다시 돌린다.
- **하드웨어 가정**: 시간 어림에 쓰는 값은 **가정한 값**임을 밝힌다. 이 책의 기본 가정: 페이지 8 KB(PostgreSQL의 기본값. MySQL InnoDB는 16 KB), 메모리 접근 100 ns, SSD 임의 읽기 100 µs(0.1 ms), HDD 임의 읽기 10 ms, 순차 읽기 HDD 100 MB/s·SSD 1 GB/s, 데이터센터 안 왕복 0.5 ms, 대륙 간 왕복 150 ms. 실제 장비는 자릿수가 다를 수 있다. 실제 측정값을 지어내지 않는다.
- 이 책의 공통 사례는 **가상의 온라인 서점 ‘책다락’**이다. 장마다 필요한 만큼만 쓰고, 억지로 끼워 넣지 않는다(은행 이체·좌석 예매·게시판·센서 기록 사례도 섞는다). 책다락의 기준 숫자: 회원 1,200,000명, 도서 300,000종, 저자 150,000명, 출판사 6,000곳, 누적 주문 24,000,000건, 주문 상품 행(order_items) 48,000,000행, 리뷰 5,000,000건, 하루 주문 약 30,000건, 피크 때 초당 주문 40건과 초당 페이지 조회 2,500건, 물류 창고 3곳. 가상의 서비스라고 처음 쓰는 장에서 밝힌다. 시뮬레이터용 작은 예제 데이터는 `DB.sample()`(js/sql.js)의 ‘책다락 미니’를 쓴다.
- **실제 사건·연구·제품·수치를 인용하면 연도와 출처를 정확히 쓴다.** 확신이 없는 사실·수치·인용은 쓰지 않거나 가상의 예로 바꾼다. 원자료가 없는 “어느 연구에 따르면”은 금지한다. 역사(코드의 관계형 모델 논문 1970, 첸의 ER 모델 1976, 바이어·맥크레이트의 B-트리 1972, IBM System R과 SEQUEL 1974, 셀린저의 비용 기반 최적화 1979, 에스와란 등의 2단계 잠금 1976, ACID라는 말 하더·로이터 1983, 베렌슨 등의 ANSI 격리 수준 비판 1995, 오닐 등의 LSM 트리 1996, ARIES 1992, 블룸 필터 1970, 일관 해싱 1997, CAP: 브루어 2000 강연·길버트·린치 증명 2002, Raft 2014, 램포트의 Paxos 논문 출판 1998, 카힐 등의 직렬 가능 스냅숏 격리 2008, PostgreSQL 9.1의 SSI 2011, SQL:1999의 재귀 질의, SQL:2003의 윈도 함수)는 확신하는 것만 쓴다. DBMS의 기본값·동작(예: PostgreSQL의 기본 격리 수준은 READ COMMITTED, MySQL InnoDB의 기본은 REPEATABLE READ, PostgreSQL의 REPEATABLE READ는 스냅숏 격리로 구현됨, Oracle에는 READ UNCOMMITTED가 없음)은 확실할 때만 버전과 함께 쓴다.
- 자주 틀리는 표현을 조심한다:
  - “NULL = NULL은 참” ✗ → 결과는 UNKNOWN이고 WHERE는 TRUE인 행만 남긴다. `IS NULL`을 쓴다 ○
  - “COUNT(*)와 COUNT(열)은 같다” ✗ → COUNT(열)은 NULL을 세지 않는다 ○
  - “SQL은 쓴 순서대로 실행된다” ✗ → 논리적 처리 순서는 FROM → WHERE → GROUP BY → HAVING → SELECT → ORDER BY → LIMIT이고, 실제 실행 순서는 옵티마이저가 정한다 ○
  - “ORDER BY 없이도 넣은 순서대로 나온다” ✗ → 순서는 보장되지 않는다 ○
  - “인덱스를 만들면 항상 빨라진다” ✗ → 선택도가 낮으면 전체 스캔이 낫고, 인덱스마다 쓰기 비용과 공간이 든다 ○
  - “B-트리는 이진 트리다” ✗ → 노드 하나가 페이지 하나이고 자식이 수백 개다 ○
  - “정규화는 높을수록 좋다” ✗ → 3NF·BCNF까지가 보통의 목표이고, 읽기 성능 때문에 일부러 비정규화하기도 한다. 그때는 중복을 맞추는 책임이 생긴다 ○
  - “조인은 느리니 피해야 한다” ✗ → 인덱스와 알맞은 조인 알고리즘이면 빠르다. 느린 원인은 대개 빠진 인덱스나 잘못된 카디널리티 추정이다 ○
  - “트랜잭션 안에 넣으면 동시성 문제가 사라진다” ✗ → 어떤 이상 현상을 막는지는 격리 수준에 달렸다 ○
  - “ACID의 C와 CAP의 C는 같다” ✗ ○
  - “스냅숏 격리는 직렬 가능하다” ✗ → 쓰기 치우침이 생길 수 있다 ○
  - “MVCC는 잠금을 전혀 쓰지 않는다” ✗ → 읽기와 쓰기는 서로 막지 않지만 같은 행을 쓰는 두 트랜잭션은 여전히 충돌한다 ○
  - “커밋하면 바뀐 페이지가 곧바로 데이터 파일에 쓰인다” ✗ → 커밋 때 디스크로 가는 것은 로그이고, 데이터 페이지는 나중에 쓰인다(노포스) ○
  - “복제가 있으면 백업은 필요 없다” ✗ → 실수로 지운 데이터도 그대로 복제된다 ○
  - “NoSQL은 스키마가 없다” ✗ → 쓸 때 검사하지 않을 뿐 읽을 때 스키마가 있다(schema-on-read) ○
  - “2단계 커밋이면 장애에도 멈추지 않는다” ✗ → 조정자가 결정 후 죽으면 참여자가 막힌다(블로킹) ○
- 앞뒤 장의 개념은 `<a href="btree.html">10장</a>`처럼 링크로 잇는다. **다른 장으로 가는 링크에는 `#위치`를 붙이지 않는다**(장마다 따로 쓰므로 id를 미리 알 수 없다). 이미 다룬 개념을 다시 길게 설명하지 않는다. 다른 책은 서가 안 주소로 잇는다(그 파일이 실제로 있는지 확인한다): AlgoBook `../../algo/chapters/hash.html`·`tree.html`·`fastsort.html`·`dp.html`·`graph.html`, OSBook `../../os/chapters/fs.html`·`crash.html`·`locks.html`·`deadlock.html`·`paging.html`·`replace.html`·`io.html`, NetworkBook `../../network/chapters/tcp.html`·`datacenter.html`, StatBook `../../stat/chapters/summary.html`, AIBook `../../ai/chapters/vector.html`·`rag.html`, ComputerBook `../../computer/chapters/storage.html`·`memory.html`.

## 장 목록과 범위
01 intro · 02 relational · 03 algebra · 04 sql · 05 join · 06 window · 07 er · 08 normal · 09 storage · 10 btree · 11 indexdesign · 12 lsm · 13 exec · 14 optimizer · 15 txn · 16 locking · 17 mvcc · 18 recovery · 19 replication · 20 sharding · 21 olap · 22 nosql · 23 apps · 24 glossary. 제목과 설명은 `js/common.js`의 `CHAPTERS`에 있다. 장끼리 겹치지 않게 아래 경계를 지킨다(다른 장의 주제는 한두 문장으로 언급하고 링크한다).

| 장 | 다루는 것 | 다른 장으로 넘기는 것 |
|---|---|---|
| 01 intro | 스프레드시트·CSV 파일로 서점을 운영하면 생기는 문제(중복과 불일치, 동시에 고치기, 중간에 꺼지기, 원하는 질문을 할 때마다 프로그램 짜기, 권한), DBMS가 맡는 일, 데이터 모델과 스키마·인스턴스, 3단계 구조와 데이터 독립성(논리·물리), 선언적 질의(무엇을 vs 어떻게), DBMS의 구성 요소 지도(질의 처리기·저장 관리자·트랜잭션 관리자), 사용자 역할, 데이터베이스의 종류 개관(관계형·키-값·문서…), 책다락 소개와 책 전체 지도 | 관계형 모델(02), SQL(04), 트랜잭션(15) |
| 02 relational | 릴레이션(집합으로서의 표: 순서 없음, 중복 없음), 속성·도메인·차수·카디널리티, 스키마 표기, 키(슈퍼키·후보 키·기본 키·대체 키, 최소성), 자연 키와 대리 키, 외래 키와 참조 무결성(ON DELETE CASCADE·SET NULL·RESTRICT), 개체 무결성, 도메인·CHECK·UNIQUE·NOT NULL 제약, NULL의 여러 뜻과 3값 논리(진리표), 코드의 관계형 모델(1970) | 관계 대수(03), SQL 문법(04), 정규화(08) |
| 03 algebra | 닫힌 연산 체계, 선택 σ·투영 π·이름 바꾸기 ρ, 합집합·차집합·교집합(합병 가능성), 카티션 곱, 세타 조인·동등 조인·자연 조인, 외부 조인, 세미 조인·안티 조인, 나눗셈(“모든 ~을 산 회원”), 연산 트리, 같은 결과를 내는 식과 중간 결과 크기(선택을 아래로 밀기), 관계 대수와 SQL의 대응, 집합 의미와 백(중복 허용) 의미 | SQL 문법(04~05), 최적화의 재작성 규칙(14) |
| 04 sql | 한 테이블 질의: SELECT·FROM·WHERE, 비교·논리 연산과 NULL(IS NULL), LIKE·IN·BETWEEN, 계산 열과 별칭, DISTINCT, ORDER BY(NULL 위치)·LIMIT·OFFSET, 논리적 처리 순서, 집계 함수(COUNT(*) vs COUNT(열), 빈 집합의 SUM은 NULL), GROUP BY·HAVING(WHERE와의 차이), CASE, INSERT·UPDATE·DELETE(WHERE를 빠뜨린 UPDATE), CREATE TABLE과 제약 실습, 자료형 개관(정수·NUMERIC vs 부동소수점·문자열·날짜) | 조인(05), 윈도 함수(06), 트랜잭션(15) |
| 05 join | 여러 테이블: 내부 조인(ON·USING), 조인 조건을 빠뜨린 카티션 곱, 왼쪽·오른쪽·완전 외부 조인, 외부 조인에서 ON과 WHERE의 차이, 셀프 조인, 다대다 조인과 행이 불어나는 문제(팬아웃 후 SUM이 부풀기), 스칼라·IN·EXISTS 서브쿼리, 상관 서브쿼리, NOT IN과 NULL의 함정 vs NOT EXISTS, 파생 테이블, UNION·UNION ALL·INTERSECT·EXCEPT, 뷰 | 조인 알고리즘(13), 윈도 함수(06) |
| 06 window | 윈도 함수의 틀(OVER, PARTITION BY, ORDER BY), ROW_NUMBER·RANK·DENSE_RANK의 차이, 그룹별 상위 n개, LAG·LEAD(전일 대비), 누적 합과 이동 평균, 프레임(ROWS vs RANGE, 기본 프레임의 함정), NTILE, 집계 vs 윈도, WITH(CTE)로 질의 나누기, 재귀 CTE(분류 계층·조직도·날짜 생성)와 끝나는 조건, 재귀 질의의 반복 단계 | — |
| 07 er | 요구 사항에서 개체·속성·관계 찾기, 개체 집합과 키, 속성의 종류(단순·복합·다중 값·유도), 관계 집합과 카디널리티 비율(1:1·1:N·M:N), 참여 제약(전체·부분), 약한 개체와 식별 관계, 관계의 속성, 3항 관계, 일반화·특수화(상속 매핑 세 가지), ER 다이어그램을 테이블로 바꾸는 규칙, 표기법(첸·까마귀발), 설계의 흔한 실수 | 함수 종속·정규화(08) |
| 08 normal | 한 표에 다 넣었을 때의 이상 현상(삽입·삭제·갱신), 함수 종속, 암스트롱 공리, 속성 폐포 계산, 후보 키 찾기, 최소 커버, 1NF(원자 값), 2NF(부분 종속), 3NF(이행 종속), BCNF, BCNF 분해 알고리즘, 무손실 조인 분해(공통 속성이 키), 종속성 보존과 3NF 합성, BCNF와 3NF의 맞바꿈, 다치 종속·4NF는 짧게, 일부러 하는 비정규화와 그 대가 | — |
| 09 storage | 저장 장치 계층과 지연(가정한 값), 페이지(블록) 단위 I/O, 슬롯 페이지 구조(헤더·슬롯 배열·자유 공간), 레코드 형식(고정·가변 길이, NULL 비트맵), 힙 파일과 빈 공간 관리, 레코드 ID(페이지, 슬롯), 큰 값(TOAST·오버플로)은 짧게, 버퍼 풀(프레임·페이지 테이블·고정 횟수·더티 비트), 교체 정책(LRU·클럭·MRU, 순차 넘침과 LRU-K), 운영체제 페이지 캐시와의 관계, 행 저장 vs 열 저장(개요) | B+트리(10), 열 저장의 자세한 내용(21), 로그(18) |
| 10 btree | 정렬된 파일과 이분 탐색의 한계, 다단계 인덱스, B+트리의 구조(내부 노드·리프·형제 연결), 탐색(내려가며 읽은 페이지 수), 범위 검색, 삽입과 리프·내부 노드 분할(키 복사 vs 올리기), 루트 분할과 높이 증가, 삭제(빌려오기·합치기), 팬아웃과 높이(키 8바이트·포인터 8바이트·8 KB 페이지의 계산), 채움 비율, 대량 적재(bulk loading), B-트리와 B+트리의 차이 | 인덱스 고르기(11), 동시성 제어는 다루지 않음 |
| 11 indexdesign | 인덱스 스캔 vs 전체 스캔(선택도와 손익분기점, 임의 I/O), 클러스터형 인덱스와 보조 인덱스(InnoDB의 기본 키 클러스터링, PostgreSQL의 힙+인덱스), 복합 인덱스와 열 순서(가장 왼쪽 접두사 규칙, 등호 먼저 범위 나중), 커버링 인덱스와 인덱스 전용 스캔, 정렬을 피하는 인덱스, 함수·표현식 인덱스, 부분 인덱스, 해시 인덱스(등호만), 인덱스를 못 쓰는 질의(열에 함수 적용·앞이 %인 LIKE·암묵적 형변환), 쓰기 비용과 인덱스 개수, 인덱스 고르기 판단 순서 | 최적화기의 선택(14), LSM(12) |
| 12 lsm | 제자리 갱신(B+트리)과 덧붙이기 쓰기, 멤테이블·WAL·SSTable(정렬된 불변 파일), 읽기 경로(여러 단계 확인), 블룸 필터(거짓 양성률 계산), 컴팩션(크기 계층 vs 단계 계층), 쓰기·읽기·공간 증폭의 계산과 RUM 맞바꿈, 삭제와 묘비, LSM을 쓰는 시스템(LevelDB·RocksDB·Cassandra 등, 확실한 것만) | — |
| 13 exec | 질의 계획 트리와 반복자 모델(open·next·close, 파이프라인과 블로킹 연산자), 순차 스캔·인덱스 스캔·비트맵 스캔 개요, 외부 병합 정렬(런 생성·병합 단계 수·I/O 식), 중복 제거와 그룹화(정렬 vs 해시), 조인 알고리즘: 단순 중첩 루프·블록 중첩 루프·인덱스 중첩 루프·정렬 병합·해시 조인(빌드·탐사, 그레이스 해시 조인의 파티션), 각 알고리즘의 페이지 I/O 식과 버퍼 크기 B의 영향, 벡터화·컴파일 실행은 한 문단 | 최적화기(14), 열 저장 실행(21) |
| 14 optimizer | 같은 질의의 여러 계획, 논리 재작성(선택·투영 밀기, 서브쿼리 풀기), 비용 모델(I/O + CPU), 통계(행 수·고유값 수·NULL 비율·최솟값·최댓값), 선택도 추정(균등 분포·독립 가정), 히스토그램(등폭·등깊이), 상관된 열에서의 과소 추정, 조인 크기 추정, 조인 순서 공간의 크기와 동적 계획법(셀린저, 왼쪽 깊은 트리), EXPLAIN·EXPLAIN ANALYZE 읽기(예상 행 vs 실제 행), 통계가 오래됐을 때, 힌트와 계획 고정은 짧게 | — |
| 15 txn | 이체 예제와 트랜잭션의 필요, BEGIN·COMMIT·ROLLBACK, ACID 각각의 뜻과 누가 보장하는가, 트랜잭션 상태, 동시 실행이 필요한 이유, 이상 현상(갱신 손실, 더티 읽기, 반복 불가능 읽기, 팬텀, 쓰기 치우침 예고), SQL 표준 격리 수준 네 가지와 막는 이상 현상 표, DBMS별 기본값(확실한 것만), 베렌슨 등(1995)의 비판, 애플리케이션에서의 대처(SELECT … FOR UPDATE, 원자적 UPDATE, 낙관적 버전 열), 저장점은 짧게 | 구현: 잠금(16), MVCC(17), 회복(18) |
| 16 locking | 스케줄과 직렬 스케줄, 충돌하는 연산(읽기-쓰기·쓰기-쓰기), 충돌 동등과 충돌 직렬 가능성, 우선순위 그래프와 사이클, 뷰 직렬 가능성은 짧게, 회복 가능·연쇄 철회 방지·엄격 스케줄, 공유·배타 잠금과 호환 행렬, 2단계 잠금(증가·감소 단계)과 왜 직렬 가능성을 보장하는가, 엄격한 2PL, 교착 상태(대기 그래프, 탐지와 희생자 선택, 타임아웃, wait-die·wound-wait), 잠금 단위와 의도 잠금(IS·IX·SIX), 팬텀과 범위 잠금(다음 키 잠금) | MVCC(17) |
| 17 mvcc | 쓰기마다 새 버전, 버전 사슬(xmin·xmax 또는 시작·끝 타임스탬프), 스냅숏과 가시성 규칙, 읽기 일관성(문장 단위 vs 트랜잭션 단위 스냅숏), 스냅숏 격리와 첫 커밋 승리 규칙, 쓰기 치우침(당직 의사 예제), 직렬 가능 스냅숏 격리(SSI)의 위험 구조(rw 의존 두 개), 오래된 버전 청소(VACUUM·퍼지)와 긴 트랜잭션의 비용, PostgreSQL(힙에 버전)과 InnoDB(언두 로그) 방식 비교(확실한 것만), 타임스탬프 순서 기법은 짧게 | — |
| 18 recovery | 장애의 종류(트랜잭션·시스템·매체), 버퍼 관리 정책(스틸/노스틸·포스/노포스)과 필요한 로그(언두·리두), 선행 기록 로그 규칙, 로그 레코드(LSN·prevLSN·이전 값·새 값), 커밋과 그룹 커밋, fsync, 페이지 LSN, 체크포인트(퍼지 체크포인트), ARIES 세 단계(분석·재실행·취소)와 보상 로그 레코드(CLR), 회복 중 다시 장애가 나면, 백업과 시점 복구(PITR), 운영체제의 저널링과의 비교 | 복제의 로그 전송(19) |
| 19 replication | 복제의 목적(가용성·읽기 확장·지역 가까이), 리더-팔로워 복제, 동기·비동기·반동기, 복제 로그(문장 기반·행 기반·WAL 전송), 복제 지연과 이상한 읽기(자기 쓰기 읽기, 단조 읽기, 일관된 접두사 읽기), 장애 조치와 스플릿 브레인, 펜싱, 다중 리더와 쓰기 충돌(마지막 쓰기 승리의 손실), 리더 없는 복제와 정족수(w + r > n), 읽기 복구 | 샤딩·합의(20) |
| 20 sharding | 데이터가 한 대에 안 들어갈 때, 수직 분할과 수평 분할, 범위 파티셔닝과 해시 파티셔닝, 핫스팟(유명 저자의 신간), 일관 해싱과 가상 노드(재분배되는 키의 비율), 파티션 키 고르기, 보조 인덱스의 분산(로컬 vs 글로벌), 여러 샤드에 걸친 질의, 분산 트랜잭션과 2단계 커밋(준비·커밋, 블로킹), 합의의 필요와 Raft의 개요(리더 선출·로그 복제·과반수), CAP와 PACELC, 분산 SQL 데이터베이스 개관(확실한 것만) | — |
| 21 olap | OLTP와 OLAP의 차이(질의 모양·데이터 크기), 행 저장과 열 저장의 I/O 비교, 열 압축(사전·런 길이·비트 패킹·델타)과 압축률 계산, 존 맵(최솟값·최댓값으로 건너뛰기), 벡터화 실행, 스타 스키마와 눈송이 스키마, 사실·차원 테이블, 큐브·롤업(GROUP BY ROLLUP·CUBE), 구체화 뷰와 갱신, ETL·ELT와 데이터 웨어하우스·레이크는 짧게 | — |
| 22 nosql | 관계형 밖의 모델이 나온 이유, 키-값 저장소, 문서 데이터베이스(내장 vs 참조, 조인이 없을 때), 와이드 컬럼(파티션 키·정렬 키 설계), 그래프 데이터베이스(관계 탐색: 조인 반복 vs 그래프 순회), 시계열 데이터베이스(시간 파티셔닝·다운샘플링), 검색 엔진의 역색인, 벡터 검색(유사도·근사 최근접 이웃 개요), 스키마 쓰기 vs 스키마 읽기, 모델 고르기 판단 순서 | — |
| 23 apps | 커넥션 비용과 커넥션 풀(풀 크기와 대기), ORM과 N+1 질의, 배치와 왕복 횟수, 페이지네이션(OFFSET의 비용 vs 키셋), SQL 인젝션과 준비된 문장, 애플리케이션 수준 동시성(재시도·멱등성 키), 느린 쿼리 진단 순서(로그 → EXPLAIN → 인덱스 → 질의 고치기), 캐시(캐시 어사이드와 무효화), 온라인 스키마 변경과 마이그레이션, 백업 점검 | — |

## 장의 분량
- 본문 절 5~8개(각 절은 깊이 있게), 시뮬레이터 6~8개(그중 직접 해보기 1~2개), 개념 그림(SVG) 3~5개, 예측해 보기 2~3개, 핵심 정리 6~8개, 확인 퀴즈 6~8문항.
- 개념마다 **SQL 또는 의사 코드**를 `<pre class="codebox">`로 싣는다. SQL은 위의 방언 규칙을 따른다. 애플리케이션 코드가 필요하면 파이썬 3.x의 실제 문법(표준 라이브러리 `sqlite3` 등)을 쓴다. 코드는 실제로 돌아가야 한다.
- 실무와 이어지는 곳에는 **판단 순서**(`ol.steps-box`)를 넣는다(예: “인덱스를 만들지 정하기”, “격리 수준 고르기”, “느린 쿼리 진단하기”).

## head 템플릿
```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<title>B+트리 인덱스 · DatabaseBook</title>
<meta name="description" content="한 문장 설명(30~180자, 이 줄은 혼자 있어야 한다)">
<link rel="stylesheet" href="../css/style.css">
<script src="../js/common.js"></script>
<script src="../js/db.js"></script>
<script src="../js/sql.js"></script>
<style>/* 이 장에만 필요한 스타일(없으면 생략) */</style>
<link rel="stylesheet" href="../../shared/css/book-shell.css">
<script defer src="../../shared/js/book-shell.js" data-book="database"></script>
</head>
<body data-chapter="btree">
<main class="chapter">
  <header class="chapter-hero">
    <div class="eyebrow">Chapter 10</div>
    <h1>B+트리 인덱스</h1>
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
`<title>`은 `CHAPTERS`의 제목과 글자가 같아야 한다(`&`는 `&amp;`). SQL 엔진을 쓰지 않는 장도 `sql.js`를 불러 둔다(예제 데이터를 쓸 수 있게).

## 수식
- 정적 HTML에만 쓴다: 인라인 `\( … \)`, 블록 `<div class="formula">\[ … \]<div class="where">기호 설명</div></div>`. 빌드가 KaTeX로 그린다. **스크립트가 만드는 글자에는 TeX를 쓰지 않는다**(유니코드 ×, ÷, ≤, ≥, ², √, ⌈⌉, ⌊⌋, σ, π, ⋈, ∪, ∩, −, →, log₂를 쓴다).
- 수식 안의 `<`는 `\lt`, `&`는 `&amp;`로 쓴다. 한글은 `\text{페이지 수}`처럼 감싼다. 달러 기호는 쓰지 않는다.
- 관계 대수 기호: 선택 `\sigma`, 투영 `\pi`, 조인 `\bowtie`, 이름 바꾸기 `\rho`, 나눗셈 `\div`, 세미 조인 `\ltimes`, 왼쪽 외부 조인은 `⟕`를 본문 글자로(수식 밖) 쓴다.
- SVG `<text>`, `<code>`, `<pre>`, 버튼(`.opt`) 안에는 TeX를 쓰지 않는다.
- `node database/tools/math-check.mjs <slug>`로 빌드와 같은 KaTeX가 수식을 읽는지 확인한다.

## 컴포넌트
AlgoBook과 같다(`../algo/CONTRIBUTING.md`의 ‘컴포넌트’ 절). 요약:
- 그림: `<figure class="diagram"><svg viewBox="0 0 800 300" role="img" aria-label="그림 설명">…</svg><figcaption><b>그림 10-1.</b> 설명</figcaption></figure>`. 넓은 그림은 `<div style="overflow-x:auto"><svg style="min-width:560px" …></svg></div>`. width/height 속성은 쓰지 않는다. SVG 클래스: 글자 `.t .t-dim .t-mono .t-acc`, 선 `.s-line .s-axis .s-acc .s-acc2`, 면 `.f-surface .f-elev .f-acc .f-acc2 .f-acc-soft .f-acc2-soft .f-ok-soft .f-warn-soft .f-bad-soft`. 다른 색은 `var(--c1)`~`var(--c5)`, `var(--on-accent)`. **색을 16진수로 쓰지 않는다**(구조 검사가 막는다). 그림 속 표·트리·계획의 값도 계산한 값을 쓴다(검사 스크립트가 확인한다).
- 시뮬레이터: `<div class="sim" id="sim-…">` 안에 `.sim-head`(`.sim-tag` + `h3`), `.sim-body`(`.split`이면 그림 + 의사 코드, `.side`면 그림 + 조작부), `.vars`, `.legend`, `.sim-controls`(`.ctrl`, `.seg`, `.stepper`), `.sim-readout`(`.stat` > `.k`·`.v`), `.sim-note`(“해볼 것:”과 모형의 가정). 시뮬레이터 id는 `sim-`으로 시작하고, 다른 id는 장 안에서 짧은 접두어로 구분한다. 추가 표는 `.sim-panel`, 실행 기록은 `.log`, 배열 칸은 `.cells`·`.cell`(`.hot .hot2 .ok .bad .warn`).
- `.codebox.trace` 안의 줄은 `<span class="ln">…</span>`으로 하나씩 감싸고, 스크립트가 지금 줄에 `on` 클래스를 붙인다.
- **SQL 입력 칸**: `<textarea class="sql-input" id="xx-sql" spellcheck="false" rows="4">SELECT …</textarea>`와 실행 버튼, 결과는 `.sim-panel` 안의 `<div class="table-wrap"><table class="result">`로 그린다. 공통 그리기 함수 `DB.renderResult(result, {maxRows, highlight})` → HTML 문자열(오류면 오류 상자)을 쓴다. 이 장에만 필요한 스타일은 `<style>`에 둔다.
- 콜아웃 `.callout`(기본) `.tip` `.warn` `.analogy` `.deep`, 표 `<div class="table-wrap"><table>…</table></div>`(숫자 칸 `td.num`), 판단 순서 `<ol class="steps-box">`, 코드 `<pre class="codebox">`(`<span class="k">` 키워드, `.c` 주석, `.s` 문자열, `.n` 숫자. `<`는 `&lt;`, `&`는 `&amp;`).
- 예측해 보기(시뮬레이터 **앞**):
```html
<div class="whatif quiz-q"><div class="wi-head">예측해 보기</div><p class="wi-q">질문</p><p class="wi-hint">어느 시뮬레이터로 확인할지</p><div class="opts">
  <button class="opt">…</button><button class="opt" data-correct>…</button>
</div><div class="quiz-exp">해설</div></div>
```
- 퀴즈: `<div class="quiz-q"><p>질문</p><div class="opts"><button class="opt">…</button>…</div><div class="quiz-exp">해설(왜 다른 보기가 틀렸는지도)</div></div>`. 보기는 4개, 정답은 `data-correct` 하나다. **정답 위치를 고루 섞고, 정답만 유난히 길지 않게 쓴다.** 용어 암기보다 상황 판단, 짧은 손 계산(결과 행 수, 페이지 I/O, 트리 높이, 폐포), SQL·스케줄의 버그 찾기를 묻는다.

## 시뮬레이터 원칙
- **진짜로 계산한다.** SQL은 `DB.sql`이 실제로 실행하고, B+트리는 실제로 노드를 쪼개고, 버퍼 풀은 실제로 참조열을 돌리며 적중을 세고, 2PL은 실제 잠금 표로 대기를 정한다. 결과를 미리 정해 둔 애니메이션은 금지한다. 한 단계씩 보여 줄 때는 **끝까지 한 번 실행하며 사건 목록(trace)을 기록하고, 단계 k의 상태는 기록을 k번째까지 재생해 만든다.**
- 여러 장이 쓰는 계산은 `DB`(아래)를 쓴다. 난수는 `DB.rng(seed)`만 쓰고 `Math.random`은 쓰지 않는다. “다시 뽑기”는 시드를 1 올린다. 페이지를 열면 빈 화면이 아니라 의미 있는 첫 장면이 보여야 한다.
- 단계 진행은 `ST.stepper`로 한다(직접 버튼을 만들지 않는다). 그 밖의 애니메이션은 `ST.loop`를 쓴다.
- 슬라이더를 움직일 때마다 다시 계산하므로 한 번의 계산은 50 ms 안팎으로 끝나게 한다.
- 슬라이더와 입력의 **모든 값**에서 NaN·Infinity·undefined가 나오지 않아야 한다(행 0개, 빈 결과, 버퍼 1개, 트랜잭션 1개, 잘못된 SQL, 빈 입력). 무한대가 맞는 값이면 글자로 쓴다.
- 점을 끌 때는 `ST.drag`, 값을 읽을 때는 `ST.tip`을 쓴다. 손가락으로도 조작할 수 있어야 한다.
- 색: `ST.palette()`의 `c1`~`c5`를 **항상 같은 순서·같은 의미**로 쓴다. 비교할 방법이 둘 이상이면 첫째 = `c1`, 둘째 = `c2`…. 트랜잭션을 색으로 구분할 때는 T1 = `c1`, T2 = `c2`, T3 = `c3`로 책 전체에서 통일한다. 한 단계씩 보여 주는 그림에서는 **지금 보는 것 = `accent`**, **확정된(끝난) 것 = `ok`**, **후보·대기 중 = `c2`**, 아직 손대지 않은 것 = `faint`/`surface`. 좋고 나쁨은 `ok`/`warn`/`bad`로 표시하되 글자나 모양도 함께 쓴다. 막대 축은 0에서 시작하고, 축 이름과 단위를 쓴다. 범위가 큰 값은 로그 축을 쓰고 밝힌다.
- 모바일(폭 약 330px)에서도 글자가 겹치지 않게 `w < 480`을 확인하고, 넓은 표·트리는 글자를 줄이거나 원소 수를 줄인다.

## JS 헬퍼
`js/common.js`(전역 `ST`) — AlgoBook과 같다. `ST.canvas`, `ST.stepper`, `ST.chart`, `ST.bars`, `ST.tip`, `ST.drag`, `ST.loop`, `ST.range`, `ST.seg`, `ST.stat`, `ST.text`, `ST.arrow`, `ST.box`, `ST.rrect`, `ST.fmt`, `ST.num`, `ST.pct`, `ST.kn`, `ST.palette()`, `ST.color`, `ST.clamp/lerp/map`, `ST.onTheme`. 서명은 `../algo/CONTRIBUTING.md`의 ‘JS 헬퍼’ 절을 본다. **`ST.canvas`는 만들 때 즉시 그리므로 그리기에 쓰는 변수와 컨트롤을 먼저 만든다. `ST.stepper`는 만들 때 `onStep(0)`을 부른다.**

`js/db.js`·`js/sql.js`(전역 `DB`) — 정확한 서명과 규칙은 파일 머리의 주석을 본다. `scripts/check-db.cjs`가 전수 탐색·교과서 예제·불변식으로 검사한다. 목록은 ‘DB API’ 절(아래)에 있다.
- 한 장에서만 쓰는 계산(LSM 컴팩션, ARIES 단계, 일관 해싱, 정족수 시뮬레이션, 열 압축 등)은 그 장의 스크립트에 **최상위에서 두 칸 들여 쓴 이름 있는 함수**(`\n  function name(…) { … \n  }`)로 쓴다. 그래야 검사 스크립트가 `c.fn("name")`으로 꺼내 검증할 수 있다. 이 함수들은 DOM을 건드리지 않는 순수 계산이어야 하고, 쓸 수 있는 전역은 `DB`와 `ST.clamp/lerp/map`뿐이다. `js/db.js`·`js/sql.js`는 장을 쓰면서 고치지 않는다(필요한 공통 계산이 있으면 장 안에 두고 보고한다. 버그를 찾으면 보고한다).

## 검사
본문에 적은 **모든 예제 계산값**(질의 결과의 행 수와 값, 페이지 I/O, 트리 높이, 버퍼 적중률, 폐포와 후보 키, 직렬 가능 여부, 시간 어림…)은 `scripts/check-<slug>.cjs`가 다시 계산해 확인한다. `scripts/lib/chapter.cjs`의 `check(slug)`를 쓴다(사용법은 파일 머리말: `const { DB, check } = require("./lib/chapter.cjs")`). 본문 숫자를 바꾸면 검사도 같이 바뀌어야 한다. 장 안에서 새로 만든 계산 함수는 독립적인 방법(전수 탐색, 손으로 푼 작은 예, 정의대로 다시 짠 느린 구현, `DB`의 같은 기능)으로 검증한다. 직접 해보기의 정답 판정 함수도 검사한다. 본문의 SQL 예제와 그 결과표는 `DB.sql`로 다시 돌려 확인한다.

```bash
node database/scripts/check-structure.cjs btree   # 구조 검사(slug를 빼면 전체)
node database/scripts/check-btree.cjs             # 숫자 검사
node database/tools/math-check.mjs btree          # 수식
node tools/browser-check.cjs database/chapters/btree   # 데스크톱·모바일 오류, 가로 넘침, NaN (저장소 루트에서)
npm test && npm run build                         # 서가 전체
```

검사가 걸려 넘어지기 쉬운 곳:
- `check-structure.cjs`는 스크립트가 찾는 id를 글자 그대로 읽는다. `$("cp-c" + i)`처럼 이어 붙인 id는 `#cp-c`로 읽혀 실패하므로 id 배열을 직접 적는다.
- 퀴즈 해설은 태그 앞에 평문이 10자 이상 있어야 한다.
- `chapter.cjs`의 `text`는 태그만 지우고 TeX 구분자(`\(`, `\[`)는 남긴다. 수식 안의 숫자는 `c.html.includes(...)`나 원문으로 확인한다.
- `ST.chart`는 y축 이름을 x = 14에 그린다. 왼쪽 여백이 좁으면 눈금 숫자와 겹친다.
- 구조 검사는 스크립트 안의 `"#abc"` 같은 16진수 색 문자열을 막는다. SQL 문자열이나 정규식에 `#`과 16진수 글자가 붙어 나오지 않게 한다.

## 용어집과 종합 퀴즈
`js/terms.js`의 `BOOK_GLOSSARY.terms`에 `{"ko","en","abbr","def","chapters":["slug"]}`로 추가한다. 본문의 용어에 뜻풀이가 자동으로 붙는다. 정의는 1~2문장으로, 그 자체로 이해되게 쓴다. 흔한 일반어(표, 값, 질의 등 한 낱말)는 본문 곳곳에 밑줄이 생기므로 표제어로 넣지 않는다. 본문에서 다르게 쓰는 표기는 `DB_TERM_ALIAS`에 적는다. 같은 용어를 두 장에서 넣지 않는다(처음 정의하는 장이 넣는다).
종합 퀴즈는 `js/quiz.js`의 `DB_QUIZ`에 `[장 slug, 질문, 보기 4개, 정답 번호(0부터), 해설]`로 장마다 4문항씩 넣는다. 장 끝 확인 퀴즈와 겹치지 않는 문제로 쓴다.

## DB API
(js/db.js·js/sql.js를 만든 뒤 여기에 요약을 적는다. 정확한 서명은 각 파일 머리의 주석이 기준이다.)
- db.js:
  - 공통: `DB.rng(seed)`(AlgoBook과 같은 메서드), `sum mean max min quantile median histogram range linspace sorted log2 sup big dur`, `DB.bytes(n)`(이진 단위 "8 KB"), `DB.ceilDiv(a, b)`. `mean([])`는 NaN, `max([])`는 −Infinity(AlgoBook과 같음)이니 빈 배열을 먼저 거른다.
  - 함수 종속 `DB.fd`: 속성은 `"ABC"`·`"emp_id, dept"`·배열, 종속은 `[[lhs, rhs]]`나 글자. 결과 속성은 이름 배열(`DB.fd.str`로 "ACD"). `parse(text)`(틀리면 Error), `fmt(fds)`, `str(attrs)`, `combine(fds)`, `closure(attrs, fds, {trace})`(trace면 `{closure, steps}`), `implies(fds, lhs, rhs)`, `isSuperkey(attrs, all, fds)`, `keys(all, fds)`, `primeAttrs(all, fds)`, `minimalCover(fds)` → `{fds, steps}`, `projectFDs(sub, fds)`, `normalForm(all, fds)` → `{nf, keys, prime, violations}`, `bcnfDecompose(all, fds)` → `{schemas, steps}`, `synth3NF(all, fds)` → `{schemas, cover, keyAdded, removed}`, `isLossless(all, decomposition, fds)` → `{lossless, row, initial, tableau, steps}`(체이스), `preservesDeps(decomposition, fds)` → `{ok, lost}`.
  - B+트리: `DB.bptree({maxKeys, leafMax, unique, snapshots})` → `insert/delete(key)` → `{ok, events}`(사건마다 `snapshot`), `search(key)` → `{found, value, path, pagesRead}`, `range(lo, hi)` → `{keys, values, pagesRead, leavesRead}`, `height() size() nodeCount() keys() snapshot() rootId() check() bulkLoad(pairs, {fill})`. `DB.btreeHeight(n, fanout, leafCap)`, `DB.btreeHeightRange(n, maxKeys, leafMax)` → `{min, max}`, `DB.fanout({pageBytes, keyBytes, ptrBytes, headerBytes})`(8 KB·8 B·8 B → 512).
  - 버퍼 풀: `DB.bufferSim(refs, frames, "lru"|"fifo"|"clock"|"mru"|"lru2"|"opt", {maxTrace, retain})` → `{hits, misses, writes, failed, hitRate, dirtyAtEnd, trace}`, `DB.refString("uniform"|"zipf"|"scan"|"mixed", n, seed, {pages, skew, hot, scanLen, scanEvery, writeFrac})`.
  - 비용: `DB.cost.extSort(N, B)` → `{runs0, passes, io, runs}`, `DB.cost.join("snl"|"pnl"|"bnl"|"inl"|"smj"|"hash", {M, N, pR, pS, B, probe, refined, grace})` → `{io, detail}`, `DB.joinRun(algo, R, S, {key|keyR,keyS, B, tuplesPerPage, probe, sorted})` → `{out, pairs, pageReads, pageWrites, sortIO, io, comparisons, trace}`.
  - 스케줄 `DB.sched`: 연산 `{t, op:"R"|"W"|"C"|"A", item}`. `parse`/`tryParse`/`format`/`opStr`, `txs`, `conflicts`, `precedenceGraph` → `{nodes, edges:[[from, to, why]]}`, `isConflictSerializable` → `{ok, order | cycle}`, `serialOrders`, `serial(ops, order)`, `isConflictEquivalent(a, b)`, `isRecoverable`·`avoidsCascadingAborts`·`isStrict` → `{ok, pair}`, `viewSerializable`(트랜잭션 7개까지), `run2PL(input, {strict, deadlock:"detect"|"wait-die"|"wound-wait"})` → `{schedule, text, trace, committed, aborted, deadlocks}`, `waitsForGraph(lockTable)`, `randomSchedule(nTx, nOps, items, seed)`.
  - 추정: `DB.hist.equiWidth(values, b)`·`equiDepth(values, b)`·`estimate(h, op, v, v2)`(추정 행 수)·`count(values, op, v, v2)`(실제), `DB.est.eq/lt/gt/between/and/or/not`, `DB.est.selectivity(pred, stats)`, `DB.est.joinSize(nR, nS, ndvR, ndvS)`.
  - 조인 순서: `DB.joinOrder(relations, preds, {leftDeep, costFn})` → `{best:{tree, plan, order, cost, rows}, table, countPlans}`(C_out), `DB.countJoinTrees(n, "leftdeep"|"bushy")`.
- sql.js:
  - 실행: `DB.sql(text, db, {trace, maxRows, params})`는 던지지 않는다. 성공 `{ok:true, columns, types, rows, rowCount, message?, stats, stages?, plan}`, 실패 `{ok:false, error, pos}`(오류는 "3행 1열 근처: …" 꼴의 한국어, 비슷한 이름 제안 포함). `;`로 나눈 여러 문장은 차례로 돌리고 마지막 결과에 `results`를 붙인다. `stats = {rowsScanned, joinPairs(해시로 실제 비교한 쌍), nlPairs(중첩 루프였다면 |L|×|R|), subqueryEvals, recursion(재귀 CTE 단계별 새 행 수)}`.
  - 처리 단계: `trace:true`이면 SELECT 한 블록의 `stages = [{step:"FROM"|"WHERE"|"GROUP BY"|"HAVING"|"SELECT"|"DISTINCT"|"ORDER BY"|"LIMIT", columns, rows, rowCount, note, skipped?}]`. GROUP BY 단계에는 `groups`, `groupOf`, `keyColumns`가 더 있다. trace일 때는 조건을 조인 아래로 내리지 않아 FROM 단계가 진짜 곱·조인 결과다. 집합 연산 질의는 stages 대신 `traceNote`만 준다.
  - 계획: `DB.explain(text, db)` → `{op, detail, children, estRows, actualRows, loops}`(실제로 실행해 채운다), `DB.planText(plan)`, SQL의 `EXPLAIN [ANALYZE]`. estRows는 교과서식(등호 1/고유값 수, 범위 균등, AND 독립). **Index Scan은 이름표일 뿐** 실제 비용(rowsScanned)은 전체 스캔과 같다. I/O 비용은 db.js의 `DB.cost`로 따로 계산한다.
  - db: `DB.createDB()`, `DB.cloneDB(db)`(시뮬레이터 초기화), `DB.ddl(db, table)`, `DB.sample("mini"|"bank"|"big", {seed, members, books, orders})`는 늘 새 db를 준다. `DB.sampleInfo`(표·열의 한국어 뜻), `DB.sampleCases`(mini에 넣은 교육용 사례 id). mini는 members 12·publishers 5·authors 10·categories 10·books 16·book_authors 23·orders 32·order_items 55·reviews 22·employees 12·warehouses 3·stock 33행. 본문에 숫자를 적기 전에 `DB.sql`로 확인한다.
  - 화면: `DB.renderResult(result, {maxRows = 50, highlight: Set(행 번호), nullText})` → HTML(`.result`, `.null`, `.sql-error`, `.sql-msg`, `.result-foot`; 입력은 `textarea.sql-input`). `DB.sameResult(mine, answer, {ordered})` → `{ok, reason}`(열 이름 무시, 행 다중 집합 비교, 직접 해보기 채점용; maxRows로 잘린 결과는 비교하지 못한다).
  - 관계 대수 `DB.ra`: `fromTable(db, name) relation(name, cols, rows) select project rename product join(자연·세타) naturalJoin thetaJoin semiJoin antiJoin leftJoin rightJoin fullJoin divide union intersect diff`(릴레이션 `{name, cols, rows}`, 기본은 집합 의미, `{bag:true}`면 백), 텍스트 문법 `DB.ra.parse(text)` → `{ok, tree}`, `DB.ra.eval(text|tree, db, {bag, trace})` → `{ok, cols, rows, size, steps?}`(`σ[조건](R) π[a](R) ρ[x](R) ⋈ × ⋉ ▷ ⟕ ⟖ ⟗ ÷ ∪ ∩ −`; 실패하면 던지지 않고 `{ok:false, error}`), `DB.ra.toSQL(text|tree, db)`. 함수 꼴 API는 잘못 쓰면 Error를 던진다.
  - 기타: `DB.sqlParse(text)`, `DB.sqlUnparse(ast)`, `DB.sqlValueText(v)`.
  - 주의: NUMERIC은 JS 배정밀도 수, 문자열 비교는 코드 단위 순서, SERIAL은 최댓값+1. DISTINCT ON·LATERAL·행 값 비교·INTERVAL·NOW/CURRENT_DATE·ON CONFLICT·UPDATE … FROM·SAVEPOINT·ON UPDATE CASCADE는 없다. 뷰는 SQL 글자로 저장하므로 바탕 테이블 이름을 바꾸면 깨진다. 정수끼리 나누면 버림(PostgreSQL과 같음).
