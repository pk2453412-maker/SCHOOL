-- Phase 25: Enterprise Communication, WhatsApp Cloud API, Email SMTP, SMS, Web/Mobile Push & Unified Inbox
-- Multi-tenant PostgreSQL tables, encrypted provider credentials, transactional outbox, RLS policies, and RBAC seeds.

ALTER TYPE "FileCategory" ADD VALUE IF NOT EXISTS 'COMMUNICATION';

-- 1. Phase 25 Communication Enums
CREATE TYPE "CommChannelType" AS ENUM ('WHATSAPP', 'EMAIL', 'SMS', 'WEB_PUSH', 'MOBILE_PUSH', 'IN_APP');

CREATE TYPE "CommProviderType" AS ENUM ('META_WHATSAPP_CLOUD', 'SMTP', 'SMS_DLT_GATEWAY', 'WEB_PUSH_VAPID', 'MOBILE_FCM_APNS', 'INTERNAL_IN_APP', 'SANDBOX_SIMULATED');

CREATE TYPE "CommAccountHealthStatus" AS ENUM ('UNVERIFIED', 'HEALTHY', 'DEGRADED', 'RATE_LIMITED', 'AUTH_FAILED', 'PAUSED');

CREATE TYPE "CommConsentStatus" AS ENUM ('UNKNOWN', 'GRANTED', 'WITHDRAWN', 'NOT_REQUIRED_UNDER_APPROVED_POLICY', 'BLOCKED');

CREATE TYPE "CommPurpose" AS ENUM ('ATTENDANCE_ALERT', 'FEE_REMINDER', 'EXAM_NOTICE', 'HOMEWORK_LMS', 'TRANSPORT_HOSTEL', 'LIBRARY_NOTICE', 'ADMISSION_HR', 'SCHOOL_ANNOUNCEMENT', 'EMERGENCY_NOTICE', 'GENERAL_INFO', 'PROMOTIONAL');

CREATE TYPE "CommTemplateStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'ARCHIVED');

CREATE TYPE "CommCampaignStatus" AS ENUM ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED', 'QUEUED', 'SENDING', 'PAUSED', 'PARTIALLY_COMPLETED', 'COMPLETED', 'CANCELLED', 'FAILED');

CREATE TYPE "CommDeliveryStatus" AS ENUM ('PENDING', 'QUEUED', 'SUBMITTED_TO_PROVIDER', 'PROVIDER_ACCEPTED', 'SENT', 'DELIVERED', 'READ', 'FAILED', 'SUPPRESSED', 'CANCELLED', 'UNKNOWN');

CREATE TYPE "CommFailureClass" AS ENUM ('TRANSIENT_NETWORK', 'PROVIDER_RATE_LIMIT', 'PERMANENT_RECIPIENT', 'INVALID_CREDENTIALS', 'TEMPLATE_FAILURE', 'CONSENT_RESTRICTION', 'BUDGET_EXHAUSTED', 'UNKNOWN_OUTCOME');

CREATE TYPE "CommConversationStatus" AS ENUM ('OPEN', 'PENDING', 'AWAITING_REPLY', 'RESOLVED', 'ARCHIVED', 'SPAM_BLOCKED');

CREATE TYPE "CommAnnouncementPriority" AS ENUM ('NORMAL', 'IMPORTANT', 'EMERGENCY');

