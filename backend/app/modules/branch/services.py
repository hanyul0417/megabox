from datetime import timedelta
from pathlib import Path

from fastapi import HTTPException, UploadFile
from sqlalchemy import and_, func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.config import now_kst, settings
from app.modules.auth.models import PositionEnum, StatusEnum, User
from app.modules.branch.models import (
    LOBBY,
    BranchFile,
    BranchMember,
    BranchMessage,
    BranchNotice,
    BranchRead,
    BranchRoom,
    BranchRoomMember,
    DevRequest,
)
from app.modules.branch.schemas import DevRequestBody, StatusBody
from app.modules.files.services import _clean_filename
from app.modules.notification.models import Notification
from app.modules.notification.services import create_bulk_notifications

# STORE_NAME → 화면에 보이는 이름
BRANCHES = {"안산중앙": "안산", "진천": "진천"}
# 의뢰의 상태를 바꾸는 지점
DEV_BRANCH = "안산중앙"

STATUS_LABELS = {
    "received": "접수 대기",
    "reviewing": "검토 중",
    "developing": "개발 중",
    "done": "완료",
    "hold": "보류",
    "rejected": "반려",
}
CLOSED = ("done", "rejected")

REQUEST_LINK = "/admin/branch/requests"
CHAT_LINK = "/admin/branch/chat"

MAX_FILE_SIZE = 10 * 1024 * 1024
MAX_REQUEST_FILES = 5
# 브라우저에서 바로 보여줄 형식. 나머지는 내려받기만 한다
IMAGE_TYPES = ("image/jpeg", "image/png", "image/webp", "image/gif")

# 대화를 보고 있는 사람에게 알림이 가지 않도록 잠시 기다린다 (화면은 4초마다 새로 읽는다)
MESSAGE_NOTICE_DELAY = timedelta(seconds=12)


def my_branch() -> str:
    if settings.STORE_NAME not in BRANCHES:
        raise HTTPException(503, "지점 이름이 설정되지 않아 이용할 수 없습니다.")
    return settings.STORE_NAME


def _peer_of(branch: str) -> str:
    return next(name for name in BRANCHES if name != branch)


def _link(thread_id: int) -> str:
    if thread_id < 0:
        return f"{CHAT_LINK}?room={-thread_id}"
    return CHAT_LINK if thread_id == LOBBY else f"{REQUEST_LINK}?id={thread_id}"


def _notify(
    sdb: Session, target: str, title: str, body: str, link: str, message_id: int | None = None
) -> None:
    sdb.add(
        BranchNotice(
            target_branch=target, title=title, body=body[:500], link=link, message_id=message_id
        )
    )


def _is_mine(row: DevRequest | BranchMessage, user: User) -> bool:
    owner_id = row.author_id if isinstance(row, DevRequest) else row.sender_id
    return row.branch == my_branch() and owner_id == user.id


# 응답 변환 -----
def _file_out(file: BranchFile | None) -> dict | None:
    return file and {
        "id": file.id,
        "filename": file.filename,
        "size": file.size,
        "is_image": file.content_type in IMAGE_TYPES,
    }


def _request_out(request: DevRequest, user: User, unread: int = 0) -> dict:
    return {
        **{
            key: getattr(request, key)
            for key in (
                "id", "author_name", "title", "kind", "screen", "content", "urgency",
                "desired_date", "status", "status_reason", "due_date", "created_at",
            )
        },
        "branch": BRANCHES.get(request.branch, request.branch),
        "files": [_file_out(file) for file in request.files],
        "unread": unread,
        "can_edit": request.status == "received" and _is_mine(request, user),
        "can_change_status": my_branch() == DEV_BRANCH,
    }


