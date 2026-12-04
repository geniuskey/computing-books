# OSBook 챕터 작성 가이드

## 기여물의 라이선스

기여하는 코드는 MIT, 교재 콘텐츠는 CC BY 4.0으로 제공하는 데 동의해야 합니다. HTML 안에 코드와 콘텐츠가 함께 있어도 각 부분에 해당하는 라이선스를 적용합니다. 적용 범위는 [라이선스 안내](LICENSE.md)를 참고하세요.

`index.html` + `chapters/<slug>.html` + 공통 `css/style.css`, `js/common.js`(전역 `ST`), `js/os.js`(전역 `OS`)로 된 정적 사이트다. classic script만 쓴다(ES module 금지). canonical·Open Graph·KaTeX·분석 태그는 서가의 `tools/build.mjs`가 만들므로 **소스에 쓰지 않는다.** 구조와 컴포넌트는 StatBook(`../stat/`)과 같다. 헷갈리면 StatBook의 장을 본보기로 삼는다.

## 독자와 문체
- 독자는 **프로그램을 짜 봤지만 운영체제를 제대로 배운 적 없는 사람**(주니어 개발자, 컴퓨터공학 2~3학년, 서버를 운영하기 시작한 엔지니어)이다. 변수·함수·배열·포인터의 뜻 정도를 안다. ComputerBook의 `os.html`·`vm.html`·`storage.html`에서 다룬 입문 내용을 **한 단계 더 깊이** 다룬다. 입문 내용은 짧게 상기시키고 링크(`../../computer/chapters/os.html`)로 넘긴다.
- **한국어 평서문(‘~다’)**. 짧고 구체적인 문장으로 쓴다. 과장, 감탄, 상투적인 도입(“현대 컴퓨팅에서 운영체제는 매우 중요하다”)과 기계적인 나열을 피한다. 각 절은 구체적인 장면이나 질문에서 시작하고, 앞 문단이 다음 문단을 부르게 쓴다.
- 새 개념은 **장면·질문 → 직관(그림이나 시뮬레이션) → 정확한 정의 → 동작 원리(필요하면 수식·의사 코드) → 실제 숫자 예 → 흔한 오해와 실무 판단** 순서로 설명한다. 정의는 쉬우면서도 **정확해야** 한다. 직관을 위해 틀린 말을 하지 않는다. 비유를 쓰면 비유가 어디서 깨지는지도 한 줄 적는다.
- 용어가 처음 나오면 `<span class="term">문맥 교환</span><span class="en">(context switch)</span>`처럼 원어를 함께 쓴다. 용어는 한국정보과학회·대학 교재에서 널리 쓰는 말을 따른다(프로세스, 스레드, 문맥 교환, 임계 구역, 상호 배제, 교착 상태, 페이지 폴트, 스래싱, 파일 디스크립터, 저널링…). 시스템 콜 이름·플래그·명령어는 원문 그대로 `<code>`로 쓴다.
- 단위: 메모리 크기는 **이진 단위**(KiB·MiB·GiB, 1 KiB = 1,024바이트)로 쓴다. 저장 장치 용량이나 대역폭처럼 제조사가 십진 단위를 쓰는 값은 KB·MB·GB(1 GB = 10⁹바이트)로 쓰고, 둘을 섞을 때는 밝힌다. 시간은 ns·µs·ms·s.
- 이 책의 공통 사례는 **가상의 사진 공유 서비스 ‘모아앨범’의 리눅스 서버**다. 장마다 필요한 만큼만 쓰고, 노트북·스마트폰·임베디드 장치 사례도 섞는다. 모아앨범 서버의 기준 숫자: CPU 코어 8개, 메모리 16 GiB, NVMe SSD 1 TB, 피크 때 초당 요청 약 2,000건, 요청 하나를 처리하는 CPU 시간 평균 3 ms(그래서 피크 CPU 이용률 약 75%), 업로드한 사진 한 장의 썸네일을 만드는 CPU 시간 약 40 ms. 가상의 서비스라고 밝힌다.
- **실제 사건·연구·제품·수치를 인용하면 연도와 출처를 정확히 쓴다.** 확신이 없는 사실·수치·인용은 쓰지 않거나 가상의 예로 바꾼다. 원자료가 없는 “어느 연구에 따르면”은 금지한다. 리눅스 동작을 설명할 때는 **어느 버전부터인지**(예: CFS는 2.6.23(2007), EEVDF는 6.6(2023), io_uring은 5.1(2019))와 기본값인지 설정인지를 구분한다. 확실하지 않으면 “리눅스의 경우” 정도로 일반화하고 버전을 쓰지 않는다.
- 하드웨어 속도(메모리 접근, 시스템 콜, 문맥 교환, SSD·HDD 지연 시간)는 기계마다 크게 다르다. “대략”, “자릿수로”를 붙이고 범위로 쓴다. 정확한 숫자가 필요한 계산에는 “이 예에서는 100 ns라고 하자”처럼 **가정한 값**임을 밝힌다.
- 자주 틀리는 표현을 조심한다:
  - 가상 메모리 = 스왑 ✗ → 가상 메모리는 주소 변환으로 프로세스마다 독립된 주소 공간을 주는 방식이고, 스왑은 그 위에서 쓰지 않는 페이지를 디스크로 내보내는 기법이다 ○
  - “free 메모리가 적으니 메모리가 부족하다” ✗ → 리눅스는 남는 메모리를 페이지 캐시로 쓴다. `available`을 본다 ○
  - 부하 평균 = CPU 사용률 ✗ → 리눅스의 부하 평균은 실행 중이거나 실행을 기다리는 태스크와 중단 불가(D 상태) 태스크 수의 지수 이동 평균이다 ○
  - “스레드를 늘리면 빨라진다” ✗ → 병렬화할 수 없는 부분, 경합, 문맥 교환, 캐시 때문에 어느 지점부터는 느려진다 ○
  - “C의 `volatile`이면 스레드 사이에서 안전하다” ✗ → `volatile`은 원자성도 순서도 보장하지 않는다. 원자 연산이나 락을 쓴다 ○
  - “`write()`가 끝나면 디스크에 기록된 것이다” ✗ → 대개 페이지 캐시에 들어갔을 뿐이다. 영속성이 필요하면 `fsync()` ○
  - “컨테이너는 가벼운 가상 머신이다” ✗ → 컨테이너는 호스트 커널을 함께 쓰는 프로세스이고, 네임스페이스와 cgroups로 보이는 것과 쓰는 양을 제한한다 ○
  - “커널은 항상 실행 중인 특별한 프로세스다” ✗ → 커널 코드는 대부분 시스템 콜·인터럽트·예외가 일어날 때 그 문맥에서 실행된다(커널 스레드도 따로 있다) ○
  - “시스템 콜은 함수 호출과 같다” ✗ → 모드 전환과 검사, 캐시·TLB 영향 때문에 훨씬 비싸다 ○
