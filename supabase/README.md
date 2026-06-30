# SmileCAD Supabase Setup

IDOC-ULTRAN CRM 프로젝트에 **CRM 테이블과 분리된** SmileCAD B2B 전용 스키마입니다.

## 구조

```
smilecad (schema)
├── profiles          ← auth.users 연결, 역할(us_lab / smilecad)
├── orders            ← 주문 헤더
└── order_lines       ← 케이스 라인 + STL 메타

storage bucket
└── smilecad-stl      ← STL 파일 ({order_id}/{line_id}.stl)
```

## Supabase에서 실행 순서

SQL Editor에서 **아래 순서대로** 실행하세요.

| 순서 | 파일 | 내용 |
|------|------|------|
| 1 | `001_smilecad_schema.sql` | 스키마, 테이블, 함수, 트리거 |
| 2 | `002_smilecad_rls.sql` | Row Level Security 정책 |
| 3 | `003_smilecad_storage.sql` | `smilecad-stl` 버킷 + Storage RLS |
| 4 | `004_smilecad_seed.sql` | 사용자 프로필 등록 (수동) |

> Storage 버킷은 SQL(003)로 생성하거나, Dashboard에서 `smilecad-stl` 이름으로 직접 만들어도 됩니다. SQL로 만들면 정책까지 한 번에 적용됩니다.

## Dashboard에서 버킷 직접 만들 경우

Storage → New bucket:

| 설정 | 값 |
|------|-----|
| Name | `smilecad-stl` |
| Public | Off |
| File size limit | 50 MB |
| MIME types | Any (또는 `application/octet-stream`) |

만든 뒤 **003번 SQL**을 실행해 Storage RLS 정책만 적용하세요.

## 사용자 등록

1. **Authentication → Users**에서 계정 생성
   - `lab@idoc.com` (US Lab)
   - `orders@smilecad.co.kr` (SmileCAD)
2. 각 사용자 UUID 복사
3. `004_smilecad_seed.sql` 예시 참고해 `smilecad.profiles`에 INSERT

```sql
insert into smilecad.profiles (id, email, name, organization, role)
values
  ('<lab-user-uuid>', 'lab@idoc.com', 'IDOC Lab Admin', 'IDOC US Lab', 'us_lab'),
  ('<smilecad-user-uuid>', 'orders@smilecad.co.kr', 'SmileCAD Production', 'SmileCAD Korea', 'smilecad');
```

## 권한 요약

| 역할 | orders | order_lines | STL Storage |
|------|--------|-------------|-------------|
| **us_lab** | 자기 조직 주문 생성/조회 | 생성, STL 메타 업데이트 | 업로드/다운로드 (자기 조직) |
| **smilecad** | 전체 조회, 상태 변경 | 전체 조회, 상태/운송장 변경 | 전체 다운로드 |

## STL 경로 규칙

```
smilecad-stl/{order_id}/{line_id}.stl
```

업로드 후 앱에서 호출:

```sql
select smilecad.mark_line_stl_uploaded(
  '<order_id>'::uuid,
  '<line_id>'::uuid
);
```

## Next.js 앱 연동 (완료)

앱은 Supabase `smilecad` 스키마 + `smilecad-stl` 버킷을 사용합니다.

### 1. `.env.local` 설정

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

Dashboard → **Project Settings → API** 에서 복사

### 2. Exposed schemas

**Project Settings → API → Exposed schemas** 에 `smilecad` 추가

### 3. 프로필 등록 확인

Auth 사용자 UUID로 `smilecad.profiles` INSERT 되어 있어야 로그인 가능

## CRM과 분리된 항목

- DB: `smilecad` 스키마 (기존 `cases`, `lab_orders` 등과 무관)
- Storage: `smilecad-stl` 버킷 (`case-file`, `clinic-uploads`와 무관)
- RLS: SmileCAD 전용 정책

## 유용한 SQL

```sql
-- 오늘 주문 목록
select * from smilecad.orders order by created_at desc;

-- STL 미업로드 라인
select o.order_number, ol.*
from smilecad.order_lines ol
join smilecad.orders o on o.id = ol.order_id
where ol.stl_uploaded = false;

-- STL 파일명 생성 테스트
select smilecad.generate_stl_filename(
  current_date, 'C0001', 'upper', 'normal'
);
```