def _message_out(message: BranchMessage, user: User, people: dict) -> dict:
    deleted = message.deleted_at is not None
    sender = people.get((message.branch, message.sender_id))
    return {
        "id": message.id,
        "kind": message.kind,
        "branch": BRANCHES.get(message.branch, message.branch),
        "sender_name": message.sender_name,
        "sender_gender": sender and sender.gender,
        "sender_photo": sender and sender.photo,
        "content": "" if deleted else message.content,
        "file": None if deleted else _file_out(message.file),
        "is_mine": _is_mine(message, user),
        "is_deleted": deleted,
        "created_at": message.created_at,
    }


# 대화방 -----
def _my_thread_ids(sdb: Session, user: User) -> list[int]:
    """내가 참여한 1:1 채팅의 thread_id"""
    rows = sdb.query(BranchRoomMember.room_id).filter(
        BranchRoomMember.branch == my_branch(), BranchRoomMember.user_id == user.id
    )
    return [-room_id for (room_id,) in rows]


def _check_thread(sdb: Session, user: User, thread_id: int) -> None:
    """볼 수 있는 대화인지 확인한다. 1:1 채팅은 참여한 두 사람만 볼 수 있다"""
    if thread_id > 0:
        _get_request(sdb, thread_id)
    elif thread_id < 0 and sdb.get(BranchRoomMember, (-thread_id, my_branch(), user.id)) is None:
        raise HTTPException(404, "채팅방을 찾을 수 없습니다.")


def _person_out(member: BranchMember) -> dict:
    return {
        "user_id": member.user_id,
        "branch": BRANCHES.get(member.branch, member.branch),
        "name": member.name,
        "gender": member.gender,
        "photo": member.photo,
    }


def list_people(sdb: Session) -> list[dict]:
    """1:1 채팅을 시작할 수 있는 상대 지점 관리자"""
    members = (
        sdb.query(BranchMember)
        .filter(BranchMember.branch == _peer_of(my_branch()), BranchMember.is_active.is_(True))
        .order_by(BranchMember.name)
    )
    return [_person_out(member) for member in members]


def open_room(sdb: Session, user: User, peer_id: int) -> dict:
    """상대와의 1:1 채팅방. 없으면 만든다"""
    branch = my_branch()
    peer = sdb.get(BranchMember, (_peer_of(branch), peer_id))
    if peer is None or not peer.is_active:
        raise HTTPException(404, "대화할 관리자를 찾을 수 없습니다.")

    people = sorted([(branch, user.id), (peer.branch, peer.user_id)])
    key = "|".join(f"{name}:{id_}" for name, id_ in people)
    find = sdb.query(BranchRoom.id).filter(BranchRoom.direct_key == key)
    room_id = find.scalar()
    if room_id is None:
        room = BranchRoom(direct_key=key)
        sdb.add(room)
        try:
            sdb.flush()
            room_id = room.id
            sdb.add_all(
                BranchRoomMember(room_id=room_id, branch=name, user_id=id_) for name, id_ in people
            )
            sdb.commit()
        except IntegrityError:
            sdb.rollback()  # 두 사람이 동시에 시작한 경우. 먼저 만들어진 방을 쓴다
            room_id = find.scalar()
    return {"thread_id": -room_id}