- 앞뒤 장의 개념은 `<a href="paging.html">12장</a>`처럼 링크로 잇는다. **다른 장으로 가는 링크에는 `#위치`를 붙이지 않는다**(장마다 따로 쓰므로 id를 미리 알 수 없다). 이미 다룬 개념을 다시 길게 설명하지 않는다.

## 장 목록과 범위
01 intro · 02 kernel · 03 process · 04 thread · 05 scheduling · 06 fairshare · 07 race · 08 locks · 09 condvar · 10 deadlock · 11 alloc · 12 paging · 13 replace · 14 mmap · 15 io · 16 fs · 17 crash · 18 security · 19 virt · 20 perf · 21 glossary. 제목과 설명은 `js/common.js`의 `CHAPTERS`에 있다. 장끼리 겹치지 않게 아래 경계를 지킨다(다른 장의 주제는 한두 문장으로 언급하고 링크한다).

| 장 | 다루는 것 | 다른 장으로 넘기는 것 |
|---|---|---|
| 01 intro | 운영체제가 하는 일(가상화·동시성·영속성·보호), 다중 프로그래밍과 CPU 이용률 1 − pⁿ, 시분할, 정책과 메커니즘, 짧은 역사(일괄 처리→시분할→개인용→모바일·클라우드) | 모드 전환·시스템 콜(02), 스케줄링 알고리즘(05) |
| 02 kernel | 사용자·커널 모드와 특권 명령, 트랩·인터럽트·예외, 시스템 콜 경로와 번호, 시스템 콜 비용과 버퍼링(`write` 1바이트씩 vs 버퍼), vDSO, 타이머 인터럽트와 선점, 부팅(펌웨어→부트로더→커널→init), 모놀리식·마이크로커널 | 프로세스 구조(03), 장치 드라이버(15) |
| 03 process | 프로세스와 프로그램, 주소 공간 배치(코드·데이터·힙·스택), PCB, 상태 전이, 문맥 교환의 메커니즘, `fork`·`exec`·`wait`·`exit`, 좀비와 고아, 셸과 파이프, 시그널 기초 | 쓰기 시 복사(14), 스케줄링 정책(05) |
| 04 thread | 스레드가 공유하는 것과 따로 가진 것, 생성·전환 비용 비교, 1:1·N:1·M:N 모델과 고루틴 같은 사용자 수준 스레드, 암달·구스타프슨의 법칙, 스레드 풀, 이벤트 루프와 비동기 I/O의 생각(C10K) | 경쟁 상태(07), epoll·io_uring 자세히(15) |
| 05 scheduling | 지표(반환·대기·응답 시간, 처리량, 공정성), FCFS·SJF·SRTF·RR·우선순위, 호위 효과, 타임 슬라이스와 문맥 교환 비용, CPU 위주·I/O 위주 작업, 기아와 에이징, 버스트 길이 예측(지수 평균) | MLFQ·CFS·멀티코어·실시간(06) |
| 06 fairshare | MLFQ 규칙과 우선순위 끌어올리기·꼼수 방지, 추첨·보폭 스케줄링, CFS의 vruntime과 nice 가중치, EEVDF, 멀티코어(코어별 큐, 부하 균형, 캐시 친화성), 실시간(RM과 이용률 한계, EDF) | 우선순위 역전(10), cgroups CPU 제한(19) |
| 07 race | `count++`의 세 단계와 인터리빙 수, 임계 구역의 세 조건, 인터럽트 끄기, 피터슨 알고리즘, 원자 명령(TAS·CAS·fetch-and-add), 메모리 순서와 재배치(저장 버퍼), `volatile`의 오해, C11·자바의 원자 변수 | 락 구현과 성능(08) |
| 08 locks | 스핀락과 잠자는 락, 스핀의 비용 모델과 두 단계 락, futex, 티켓 락과 공정성, 경합과 락 단위(전역 락 vs 버킷별 락), 읽기-쓰기 락, CAS로 만든 락 없는 스택과 ABA | 조건 기다리기(09), 교착(10) |
| 09 condvar | 바쁜 대기와 잠자기, 조건 변수의 wait·signal·broadcast, 메사·호어 의미론, while로 다시 확인하는 이유, 유한 버퍼 생산자-소비자, 잃어버린 깨우기, 세마포어(P·V)로 만든 상호 배제·순서·자원 세기, 읽기-쓰기 문제, 모니터 | 교착(10) |
| 10 deadlock | 네 가지 조건, 자원 할당 그래프와 순환 찾기, 예방(락 순서)·회피(은행원 알고리즘)·탐지와 회복, 식사하는 철학자, 우선순위 역전과 우선순위 상속(1997 마스 패스파인더), 라이브락 | — |
| 11 alloc | 베이스·한계 레지스터와 재배치, 세그먼테이션, 내부·외부 단편화, `malloc`의 빈 공간 목록, 최초·최적·최악·다음 적합(`OS.allocSim`), 합치기, 버디 할당자, 슬랩 할당자, `brk`와 큰 할당의 `mmap` | 페이징(12) |
| 12 paging | 페이지와 프레임, 주소 나누기, 페이지 테이블 항목의 비트, 선형 페이지 테이블의 크기 문제, 다단계 페이지 테이블(x86-64 4단계 48비트, 5단계 57비트), TLB와 적중률·실효 접근 시간(`OS.eat`), TLB 도달 범위, 큰 페이지, ASID와 문맥 교환 | 페이지 폴트와 교체(13) |
| 13 replace | 요구 페이징, 페이지 폴트 처리 순서, 메이저·마이너 폴트, 폴트가 있을 때의 실효 접근 시간(`OS.faultEat`), FIFO·LRU·OPT·클럭(`OS.pageReplace`), 벨라디의 모순, 더티 비트, 작업 집합과 스래싱, 스왑 | 쓰기 시 복사·mmap(14) |
| 14 mmap | 쓰기 시 복사 `fork`, 0으로 채운 페이지, `mmap`(파일·익명, 공유·사적), 공유 메모리 IPC, 페이지 캐시와 `read` 대 `mmap`, `free`·`available` 읽기, 과다 할당과 OOM 킬러 | 파일 시스템 구조(16) |
| 15 io | 장치 레지스터, 폴링·인터럽트·DMA와 인터럽트 합치기, 장치 드라이버, HDD의 탐색·회전 지연, 디스크 스케줄링(`OS.diskSchedule`), SSD의 FTL·지우기 블록·쓰기 증폭·TRIM, 큐 깊이와 지연 시간(`OS.mm1`), 블로킹·논블로킹·`epoll`·`io_uring` | 파일 시스템(16) |
| 16 fs | 파일과 디렉터리의 추상화, 파일 디스크립터와 열린 파일 표, inode와 직접·간접 블록(최대 파일 크기 계산), FAT, 익스텐트, 비트맵, 디렉터리와 경로 탐색, 하드·심볼릭 링크, VFS | 충돌 일관성(17), 페이지 캐시(14) |
| 17 crash | 쓰기 세 번 중 일부만 끝난 상태들, fsck, 저널링(데이터·순서·나중 쓰기 모드), 체크포인트, 쓰기 시 복사 파일 시스템, `fsync`와 `rename`으로 안전하게 바꾸기, 쓰기 장벽과 장치 캐시, RAID 0·1·5·6 | — |
| 18 security | 보호 영역, 사용자·그룹과 rwx 권한(8진수), setuid, 리눅스 capabilities, 최소 권한, 버퍼 넘침과 NX·스택 카나리·ASLR(엔트로피), seccomp, 사이드 채널(2018년 공개된 Meltdown·Spectre)과 커널 페이지 테이블 격리 | 컨테이너 격리(19) |
| 19 virt | 가상 머신과 컨테이너의 차이, 포펙·골드버그 조건(1974), 트랩 후 에뮬레이션, x86의 문제와 이진 변환·반가상화, VT-x·AMD-V, 중첩 페이지 테이블과 2차원 페이지 걷기 비용, 네임스페이스, cgroups와 CPU 제한(스로틀링), 이미지 계층(overlayfs) | — |
| 20 perf | 진단 순서(USE 방법: 이용률·포화·오류), 부하 평균, 실행 대기열, `vmstat`·`top`·`iostat`·`pidstat` 읽기, iowait의 오해, 이용률과 지연 시간 곡선, 리틀의 법칙, 꼬리 지연(p99), `strace`·`perf`로 좁히기, 모아앨범 서버 사례 하나를 끝까지 | — |

