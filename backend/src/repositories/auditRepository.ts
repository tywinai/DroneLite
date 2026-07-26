import type { PoolClient } from 'pg';

export interface AuditEventInput {
  actorId: string;
  action: string;
  entityType: string;
  entityId: string;
  reason?: string;
  beforeState?: Record<string, unknown>;
  afterState?: Record<string, unknown>;
}

export const auditRepository = {
  async append(client: PoolClient, input: AuditEventInput): Promise<void> {
    await client.query(
      `INSERT INTO audit_events (
        actor_id, action, entity_type, entity_id, reason, before_state, after_state
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        input.actorId,
        input.action,
        input.entityType,
        input.entityId,
        input.reason ?? null,
        input.beforeState ? JSON.stringify(input.beforeState) : null,
        input.afterState ? JSON.stringify(input.afterState) : null,
      ]
    );
  },
};
