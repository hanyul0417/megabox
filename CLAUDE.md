# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Megabox**는 편의점 직원 관리 시스템입니다. 스케줄 관리, 급여 계산, 출퇴근 추적, 커뮤니티 기능을 제공합니다.

- **Backend**: FastAPI (Python 3.13) + MySQL + Redis
- **Frontend**: React 19 + Vite + TypeScript (FSD 아키텍처)
- **Infra**: Docker Compose + Nginx 리버스 프록시

---

## Commands

### Docker (전체 스택 실행)

```bash
# 빌드 후 실행 (최초 또는 코드 변경 후)
docker-compose up --build

# 백그라운드 실행
docker-compose up -d

# 로그 확인
docker-compose logs -f backend
docker-compose logs -f frontend

# 중지
docker-compose down
```

### Backend (FastAPI)

```bash
cd backend

# 의존성 설치
pip install -r requirements.txt

# 개발 서버 실행
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# 린트/포맷
black .
flake8 .
mypy .

# 테스트 실행
pytest
pytest app/tests/test_auth.py          # 단일 파일
pytest app/tests/test_auth.py::test_fn  # 단일 함수

# DB 마이그레이션 (Alembic)
alembic revision --autogenerate -m "description"
alembic upgrade head
```

### Frontend (React + Vite)

```bash
cd frontend

# 의존성 설치
npm install

# 개발 서버 실행 (포트 5173)
npm run dev

# 빌드 (타입 체크 포함)
npm run build

# 린트
npm run lint
npm run lint:fix

# 포맷
npm run format

# 테스트
npm test
npm run test:watch
npm run test:coverage          # Coverage 리포트 (HTML)
```

---

## Architecture

### Backend 구조

```
backend/app/
├── core/
│   ├── config.py       # Pydantic BaseSettings — 환경변수 로딩
│   ├── database.py     # SQLAlchemy 엔진, 세션 팩토리
│   ├── security.py     # JWT 검증, get_current_user / get_current_admin dependency
│   └── routers.py      # 모든 라우터를 한 곳에서 등록
├── modules/
│   ├── auth/           # 로그인, 회원가입, 토큰 갱신
│   ├── schedule/       # 스케줄 + 시프트 + 휴무 (각각 router/service/schema 분리)
│   ├── payroll/        # 급여 계산 및 기록
│   ├── community/      # 게시글, 댓글, 공지
│   ├── admin/          # 유저 관리, 4대보험 요율
│   ├── wage/           # 기본 시급 관리
│   ├── uniform/        # 유니폼 지급·반납·재고
│   ├── workstatus/     # 출퇴근 관리 (system 계정 전용)
│   └── utils/          # response_utils, date_utils, permission_utils
└── main.py             # FastAPI 앱 생성, 미들웨어 설정, startup 이벤트
```

**모듈 내부 패턴**: `models.py` → `schemas.py` → `services.py` → `routers.py`

**인증 흐름**:

- Access Token (JWT, 15분) + Refresh Token (httpOnly 쿠키, Redis가 기준이고 DB는 기록용)
- 자동 로그인을 켜면 마지막 접속부터 30일(`REMEMBER_DAYS`), 끄면 브라우저를 닫을 때까지 유지된다. Refresh Token은 갱신할 때마다 바뀌며, 새 토큰을 받지 못했거나 여러 탭이 동시에 갱신한 경우는 이어서 쓰고(`find_refresh_session`), 도용이 의심되면 그 기기의 로그인만 끊는다
- `async def`에서 DB를 처음 조회할 때는 `run_in_threadpool`을 쓴다. 이벤트 루프에서 빈 연결을 기다리면 서버 전체가 멈춘다
- `get_current_user()` / `get_current_admin()` — FastAPI Depends로 주입
- 유저 상태: `pending` → `approved` / `rejected` (관리자 승인 필요)
- SSN은 Fernet 암호화, 패스워드는 bcrypt_sha256