def list_rooms(sdb: Session, user: User) -> list[dict]:
    """전체 채팅을 맨 위에 두고, 1:1 채팅은 최근에 대화한 순서로"""
    thread_ids = [LOBBY, *_my_thread_ids(sdb, user)]
    people = {
        -room_id: member
        for room_id, member in sdb.query(BranchRoomMember.room_id, BranchMember)
        .join(
            BranchMember,
            and_(
                BranchMember.branch == BranchRoomMember.branch,
                BranchMember.user_id == BranchRoomMember.user_id,
            ),
        )
        .filter(
            BranchRoomMember.room_id.in_([-id_ for id_ in thread_ids]),
            BranchRoomMember.branch != my_branch(),
        )
    }
    last_ids = (
        sdb.query(func.max(BranchMessage.id))
        .filter(BranchMessage.thread_id.in_(thread_ids))
        .group_by(BranchMessage.thread_id)
    )
    last = {
        message.thread_id: message
        for message in sdb.query(BranchMessage)
        .options(joinedload(BranchMessage.file))
        .filter(BranchMessage.id.in_([id_ for (id_,) in last_ids]))
    }
    unread = _unread_counts(sdb, user)

    def room_out(thread_id: int) -> dict:
        message = last.get(thread_id)
        person = people.get(thread_id)
        content = None
        if message:
            content = message.file.filename if message.file else message.content
            if message.deleted_at:
                content = "삭제된 메시지입니다."
        return {
            "thread_id": thread_id,
            "person": _person_out(person) if person else None,
            "unread": unread.get(thread_id, 0),
            "last_sender": message and message.sender_name,
            "last_content": content and content[:100],
            "last_at": message and message.created_at,
        }

    # 새로 만든 방은 대화가 없어도 위에 보이게 한다
    def order(thread_id: int) -> tuple:
        message = last.get(thread_id)
        return (thread_id != LOBBY, message is not None, -message.id if message else thread_id)

    return [room_out(thread_id) for thread_id in sorted(thread_ids, key=order)]


def _read_photo(filename: str | None) -> bytes | None:
    path = Path(settings.UPLOAD_DIR) / "profiles" / filename if filename else None
    return path.read_bytes() if path and path.is_file() else None


def get_photo(sdb: Session, filename: str) -> bytes:
    member = sdb.query(BranchMember).filter(BranchMember.photo == filename).first()
    if member is None:
        raise HTTPException(404, "사진을 찾을 수 없습니다.")
    return member.photo_data


def sync_members(db: Session, sdb: Session) -> None:
    """우리 지점의 관리자 명단을 공용 DB 에 맞춘다"""
    branch = my_branch()
    admins = {user.id: user for user in _active_admins(db)}
    saved = {
        member.user_id: member
        for member in sdb.query(BranchMember).filter(BranchMember.branch == branch)
    }
    for user_id, member in saved.items():
        member.is_active = user_id in admins
        if not member.is_active:
            member.photo = member.photo_data = None
    for user_id, admin in admins.items():
        member = saved.get(user_id)
        if member is None:
            member = BranchMember(branch=branch, user_id=user_id, is_active=True)
            sdb.add(member)
        member.name = admin.name
        member.gender = admin.gender.value if admin.gender else None
        if member.photo != admin.profile_image:
            member.photo_data = _read_photo(admin.profile_image)
            member.photo = admin.profile_image if member.photo_data else None
    sdb.commit()


# 읽음 -----
def _unread_counts(sdb: Session, user: User) -> dict[int, int]:
    """대화별 읽지 않은 메시지 수. 내가 쓴 메시지와 삭제된 메시지는 뺀다"""
    branch = my_branch()
    rows = (
        sdb.query(BranchMessage.thread_id, func.count(BranchMessage.id))
        .outerjoin(
            BranchRead,
            and_(
                BranchRead.thread_id == BranchMessage.thread_id,
                BranchRead.branch == branch,
                BranchRead.user_id == user.id,
            ),
        )
        .filter(
            BranchMessage.id > func.coalesce(BranchRead.last_message_id, 0),
            BranchMessage.deleted_at.is_(None),
            or_(
                BranchMessage.thread_id >= LOBBY,
                BranchMessage.thread_id.in_(_my_thread_ids(sdb, user)),
            ),
            or_(BranchMessage.branch != branch, BranchMessage.sender_id != user.id),
        )
        .group_by(BranchMessage.thread_id)
    )
    return {thread_id: count for thread_id, count in rows}


def get_unread(sdb: Session, user: User) -> dict:
    counts = _unread_counts(sdb, user)
    chat = sum(count for thread_id, count in counts.items() if thread_id <= LOBBY)
    request_ids = {thread_id for thread_id in counts if thread_id > LOBBY}
    if my_branch() == DEV_BRANCH:
        # 개발하는 지점은 아직 접수하지 않은 의뢰도 확인해야 한다
        request_ids |= {
            id_ for (id_,) in sdb.query(DevRequest.id).filter(DevRequest.status == "received")
        }
    return {"requests": len(request_ids), "chat": chat}