-- 2. Phase 25 Communication Tables
CREATE TABLE "comm_channel_configs" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "channel" "CommChannelType" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "display_name" VARCHAR(120) NOT NULL,
    "default_language" VARCHAR(16) NOT NULL DEFAULT 'en',
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    "daily_send_limit" INTEGER NOT NULL DEFAULT 500,
    "quiet_hours_start" SMALLINT,
    "quiet_hours_end" SMALLINT,
    "require_approval_over" INTEGER NOT NULL DEFAULT 50,
    "allow_emergency_bypass" BOOLEAN NOT NULL DEFAULT false,
    "fallback_order_json" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comm_channel_configs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_provider_accounts" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "channel" "CommChannelType" NOT NULL,
    "provider" "CommProviderType" NOT NULL,
    "account_label" VARCHAR(140) NOT NULL,
    "external_account_ref" VARCHAR(160),
    "phone_number_id" VARCHAR(120),
    "webhook_endpoint_id" VARCHAR(80) NOT NULL,
    "config_json" JSONB NOT NULL DEFAULT '{}',
    "capabilities_json" JSONB NOT NULL DEFAULT '{}',
    "health_status" "CommAccountHealthStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "last_health_check_at" TIMESTAMPTZ(3),
    "last_health_error" VARCHAR(400),
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comm_provider_accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_credentials" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "provider_account_id" UUID NOT NULL,
    "credential_kind" VARCHAR(48) NOT NULL,
    "encrypted_envelope" TEXT NOT NULL,
    "masked_hint" VARCHAR(48) NOT NULL,
    "key_version" INTEGER NOT NULL DEFAULT 1,
    "rotated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),
    "created_by_user_id" UUID,

    CONSTRAINT "comm_credentials_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_senders" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "provider_account_id" UUID NOT NULL,
    "channel" "CommChannelType" NOT NULL,
    "sender_identifier" VARCHAR(180) NOT NULL,
    "display_name" VARCHAR(140) NOT NULL,
    "reply_to_email" VARCHAR(254),
    "dlt_entity_id" VARCHAR(80),
    "dlt_header" VARCHAR(32),
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_senders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_preferences" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "preferred_language" VARCHAR(16) NOT NULL DEFAULT 'en',
    "channel_enabled_json" JSONB NOT NULL DEFAULT '{"IN_APP":true,"EMAIL":true,"WEB_PUSH":false,"WHATSAPP":false,"SMS":false}',
    "topic_preferences_json" JSONB NOT NULL DEFAULT '{}',
    "unsubscribed_optional" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comm_preferences_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_consents" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "subject_type" VARCHAR(24) NOT NULL,
    "subject_id" UUID NOT NULL,
    "student_id" UUID,
    "channel" "CommChannelType" NOT NULL,
    "purpose" "CommPurpose" NOT NULL,
    "status" "CommConsentStatus" NOT NULL DEFAULT 'UNKNOWN',
    "source" VARCHAR(80) NOT NULL,
    "policy_version" VARCHAR(32) NOT NULL DEFAULT 'v1',
    "evidence_ref" VARCHAR(200),
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawn_at" TIMESTAMPTZ(3),
    "recorded_by_user_id" UUID,

    CONSTRAINT "comm_consents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_consent_history" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "consent_id" UUID NOT NULL,
    "previous_status" "CommConsentStatus" NOT NULL,
    "new_status" "CommConsentStatus" NOT NULL,
    "source" VARCHAR(80) NOT NULL,
    "reason" VARCHAR(300),
    "actor_user_id" UUID,
    "changed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_consent_history_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_contact_endpoints" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "owner_type" VARCHAR(24) NOT NULL,
    "owner_id" UUID NOT NULL,
    "channel" "CommChannelType" NOT NULL,
    "normalized_endpoint" VARCHAR(180) NOT NULL,
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "last_inbound_at" TIMESTAMPTZ(3),
    "customer_window_ends_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_contact_endpoints_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_recipient_groups" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "code" VARCHAR(48) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "scope_kind" VARCHAR(40) NOT NULL,
    "filter_json" JSONB NOT NULL DEFAULT '{}',
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_recipient_groups_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_recipient_group_members" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "member_type" VARCHAR(24) NOT NULL,
    "member_id" UUID NOT NULL,
    "added_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_recipient_group_members_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_message_templates" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "code" VARCHAR(64) NOT NULL,
    "name" VARCHAR(180) NOT NULL,
    "purpose" "CommPurpose" NOT NULL,
    "channel" "CommChannelType" NOT NULL,
    "language" VARCHAR(16) NOT NULL DEFAULT 'en',
    "status" "CommTemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "active_version_id" UUID,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comm_message_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_message_template_versions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "subject_line" VARCHAR(240),
    "header_text" VARCHAR(160),
    "body_template" TEXT NOT NULL,
    "plain_text_alt" TEXT,
    "footer_text" VARCHAR(160),
    "buttons_json" JSONB NOT NULL DEFAULT '[]',
    "allowed_variables" JSONB NOT NULL DEFAULT '[]',
    "wa_category" VARCHAR(32),
    "dlt_template_id" VARCHAR(80),
    "status" "CommTemplateStatus" NOT NULL DEFAULT 'DRAFT',
    "approved_by_id" UUID,
    "approved_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_message_template_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_provider_template_mappings" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "provider_account_id" UUID NOT NULL,
    "template_version_id" UUID NOT NULL,
    "provider_template_id" VARCHAR(160) NOT NULL,
    "provider_status" "CommTemplateStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "rejection_reason" VARCHAR(300),
    "last_synced_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_provider_template_mappings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_campaigns" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "academic_session_id" UUID,
    "code" VARCHAR(48) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "purpose" "CommPurpose" NOT NULL,
    "channel" "CommChannelType" NOT NULL,
    "template_id" UUID,
    "template_version_id" UUID,
    "custom_subject" VARCHAR(240),
    "custom_body" TEXT,
    "variables_json" JSONB NOT NULL DEFAULT '{}',
    "snapshot_hash" CHAR(64),
    "estimated_cost_minor" BIGINT NOT NULL DEFAULT 0,
    "actual_cost_minor" BIGINT NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "status" "CommCampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "is_emergency" BOOLEAN NOT NULL DEFAULT false,
    "scheduled_for" TIMESTAMPTZ(3),
    "created_by_user_id" UUID NOT NULL,
    "idempotency_key" VARCHAR(128) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comm_campaigns_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_campaign_audiences" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "audience_kind" VARCHAR(40) NOT NULL,
    "target_id" UUID,
    "filter_json" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_campaign_audiences_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_campaign_recipients" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "recipient_type" VARCHAR(24) NOT NULL,
    "recipient_id" UUID NOT NULL,
    "student_id" UUID,
    "destination_address" VARCHAR(180) NOT NULL,
    "dedupe_hash" CHAR(64) NOT NULL,
    "rendered_preview" TEXT NOT NULL,
    "delivery_status" "CommDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "exclusion_reason" VARCHAR(160),
    "outbound_message_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_campaign_recipients_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_campaign_approvals" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "snapshot_hash" CHAR(64) NOT NULL,
    "decision" VARCHAR(24) NOT NULL,
    "reason" VARCHAR(300),
    "approver_user_id" UUID NOT NULL,
    "decided_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_campaign_approvals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_scheduled_communications" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "campaign_id" UUID NOT NULL,
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    "scheduled_for" TIMESTAMPTZ(3) NOT NULL,
    "cron_expression" VARCHAR(64),
    "status" VARCHAR(24) NOT NULL DEFAULT 'SCHEDULED',
    "executed_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_scheduled_communications_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_outbound_messages" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "provider_account_id" UUID,
    "conversation_id" UUID,
    "channel" "CommChannelType" NOT NULL,
    "purpose" "CommPurpose" NOT NULL,
    "recipient_address" VARCHAR(180) NOT NULL,
    "subject" VARCHAR(240),
    "body_text" TEXT NOT NULL,
    "provider_message_id" VARCHAR(160),
    "status" "CommDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "is_simulated" BOOLEAN NOT NULL DEFAULT false,
    "idempotency_key" VARCHAR(160) NOT NULL,
    "created_by_user_id" UUID,
    "sent_at" TIMESTAMPTZ(3),
    "delivered_at" TIMESTAMPTZ(3),
    "read_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_outbound_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_inbound_messages" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "provider_account_id" UUID,
    "conversation_id" UUID NOT NULL,
    "channel" "CommChannelType" NOT NULL,
    "sender_address" VARCHAR(180) NOT NULL,
    "provider_message_id" VARCHAR(160) NOT NULL,
    "body_text" TEXT NOT NULL,
    "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_inbound_messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_delivery_attempts" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "outbound_message_id" UUID NOT NULL,
    "attempt_number" INTEGER NOT NULL,
    "status" "CommDeliveryStatus" NOT NULL,
    "failure_class" "CommFailureClass",
    "error_code" VARCHAR(64),
    "error_message" VARCHAR(400),
    "attempted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_delivery_attempts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_message_status_events" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "outbound_message_id" UUID NOT NULL,
    "status" "CommDeliveryStatus" NOT NULL,
    "raw_event_type" VARCHAR(64) NOT NULL,
    "event_timestamp" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_message_status_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_provider_webhook_events" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "provider_account_id" UUID NOT NULL,
    "provider" "CommProviderType" NOT NULL,
    "provider_event_id" VARCHAR(180) NOT NULL,
    "body_sha256" CHAR(64) NOT NULL,
    "signature_valid" BOOLEAN NOT NULL,
    "event_type" VARCHAR(80) NOT NULL,
    "processing_status" VARCHAR(24) NOT NULL DEFAULT 'RECEIVED',
    "received_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMPTZ(3),

    CONSTRAINT "comm_provider_webhook_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_conversations" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "provider_account_id" UUID,
    "channel" "CommChannelType" NOT NULL,
    "subject" VARCHAR(200) NOT NULL,
    "external_address" VARCHAR(180),
    "resolution_status" VARCHAR(24) NOT NULL DEFAULT 'UNRESOLVED',
    "linked_student_id" UUID,
    "status" "CommConversationStatus" NOT NULL DEFAULT 'OPEN',
    "assigned_department" VARCHAR(80),
    "last_message_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "window_expires_at" TIMESTAMPTZ(3),
    "unread_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_conversations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_conversation_participants" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "participant_type" VARCHAR(24) NOT NULL,
    "participant_id" UUID,
    "display_name" VARCHAR(160) NOT NULL,
    "endpoint_address" VARCHAR(180),
    "joined_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_conversation_participants_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_conversation_assignments" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "assigned_employee_id" UUID,
    "assigned_by_user_id" UUID NOT NULL,
    "department" VARCHAR(80),
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_conversation_assignments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_conversation_notes" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "author_user_id" UUID NOT NULL,
    "note_body" TEXT NOT NULL,
    "is_internal_only" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_conversation_notes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_message_attachments" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "outbound_message_id" UUID NOT NULL,
    "file_asset_id" UUID NOT NULL,
    "label" VARCHAR(180) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_message_attachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_announcements" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "academic_session_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "content" TEXT NOT NULL,
    "priority" "CommAnnouncementPriority" NOT NULL DEFAULT 'NORMAL',
    "requires_ack" BOOLEAN NOT NULL DEFAULT false,
    "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    "published_at" TIMESTAMPTZ(3),
    "expires_at" TIMESTAMPTZ(3),
    "created_by_user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_announcements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_announcement_audiences" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "announcement_id" UUID NOT NULL,
    "audience_kind" VARCHAR(40) NOT NULL,
    "target_id" UUID,

    CONSTRAINT "comm_announcement_audiences_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_announcement_acknowledgements" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "announcement_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "acknowledged_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_announcement_acknowledgements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_push_subscriptions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "endpoint" VARCHAR(500) NOT NULL,
    "p256dh_key" VARCHAR(256) NOT NULL,
    "auth_secret" VARCHAR(128) NOT NULL,
    "user_agent" VARCHAR(240),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_push_subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_mobile_device_registrations" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "platform" VARCHAR(16) NOT NULL,
    "device_token" VARCHAR(400) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_mobile_device_registrations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_budgets" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "channel" "CommChannelType",
    "billing_period" VARCHAR(16) NOT NULL,
    "daily_limit_minor" BIGINT NOT NULL DEFAULT 0,
    "monthly_limit_minor" BIGINT NOT NULL DEFAULT 0,
    "monthly_message_cap" INTEGER NOT NULL DEFAULT 10000,
    "warning_threshold_pct" INTEGER NOT NULL DEFAULT 80,
    "allow_emergency_overrun" BOOLEAN NOT NULL DEFAULT false,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comm_budgets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_usage_counters" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "channel" "CommChannelType" NOT NULL,
    "billing_period" VARCHAR(16) NOT NULL,
    "sent_count" INTEGER NOT NULL DEFAULT 0,
    "reserved_cost_minor" BIGINT NOT NULL DEFAULT 0,
    "actual_cost_minor" BIGINT NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "comm_usage_counters_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_cost_records" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "outbound_message_id" UUID,
    "channel" "CommChannelType" NOT NULL,
    "provider" "CommProviderType" NOT NULL,
    "cost_status" VARCHAR(24) NOT NULL,
    "estimated_minor" BIGINT NOT NULL DEFAULT 0,
    "confirmed_minor" BIGINT NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL DEFAULT 'INR',
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_cost_records_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_suppressions" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "channel" "CommChannelType" NOT NULL,
    "endpoint" VARCHAR(180) NOT NULL,
    "reason" VARCHAR(48) NOT NULL,
    "source" VARCHAR(80) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "suppressed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cleared_at" TIMESTAMPTZ(3),

    CONSTRAINT "comm_suppressions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "comm_outbox_events" (
    "id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "branch_id" UUID,
    "aggregate_type" VARCHAR(64) NOT NULL,
    "aggregate_id" UUID NOT NULL,
    "event_name" VARCHAR(80) NOT NULL,
    "idempotency_key" VARCHAR(160) NOT NULL,
    "payload_json" JSONB NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" VARCHAR(300),
    "available_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "comm_outbox_events_pkey" PRIMARY KEY ("id")
);

