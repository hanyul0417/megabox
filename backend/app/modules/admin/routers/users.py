import time
from pathlib import Path as FsPath
from typing import List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Path, Query, UploadFile, status
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import get_current_admin
from app.modules.admin import schemas, services
from app.modules.auth.models import User
from app.utils.audit import write_audit_log

router = APIRouter(tags=["유저관리"])


# ── 직원 CRUD ─────────────────────────────────────────────────────────────
@router.post(
    "/users/create",
    response_model=schemas.UserOut,
    status_code=status.HTTP_201_CREATED,
    summary="유저 생성 (관리자 직접 생성 → 즉시 APPROVED)",
)
def create_user(
    payload: schemas.UserCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        user = services.create_user(db, payload)
        write_audit_log(db, "ADMIN_USER_CREATED", actor_id=admin.id, target_user_id=user.id)
        db.commit()
        db.refresh(user)
        return user
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=500, detail="DB error")


@router.patch(
    "/users/wage/bulk",
    response_model=schemas.BulkWageUpdateResult,
    summary="시급 일괄 적용 (전체 또는 미설정 직원)",
)
def bulk_update_wage(
    payload: schemas.BulkWageUpdate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        count = services.bulk_update_wage(db, payload.wage, payload.zero_only)
        write_audit_log(
            db,
            "ADMIN_WAGE_BULK_UPDATED",
            actor_id=admin.id,
            details={
                "wage": payload.wage,
                "zero_only": payload.zero_only,
                "updated_count": count,
            },
        )
        db.commit()
        return {"updated_count": count}
    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(status_code=500, detail="DB error")


@router.get("/users", response_model=schemas.PaginatedUsers, summary="유저 목록 조회")
def list_users(
    q:      Optional[str] = Query(None),
    limit:  int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    total, items = services.list_users(db, q, limit, offset)
    return {"total": total, "items": items}


# ── 소프트 삭제 / 복구 ────────────────────────────────────────────────────
@router.get(
    "/users/deleted",
    response_model=schemas.PaginatedDeletedUsers,
    summary="소프트 삭제된 직원 목록 (보관 기간 안에는 복구 가능)",
)
def list_deleted_users(
    limit:  int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    total, items = services.list_deleted_users(db, limit, offset)
    return {"total": total, "items": items}


@router.delete(
    "/users/{memberId}/purge",
    response_model=schemas.PurgeUserResult,
    summary="소프트 삭제된 직원 즉시 영구 삭제 (비밀번호 검증 필수, 복구 불가)",
)
def purge_user(
    memberId: int = Path(..., ge=1),
    payload: schemas.PurgeUserRequest = ...,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        result = services.purge_user(db, memberId, admin=admin, admin_password=payload.admin_password)
        write_audit_log(db, "ADMIN_USER_PURGED", actor_id=admin.id, details={"purged_username": result["username"]})
        db.commit()
        return result
    except PermissionError as e:
        db.rollback()
        raise HTTPException(status_code=403, detail=str(e))
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.post(
    "/users/{memberId}/restore",
    response_model=schemas.UserOut,
    summary="소프트 삭제된 직원 복구",
)
def restore_user(
    memberId: int = Path(..., ge=1),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        user = services.restore_user(db, memberId)
        write_audit_log(db, "ADMIN_USER_RESTORED", actor_id=admin.id, target_user_id=memberId)
        db.commit()
        return user
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/users/{memberId}", response_model=schemas.UserDetailOut, summary="유저 단일 조회")
def get_user_detail(
    memberId: int = Path(..., ge=1),
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    try:
        return services.get_user_detail(db, memberId)
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.patch("/users/{memberId}", response_model=schemas.UserOut, summary="유저 정보 수정")
def update_user(
    memberId: int = Path(..., ge=1),
    payload: schemas.UserUpdate = ...,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        changes = services.describe_user_changes(db, memberId, payload)
        user = services.update_user(db, memberId, payload)
        if changes["fields"]:
            write_audit_log(
                db, "ADMIN_USER_UPDATED", actor_id=admin.id, target_user_id=memberId,
                details=changes,
            )
        db.commit()
        return user
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


# ── 관리자: 직원 프로필 이미지 변경/삭제 ──────────────────────────────────
_AVATAR_ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
_AVATAR_MAX_SIZE = 5 * 1024 * 1024  # 5 MB


def _remove_profile_file(filename: Optional[str]) -> None:
    if not filename:
        return
    old_path = FsPath(settings.UPLOAD_DIR) / "profiles" / filename
    if old_path.exists():
        old_path.unlink(missing_ok=True)


@router.post(
    "/users/{memberId}/avatar",
    response_model=schemas.AdminAvatarOut,
    summary="직원 프로필 이미지 변경 (관리자)",
)
async def admin_upload_user_avatar(
    memberId: int = Path(..., ge=1),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    target = db.get(User, memberId)
    if not target or target.deleted_at is not None:
        raise HTTPException(status_code=404, detail="사용자를 찾을 수 없습니다.")

    if file.content_type not in _AVATAR_ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="jpg, png, webp, gif 파일만 업로드 가능합니다.")

    contents = await file.read()
    if len(contents) > _AVATAR_MAX_SIZE:
        raise HTTPException(status_code=400, detail="파일 크기는 5MB 이하만 가능합니다.")

    ext = FsPath(file.filename or "img.jpg").suffix.lower() or ".jpg"
    filename = f"{target.id}_{int(time.time())}{ext}"
    save_path = FsPath(settings.UPLOAD_DIR) / "profiles" / filename
    save_path.parent.mkdir(parents=True, exist_ok=True)
    save_path.write_bytes(contents)

    old_filename = target.profile_image
    target.profile_image = filename
    write_audit_log(db, "ADMIN_USER_AVATAR_UPDATED", actor_id=admin.id, target_user_id=memberId)
    db.commit()
    _remove_profile_file(old_filename)

    return schemas.AdminAvatarOut(id=target.id, profile_image=target.profile_image)


@router.delete(
    "/users/{memberId}/avatar",
    response_model=schemas.AdminAvatarOut,
    summary="직원 프로필 이미지 삭제 (관리자) — 기본 아이콘으로 복원",
)
def admin_delete_user_avatar(
    memberId: int = Path(..., ge=1),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    target = db.get(User, memberId)
    if not target or target.deleted_at is not None:
        raise HTTPException(status_code=404, detail="사용자를 찾을 수 없습니다.")

    old_filename = target.profile_image
    target.profile_image = None
    write_audit_log(db, "ADMIN_USER_AVATAR_DELETED", actor_id=admin.id, target_user_id=memberId)
    db.commit()
    _remove_profile_file(old_filename)

    return schemas.AdminAvatarOut(id=target.id, profile_image=None)


@router.delete(
    "/users/{memberId}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="유저 소프트 삭제 (관리자 비밀번호 검증 필수, 보관 기간 안에는 복구 가능)",
)
def delete_user(
    memberId: int = Path(..., ge=1),
    payload: schemas.DeleteUserRequest = ...,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        services.delete_user(
            db, memberId,
            admin=admin,
            admin_password=payload.admin_password,
            delete_reason=payload.delete_reason,
        )
        write_audit_log(
            db, "ADMIN_USER_SOFT_DELETED", actor_id=admin.id, target_user_id=memberId,
            details={"reason": payload.delete_reason},
        )
        db.commit()
    except PermissionError as e:
        db.rollback()
        raise HTTPException(status_code=403, detail=str(e))
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


# ── 유니폼 관리 ───────────────────────────────────────────────────────────
@router.get("/uniforms", response_model=List[schemas.UniformWithUserOut], summary="유니폼 목록 (크루·리더)")
def list_uniforms(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    return services.list_uniforms(db)


@router.put("/uniforms/{user_id}", response_model=schemas.UniformWithUserOut, summary="유니폼 저장 (upsert)")
def upsert_uniform(
    user_id: int = Path(..., ge=1),
    payload: schemas.UniformUpdate = ...,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        result = services.upsert_uniform(db, user_id, payload)
        db.commit()
        return result
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/uniform-stock", response_model=List[schemas.UniformStockOut], summary="유니폼 재고 목록")
def list_stock(
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    return services.list_stock(db)


@router.put("/uniform-stock/{item_key}", response_model=schemas.UniformStockOut, summary="유니폼 재고 수정")
def update_stock(
    item_key: str = Path(...),
    payload: schemas.UniformStockUpdate = ...,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
):
    try:
        result = services.update_stock(db, item_key, payload.quantity)
        db.commit()
        return result
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))


# ── 가입 승인 관리 ────────────────────────────────────────────────────────
@router.get(
    "/pending-users",
    response_model=schemas.PaginatedPendingUsers,
    summary="가입 승인 대기 목록",
)
def list_pending_users(
    limit:  int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _admin=Depends(get_current_admin),
):
    total, items = services.list_pending_users(db, limit, offset)
    return {"total": total, "items": items}


@router.post("/users/{memberId}/approve", response_model=schemas.UserOut, summary="가입 승인")
def approve_user(
    memberId: int = Path(..., ge=1),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        user = services.approve_user(db, memberId, admin.id)
        write_audit_log(db, "USER_APPROVED", actor_id=admin.id, target_user_id=memberId)
        db.commit()
        return user
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/users/{memberId}/reject", response_model=schemas.UserOut, summary="가입 거절")
def reject_user(
    memberId: int = Path(..., ge=1),
    payload: schemas.RejectRequest = schemas.RejectRequest(),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        user = services.reject_user(db, memberId, admin.id, reason=payload.reason)
        write_audit_log(
            db, "USER_REJECTED", actor_id=admin.id, target_user_id=memberId,
            details={"reason": payload.reason},
        )
        db.commit()
        return user
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/users/{memberId}/suspend", response_model=schemas.UserOut, summary="계정 정지")
def suspend_user(
    memberId: int = Path(..., ge=1),
    payload: schemas.SuspendRequest = schemas.SuspendRequest(),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        user = services.suspend_user(db, memberId, admin.id, reason=payload.reason)
        write_audit_log(
            db, "USER_SUSPENDED", actor_id=admin.id, target_user_id=memberId,
            details={"reason": payload.reason},
        )
        db.commit()
        return user
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/users/{memberId}/unsuspend", response_model=schemas.UserOut, summary="계정 정지 해제")
def unsuspend_user(
    memberId: int = Path(..., ge=1),
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
):
    try:
        user = services.unsuspend_user(db, memberId, admin.id)
        write_audit_log(db, "USER_UNSUSPENDED", actor_id=admin.id, target_user_id=memberId)
        db.commit()
        return user
    except LookupError as e:
        db.rollback()
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        db.rollback()
        raise HTTPException(status_code=400, detail=str(e))