def mark_read(db: Session, sdb: Session, user: User, thread_id: int, message_id: int) -> None:
    _check_thread(sdb, user, thread_id)
    key = (my_branch(), user.id, thread_id)
    read = sdb.get(BranchRead, key)
    if read is None:
        sdb.add(
            BranchRead(
                branch=key[0], user_id=key[1], thread_id=thread_id, last_message_id=message_id
            )
        )
    elif read.last_message_id < message_id:
        read.last_message_id = message_id
    try:
        sdb.commit()
    except IntegrityError:
        sdb.rollback()  # 탭 두 개에서 동시에 처음 읽은 경우. 다음에 읽을 때 맞춰진다

    # 대화를 열어 봤으면 그 대화의 알림도 읽은 것으로 한다 (남아 있으면 다음 알림이 가지 않는다)
    db.query(Notification).filter(
        Notification.recipient_id == user.id,
        Notification.link == _link(thread_id),
        Notification.is_read.is_(False),
    ).update({"is_read": True}, synchronize_session=False)
    db.commit()


# 개발의뢰 -----
def _get_request(sdb: Session, request_id: int, *, lock: bool = False) -> DevRequest:
    request = sdb.get(DevRequest, request_id, with_for_update=lock)
    if request is None:
        raise HTTPException(404, "의뢰를 찾을 수 없습니다.")
    return request


def _get_editable(sdb: Session, user: User, request_id: int) -> DevRequest:
    request = _get_request(sdb, request_id, lock=True)
    if not _is_mine(request, user):
        raise HTTPException(403, "의뢰를 작성한 사람만 고칠 수 있습니다.")
    if request.status != "received":
        raise HTTPException(409, "이미 검토를 시작한 의뢰입니다. 바뀐 내용은 댓글로 남겨주세요.")
    return request


def list_requests(sdb: Session, user: User, closed: bool) -> list[dict]:
    in_closed = DevRequest.status.in_(CLOSED)
    requests = (
        sdb.query(DevRequest)
        .options(selectinload(DevRequest.files))
        .filter(in_closed if closed else ~in_closed)
        .order_by(DevRequest.id.desc())
    )
    unread = _unread_counts(sdb, user)
    return [_request_out(request, user, unread.get(request.id, 0)) for request in requests]


def get_request(sdb: Session, user: User, request_id: int) -> dict:
    return _request_out(_get_request(sdb, request_id), user)


def create_request(sdb: Session, user: User, body: DevRequestBody) -> dict:
    branch = my_branch()
    request = DevRequest(
        branch=branch,
        author_id=user.id,
        author_name=user.name,
        status="received",
        **body.model_dump(),
    )
    sdb.add(request)
    sdb.flush()
    _notify(
        sdb,
        _peer_of(branch),
        f"{BRANCHES[branch]} 개발의뢰",
        f"{user.name}님이 의뢰를 등록했습니다: {body.title}",
        _link(request.id),
    )
    sdb.commit()
    return _request_out(request, user)


def update_request(sdb: Session, user: User, request_id: int, body: DevRequestBody) -> dict:
    request = _get_editable(sdb, user, request_id)
    for key, value in body.model_dump().items():
        setattr(request, key, value)
    sdb.commit()
    return _request_out(request, user)


def delete_request(sdb: Session, user: User, request_id: int) -> None:
    request = _get_editable(sdb, user, request_id)
    sdb.query(BranchMessage).filter(BranchMessage.thread_id == request_id).delete()
    sdb.query(BranchRead).filter(BranchRead.thread_id == request_id).delete()
    sdb.query(BranchNotice).filter(BranchNotice.link == _link(request_id)).delete()
    sdb.delete(request)
    sdb.commit()