-- 3. Phase 25 Indexes
CREATE UNIQUE INDEX "comm_channel_configs_id_school_id_key" ON "comm_channel_configs"("id", "school_id");
CREATE UNIQUE INDEX "comm_channel_configs_school_id_branch_id_channel_key" ON "comm_channel_configs"("school_id", "branch_id", "channel");
CREATE UNIQUE INDEX "comm_provider_accounts_webhook_endpoint_id_key" ON "comm_provider_accounts"("webhook_endpoint_id");
CREATE INDEX "comm_provider_accounts_school_id_channel_is_active_idx" ON "comm_provider_accounts"("school_id", "channel", "is_active");
CREATE UNIQUE INDEX "comm_provider_accounts_id_school_id_key" ON "comm_provider_accounts"("id", "school_id");
CREATE UNIQUE INDEX "comm_provider_accounts_school_id_provider_phone_number_id_key" ON "comm_provider_accounts"("school_id", "provider", "phone_number_id");
CREATE INDEX "comm_credentials_school_id_provider_account_id_credential_k_idx" ON "comm_credentials"("school_id", "provider_account_id", "credential_kind");
CREATE UNIQUE INDEX "comm_credentials_id_school_id_key" ON "comm_credentials"("id", "school_id");
CREATE UNIQUE INDEX "comm_senders_id_school_id_key" ON "comm_senders"("id", "school_id");
CREATE UNIQUE INDEX "comm_senders_school_id_channel_sender_identifier_key" ON "comm_senders"("school_id", "channel", "sender_identifier");
CREATE UNIQUE INDEX "comm_preferences_id_school_id_key" ON "comm_preferences"("id", "school_id");
CREATE UNIQUE INDEX "comm_preferences_school_id_user_id_key" ON "comm_preferences"("school_id", "user_id");
CREATE UNIQUE INDEX "comm_consents_id_school_id_key" ON "comm_consents"("id", "school_id");
CREATE UNIQUE INDEX "comm_consents_school_id_subject_type_subject_id_channel_pur_key" ON "comm_consents"("school_id", "subject_type", "subject_id", "channel", "purpose");
CREATE UNIQUE INDEX "comm_consent_history_id_school_id_key" ON "comm_consent_history"("id", "school_id");
CREATE INDEX "comm_contact_endpoints_school_id_channel_normalized_endpoin_idx" ON "comm_contact_endpoints"("school_id", "channel", "normalized_endpoint");
CREATE UNIQUE INDEX "comm_contact_endpoints_id_school_id_key" ON "comm_contact_endpoints"("id", "school_id");
CREATE UNIQUE INDEX "comm_contact_endpoints_school_id_owner_type_owner_id_channe_key" ON "comm_contact_endpoints"("school_id", "owner_type", "owner_id", "channel", "normalized_endpoint");
CREATE UNIQUE INDEX "comm_recipient_groups_id_school_id_key" ON "comm_recipient_groups"("id", "school_id");
CREATE UNIQUE INDEX "comm_recipient_groups_school_id_code_key" ON "comm_recipient_groups"("school_id", "code");
CREATE UNIQUE INDEX "comm_recipient_group_members_id_school_id_key" ON "comm_recipient_group_members"("id", "school_id");
CREATE UNIQUE INDEX "comm_recipient_group_members_school_id_group_id_member_type_key" ON "comm_recipient_group_members"("school_id", "group_id", "member_type", "member_id");
CREATE UNIQUE INDEX "comm_message_templates_id_school_id_key" ON "comm_message_templates"("id", "school_id");
CREATE UNIQUE INDEX "comm_message_templates_school_id_code_language_channel_key" ON "comm_message_templates"("school_id", "code", "language", "channel");
CREATE UNIQUE INDEX "comm_message_template_versions_id_school_id_key" ON "comm_message_template_versions"("id", "school_id");
CREATE UNIQUE INDEX "comm_message_template_versions_school_id_template_id_versio_key" ON "comm_message_template_versions"("school_id", "template_id", "version_number");
CREATE UNIQUE INDEX "comm_provider_template_mappings_id_school_id_key" ON "comm_provider_template_mappings"("id", "school_id");
CREATE UNIQUE INDEX "comm_provider_template_mappings_school_id_provider_account__key" ON "comm_provider_template_mappings"("school_id", "provider_account_id", "provider_template_id");
CREATE INDEX "comm_campaigns_school_id_status_scheduled_for_idx" ON "comm_campaigns"("school_id", "status", "scheduled_for");
CREATE UNIQUE INDEX "comm_campaigns_id_school_id_key" ON "comm_campaigns"("id", "school_id");
CREATE UNIQUE INDEX "comm_campaigns_school_id_code_key" ON "comm_campaigns"("school_id", "code");
CREATE UNIQUE INDEX "comm_campaigns_school_id_idempotency_key_key" ON "comm_campaigns"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "comm_campaign_audiences_id_school_id_key" ON "comm_campaign_audiences"("id", "school_id");
CREATE INDEX "comm_campaign_recipients_school_id_campaign_id_delivery_sta_idx" ON "comm_campaign_recipients"("school_id", "campaign_id", "delivery_status");
CREATE UNIQUE INDEX "comm_campaign_recipients_id_school_id_key" ON "comm_campaign_recipients"("id", "school_id");
CREATE UNIQUE INDEX "comm_campaign_recipients_school_id_campaign_id_dedupe_hash_key" ON "comm_campaign_recipients"("school_id", "campaign_id", "dedupe_hash");
CREATE UNIQUE INDEX "comm_campaign_approvals_id_school_id_key" ON "comm_campaign_approvals"("id", "school_id");
CREATE INDEX "comm_scheduled_communications_school_id_status_scheduled_fo_idx" ON "comm_scheduled_communications"("school_id", "status", "scheduled_for");
CREATE UNIQUE INDEX "comm_scheduled_communications_id_school_id_key" ON "comm_scheduled_communications"("id", "school_id");
CREATE INDEX "comm_outbound_messages_school_id_channel_status_created_at_idx" ON "comm_outbound_messages"("school_id", "channel", "status", "created_at");
CREATE UNIQUE INDEX "comm_outbound_messages_id_school_id_key" ON "comm_outbound_messages"("id", "school_id");
CREATE UNIQUE INDEX "comm_outbound_messages_school_id_idempotency_key_key" ON "comm_outbound_messages"("school_id", "idempotency_key");
CREATE UNIQUE INDEX "comm_outbound_messages_school_id_provider_account_id_provid_key" ON "comm_outbound_messages"("school_id", "provider_account_id", "provider_message_id");
CREATE INDEX "comm_inbound_messages_school_id_conversation_id_received_at_idx" ON "comm_inbound_messages"("school_id", "conversation_id", "received_at");
CREATE UNIQUE INDEX "comm_inbound_messages_id_school_id_key" ON "comm_inbound_messages"("id", "school_id");
CREATE UNIQUE INDEX "comm_inbound_messages_school_id_provider_account_id_provide_key" ON "comm_inbound_messages"("school_id", "provider_account_id", "provider_message_id");
CREATE UNIQUE INDEX "comm_delivery_attempts_id_school_id_key" ON "comm_delivery_attempts"("id", "school_id");
CREATE UNIQUE INDEX "comm_delivery_attempts_school_id_outbound_message_id_attemp_key" ON "comm_delivery_attempts"("school_id", "outbound_message_id", "attempt_number");
CREATE INDEX "comm_message_status_events_school_id_outbound_message_id_ev_idx" ON "comm_message_status_events"("school_id", "outbound_message_id", "event_timestamp");
CREATE UNIQUE INDEX "comm_message_status_events_id_school_id_key" ON "comm_message_status_events"("id", "school_id");
CREATE UNIQUE INDEX "comm_provider_webhook_events_id_school_id_key" ON "comm_provider_webhook_events"("id", "school_id");
CREATE UNIQUE INDEX "comm_provider_webhook_events_school_id_provider_account_id__key" ON "comm_provider_webhook_events"("school_id", "provider_account_id", "provider_event_id");
CREATE INDEX "comm_conversations_school_id_status_last_message_at_idx" ON "comm_conversations"("school_id", "status", "last_message_at");
CREATE UNIQUE INDEX "comm_conversations_id_school_id_key" ON "comm_conversations"("id", "school_id");
CREATE UNIQUE INDEX "comm_conversation_participants_id_school_id_key" ON "comm_conversation_participants"("id", "school_id");
CREATE UNIQUE INDEX "comm_conversation_assignments_id_school_id_key" ON "comm_conversation_assignments"("id", "school_id");
CREATE UNIQUE INDEX "comm_conversation_notes_id_school_id_key" ON "comm_conversation_notes"("id", "school_id");
CREATE UNIQUE INDEX "comm_message_attachments_id_school_id_key" ON "comm_message_attachments"("id", "school_id");
CREATE INDEX "comm_announcements_school_id_status_published_at_idx" ON "comm_announcements"("school_id", "status", "published_at");
CREATE UNIQUE INDEX "comm_announcements_id_school_id_key" ON "comm_announcements"("id", "school_id");
CREATE UNIQUE INDEX "comm_announcement_audiences_id_school_id_key" ON "comm_announcement_audiences"("id", "school_id");
CREATE UNIQUE INDEX "comm_announcement_acknowledgements_id_school_id_key" ON "comm_announcement_acknowledgements"("id", "school_id");
CREATE UNIQUE INDEX "comm_announcement_acknowledgements_school_id_announcement_i_key" ON "comm_announcement_acknowledgements"("school_id", "announcement_id", "user_id");
CREATE UNIQUE INDEX "comm_push_subscriptions_id_school_id_key" ON "comm_push_subscriptions"("id", "school_id");
CREATE UNIQUE INDEX "comm_push_subscriptions_school_id_user_id_endpoint_key" ON "comm_push_subscriptions"("school_id", "user_id", "endpoint");
CREATE UNIQUE INDEX "comm_mobile_device_registrations_id_school_id_key" ON "comm_mobile_device_registrations"("id", "school_id");
CREATE UNIQUE INDEX "comm_mobile_device_registrations_school_id_platform_device__key" ON "comm_mobile_device_registrations"("school_id", "platform", "device_token");
CREATE UNIQUE INDEX "comm_budgets_id_school_id_key" ON "comm_budgets"("id", "school_id");
CREATE UNIQUE INDEX "comm_budgets_school_id_branch_id_channel_billing_period_key" ON "comm_budgets"("school_id", "branch_id", "channel", "billing_period");
CREATE UNIQUE INDEX "comm_usage_counters_id_school_id_key" ON "comm_usage_counters"("id", "school_id");
CREATE UNIQUE INDEX "comm_usage_counters_school_id_channel_billing_period_key" ON "comm_usage_counters"("school_id", "channel", "billing_period");
CREATE UNIQUE INDEX "comm_cost_records_id_school_id_key" ON "comm_cost_records"("id", "school_id");
CREATE UNIQUE INDEX "comm_suppressions_id_school_id_key" ON "comm_suppressions"("id", "school_id");
CREATE UNIQUE INDEX "comm_suppressions_school_id_channel_endpoint_key" ON "comm_suppressions"("school_id", "channel", "endpoint");
CREATE INDEX "comm_outbox_events_school_id_status_available_at_idx" ON "comm_outbox_events"("school_id", "status", "available_at");
CREATE UNIQUE INDEX "comm_outbox_events_id_school_id_key" ON "comm_outbox_events"("id", "school_id");
CREATE UNIQUE INDEX "comm_outbox_events_school_id_idempotency_key_key" ON "comm_outbox_events"("school_id", "idempotency_key");