**가입과 약관**: 약관 동의 → 가입 신청 → 관리자 승인 → 첫 로그인 때 주민등록번호·계좌 입력 순서다. 주민등록번호는 신청 단계에서 받지 않는다

- 약관 문구는 `modules/auth/terms.py`. 내용을 바꾸면 `TERMS_VERSION`도 바꾼다 (전 직원이 다시 동의한다). 수집 항목이나 보관 기간이 달라지면 문구도 함께 고친다
- 동의 이력은 `user_consent`. 동료에게 연락처·생년월일은 약관에 동의하면서 공개를 선택한 경우에만 보여준다
- 화면: `entities/terms`(약관 표시), `features/onboarding`(기존 직원 동의, 첫 로그인 입력. `AuthRoute`에서 막는다)
- 보관 기간: 퇴사 후 3년, 거절된 신청자 30일. 매일 00:05에 `purge_expired_users`가 삭제한다

**API 베이스 경로**: `/api/{module}/`

### Frontend 구조 (Feature-Sliced Design)

FSD 레이어 순서 (상위가 하위에만 의존 가능):

```
src/
├── app/        # 라우팅, 전역 Provider, 레이아웃
├── pages/      # 페이지 컴포넌트 (라우터와 1:1)
├── widgets/    # 독립적인 UI 블록 조합
├── features/   # 사용자 기능 단위 (API 호출 + UI 묶음)
├── entities/   # 비즈니스 엔티티 (타입, 기본 UI)
└── shared/     # 공통 유틸, API 클라이언트, shadcn/ui 컴포넌트
```

**ESLint의 `eslint-plugin-fsd-import`가 레이어 의존 규칙을 강제합니다.**
상위 레이어에서 하위 레이어 임포트만 허용, 같은 레이어 간 임포트 금지.

### API 클라이언트 (`shared/api/`)

- `apiClients.ts` — Axios 인스턴스, `VITE_BASE_URL` 환경변수 사용
- `interceptors.ts` — 요청 시 JWT 자동 주입, 401 시 토큰 갱신 후 재시도
- `queryKeys.ts` — TanStack Query 키 팩토리
- `error.ts` — `ApiError` 커스텀 에러 클래스 (code, status, details)

토큰 갱신은 `refreshToken.ts`를 거쳐 동시에 여러 번 불러도 한 번만 보냅니다. 갱신이 401일 때만 로그아웃하고, 연결 실패나 서버 오류로는 로그인을 풀지 않습니다.

### 라우팅 & 레이아웃

`app/routes/router.tsx`에서 네 가지 레이아웃으로 분기:

| 유형    | 경로                                               | 조건               |
| ------- | -------------------------------------------------- | ------------------ |
| Public  | `/login`                                           | 미인증 사용자 전용 |
| System  | `/work-status`                                     | system 계정 전용   |
| Admin   | `/admin/*`                                         | 관리자 전용        |
| Private | `/`, `/pay`, `/schedule`, `/community/*`           | 일반 인증 사용자   |

`<AuthRoute isPublic={} allowSystem={} requireAdmin={}>` 컴포넌트로 제어.

**레이아웃 구조** (`Layout.tsx`):

- 데스크탑: 흰 상단 바 72px 고정 (`TopNav`) + `lg:pt-[72px]` 콘텐츠 오프셋
- 모바일: sticky top 헤더 (`MobileHeader`) + slide-in drawer (`SideNav`)
- `SystemLayOut`은 `/work-status` 전용 — `<Outlet />` 만 렌더링 (WorkStatusPanel이 자체 full-screen 처리)

**크루 화면 테마** (`app/global/crew-theme.css`): 하늘색(`mega`)·연두색(`leaf`)과 따뜻한 회색. `<html>`에 `data-app`이 없을 때만 적용된다. 관리자(`admin`)와 로그인·출퇴근(`classic`, `app/layouts/ClassicTheme.tsx`)은 `App.css` 기본 네이비 색을 쓴다. 크루 화면의 색·오버레이·버튼 누름 효과는 여기서 바꾼다. 공용 컴포넌트를 크루 화면에서만 다르게 하려면 `crew:` 변형(예: `crew:hidden`)을 쓴다