def change_status(sdb: Session, user: User, request_id: int, body: StatusBody) -> dict:
    branch = my_branch()
    if branch != DEV_BRANCH:
        raise HTTPException(403, f"상태는 {BRANCHES[DEV_BRANCH]} 관리자만 바꿀 수 있습니다.")
    request = _get_request(sdb, request_id, lock=True)

    before = (request.status, request.status_reason, request.due_date)
    request.status = body.status
    request.status_reason = body.reason
    request.due_date = body.due_date
    if before != (body.status, body.reason, body.due_date):
        text = STATUS_LABELS[body.status]
        if body.due_date and body.status not in CLOSED:
            text += f" · {body.due_date.month}월 {body.due_date.day}일 완료 예정"
        if body.reason:
            text += f" · {body.reason}"
        sdb.add(
            BranchMessage(
                thread_id=request_id,
                kind="status",
                branch=branch,
                sender_id=user.id,
                sender_name=user.name,
                content=text,
            )
        )
        if request.branch != branch:
            _notify(
                sdb, request.branch, "개발의뢰 상태 변경", f"{request.title}: {text}",
                _link(request_id),
            )
    sdb.commit()
    return _request_out(request, user)


# 첨부파일 -----
def _read_upload(upload: UploadFile) -> dict:
    data = upload.file.read(MAX_FILE_SIZE + 1)
    if not data:
        raise HTTPException(400, "빈 파일은 보낼 수 없습니다.")
    if len(data) > MAX_FILE_SIZE:
        raise HTTPException(400, "파일 크기는 10MB 이하만 가능합니다.")
    return {
        "filename": _clean_filename(upload.filename),
        "content_type": (upload.content_type or "application/octet-stream")[:100],
        "size": len(data),
        "data": data,
    }


def add_request_file(sdb: Session, user: User, request_id: int, upload: UploadFile) -> None:
    _get_editable(sdb, user, request_id)
    count = (
        sdb.query(func.count(BranchFile.id)).filter(BranchFile.request_id == request_id).scalar()
    )
    if count >= MAX_REQUEST_FILES:
        raise HTTPException(400, f"파일은 {MAX_REQUEST_FILES}개까지 첨부할 수 있습니다.")
    sdb.add(BranchFile(request_id=request_id, **_read_upload(upload)))
    sdb.commit()


def delete_request_file(sdb: Session, user: User, request_id: int, file_id: int) -> None:
    _get_editable(sdb, user, request_id)
    sdb.query(BranchFile).filter(
        BranchFile.id == file_id, BranchFile.request_id == request_id
    ).delete()
    sdb.commit()


def get_file(sdb: Session, user: User, file_id: int) -> BranchFile:
    file = sdb.get(BranchFile, file_id)
    if file is None:
        raise HTTPException(404, "파일을 찾을 수 없습니다.")
    if file.message_id is not None:
        _check_thread(sdb, user, sdb.get(BranchMessage, file.message_id).thread_id)
    return file


# 댓글과 채팅 -----
def list_messages(sdb: Session, user: User, thread_id: int, limit: int) -> dict:
    _check_thread(sdb, user, thread_id)
    rows = (
        sdb.query(BranchMessage)
        .options(joinedload(BranchMessage.file))
        .filter(BranchMessage.thread_id == thread_id)
        .order_by(BranchMessage.id.desc())
        .limit(limit + 1)
        .all()
    )
    people = {(member.branch, member.user_id): member for member in sdb.query(BranchMember)}
    other_read_id = None
    if thread_id < 0:
        other_read_id = (
            sdb.query(func.max(BranchRead.last_message_id))
            .filter(BranchRead.thread_id == thread_id, BranchRead.branch != my_branch())
            .scalar()
            or 0
        )
    return {
        "messages": [_message_out(row, user, people) for row in reversed(rows[:limit])],
        "has_more": len(rows) > limit,
        "other_read_id": other_read_id,
    }


