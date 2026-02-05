# UAT P4.2 - Admin CORD Flow (Builder/API)

Date: 2026-02-04

## Scope

Validate end-to-end admin flow with CORD behavior (Create-Order-Read-Delete), with auto-order enabled (no manual correlativo required on create).

## Environment

- Backend: `http://127.0.0.1:8000` (`uvicorn app.main:app`)
- Frontend: `http://127.0.0.1:3000` (`next dev`)
- Seed users: `python -m app.scripts.seed_dev_users`
  - `admin@example.com / Secret123!`

## UAT Steps and Results

1. Admin login via frontend bridge (`POST /api/auth`) -> `200` ✅
2. Create course (`POST /api/admin/courses`) -> `201` ✅
3. Create section #1 without `order_index` -> `201`, `order_index=1` ✅
4. Create section #2 without `order_index` -> `201`, `order_index=2` ✅
5. Read sections filtered by `course_id + q` -> `200`, `total_items=2` ✅
6. Create lesson #1 without `order_index` -> `201`, `order_index=1` ✅
7. Create lesson #2 without `order_index` -> `201`, `order_index=2` ✅
8. Read lessons filtered by `section_id + q` -> `200`, `total_items=2` ✅
9. Create quiz #1 without `order_index` -> `201`, `order_index=3` ✅
10. Create quiz #2 without `order_index` -> `201`, `order_index=4` ✅
11. Read quizzes filtered by `section_id + q` -> `200`, `total_items=2` ✅
12. Delete quiz #2 -> `204` ✅
13. Delete lesson #2 -> `204` ✅
14. Delete section #2 -> `204` ✅
15. Delete course -> `204` ✅

## Notes

- Quizzes share the same section ordering sequence as lessons (expected behavior), therefore quiz order starts after existing lesson orders in that section.
- Auto-order behavior is confirmed for sections, lessons, and quizzes at create time.

## Conclusion

P4.2 UAT for admin CORD flow passed end-to-end.