### 관리자 화면 (`/admin/*`)

크루 화면과 분리된 레이아웃·테마를 쓴다. 관리자는 로그인하면 `/admin`으로 이동하고, 두 화면은 전환 버튼으로 오간다. 급여 현황·승인 대기 대시보드는 관리자의 홈(`/`, `app/routes/HomeRoute.tsx`)에 있고, `/admin` 대시보드(`pages/admin/ui/DashboardPage.tsx`)는 업무별 요약을 `DashboardCard`로 하나씩 추가한다 (현재 인수인계, 영화목록, 출력물).

- 메뉴: `widgets/admin-shell/model/menu.config.ts` — 업무 > 폴더 > 화면 구조 (`공용` / `지점 소통` / `경리` / `매점` / `CS`). 사이드바, 라우트, 페이지 제목이 모두 여기서 만들어진다. 매점은 재고/발주/입고/판매/상품 (`features/concession`, 백엔드 `modules/concession`), 경리는 배급사 (`features/accounting`, 백엔드 `modules/accounting`)
- 출력물(`공용 > 출력물`, 대시보드에도 있음): `features/printout`, 백엔드 `modules/printout`. `PrintAll`이 상영시간표 엑셀 하나로 3가지를 출력하며, 용지 크기가 달라 출력 버튼을 따로 둔다. 새 출력물은 `printouts.tsx`에 용지 설정(`paper`, `orientation`, `copies`)과 날짜별 내용을 만들고 `PrintAll`의 `jobs`에 추가. 엑셀의 종료시간이 틀린 영화는 `종료시간 수정`에서 고치며, 실제 상영시간(분)을 `printout_movie_duration`에 저장해 그 영화가 나올 때마다 적용한다 (마이너스 시간과 별개)
- 인수인계(`공용 > 인수인계`): `features/handover`, 백엔드 `modules/handover`. 파트와 확인할 사람(전체 또는 지정)을 정해야 등록할 수 있다. 전체에는 글쓴이가 빠지고, 지정할 때는 본인도 고를 수 있다. 기본 파트는 `services.py`의 `DEFAULT_PARTS`라 삭제할 수 없고, 추가한 파트를 삭제해도 글에는 이름이 남는다. 글은 작성자만 수정하지만 날짜는 관리자 누구나 바꿀 수 있다. 글과 댓글에서 `@이름`으로 관리자를 태그하면 알림이 간다. 태그를 찾는 기준은 백엔드 `_mentioned_ids`와 화면 `model/mention.ts`가 같아야 한다
- 영화목록(`공용 > 영화목록`): `features/film`, 백엔드 `modules/film`. 상영관 수는 백엔드 `STORE_NAME`으로 정한다 (안산중앙 6, 진천 4). 대시보드에서는 영화를 누르면 바로 수정 창이 열린다. 마이너스 시간은 확인용이며 어셔 스케줄(`usher_movie`)과 **절대 연동하지 않는다**. 배급사는 `경리 > 배급사`와 이름으로 연결하며(이름을 바꾸면 영화에도 반영), 등록되지 않은 이름도 적을 수 있다. 정산 방식은 배급사 설정을 따르고(`film.settlement` 빈 값), 다른 영화만 따로 정한다. 주정산은 시작 요일(`settlement_day`, 0=월)도 정하고, 끝난 주마다 완료를 체크하며(`film_settlement`. 요일을 바꾸면 저장된 주를 가장 가까운 주로 읽는다), 남은 주는 대시보드에도 나온다. 상영이 끝난 영화는 지우지 않고 마지막 상영일(`ended_on`)을 넣어 `상영 종료` 탭으로 옮긴다
- 근로계약서(`CS > 직원 > 근로계약서`): `features/contract`, 백엔드 `modules/contract`. 사업주 정보는 지점마다 다르며 `document.py`의 `COMPANIES`에 있다 (없는 지점은 서버에서 막는다). 관리자가 링크·비밀번호를 만들면 받는 사람이 `/contract/:token`에서 로그인 없이 서명한다. 종료일이 없으면(`end_date` NULL) 무기한 계약이다. 사직서(`CS > 직원 > 사직서`)도 같은 테이블에 `kind=resign`으로 저장하며, 마지막 근무일과 사유는 받는 사람이 입력한다 (제출해도 직원 상태는 바뀌지 않는다). 문구는 `document.py`에 있고, 보낸 시점의 내용과 도장이 계약서에 저장되어 나중에 고쳐도 바뀌지 않는다. 링크·비밀번호는 해시만 저장해 다시 볼 수 없다 (새로 발급). 서명한 PDF는 DB에 저장하고 받을 때마다 해시로 변경 여부를 확인한다
- 근태 관리(`CS > 직원 > 근태 관리`): `features/attendance`, 백엔드 `workstatus/routers.py`의 `/admin/*`. 직원별·날짜별로 보고, 퇴근 누락과 휴식 부족은 `확인 필요`에 모은다. 서버의 추가 API는 같은 날 기록을 덮어쓰므로 화면에서 먼저 막는다. 고치지 않은 시각은 초까지 그대로 보내야 근무시간이 바뀌지 않는다. `일괄 등록`은 한 직원의 여러 날을 같은 시각으로 등록하며, 날짜마다 추가 API를 차례로 부른다
- 근태 이상(`CS > 직원 > 근태 이상`): `features/attendance-issue`, 백엔드 `workstatus/issues.py`. 스케줄과 비교해 크루·리더의 지각, 미출근, 퇴근 누락을 찾는다. 시간 보정을 했어도 보정 전에 실제로 찍은 시각으로 판단하고, 퇴근 누락은 다음 날 오전 6시가 지나야 표시한다. 몇 분 늦은 것부터 지각인지는 화면의 `지각 기준`에서 정하며 (`attendance_setting`, 기본 1분), 지난 달에도 똑같이 적용된다
- 지점 소통(`지점 소통 > 개발의뢰·채팅`): `features/branch`, 백엔드 `modules/branch`. 내용은 두 지점이 함께 쓰는 공용 DB(`SHARED_DB_NAME`, `core/shared_database.py`)에 저장하고, 모델은 `SharedBase`를 쓴다. 직원 계정은 지점마다 따로라 지점과 직원 id를 함께 비교해야 한다. 의뢰의 댓글과 채팅은 같은 테이블이며 `thread_id`가 의뢰 id면 댓글, 0이면 전체 채팅, 음수면 1:1 채팅(`-branch_room.id`, 참여한 두 사람만 볼 수 있다)이다. 1:1 상대 목록은 지점 서버가 1분마다 올리는 관리자 명단(`branch_member`)에서 고른다. 상태는 안산중앙(`DEV_BRANCH`)만 바꾸고, 의뢰 내용은 접수 대기일 때 작성자만 고친다. 상대 지점에 보낼 알림은 `branch_notice`에 쌓고 받는 지점 서버가 5초마다 가져간다 (`worker.py`)
- 직원 관리(`CS > 직원 > 직원 관리`): `features/admin/ui/staff`. 왼쪽에서 직원을 고르면 오른쪽에서 인적사항, 연락처·계좌, 근무·급여, 고정 휴무를 카드마다 그 자리에서 고치고, 바뀐 항목만 보낸다. 항목을 추가할 때는 `model/staffField.ts`에 넣는다. 고정 휴무와 알림 발송은 따로 메뉴가 없고 여기에 있다
- 승인(`CS > 직원 > 승인`): `widgets/approvals`. 가입, 휴무, 교대·대타, 고정 휴무 신청을 한 목록에서 처리한다. 신청 종류를 추가할 때는 `model/approval.ts`에서 합치고, 메뉴 배지(`useAdminBadges`)에도 더한다. 예전 주소는 `adminRoutes.tsx`의 `MERGED_SCREENS`가 새 화면으로 보낸다
- 유니폼: `features/admin/ui/uniform`, 백엔드 `modules/uniform`. 재고 수량은 지급한 것까지 포함한 전체 수량이고, 남음은 지급 수를 빼서 계산한다 (실제 재고를 덜 입력했으면 마이너스가 될 수 있어 남음이 없어도 지급을 막지 않는다). 반납하면 `uniform_return`에 기록이 남는다. 퇴사해도 반납하지 않은 직원은 목록에 계속 나온다. 지급일을 기록하기 전에 지급한 것은 날짜가 비어 있다. 크루는 마이페이지에서 자기 것만 본다 (`/api/uniforms/me`)
- 근무 설정(`CS > 운영 > 근무 설정`): `features/admin/ui/work-settings`. 시프트 프리셋, 휴무 한도, 기본 소정근로시간, 연차수당 지급 방식
- 발주 추천(`매점 > 발주`): 재고 + 입고 예정이 품목의 최소 수량(`min_quantity`, 낱개)보다 적으면 채울 박스 수를 보여준다. 최소 수량은 재고 메뉴의 품목 창이나 엑셀로 넣는다
- 급여 기준(`CS > 운영 > 급여 기준`): `features/admin/ui/pay-standards`. 최저시급·4대보험 요율·급여 지급일·공휴일을 한 해 단위로 한 화면에서 관리한다. 비어 있는 항목은 `한 번에 채우기`로 가져오고, 가져올 곳이 없는 4대보험만 직접 입력한다. 급여 지급일은 공휴일을 피해 계산하므로 공휴일을 먼저 채운다
- 변경 이력(`CS > 운영 > 변경 이력`): `features/audit-log`, 백엔드 `admin/routers/audit.py`. `write_audit_log`로 남긴 기록을 보여준다. 새 이벤트를 남기면 `EVENT_TYPES`와 화면의 `EVENT_LABELS`에도 추가한다. 개인정보는 값이 아니라 항목 이름만 남긴다
- 라우트: `app/routes/adminRoutes.tsx` — 메뉴 키와 화면 컴포넌트 연결 (화면별 lazy loading)
- 색상: `app/global/admin-theme.css` — `<html data-app="admin">`일 때 적용. 기본 색은 `App.css` 토큰(네이비)을 그대로 쓰고 사이드바·모서리만 덮어쓴다. 컴포넌트는 크루 화면과 같은 클래스(`bg-mega` 등)를 쓰되 색은 테마에 따라 달라진다
- 이름: `widgets/admin-shell/model/brand.ts`