## 장의 분량
- 본문 절 5~8개(각 절은 깊이 있게), 시뮬레이터 4~6개, 개념 그림(SVG) 3~5개, 예측해 보기 2~3개, 핵심 정리 6~8개, 확인 퀴즈 6~8문항.
- 실무와 이어지는 곳에는 짧은 **코드 예**(C의 POSIX API, 셸 명령, 필요하면 Python)와 **판단 순서**(`ol.steps-box`)를 넣는다. 코드는 실제로 있는 함수·플래그·출력 형식만 쓴다. 출력 예시는 형식만 실제와 같게 하고 숫자는 가상이라고 밝힌다.

## head 템플릿
```html
<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<title>페이징과 TLB · OSBook</title>
<meta name="description" content="한 문장 설명(30~180자, 이 줄은 혼자 있어야 한다)">
<link rel="stylesheet" href="../css/style.css">
<script src="../js/common.js"></script>
<script src="../js/os.js"></script>
<style>/* 이 장에만 필요한 스타일(없으면 생략) */</style>
<link rel="stylesheet" href="../../shared/css/book-shell.css">
<script defer src="../../shared/js/book-shell.js" data-book="os"></script>
</head>
<body data-chapter="paging">
<main class="chapter">
  <header class="chapter-hero">
    <div class="eyebrow">Chapter 12</div>
    <h1>페이징과 TLB</h1>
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
- 정적 HTML에만 쓴다: 인라인 `\( … \)`, 블록 `<div class="formula">\[ … \]<div class="where">기호 설명</div></div>`. 빌드가 KaTeX로 그린다. **스크립트가 만드는 글자에는 TeX를 쓰지 않는다**(유니코드 ×, ÷, ≤, ≥, ², ⁿ, ρ, λ, µ를 쓴다).
- 수식 안의 `<`는 `\lt`, `&`는 `&amp;`로 쓴다. 한글은 `\text{페이지 크기}`처럼 감싼다. 달러 기호는 쓰지 않는다.
- SVG `<text>`, `<code>`, `<pre>`, 버튼(`.opt`) 안에는 TeX를 쓰지 않는다.
- `node os/tools/math-check.mjs <slug>`로 빌드와 같은 KaTeX가 수식을 읽는지 확인한다.

## 컴포넌트
- 그림: `<figure class="diagram"><svg viewBox="0 0 800 300" role="img" aria-label="그림 설명">…</svg><figcaption><b>그림 12-1.</b> 설명</figcaption></figure>`
  - 글자가 많은 넓은 그림은 `<div style="overflow-x:auto"><svg style="min-width:560px" …></svg></div>`로 감싼다. width/height 속성은 쓰지 않는다.
  - SVG 클래스: 글자 `.t .t-dim .t-mono .t-acc`, 선 `.s-line .s-axis .s-acc .s-acc2`, 면 `.f-surface .f-elev .f-acc .f-acc2 .f-acc-soft .f-acc2-soft .f-ok-soft .f-warn-soft .f-bad-soft`. 다른 색은 `var(--c1)`~`var(--c5)`. **색을 16진수로 쓰지 않는다**(구조 검사가 막는다).
  - 그림 속 좌표·막대·타임라인도 대충 그리지 말고 계산한 값을 쓴다(예: 간트 차트의 칸 길이는 `OS.schedule` 결과와 같아야 한다).
- 시뮬레이터:
```html
<div class="sim" id="sim-rr">
  <div class="sim-head"><span class="sim-tag">SIMULATOR</span><h3>타임 슬라이스를 바꾸면 무엇이 달라질까</h3></div>
  <div class="sim-view"><canvas id="cv-rr"></canvas></div>
  <div class="legend"><span><i style="background:var(--c1)"></i>작업 A</span><span><i style="background:var(--c2)"></i>작업 B</span></div>   <!-- 계열이 둘 이상이면 범례 -->
  <div class="sim-controls">
    <label class="ctrl"><span>타임 슬라이스 <output id="rr-q-out"></output></span><input type="range" id="rr-q" min="1" max="20" value="4"></label>
    <div class="ctrl"><span>정책</span><div class="seg" id="rr-pol"><button data-value="fcfs">FCFS</button><button data-value="rr" class="on">RR</button></div></div>
    <label class="check"><input type="checkbox" id="rr-cs"> 문맥 교환 비용 포함</label>
    <div class="btn-row"><button class="btn primary" id="rr-go">새 작업 묶음</button><button class="btn" id="rr-step">한 단계</button></div>
  </div>
  <div class="sim-readout"><div class="stat"><span class="k">평균 응답 시간</span><span class="v" id="rr-o1">—</span></div></div>
  <div class="sim-note"><b>해볼 것:</b> 구체적인 조작 → 관찰할 점. 모형의 가정이나 단순화한 점.</div>