def send_message(
    sdb: Session, user: User, thread_id: int, content: str, upload: UploadFile | None = None
) -> None:
    _check_thread(sdb, user, thread_id)
    branch = my_branch()
    file = _read_upload(upload) if upload else None
    message = BranchMessage(
        thread_id=thread_id,
        kind="file" if file else "text",
        branch=branch,
        sender_id=user.id,
        sender_name=user.name,
        content=content,
    )
    sdb.add(message)
    sdb.flush()
    if file:
        sdb.add(BranchFile(message_id=message.id, **file))
    preview = file["filename"] if file else content
    _notify(
        sdb,
        _peer_of(branch),
        f"{BRANCHES[branch]} {'개발의뢰 댓글' if thread_id > LOBBY else '채팅'}",
        f"{user.name}: {preview[:80]}",
        _link(thread_id),
        message.id,
    )
    sdb.commit()


def delete_message(sdb: Session, user: User, message_id: int) -> None:
    message = sdb.get(BranchMessage, message_id)
    if message is None or message.kind == "status":
        raise HTTPException(404, "메시지를 찾을 수 없습니다.")
    if not _is_mine(message, user):
        raise HTTPException(403, "내가 보낸 메시지만 삭제할 수 있습니다.")
    message.content = ""
    message.deleted_at = now_kst()
    sdb.query(BranchFile).filter(BranchFile.message_id == message_id).delete()
    sdb.query(BranchNotice).filter(BranchNotice.message_id == message_id).delete()
    sdb.commit()


# 알림 전달 -----
def _active_admins(db: Session) -> list[User]:
    return (
        db.query(User)
        .filter(
            User.position == PositionEnum.admin,
            User.is_active.is_(True),
            User.status == StatusEnum.approved,
        )
        .all()
    )


def deliver_notices(db: Session, sdb: Session) -> int:
    """우리 지점 앞으로 온 알림을 관리자에게 보낸다. 서버가 꺼져 있던 동안 온 것도 보낸다"""
    branch = my_branch()
    notices = (
        sdb.query(BranchNotice)
        .filter(
            BranchNotice.target_branch == branch,
            or_(
                BranchNotice.message_id.is_(None),
                BranchNotice.created_at <= now_kst() - MESSAGE_NOTICE_DELAY,
            ),
        )
        .order_by(BranchNotice.id)
        .limit(50)
        .with_for_update(skip_locked=True)
        .all()
    )
    if not notices:
        sdb.rollback()
        return 0

    admin_ids = {admin.id for admin in _active_admins(db)}
    for notice in notices:
        recipients = set(admin_ids)
        if notice.message_id is not None:
            message = sdb.get(BranchMessage, notice.message_id)
            if message and message.thread_id < 0:
                recipients &= {
                    id_
                    for (id_,) in sdb.query(BranchRoomMember.user_id).filter(
                        BranchRoomMember.room_id == -message.thread_id,
                        BranchRoomMember.branch == branch,
                    )
                }
            recipients -= {
                id_
                for (id_,) in sdb.query(BranchRead.user_id).filter(
                    BranchRead.branch == branch,
                    BranchRead.thread_id == message.thread_id,
                    BranchRead.last_message_id >= message.id,
                )
            } if message else recipients
            # 대화마다 안 읽은 알림은 하나만 둔다 (메시지마다 울리지 않게)
            recipients -= {
                id_
                for (id_,) in db.query(Notification.recipient_id).filter(
                    Notification.link == notice.link,
                    Notification.title == notice.title,
                    Notification.is_read.is_(False),
                )
            }
        create_bulk_notifications(
            db, sorted(recipients), notice.title, notice.body, notice.link
        )
        db.flush()
        sdb.delete(notice)
    # 지점 DB 를 먼저 저장한다. 그 사이 서버가 꺼지면 알림이 빠지지 않고 한 번 더 간다
    db.commit()
    sdb.commit()
    return len(notices)