-- 4. Phase 25 Foreign Keys
ALTER TABLE "comm_channel_configs" ADD CONSTRAINT "comm_channel_configs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_channel_configs" ADD CONSTRAINT "comm_channel_configs_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_provider_accounts" ADD CONSTRAINT "comm_provider_accounts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_provider_accounts" ADD CONSTRAINT "comm_provider_accounts_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_credentials" ADD CONSTRAINT "comm_credentials_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_credentials" ADD CONSTRAINT "comm_credentials_provider_account_id_school_id_fkey" FOREIGN KEY ("provider_account_id", "school_id") REFERENCES "comm_provider_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_senders" ADD CONSTRAINT "comm_senders_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_senders" ADD CONSTRAINT "comm_senders_provider_account_id_school_id_fkey" FOREIGN KEY ("provider_account_id", "school_id") REFERENCES "comm_provider_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_preferences" ADD CONSTRAINT "comm_preferences_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_preferences" ADD CONSTRAINT "comm_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "comm_consents" ADD CONSTRAINT "comm_consents_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_consents" ADD CONSTRAINT "comm_consents_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_consent_history" ADD CONSTRAINT "comm_consent_history_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_consent_history" ADD CONSTRAINT "comm_consent_history_consent_id_school_id_fkey" FOREIGN KEY ("consent_id", "school_id") REFERENCES "comm_consents"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_contact_endpoints" ADD CONSTRAINT "comm_contact_endpoints_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_recipient_groups" ADD CONSTRAINT "comm_recipient_groups_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_recipient_group_members" ADD CONSTRAINT "comm_recipient_group_members_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_recipient_group_members" ADD CONSTRAINT "comm_recipient_group_members_group_id_school_id_fkey" FOREIGN KEY ("group_id", "school_id") REFERENCES "comm_recipient_groups"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_message_templates" ADD CONSTRAINT "comm_message_templates_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_message_template_versions" ADD CONSTRAINT "comm_message_template_versions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_message_template_versions" ADD CONSTRAINT "comm_message_template_versions_template_id_school_id_fkey" FOREIGN KEY ("template_id", "school_id") REFERENCES "comm_message_templates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_provider_template_mappings" ADD CONSTRAINT "comm_provider_template_mappings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_provider_template_mappings" ADD CONSTRAINT "comm_provider_template_mappings_provider_account_id_school_fkey" FOREIGN KEY ("provider_account_id", "school_id") REFERENCES "comm_provider_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_provider_template_mappings" ADD CONSTRAINT "comm_provider_template_mappings_template_version_id_school_fkey" FOREIGN KEY ("template_version_id", "school_id") REFERENCES "comm_message_template_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaigns" ADD CONSTRAINT "comm_campaigns_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaigns" ADD CONSTRAINT "comm_campaigns_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaigns" ADD CONSTRAINT "comm_campaigns_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaigns" ADD CONSTRAINT "comm_campaigns_template_id_school_id_fkey" FOREIGN KEY ("template_id", "school_id") REFERENCES "comm_message_templates"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaigns" ADD CONSTRAINT "comm_campaigns_template_version_id_school_id_fkey" FOREIGN KEY ("template_version_id", "school_id") REFERENCES "comm_message_template_versions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaign_audiences" ADD CONSTRAINT "comm_campaign_audiences_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaign_audiences" ADD CONSTRAINT "comm_campaign_audiences_campaign_id_school_id_fkey" FOREIGN KEY ("campaign_id", "school_id") REFERENCES "comm_campaigns"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaign_recipients" ADD CONSTRAINT "comm_campaign_recipients_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaign_recipients" ADD CONSTRAINT "comm_campaign_recipients_campaign_id_school_id_fkey" FOREIGN KEY ("campaign_id", "school_id") REFERENCES "comm_campaigns"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaign_recipients" ADD CONSTRAINT "comm_campaign_recipients_student_id_school_id_fkey" FOREIGN KEY ("student_id", "school_id") REFERENCES "students"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaign_approvals" ADD CONSTRAINT "comm_campaign_approvals_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_campaign_approvals" ADD CONSTRAINT "comm_campaign_approvals_campaign_id_school_id_fkey" FOREIGN KEY ("campaign_id", "school_id") REFERENCES "comm_campaigns"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_scheduled_communications" ADD CONSTRAINT "comm_scheduled_communications_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_scheduled_communications" ADD CONSTRAINT "comm_scheduled_communications_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_scheduled_communications" ADD CONSTRAINT "comm_scheduled_communications_campaign_id_school_id_fkey" FOREIGN KEY ("campaign_id", "school_id") REFERENCES "comm_campaigns"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_outbound_messages" ADD CONSTRAINT "comm_outbound_messages_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_outbound_messages" ADD CONSTRAINT "comm_outbound_messages_provider_account_id_school_id_fkey" FOREIGN KEY ("provider_account_id", "school_id") REFERENCES "comm_provider_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_outbound_messages" ADD CONSTRAINT "comm_outbound_messages_conversation_id_school_id_fkey" FOREIGN KEY ("conversation_id", "school_id") REFERENCES "comm_conversations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_inbound_messages" ADD CONSTRAINT "comm_inbound_messages_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_inbound_messages" ADD CONSTRAINT "comm_inbound_messages_provider_account_id_school_id_fkey" FOREIGN KEY ("provider_account_id", "school_id") REFERENCES "comm_provider_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_inbound_messages" ADD CONSTRAINT "comm_inbound_messages_conversation_id_school_id_fkey" FOREIGN KEY ("conversation_id", "school_id") REFERENCES "comm_conversations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_delivery_attempts" ADD CONSTRAINT "comm_delivery_attempts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_delivery_attempts" ADD CONSTRAINT "comm_delivery_attempts_outbound_message_id_school_id_fkey" FOREIGN KEY ("outbound_message_id", "school_id") REFERENCES "comm_outbound_messages"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_message_status_events" ADD CONSTRAINT "comm_message_status_events_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_message_status_events" ADD CONSTRAINT "comm_message_status_events_outbound_message_id_school_id_fkey" FOREIGN KEY ("outbound_message_id", "school_id") REFERENCES "comm_outbound_messages"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_provider_webhook_events" ADD CONSTRAINT "comm_provider_webhook_events_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_provider_webhook_events" ADD CONSTRAINT "comm_provider_webhook_events_provider_account_id_school_id_fkey" FOREIGN KEY ("provider_account_id", "school_id") REFERENCES "comm_provider_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversations" ADD CONSTRAINT "comm_conversations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversations" ADD CONSTRAINT "comm_conversations_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversations" ADD CONSTRAINT "comm_conversations_provider_account_id_school_id_fkey" FOREIGN KEY ("provider_account_id", "school_id") REFERENCES "comm_provider_accounts"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversation_participants" ADD CONSTRAINT "comm_conversation_participants_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversation_participants" ADD CONSTRAINT "comm_conversation_participants_conversation_id_school_id_fkey" FOREIGN KEY ("conversation_id", "school_id") REFERENCES "comm_conversations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversation_assignments" ADD CONSTRAINT "comm_conversation_assignments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversation_assignments" ADD CONSTRAINT "comm_conversation_assignments_conversation_id_school_id_fkey" FOREIGN KEY ("conversation_id", "school_id") REFERENCES "comm_conversations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversation_assignments" ADD CONSTRAINT "comm_conversation_assignments_assigned_employee_id_school__fkey" FOREIGN KEY ("assigned_employee_id", "school_id") REFERENCES "employees"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversation_notes" ADD CONSTRAINT "comm_conversation_notes_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_conversation_notes" ADD CONSTRAINT "comm_conversation_notes_conversation_id_school_id_fkey" FOREIGN KEY ("conversation_id", "school_id") REFERENCES "comm_conversations"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_message_attachments" ADD CONSTRAINT "comm_message_attachments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_message_attachments" ADD CONSTRAINT "comm_message_attachments_outbound_message_id_school_id_fkey" FOREIGN KEY ("outbound_message_id", "school_id") REFERENCES "comm_outbound_messages"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_message_attachments" ADD CONSTRAINT "comm_message_attachments_file_asset_id_school_id_fkey" FOREIGN KEY ("file_asset_id", "school_id") REFERENCES "file_assets"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_announcements" ADD CONSTRAINT "comm_announcements_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_announcements" ADD CONSTRAINT "comm_announcements_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_announcements" ADD CONSTRAINT "comm_announcements_academic_session_id_school_id_fkey" FOREIGN KEY ("academic_session_id", "school_id") REFERENCES "academic_sessions"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_announcement_audiences" ADD CONSTRAINT "comm_announcement_audiences_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_announcement_audiences" ADD CONSTRAINT "comm_announcement_audiences_announcement_id_school_id_fkey" FOREIGN KEY ("announcement_id", "school_id") REFERENCES "comm_announcements"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_announcement_acknowledgements" ADD CONSTRAINT "comm_announcement_acknowledgements_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_announcement_acknowledgements" ADD CONSTRAINT "comm_announcement_acknowledgements_announcement_id_school__fkey" FOREIGN KEY ("announcement_id", "school_id") REFERENCES "comm_announcements"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_push_subscriptions" ADD CONSTRAINT "comm_push_subscriptions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_push_subscriptions" ADD CONSTRAINT "comm_push_subscriptions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "comm_mobile_device_registrations" ADD CONSTRAINT "comm_mobile_device_registrations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_mobile_device_registrations" ADD CONSTRAINT "comm_mobile_device_registrations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "comm_budgets" ADD CONSTRAINT "comm_budgets_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_budgets" ADD CONSTRAINT "comm_budgets_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_usage_counters" ADD CONSTRAINT "comm_usage_counters_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_cost_records" ADD CONSTRAINT "comm_cost_records_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_cost_records" ADD CONSTRAINT "comm_cost_records_outbound_message_id_school_id_fkey" FOREIGN KEY ("outbound_message_id", "school_id") REFERENCES "comm_outbound_messages"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_suppressions" ADD CONSTRAINT "comm_suppressions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_outbox_events" ADD CONSTRAINT "comm_outbox_events_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "comm_outbox_events" ADD CONSTRAINT "comm_outbox_events_branch_id_school_id_fkey" FOREIGN KEY ("branch_id", "school_id") REFERENCES "branches"("id", "school_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- 5. Historical delivery events, consent audit trail, and cost record immutability preservation
CREATE OR REPLACE FUNCTION "prevent_comm_audit_mutation"()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'DELETE' OR TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'Immutable Phase 25 ledger rows in table % cannot be modified or deleted.', TG_TABLE_NAME;
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  ht TEXT;
BEGIN
  FOREACH ht IN ARRAY ARRAY[
    'comm_message_status_events',
    'comm_consent_history',
    'comm_cost_records',
    'comm_delivery_attempts'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS "trg_immutable_%s" ON %I', ht, ht);
    EXECUTE format('CREATE TRIGGER "trg_immutable_%s" BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION "prevent_comm_audit_mutation"()', ht, ht);
  END LOOP;
END $$;

-- 6. Enforce ENABLE + FORCE ROW LEVEL SECURITY across all Phase 25 Communication tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'comm_channel_configs',
    'comm_provider_accounts',
    'comm_credentials',
    'comm_senders',
    'comm_preferences',
    'comm_consents',
    'comm_consent_history',
    'comm_contact_endpoints',
    'comm_recipient_groups',
    'comm_recipient_group_members',
    'comm_message_templates',
    'comm_message_template_versions',
    'comm_provider_template_mappings',
    'comm_campaigns',
    'comm_campaign_audiences',
    'comm_campaign_recipients',
    'comm_campaign_approvals',
    'comm_scheduled_communications',
    'comm_outbound_messages',
    'comm_inbound_messages',
    'comm_delivery_attempts',
    'comm_message_status_events',
    'comm_provider_webhook_events',
    'comm_conversations',
    'comm_conversation_participants',
    'comm_conversation_assignments',
    'comm_conversation_notes',
    'comm_message_attachments',
    'comm_announcements',
    'comm_announcement_audiences',
    'comm_announcement_acknowledgements',
    'comm_push_subscriptions',
    'comm_mobile_device_registrations',
    'comm_budgets',
    'comm_usage_counters',
    'comm_cost_records',
    'comm_suppressions',
    'comm_outbox_events'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "%s_tenant_isolation" ON %I', t, t);
    EXECUTE format('CREATE POLICY "%s_tenant_isolation" ON %I USING ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid) WITH CHECK ("school_id" = NULLIF(current_setting(''app.current_school_id'', true), '''')::uuid)', t, t);
  END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  "comm_channel_configs",
  "comm_provider_accounts",
  "comm_credentials",
  "comm_senders",
  "comm_preferences",
  "comm_consents",
  "comm_consent_history",
  "comm_contact_endpoints",
  "comm_recipient_groups",
  "comm_recipient_group_members",
  "comm_message_templates",
  "comm_message_template_versions",
  "comm_provider_template_mappings",
  "comm_campaigns",
  "comm_campaign_audiences",
  "comm_campaign_recipients",
  "comm_campaign_approvals",
  "comm_scheduled_communications",
  "comm_outbound_messages",
  "comm_inbound_messages",
  "comm_delivery_attempts",
  "comm_message_status_events",
  "comm_provider_webhook_events",
  "comm_conversations",
  "comm_conversation_participants",
  "comm_conversation_assignments",
  "comm_conversation_notes",
  "comm_message_attachments",
  "comm_announcements",
  "comm_announcement_audiences",
  "comm_announcement_acknowledgements",
  "comm_push_subscriptions",
  "comm_mobile_device_registrations",
  "comm_budgets",
  "comm_usage_counters",
  "comm_cost_records",
  "comm_suppressions",
  "comm_outbox_events"
TO arclivo_app, arclivo_migrator, arclivo_platform_admin;

GRANT SELECT ON
  "comm_channel_configs",
  "comm_provider_accounts",
  "comm_credentials",
  "comm_senders",
  "comm_preferences",
  "comm_consents",
  "comm_consent_history",
  "comm_contact_endpoints",
  "comm_recipient_groups",
  "comm_recipient_group_members",
  "comm_message_templates",
  "comm_message_template_versions",
  "comm_provider_template_mappings",
  "comm_campaigns",
  "comm_campaign_audiences",
  "comm_campaign_recipients",
  "comm_campaign_approvals",
  "comm_scheduled_communications",
  "comm_outbound_messages",
  "comm_inbound_messages",
  "comm_delivery_attempts",
  "comm_message_status_events",
  "comm_provider_webhook_events",
  "comm_conversations",
  "comm_conversation_participants",
  "comm_conversation_assignments",
  "comm_conversation_notes",
  "comm_message_attachments",
  "comm_announcements",
  "comm_announcement_audiences",
  "comm_announcement_acknowledgements",
  "comm_push_subscriptions",
  "comm_mobile_device_registrations",
  "comm_budgets",
  "comm_usage_counters",
  "comm_cost_records",
  "comm_suppressions",
  "comm_outbox_events"
TO arclivo_backup;

-- 7. Register & Activate Phase 25 Communication & Notification Permissions
UPDATE "permissions" SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP
WHERE "module" IN ('communication', 'notifications', 'school.communication', 'school.announcements');

INSERT INTO "permissions" ("id", "key", "display_name", "description", "module", "action", "allowed_scopes", "contexts", "risk", "delegable", "status", "created_at", "updated_at") VALUES
  (gen_random_uuid(), 'school.communication.view', 'View Communication Center', 'Allows viewing school communication center, usage, and history.', 'school.communication', 'view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.send', 'Send Individual Messages', 'Allows sending single authorized operational messages.', 'school.communication', 'send', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.send_bulk', 'Send Group Campaigns', 'Allows initiating class/section/group communication campaigns.', 'school.communication', 'send_bulk', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.send_school_wide', 'Send School-Wide Broadcasts', 'Allows dispatching school-wide multi-recipient communications.', 'school.communication', 'send_school_wide', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.approve', 'Approve Communication Campaigns', 'Allows approving high-volume or restricted campaigns prior to dispatch.', 'school.communication', 'approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.schedule', 'Schedule Communication Campaigns', 'Allows scheduling or pausing future message deliveries.', 'school.communication', 'schedule', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.cancel', 'Cancel Pending Campaigns', 'Allows cancelling scheduled or queued unsent campaign dispatches.', 'school.communication', 'cancel', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.send_emergency', 'Send Emergency Notices', 'Restricted right to dispatch confirmed emergency school communications.', 'school.communication', 'send_emergency', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.templates.manage', 'Manage Message Templates', 'Allows drafting and editing reusable message templates.', 'school.communication', 'templates.manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.templates.approve', 'Approve Message Templates', 'Allows approving official message templates and provider mappings.', 'school.communication', 'templates.approve', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.inbox.view', 'View Unified Inbox', 'Allows reading assigned department or school inbox conversations.', 'school.communication', 'inbox.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.inbox.reply', 'Reply in Unified Inbox', 'Allows replying to verified conversations across channels.', 'school.communication', 'inbox.reply', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope",'ASSIGNED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.inbox.assign', 'Assign Inbox Conversations', 'Allows routing conversations to staff members and departments.', 'school.communication', 'inbox.assign', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'MEDIUM'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.inbox.manage', 'Moderate & Close Inbox Threads', 'Allows resolving, archiving, blocking, and adding internal notes.', 'school.communication', 'inbox.manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.providers.manage', 'Manage Provider Credentials', 'Allows configuring WhatsApp Cloud API, SMTP, and SMS gateways.', 'school.communication', 'providers.manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'CRITICAL'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.providers.test', 'Test Provider Connections', 'Allows running health verification and confirmed test sends.', 'school.communication', 'providers.test', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.consent.manage', 'Manage Communication Consent', 'Allows recording and updating recipient consent and suppressions.', 'school.communication', 'consent.manage', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.preferences.manage', 'Manage Communication Preferences', 'Allows updating user communication preferences.', 'school.communication', 'preferences.manage', ARRAY['SCHOOL'::"AuthorizationScope",'OWN'::"AuthorizationScope",'LINKED'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.budgets.manage', 'Manage Communication Budgets', 'Allows setting daily/monthly limits and cost reservation policies.', 'school.communication', 'budgets.manage', ARRAY['SCHOOL'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.reports.view', 'View Communication Reports', 'Allows viewing delivery telemetry, bounce rates, and cost usage.', 'school.communication', 'reports.view', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.communication.reports.export', 'Export Communication Reports', 'Allows exporting privacy-safe CSV/XLSX/PDF communication reports.', 'school.communication', 'reports.export', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.announcements.create', 'Create Internal Announcements', 'Allows drafting targeted ERP school/class/staff announcements.', 'school.announcements', 'create', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'LOW'::"PermissionRisk", true, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  (gen_random_uuid(), 'school.announcements.publish', 'Publish Internal Announcements', 'Allows publishing announcements and acknowledgement prompts.', 'school.announcements', 'publish', ARRAY['SCHOOL'::"AuthorizationScope",'BRANCH'::"AuthorizationScope"], ARRAY['SCHOOL'::"RoleContext"], 'HIGH'::"PermissionRisk", false, 'IMPLEMENTED'::"PermissionStatus", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO UPDATE SET "status" = 'IMPLEMENTED'::"PermissionStatus", "updated_at" = CURRENT_TIMESTAMP;

INSERT INTO "role_permissions" ("id", "role_id", "permission_id", "allowed_scopes")
SELECT gen_random_uuid(), r."id", p."id", ARRAY['SCHOOL'::"AuthorizationScope"]
FROM "roles" r CROSS JOIN "permissions" p
WHERE r."key" IN ('SCHOOL_OWNER', 'SCHOOL_ADMIN', 'PRINCIPAL')
  AND p."module" IN ('communication', 'notifications', 'school.communication', 'school.announcements')
ON CONFLICT ("role_id", "permission_id") DO NOTHING;

UPDATE "authorization_versions" SET "version" = "version" + 1, "updated_at" = CURRENT_TIMESTAMP;