</div>
```
  - 넓은 화면에서 조작부를 오른쪽에 두려면 `.sim-view`와 `.sim-controls`를 `<div class="sim-body side">`로 감싼다. 시뮬레이터 id는 `sim-`으로 시작하고, 다른 id는 장 안에서 짧은 접두어로 구분한다. 추가 표는 `.sim-panel`에 넣는다. 실행 기록은 `.log`, 메모리 칸·페이지 표는 `.cells`·`.cell`(`.hot .hot2 .ok .bad .warn`), 코드 줄 강조는 `.codebox .hl`을 쓸 수 있다.
- 콜아웃: `.callout`(기본) `.tip` `.warn` `.analogy`(비유) `.deep`(더 알아보기). 모두 `<div class="callout tip"><strong>제목</strong><p>…</p></div>` 형태.
- 표 `<div class="table-wrap"><table>…</table></div>`(숫자 칸 `td.num`), 판단 순서 `<ol class="steps-box"><li>…</li></ol>`, 코드 `<pre class="codebox">…</pre>`(`<span class="k">` 키워드, `.c` 주석, `.s` 문자열, `.n` 숫자. `<`는 `&lt;`, `&`는 `&amp;`).
- 예측해 보기: 시뮬레이터 **앞**에 두어 먼저 예측하고 확인하게 한다.
```html
<div class="whatif quiz-q"><div class="wi-head">예측해 보기</div><p class="wi-q">질문</p><p class="wi-hint">어느 시뮬레이터로 확인할지</p><div class="opts">
  <button class="opt">…</button><button class="opt" data-correct>…</button>