**화면 추가**: `ADMIN_ROUTES`(`shared/constants/routes.ts`)에 경로 (`/admin/{업무}/{폴더}/{화면}`) → `menu.config.ts`의 `SECTIONS`에 항목 → `ADMIN_SCREENS`에 컴포넌트. 제목과 설명은 메뉴 설정에서 렌더링되므로 화면 컴포넌트에 넣지 않는다.

### 키오스크 근태 API (`/api/workstatus/`)

| 메서드 | 경로                 | 설명                                     |
| ------ | -------------------- | ---------------------------------------- |
| GET    | `/employees`         | approved + crew/leader/cleaner 직원 목록 |
| GET    | `/today/{user_id}`   | 오늘 근태 기록 (없으면 null 반환)        |
| POST   | `/kiosk/check-in`    | `{ user_id }` 출근                       |
| POST   | `/kiosk/break-start` | `{ user_id }` 휴식 시작                  |
| POST   | `/kiosk/break-end`   | `{ user_id }` 복귀                       |
| POST   | `/kiosk/check-out`   | `{ user_id }` 퇴근 (payroll 누적)        |

모든 키오스크 엔드포인트는 **system 계정 JWT 필수** (`require_system_user` 의존성).
기존 `/check-in`, `/break-start`, `/break-end`, `/check-out`은 `{ username, password }` 레거시 방식 유지.

