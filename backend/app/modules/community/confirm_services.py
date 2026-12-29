"""공지 확인: 직원이 '확인했습니다'를 누르고, 관리자는 아직 확인하지 않은 직원을 본다"""
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.modules.auth.models import StatusEnum, User
from app.modules.community.models import CategoryEnum, NoticeConfirm, Post
from app.modules.community.schemas import NoticeConfirmationsResponse, NoticeConfirmUser
from app.utils.permission_utils import STAFF_ROLES, is_admin, is_staff


def _get_notice(db: Session, post_id: int) -> Post:
    post = db.get(Post, post_id)
    if post is None or post.category != CategoryEnum.notice:
        raise HTTPException(404, "공지를 찾을 수 없습니다.")
    return post


def is_confirmed(db: Session, post_id: int, user_id: int) -> bool:
    return (
        db.query(NoticeConfirm.id)
        .filter(NoticeConfirm.post_id == post_id, NoticeConfirm.user_id == user_id)
        .first()
        is not None
    )


def confirm(db: Session, user, post_id: int) -> dict:
    _get_notice(db, post_id)
    if not is_staff(user):
        raise HTTPException(403, "공지 확인은 직원만 할 수 있습니다.")
    if not is_confirmed(db, post_id, user.id):
        db.add(NoticeConfirm(post_id=post_id, user_id=user.id))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()  # 동시에 두 번 누른 경우. 이미 확인으로 저장되어 있다
    return {"post_id": post_id, "confirmed_by_me": True}


def get_confirmations(db: Session, user, post_id: int) -> NoticeConfirmationsResponse:
    if not is_admin(user):
        raise HTTPException(403, "관리자만 확인 현황을 볼 수 있습니다.")
    _get_notice(db, post_id)

    rows = (
        db.query(User, NoticeConfirm.created_at)
        .outerjoin(
            NoticeConfirm,
            (NoticeConfirm.user_id == User.id) & (NoticeConfirm.post_id == post_id),
        )
        .filter(
            User.position.in_(STAFF_ROLES),
            User.is_active == True,  # noqa: E712
            User.status == StatusEnum.approved,
        )
        .order_by(User.name)
        .all()
    )
    people = [
        NoticeConfirmUser(
            user_id=u.id, name=u.name, position=u.position, confirmed_at=confirmed_at
        )
        for u, confirmed_at in rows
    ]
    return NoticeConfirmationsResponse(
        confirmed=[p for p in people if p.confirmed_at],
        unconfirmed=[p for p in people if not p.confirmed_at],
    )