</div><div class="quiz-exp">해설</div></div>
```
- 퀴즈: `<div class="quiz-q"><p>질문</p><div class="opts"><button class="opt">…</button>…</div><div class="quiz-exp">해설(왜 다른 보기가 틀렸는지도)</div></div>`. 보기는 4개, 정답은 `data-correct` 하나다. **정답 위치를 고루 섞고, 정답만 유난히 길지 않게 쓴다.** 용어 암기보다 상황 판단과 해석, 간단한 계산을 묻는다.

## 시뮬레이터 원칙
- **진짜로 계산한다.** 스케줄러는 실제로 작업을 배치하고, 페이지 교체는 실제로 참조열을 처리하고, 경쟁 상태는 실제로 명령을 인터리빙해 실행한다. 결과를 미리 정해 둔 애니메이션은 금지한다.
- 여러 장이 쓰는 계산은 `OS`(아래)를 쓴다. 난수는 `OS.rng(seed)`만 쓰고 `Math.random`은 쓰지 않는다. “다시 뽑기”는 시드를 1 올린다. 페이지를 열면 빈 화면이 아니라 의미 있는 첫 결과가 보여야 한다.
- 한 단계씩 진행하는 시뮬레이터(명령 인터리빙, 페이지 참조, 디스크 헤드, fork 트리 등)는 **한 단계** 버튼과 **자동 재생**을 함께 두면 좋다. 자동 재생은 `ST.loop`로 하고 화면 밖에서는 멈춘다. `prefers-reduced-motion`이면 자동으로 시작하지 않는다.
- 슬라이더를 움직일 때마다 다시 계산하므로 한 번의 계산은 50 ms 안팎으로 끝나게 한다. 더 큰 시뮬레이션은 버튼으로 실행하거나 `ST.loop`로 나눠 누적한다.
- 슬라이더의 **모든 값**에서 NaN·Infinity·undefined가 나오지 않아야 한다(작업 0개, 프레임 1개, 이용률 100% 이상 같은 경우 처리. 무한대가 맞는 값이면 “포화”, “무한히 늘어남”처럼 글자로 쓴다).
- 점을 끌 때는 `ST.drag`, 값을 읽을 때는 `ST.tip`을 쓴다. 손가락으로도 조작할 수 있어야 한다.
- 차트: 색은 `ST.palette()`의 `c1`~`c5`를 **항상 같은 순서·같은 의미**로 쓴다(작업·스레드·프로세스 A = `c1`, B = `c2`, C = `c3`, D = `c4`, E = `c5`. 비교할 두 정책·방법이면 첫째 = `c1`, 둘째 = `c2`). 문맥 교환·쉼·커널 시간처럼 작업이 아닌 시간은 `dim`/`faint`와 빗금으로 그린다. 좋고 나쁨(적중/실패, 성공/충돌)은 `ok`/`warn`/`bad`로 표시하되 글자나 모양도 함께 쓴다. 글자는 `text`/`dim` 색으로 쓴다. 축을 두 개 겹치지 않고, 막대 축은 0에서 시작한다. 축 이름과 단위를 쓴다.
- 모바일(폭 약 330px)에서도 글자가 겹치지 않게 `w < 480`을 확인하고, 간트 차트·메모리 칸처럼 가로로 긴 그림은 글자를 줄이거나 두 줄로 나눈다.

## JS 헬퍼
`js/common.js`(전역 `ST`) — StatBook과 같다.
- `ST.canvas("#id" 또는 요소, (ctx, w, h) => {}, {aspect, height, minHeight, maxHeight})` → `{redraw()}`. 만들 때 즉시 한 번 그리므로, **그리기에 쓰는 변수와 컨트롤을 먼저 만든다.**
- `ST.chart(ctx, box|null, {x:[a,b], y:[a,b], logX, logY, xLabel, yLabel, xTicks, yTicks, xFmt, yFmt, series:[{data:[[x,y]], color, width, dash, fill}], vlines:[{x,color,label,dash}], hlines:[{y,…}], points:[{x,y,color,r,label}], bands:[{x0,x1,color}]})` → `{X, Y, box}`(데이터→픽셀). box는 `{x,y,w,h}`이며 아래쪽에 46px, 왼쪽에 58px 여백이 필요하다.
- `ST.bars(ctx, ch, [[x0, x1, y], …], {color | (i, bar) => color, alpha, gap})`, `ST.interval(ctx, ch, y, lo, hi, mid, {color, cap, r, width})`
- `ST.tip("#id", (x, y) => html|null)`, `ST.drag("#id", {hit(x, y) → 대상|null, move(대상, x, y), end, empty(x, y)})`(픽셀 좌표)
- `ST.loop(요소, (dt, t) => {})` → `{start, stop, toggle, running}`(화면에 보일 때만 돈다. 만들면 바로 시작한다)
- `ST.range(id, v => 글자, v => {})` → `get()`, `get.set(v)`. `ST.seg(id, v => {})` → `get()`, `get.set(v)`. `ST.stat(id, html)`
- 그리기 `ST.text(ctx, 글, x, y, {align, size, bold, color, mono, base})`, `ST.arrow(ctx, x1, y1, x2, y2, {color, lw, dash, head})`, `ST.box(ctx, x, y, w, h, {fill, stroke, text, size, bold, mono, color, r})`, `ST.rrect`
- 표기 `ST.fmt(x, 유효자리)`, `ST.num(x, 소수)`(천 단위 쉼표), `ST.pct(비율, 소수)`, `ST.kn(큰 수)`(만·억). 기타 `ST.palette()`, `ST.color("accent")`, `ST.clamp/lerp/map`, `ST.onTheme(cb)`

`js/os.js`(전역 `OS`) — 정확한 서명과 규칙은 파일의 주석을 본다. `scripts/check-os.cjs`가 교과서 예제와 불변식으로 검사한다.
- 난수 `rng(seed)`: `r()`, `r.n r.exp r.lognormal r.gamma r.beta r.binom r.pois r.int r.bern r.shuffle r.sample r.boot`
- 요약 `sum mean max min quantile median histogram`, 도우미 `range linspace sorted`
- 표기 `bytes(n, 소수)`(이진 단위), `dur(초)`(ns·µs·ms·s), `hex(n, 자리)`, `bin(n, 비트, 묶음)`, `split(주소, 오프셋 비트)`
- 공식 `multiprog(p, n)`, `amdahl(p, n)`, `gustafson(p, n)`, `mm1(λ, µ)`, `mm1Quantile(λ, µ, p)`, `eat(적중률, 메모리, 단계, tlb)`, `faultEat(p, 메모리, 폴트)`
- 시뮬레이션 `schedule(jobs, "fcfs"|"sjf"|"srtf"|"rr"|"prio"|"pprio", {quantum, switchCost})`, `pageReplace(refs, 프레임, "fifo"|"lru"|"opt"|"clock"|"random", {seed})`, `faultCurve(refs, 최대 프레임, 정책)`, `diskSchedule(reqs, head, "fcfs"|"sstf"|"scan"|"cscan"|"look"|"clook", {min, max, dir, countReturn})`, `allocSim(크기, ops, "first"|"best"|"worst"|"next")`
- 한 장에서만 쓰는 계산(MLFQ, 인터리빙 실행기, 은행원 알고리즘, 버디 할당자, inode 블록 계산, 저널 재생 등)은 그 장의 스크립트에 **최상위에서 두 칸 들여 쓴 이름 있는 함수**(`\n  function name(…) { … \n  }`)로 쓴다. 그래야 검사 스크립트가 `c.fn("name")`으로 꺼내 검증할 수 있다. 이 함수들은 DOM을 건드리지 않는 순수 계산이어야 하고, 쓸 수 있는 전역은 `OS`와 `ST.clamp/lerp/map`뿐이다.

## 검사
본문에 적은 **모든 예제 계산값**(간트 차트의 숫자, 평균 대기 시간, 폴트 수, 실효 접근 시간, 최대 파일 크기, 인터리빙 수, RAID 용량…)은 `scripts/check-<slug>.cjs`가 다시 계산해 확인한다. `scripts/lib/chapter.cjs`의 `check(slug)`를 쓴다(사용법은 파일 머리말). 본문 숫자를 바꾸면 검사도 같이 바뀌어야 한다. 장 안에서 새로 만든 계산 함수는 독립적인 방법(전수 탐색, 손으로 푼 작은 예, 정의대로 다시 짠 느린 구현, 시뮬레이션)으로 검증한다.

```bash
node os/scripts/check-structure.cjs paging   # 구조 검사(slug를 빼면 전체)
node os/scripts/check-paging.cjs             # 숫자 검사
node os/tools/math-check.mjs paging          # 수식
node tools/browser-check.cjs os/chapters/paging   # 데스크톱·모바일 오류, 가로 넘침, NaN
npm test && npm run build                    # 서가 전체
```

검사가 걸려 넘어지기 쉬운 곳:
- `check-structure.cjs`는 스크립트가 찾는 id를 글자 그대로 읽는다. `$("cp-c" + i)`처럼 이어 붙인 id는 `#cp-c`로 읽혀 실패하므로 id 배열을 직접 적는다.
- 퀴즈 해설은 태그 앞에 평문이 10자 이상 있어야 한다.
- `chapter.cjs`의 `text`는 태그만 지우고 TeX 구분자(`\(`, `\[`)는 남긴다. 수식 안의 숫자는 `c.html.includes(...)`나 `\approx 38.3\%` 같은 원문으로 확인한다.
- `ST.chart`는 y축 이름을 x = 14에 그린다. 왼쪽 여백이 좁으면 눈금 숫자와 겹친다.

## 용어집과 종합 퀴즈
`js/terms.js`의 `BOOK_GLOSSARY.terms`에 `{"ko","en","abbr","def","chapters":["slug"]}`로 추가한다. 본문의 용어에 뜻풀이가 자동으로 붙는다. 정의는 1~2문장으로, 그 자체로 이해되게 쓴다. 흔한 일반어(파일, 메모리, 프로그램 등 한 낱말)는 본문 곳곳에 밑줄이 생기므로 표제어로 넣지 않는다. 본문에서 다르게 쓰는 표기는 `OS_TERM_ALIAS`에 적는다.
종합 퀴즈는 `js/quiz.js`의 `OS_QUIZ`에 `[장 slug, 질문, 보기 4개, 정답 번호(0부터), 해설]`로 장마다 4문항씩 넣는다. 장 끝 확인 퀴즈와 겹치지 않는 문제로 쓴다.