**백엔드 응답 형식**: 시간 필드(`check_in` 등)는 `HH:MM:SS` 문자열 (ISO datetime 아님). 프론트에서 `timeString.slice(0, 5)`로 `HH:MM` 파싱.

**분실물** (출퇴근 화면 오른쪽, 관리자는 `공용 > 분실물`): `features/lost-found`, 백엔드 `modules/lostfound` (`/api/lost-found`, system 계정과 관리자만). 습득물은 등록할 때 접수번호(영문+숫자 4자리)가 만들어지고, 고객 정보는 출퇴근 화면 목록에서 가린다. 습득자·전달한 직원은 미화를 뺀 재직자만 고를 수 있다

### 게시판과 근무 알림

- **업무 매뉴얼** (`게시판 > 매뉴얼`): 게시글 분류 `manual`. 관리자만 쓰고 관리자끼리 함께 고친다. 전체 목록과 홈의 최근 글에는 나오지 않는다
- **게시판 이동**: 관리자는 누가 쓴 글이든 공지·자유게시판·매뉴얼 사이에서 옮길 수 있다 (`PATCH /posts/{id}/category`). 작성자와 수정 시각은 그대로이고, 공지로 옮겨도 알림은 가지 않는다. 투표가 있는 글은 매뉴얼로 옮길 수 없다
- **투표**: 공지와 자유게시판의 새 글에만 넣고, 등록한 뒤에는 고칠 수 없다 (`community/poll_services.py`). 익명 투표는 서버가 투표한 사람을 내려주지 않는다
- **공지 확인**: 직원이 "확인했습니다"를 누르면 관리자는 공지 상세에서 아직 확인하지 않은 직원을 본다 (`community/confirm_services.py`)
- **근무 명단**: 관리자가 주마다 고른 직원은 근무가 없어도 근무표 왼쪽에 나열되고, 빈 칸을 눌러 작성한다 (`schedule_week_member`). 새 주는 빈 명단에서 시작한다. 크루 화면과 출력물에는 근무가 있는 직원만 나온다
- **시간대별 근무**: 근무표 아래에서 요일을 고르면 직원별 근무 시간과 함께 일하는 시간을 보여준다 (`DayTimelinePanel`, 관리자만)
- **근무 전 알림**: 매일 20시에 내일 근무하는 직원에게 보낸다 (`schedule/services/reminder_services.py`). 승인된 휴무는 빼고, 직원에게 아직 보이지 않는 다음 주 미확정 스케줄은 알리지 않는다
- **근무교대·대타 알림**: 신청하면 상대방과 관리자에게, 승인·반려하면 두 직원에게 보낸다 (`shift_services.py`)

### 상태 관리

- **서버 상태**: TanStack React Query (캐싱, 재조회)
- **클라이언트 상태**: Zustand `authStore` (`shared/model/authStore.ts`)
  - `accessToken`, `user` → 메모리에만 저장. 앱을 열 때 쿠키로 되살린다 (`app/model/restoreLogin.ts`)
  - 401 영구 실패 시 `clearAuth()` 호출

---

## Environment Variables

### Frontend (`frontend/.env`)

```env
VITE_BASE_URL=http://localhost:8000   # 브라우저 기준 백엔드 주소
```

### Backend (`backend/.env`)

주요 변수: `DB_*`, `JWT_*`, `ADMIN_*`, `CORS_ORIGINS`, `SSN_SECRET_KEY`, `HOLIDAY_API_KEY`

---

## Commit Convention

```
Feat:     새 기능
Add:      에셋 파일 추가
Fix:      버그 수정
Docs:     문서
Style:    스타일
Refactor: 코드 리팩터링
Test:     테스트
Deploy:   배포
Conf:     빌드/환경 설정
Chore:    기타
```

브랜치: `feature/[module]/#[issue-number]`
PR 제목: `#[issue] Feat: 설명`
