"""게시글 투표"""
from collections import defaultdict

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import now_kst
from app.modules.auth.models import User
from app.modules.community.models import CategoryEnum, Poll, PollOption, PollVote, Post
from app.modules.community.schemas import PollCreate, PollOptionResponse, PollResponse

POLL_CATEGORIES = (CategoryEnum.notice, CategoryEnum.free_board)


def _is_closed(poll: Poll) -> bool:
    return poll.closes_on is not None and now_kst().date() > poll.closes_on


def add_poll(db: Session, post: Post, data: PollCreate) -> None:
    """글과 함께 투표를 만든다. 커밋은 호출한 쪽에서 한다."""
    if post.category not in POLL_CATEGORIES:
        raise HTTPException(400, "투표는 공지와 자유게시판에만 넣을 수 있습니다.")
    if data.closes_on and data.closes_on < now_kst().date():
        raise HTTPException(400, "투표 마감일은 오늘 이후여야 합니다.")
    poll = Poll(
        multiple=data.multiple, anonymous=data.anonymous, closes_on=data.closes_on
    )
    poll.options = [PollOption(position=i, text=t) for i, t in enumerate(data.options)]
    post.poll = poll


def build_poll(db: Session, post: Post, user) -> PollResponse | None:
    poll = post.poll
    if poll is None:
        return None

    voters: dict[int, list[tuple[int, str]]] = defaultdict(list)
    for option_id, user_id, name in (
        db.query(PollVote.option_id, User.id, User.name)
        .join(User, PollVote.user_id == User.id)
        .filter(PollVote.poll_id == poll.id)
        .order_by(User.name)
    ):
        voters[option_id].append((user_id, name))

    return PollResponse(
        multiple=poll.multiple,
        anonymous=poll.anonymous,
        closes_on=poll.closes_on,
        is_closed=_is_closed(poll),
        voter_count=len({uid for people in voters.values() for uid, _ in people}),
        options=[
            PollOptionResponse(
                id=option.id,
                text=option.text,
                count=len(voters[option.id]),
                voted_by_me=any(uid == user.id for uid, _ in voters[option.id]),
                voters=[] if poll.anonymous else [name for _, name in voters[option.id]],
            )
            for option in poll.options
        ],
    )


def vote(db: Session, user, post_id: int, option_ids: list[int]) -> PollResponse:
    """내 선택을 option_ids로 바꾼다. 비어 있으면 투표를 취소한다."""
    # 같은 사람이 동시에 두 번 눌러도 단일 선택이 깨지지 않도록 잠근다
    poll = db.query(Poll).filter(Poll.post_id == post_id).with_for_update().first()
    if poll is None:
        raise HTTPException(404, "투표를 찾을 수 없습니다.")
    if _is_closed(poll):
        raise HTTPException(409, "마감된 투표입니다.")

    selected = set(option_ids)
    if not selected <= {option.id for option in poll.options}:
        raise HTTPException(400, "투표에 없는 항목입니다.")
    if len(selected) > 1 and not poll.multiple:
        raise HTTPException(400, "하나만 선택할 수 있는 투표입니다.")

    db.query(PollVote).filter(
        PollVote.poll_id == poll.id, PollVote.user_id == user.id
    ).delete(synchronize_session=False)
    db.add_all(
        PollVote(poll_id=poll.id, option_id=option_id, user_id=user.id)
        for option_id in selected
    )
    db.commit()
    return build_poll(db, db.get(Post, post_id), user)
