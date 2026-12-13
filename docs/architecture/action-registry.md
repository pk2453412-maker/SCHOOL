# Allowlisted Action Registry

Every action node executes strictly through registered handlers verified by `assertAutomationActionAuthorized`:
- **Phase 25 Communication Actions (7)**: `communication.send_in_app`, `communication.send_whatsapp_template`, `communication.send_email`, `communication.send_sms`, `communication.send_web_push`, `communication.publish_announcement`, `communication.create_campaign_draft` — all routed through `dispatchSingleOutboundInTx` (never bypassing consent, opt-outs, or communication budgets).
- **Administrative Task Actions (3)**: `task.create`, `task.assign`, `task.escalate` — upserted idempotently via `(schoolId, businessKey)` into `auto_tasks` and surfaced on `/portal/tasks`.
- **Safe ERP Domain Actions (9)**: Strictly create review tasks, non-committed drafts (`erp.prepare_fee_invoice_draft`, `erp.create_purchase_requisition_draft`), maintenance orders, or approved non-financial status updates.
- High-risk financial transfers, salary payouts, marks tampering, attendance unlocking, or raw SQL/shell operations are permanently rejected.
