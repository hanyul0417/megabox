export interface AuditLogDTO {
  id: number;
  event_type: string;
  /** 본인이 신청했거나 계정이 완전히 삭제되면 null */
  actor_name: string | null;
  target_name: string | null;
  details: Record<string, unknown> | null;
  created_at: string;
}
