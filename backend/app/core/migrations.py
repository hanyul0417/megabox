from sqlalchemy import inspect, text


def run_migrations(engine):
    """기존 테이블에 새 컬럼 추가 (멱등 실행 가능)"""
    inspector = inspect(engine)

    with engine.connect() as conn:
        # day_off_request.post_id
        cols = [c["name"] for c in inspector.get_columns("day_off_request")]
        if "post_id" not in cols:
            conn.execute(
                text("ALTER TABLE day_off_request ADD COLUMN post_id INT NULL")
            )

        # shift_request.post_id
        cols = [c["name"] for c in inspector.get_columns("shift_request")]
        if "post_id" not in cols:
            conn.execute(
                text("ALTER TABLE shift_request ADD COLUMN post_id INT NULL")
            )

        # community_comment.comment_type
        cols = [c["name"] for c in inspector.get_columns("community_comment")]
        if "comment_type" not in cols:
            conn.execute(
                text(
                    "ALTER TABLE community_comment "
                    "ADD COLUMN comment_type VARCHAR(20) NULL DEFAULT 'normal'"
                )
            )

        # payroll.annual_leave_pay (직접 입력 연차수당)
        cols = [c["name"] for c in inspector.get_columns("payroll")]
        if "annual_leave_pay" not in cols:
            conn.execute(
                text("ALTER TABLE payroll ADD COLUMN annual_leave_pay INT NULL DEFAULT NULL")
            )

        # payroll.weekly_allowance_pay (직접 입력 주휴수당)
        cols = [c["name"] for c in inspector.get_columns("payroll")]
        if "weekly_allowance_pay" not in cols:
            conn.execute(
                text("ALTER TABLE payroll ADD COLUMN weekly_allowance_pay INT NULL DEFAULT NULL")
            )

        # payroll.annual_leave_count (미사용 연차 개수, 기본 1)
        cols = [c["name"] for c in inspector.get_columns("payroll")]
        if "annual_leave_count" not in cols:
            conn.execute(
                text("ALTER TABLE payroll ADD COLUMN annual_leave_count INT NOT NULL DEFAULT 1")
            )

        # users.annual_leave_hours: DECIMAL(3,1) → DECIMAL(4,2)
        user_cols = {c["name"]: c for c in inspector.get_columns("users")}
        al_user_col = user_cols.get("annual_leave_hours")
        if al_user_col and hasattr(al_user_col["type"], "scale") and al_user_col["type"].scale < 2:
            conn.execute(text(
                "ALTER TABLE users MODIFY COLUMN annual_leave_hours DECIMAL(4, 2) NOT NULL DEFAULT 5.50 COMMENT '연차 시간'"
            ))

        # payroll.annual_leave_hours: DECIMAL(4,1) → DECIMAL(5,2)
        payroll_cols = {c["name"]: c for c in inspector.get_columns("payroll")}
        al_payroll_col = payroll_cols.get("annual_leave_hours")
        if al_payroll_col and hasattr(al_payroll_col["type"], "scale") and al_payroll_col["type"].scale < 2:
            conn.execute(text(
                "ALTER TABLE payroll MODIFY COLUMN annual_leave_hours DECIMAL(5, 2) NOT NULL DEFAULT 0.00"
            ))

        # users.weekend_dayoff_limit
        user_cols_now = [c["name"] for c in inspector.get_columns("users")]
        if "weekend_dayoff_limit" not in user_cols_now:
            conn.execute(
                text(
                    "ALTER TABLE users ADD COLUMN weekend_dayoff_limit SMALLINT NULL "
                    "COMMENT '주말/공휴일 월 한도 override (NULL=전역설정 사용)'"
                )
            )

        # dayoff_setting seed (id=1 single row)
        tables = inspector.get_table_names()
        if "dayoff_setting" in tables:
            result = conn.execute(text("SELECT COUNT(*) FROM dayoff_setting WHERE id = 1")).scalar()
            if result == 0:
                conn.execute(text("INSERT INTO dayoff_setting (id, monthly_limit) VALUES (1, 2)"))

        # dayoff_setting.default_annual_leave_hours
        ds_cols = [c["name"] for c in inspector.get_columns("dayoff_setting")]
        if "default_annual_leave_hours" not in ds_cols:
            conn.execute(
                text("ALTER TABLE dayoff_setting ADD COLUMN default_annual_leave_hours DECIMAL(4,2) NOT NULL DEFAULT 5.50 COMMENT '신규 가입자 기본 소정근로시간'")
            )

        # dayoff_setting.annual_leave_pay_method
        ds_cols2 = [c["name"] for c in inspector.get_columns("dayoff_setting")]
        if "annual_leave_pay_method" not in ds_cols2:
            conn.execute(
                text(
                    "ALTER TABLE dayoff_setting ADD COLUMN annual_leave_pay_method VARCHAR(30) NOT NULL DEFAULT 'scheduled' "
                    "COMMENT '연차수당 계산 방식: scheduled=소정근로시간, daily_avg=일평균, daily_avg_min_scheduled=일평균+소정최소'"
                )
            )

        # notifications.link
        noti_cols = [c["name"] for c in inspector.get_columns("notifications")]
        if "link" not in noti_cols:
            conn.execute(
                text("ALTER TABLE notifications ADD COLUMN link VARCHAR(200) NULL COMMENT '클릭 시 이동할 프론트엔드 경로'")
            )

        # user_uniform.short_sleeve_style / short_sleeve_size
        uni_cols = [c["name"] for c in inspector.get_columns("user_uniform")]
        if "short_sleeve_style" not in uni_cols:
            conn.execute(
                text("ALTER TABLE user_uniform ADD COLUMN short_sleeve_style VARCHAR(20) NULL COMMENT '반팔 스타일 (체크/데님)'")
            )
        if "short_sleeve_size" not in uni_cols:
            conn.execute(
                text("ALTER TABLE user_uniform ADD COLUMN short_sleeve_size VARCHAR(20) NULL COMMENT '반팔 사이즈'")
            )

        # payroll.insurance_* : NOT NULL 0 → NULL (자동계산 sentinel 변경)
        # 기존 0 값을 NULL로 변환 후 컬럼을 nullable로 전환 (멱등)
        payroll_ins_cols = {c["name"]: c for c in inspector.get_columns("payroll")}
        for col_name, comment in [
            ("insurance_health",     "건강보험"),
            ("insurance_care",       "요양보험"),
            ("insurance_employment", "고용보험"),
            ("insurance_pension",    "국민연금"),
        ]:
            col_info = payroll_ins_cols.get(col_name)
            if col_info and not col_info.get("nullable", True):
                conn.execute(
                    text(
                        f"ALTER TABLE payroll MODIFY COLUMN {col_name} INT NULL DEFAULT NULL "
                        f"COMMENT '{comment}'"
                    )
                )
                conn.execute(
                    text(f"UPDATE payroll SET {col_name} = NULL WHERE {col_name} = 0")
                )

        # users.deleted_at / deleted_by / delete_reason (soft delete)
        user_cols_sd = [c["name"] for c in inspector.get_columns("users")]
        if "deleted_at" not in user_cols_sd:
            conn.execute(
                text("ALTER TABLE users ADD COLUMN deleted_at DATETIME NULL COMMENT '소프트 삭제 시각 (NULL=활성)'")
            )
        if "deleted_by" not in user_cols_sd:
            conn.execute(
                text("ALTER TABLE users ADD COLUMN deleted_by INT NULL COMMENT '삭제한 관리자 ID'")
            )
        if "delete_reason" not in user_cols_sd:
            conn.execute(
                text("ALTER TABLE users ADD COLUMN delete_reason VARCHAR(500) NULL COMMENT '삭제 사유'")
            )

        # users.unavailable_times (요일별 불가 시간대)
        user_cols_ut = [c["name"] for c in inspector.get_columns("users")]
        if "unavailable_times" not in user_cols_ut:
            conn.execute(
                text(
                    "ALTER TABLE users ADD COLUMN unavailable_times JSON NULL "
                    "COMMENT '요일별 불가 시간대 {\"1\": {\"all_day\": bool, \"slots\": [{\"start\": \"HH:MM\", \"end\": \"HH:MM\"}]}}'"
                )
            )

        # users.employment_reported (입사신고 완료 여부)
        user_cols_er = [c["name"] for c in inspector.get_columns("users")]
        if "employment_reported" not in user_cols_er:
            conn.execute(
                text(
                    "ALTER TABLE users ADD COLUMN employment_reported BOOLEAN NOT NULL DEFAULT FALSE "
                    "COMMENT '입사신고 완료 여부'"
                )
            )

        # users.insure_hire_month (입사월 4대보험 전액 납부 여부)
        user_cols_ihm = [c["name"] for c in inspector.get_columns("users")]
        if "insure_hire_month" not in user_cols_ihm:
            conn.execute(
                text(
                    "ALTER TABLE users ADD COLUMN insure_hire_month BOOLEAN NOT NULL DEFAULT FALSE "
                    "COMMENT '입사월 4대보험 전액 납부 여부'"
                )
            )

        # day_off_request.reject_reason (반려 사유)
        dayoff_cols = [c["name"] for c in inspector.get_columns("day_off_request")]
        if "reject_reason" not in dayoff_cols:
            conn.execute(
                text("ALTER TABLE day_off_request ADD COLUMN reject_reason VARCHAR(500) NULL COMMENT '반려 사유'")
            )

        # shift_request.reject_reason (반려 사유)
        shift_cols = [c["name"] for c in inspector.get_columns("shift_request")]
        if "reject_reason" not in shift_cols:
            conn.execute(
                text("ALTER TABLE shift_request ADD COLUMN reject_reason TEXT NULL COMMENT '반려 사유'")
            )

        # accounting_distributor: '국민은행 123-456' 한 칸을 은행과 계좌번호로 나눈다
        dist_cols = [c["name"] for c in inspector.get_columns("accounting_distributor")]
        if "bank_account" in dist_cols:
            if "bank" not in dist_cols:
                conn.execute(
                    text(
                        "ALTER TABLE accounting_distributor ADD COLUMN bank VARCHAR(100) "
                        "NOT NULL DEFAULT '' COMMENT '은행' AFTER name"
                    )
                )
            conn.execute(
                text(
                    "UPDATE accounting_distributor SET "
                    "bank = SUBSTRING_INDEX(bank_account, ' ', 1), "
                    "bank_account = SUBSTRING(bank_account, LOCATE(' ', bank_account) + 1) "
                    "WHERE bank = '' AND bank_account REGEXP '^[^0-9 ]+ [0-9][0-9 -]*$'"
                )
            )
            conn.execute(
                text(
                    "ALTER TABLE accounting_distributor CHANGE COLUMN bank_account "
                    "account_number VARCHAR(100) NOT NULL COMMENT '계좌번호'"
                )
            )

        # film.minus_minutes (영화목록 전용 확인용 값, 어셔 스케줄과 무관)
        film_cols = [c["name"] for c in inspector.get_columns("film")]
        if "minus_minutes" not in film_cols:
            conn.execute(
                text(
                    "ALTER TABLE film ADD COLUMN minus_minutes INT NULL "
                    "COMMENT '마이너스 시간(분) - 확인용' AFTER ending_seconds"
                )
            )

        # chat_room.singleton_key (전체 채팅방 중복 생성 방지용 UNIQUE 키)
        if "chat_room" in inspector.get_table_names():
            chat_cols = [c["name"] for c in inspector.get_columns("chat_room")]
            if "singleton_key" not in chat_cols:
                conn.execute(text(
                    "ALTER TABLE chat_room ADD COLUMN singleton_key VARCHAR(20) NULL, "
                    "ADD UNIQUE KEY uq_chat_room_singleton_key (singleton_key)"
                ))
                # 기존 전체 채팅방(가장 먼저 생성된 1개)에 키 부여
                conn.execute(text(
                    "UPDATE chat_room SET singleton_key = 'global' "
                    "WHERE is_global = 1 ORDER BY id LIMIT 1"
                ))

        # chat_message: 이미지 첨부 + 수정 시각
        if "chat_message" in inspector.get_table_names():
            msg_cols = [c["name"] for c in inspector.get_columns("chat_message")]
            for col, ddl in [
                ("attachment_url", "VARCHAR(255) NULL COMMENT '이미지 경로'"),
                ("attachment_width", "INT NULL"),
                ("attachment_height", "INT NULL"),
                ("edited_at", "DATETIME NULL COMMENT '마지막 수정 시각'"),
            ]:
                if col not in msg_cols:
                    conn.execute(text(f"ALTER TABLE chat_message ADD COLUMN {col} {ddl}"))

        # chat_room_member.pinned_at (채팅방 상단 고정)
        if "chat_room_member" in inspector.get_table_names():
            member_cols = [c["name"] for c in inspector.get_columns("chat_room_member")]
            if "pinned_at" not in member_cols:
                conn.execute(text(
                    "ALTER TABLE chat_room_member ADD COLUMN pinned_at DATETIME NULL "
                    "COMMENT '상단 고정 시각 (NULL=고정 안 함)'"
                ))
                # 기존 전체 채팅방 멤버는 기본 고정
                conn.execute(text(
                    "UPDATE chat_room_member m JOIN chat_room r ON r.id = m.room_id "
                    "SET m.pinned_at = NOW() WHERE r.is_global = 1"
                ))

        # users.show_birth_date (프로필 카드 생년월일 공개 여부)
        user_cols_sbd = [c["name"] for c in inspector.get_columns("users")]
        if "show_birth_date" not in user_cols_sbd:
            conn.execute(text(
                "ALTER TABLE users ADD COLUMN show_birth_date BOOLEAN NOT NULL DEFAULT TRUE "
                "COMMENT '프로필 카드 생년월일 공개 여부'"
            ))

        # community_post.pinned_at (게시글 상단 고정, 관리자 전용)
        post_cols = [c["name"] for c in inspector.get_columns("community_post")]
        if "pinned_at" not in post_cols:
            conn.execute(text(
                "ALTER TABLE community_post ADD COLUMN pinned_at DATETIME NULL "
                "COMMENT '상단 고정 시각 (NULL=고정 안 함)'"
            ))

        # shared_file.folder_id (자료실 폴더) — shared_folder 는 create_all 이 먼저 생성한다
        if inspector.has_table("shared_file"):
            file_cols = [c["name"] for c in inspector.get_columns("shared_file")]
            if "folder_id" not in file_cols:
                conn.execute(text(
                    "ALTER TABLE shared_file "
                    "ADD COLUMN folder_id INT NULL COMMENT '폴더 id (NULL=미분류)', "
                    "ADD CONSTRAINT fk_shared_file_folder FOREIGN KEY (folder_id) "
                    "REFERENCES shared_folder (id) ON DELETE SET NULL"
                ))

        # 매점: 업체, 용량, 박스당 수량, 발주 연결 — 업체·발주 테이블은 create_all 이 먼저 생성한다
        if inspector.has_table("concession_stock_item"):
            item_cols = [c["name"] for c in inspector.get_columns("concession_stock_item")]
            if "vendor_id" not in item_cols:
                conn.execute(text(
                    "INSERT IGNORE INTO concession_vendor (name, is_active, created_at) "
                    "VALUES ('기타', TRUE, NOW())"
                ))
                conn.execute(text(
                    "ALTER TABLE concession_stock_item "
                    "ADD COLUMN vendor_id INT NULL COMMENT '업체 id', "
                    "ADD COLUMN capacity VARCHAR(50) NULL COMMENT '용량 (선택)', "
                    "ADD COLUMN pack_size DECIMAL(12, 3) NOT NULL DEFAULT 1 COMMENT '박스당 수량'"
                ))
                conn.execute(text(
                    "UPDATE concession_stock_item SET vendor_id = "
                    "(SELECT id FROM concession_vendor WHERE name = '기타')"
                ))
                conn.execute(text(
                    "ALTER TABLE concession_stock_item MODIFY vendor_id INT NOT NULL COMMENT '업체 id', "
                    "ADD CONSTRAINT fk_concession_item_vendor FOREIGN KEY (vendor_id) "
                    "REFERENCES concession_vendor (id)"
                ))
            receipt_cols = [c["name"] for c in inspector.get_columns("concession_receipt")]
            if "pack_size" not in receipt_cols:
                conn.execute(text(
                    "ALTER TABLE concession_receipt "
                    "ADD COLUMN pack_size DECIMAL(12, 3) NOT NULL DEFAULT 1 COMMENT '박스당 수량', "
                    "ADD COLUMN order_line_id INT NULL COMMENT '발주 품목 id (NULL=직접 입고)', "
                    "ADD CONSTRAINT fk_concession_receipt_order_line FOREIGN KEY (order_line_id) "
                    "REFERENCES concession_order_line (id)"
                ))

            item_cols = [c["name"] for c in inspect(conn).get_columns("concession_stock_item")]
            if "min_quantity" not in item_cols:
                conn.execute(text(
                    "ALTER TABLE concession_stock_item ADD COLUMN min_quantity DECIMAL(12, 3) NULL "
                    "COMMENT '최소 수량(낱개). 이보다 적으면 발주를 추천 (NULL=추천 안 함)'"
                ))

        # 게시판에 업무 매뉴얼 추가 (마지막에 덧붙이므로 기존 글은 그대로다)
        post_category = next(
            c["type"] for c in inspector.get_columns("community_post") if c["name"] == "category"
        )
        if "manual" not in post_category.enums:
            conn.execute(text(
                "ALTER TABLE community_post MODIFY category "
                "ENUM('notice', 'free_board', 'dayoff', 'shift', 'manual') NOT NULL "
                "COMMENT '공지, 자유게시판, 휴무신청, 근무교대, 업무매뉴얼'"
            ))

        # 약관 동의와 연락처 공개 설정
        user_cols_terms = [c["name"] for c in inspector.get_columns("users")]
        if "terms_version" not in user_cols_terms:
            conn.execute(text(
                "ALTER TABLE users "
                "ADD COLUMN share_phone BOOLEAN NOT NULL DEFAULT FALSE COMMENT '프로필 카드 연락처 공개 여부', "
                "ADD COLUMN terms_version VARCHAR(10) NULL COMMENT '동의한 약관 버전 (NULL=동의 전)', "
                "ADD COLUMN terms_agreed_at DATETIME NULL COMMENT '약관에 동의한 시각'"
            ))

        # 근로계약서: 종료일 없는 계약과 사직서(기간·회사 도장이 없음)를 함께 저장한다
        if inspector.has_table("labor_contract"):
            contract_cols = {c["name"]: c for c in inspector.get_columns("labor_contract")}
            if not contract_cols["end_date"]["nullable"]:
                conn.execute(text(
                    "ALTER TABLE labor_contract "
                    "MODIFY start_date DATE NULL, MODIFY end_date DATE NULL COMMENT '종료일 (NULL=무기한)', "
                    "MODIFY seal MEDIUMBLOB NULL COMMENT '보낸 시점의 회사 도장'"
                ))

        # 인수인계 파트와 확인 대상 (기존 글은 파트 없음, 전체 확인으로 둔다)
        if inspector.has_table("handover_note"):
            handover_cols = [c["name"] for c in inspector.get_columns("handover_note")]
            if "part" not in handover_cols:
                conn.execute(text(
                    "ALTER TABLE handover_note "
                    "ADD COLUMN part VARCHAR(20) NULL COMMENT '파트 이름 (NULL=파트가 생기기 전의 글)', "
                    "ADD COLUMN confirm_all BOOLEAN NOT NULL DEFAULT TRUE "
                    "COMMENT '관리자 전체가 확인 (FALSE=지정한 사람만)'"
                ))

        # 유니폼 품목별 지급일 (반납 기록은 uniform_return 테이블)
        if inspector.has_table("user_uniform"):
            uniform_cols = [c["name"] for c in inspector.get_columns("user_uniform")]
            if "issued_dates" not in uniform_cols:
                conn.execute(text(
                    "ALTER TABLE user_uniform ADD COLUMN issued_dates JSON NULL COMMENT '품목별 지급일'"
                ))

        # 영화목록 배급사·정산 방식·상영 종료 (주정산 완료 기록은 film_settlement 테이블)
        if inspector.has_table("film"):
            film_cols = [c["name"] for c in inspector.get_columns("film")]
            if "distributor" not in film_cols:
                conn.execute(text(
                    "ALTER TABLE film "
                    "ADD COLUMN distributor VARCHAR(100) NOT NULL DEFAULT '' COMMENT '배급사 이름', "
                    "ADD COLUMN settlement VARCHAR(10) NOT NULL DEFAULT '' "
                    "COMMENT 'monthly / weekly (빈 값=배급사 설정을 따름)', "
                    "ADD COLUMN ended_on DATE NULL COMMENT '마지막 상영일 (NULL=상영 중·예정)'"
                ))

        # 배급사별 정산 방식
        if inspector.has_table("accounting_distributor"):
            distributor_cols = [c["name"] for c in inspector.get_columns("accounting_distributor")]
            if "settlement" not in distributor_cols:
                conn.execute(text(
                    "ALTER TABLE accounting_distributor "
                    "ADD COLUMN settlement VARCHAR(10) NOT NULL DEFAULT 'monthly' "
                    "COMMENT '정산 방식 monthly / weekly'"
                ))

        # 주정산 시작 요일
        for table in ("film", "accounting_distributor"):
            if inspector.has_table(table):
                settlement_cols = [c["name"] for c in inspector.get_columns(table)]
                if "settlement_day" not in settlement_cols:
                    conn.execute(text(
                        f"ALTER TABLE {table} ADD COLUMN settlement_day INT NOT NULL DEFAULT 0 "
                        "COMMENT '주정산 시작 요일 0=월 ~ 6=일'"
                    ))

        # 쪽지(message) 기능 제거 — 채팅으로 대체. 테이블과 쪽지 알림을 삭제한다
        if inspector.has_table("messages"):
            conn.execute(text("DROP TABLE messages"))
            conn.execute(text("DELETE FROM notifications WHERE link = '/messages'"))

        conn.commit()
