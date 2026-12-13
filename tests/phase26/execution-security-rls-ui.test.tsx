import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import { dbStore, mockState, resetMockAutoDb, SCHOOL_A, SCHOOL_B } from "./db-mock";
import {
  installTemplateWorkflow,
  publishWorkflowVersion,
  setWorkflowActivationState,
} from "@/server/automation/workflow-registry.service";
import {
  cancelExecution,
  decideAutomationApproval,
  getExecutionDetails,
  getPlatformAutomationOverview,
  listApprovals,
  retryExecutionFromCheckpoint,
  triggerWorkflowRun,
} from "@/server/automation/workflow-runtime.service";
import { runThreeSchoolAutomationSimulation } from "@/server/automation/demo-seed";
import { ApprovalInbox, AutomationPortalSection, WorkflowCanvas } from "@/features/automation";
import { BUILTIN_AUTOMATION_TEMPLATES } from "@arclivo/automation/templates";

describe("Phase 26 Runtime Execution, Approvals, Cross-Tenant Isolation & UI SSR", () => {
  beforeEach(() => {
    resetMockAutoDb();
  });

  it("supports isolated dry-run tests, live idempotency deduplication, human approval gates, and separation of duties", async () => {
    const { workflow } = await installTemplateWorkflow(
      "tpl-hr-leave-approval-chain",
      "Leave Approval Workflow",
    );
    await publishWorkflowVersion(workflow.id);
    await setWorkflowActivationState(workflow.id, "ACTIVATE");

    // Dry-run does not persist waiting approval gates or real outbound traffic
    const dryRun = await triggerWorkflowRun(workflow.id, {
      dryRun: true,
      payload: { leave: { daysCount: 5 } },
    });
    expect(dryRun.result?.finalStatus).toBe("COMPLETED");
    expect(dbStore.automationApprovalRequests.length).toBe(0);

    // Live execution pauses cleanly on approval.human_review
    const liveRun = await triggerWorkflowRun(workflow.id, {
      dryRun: false,
      idempotencyKey: "leave-exec-unique-1",
      payload: { leave: { daysCount: 5 } },
    });
    expect(liveRun.deduplicated).toBe(false);
    expect(liveRun.result?.finalStatus).toBe("WAITING_FOR_APPROVAL");
    expect(dbStore.automationApprovalRequests.length).toBe(1);

    // Same idempotencyKey deduplicates safely without creating a duplicate execution
    const duplicateRun = await triggerWorkflowRun(workflow.id, {
      dryRun: false,
      idempotencyKey: "leave-exec-unique-1",
      payload: { leave: { daysCount: 5 } },
    });
    expect(duplicateRun.deduplicated).toBe(true);

    const approvals = await listApprovals("PENDING");
    expect(approvals.length).toBe(1);
    const approvalId = approvals[0]!.id as string;

    // Author / initiator CANNOT self-approve
    await expect(
      decideAutomationApproval(approvalId, "APPROVED", "Self approve attempt"),
    ).rejects.toThrow(/SEPARATION_OF_DUTIES/);

    // Switch to a different authorized HOD/Principal user in the same school
    mockState.userId = "00000000-0000-4000-8000-000000000777";
    mockState.roleKeys = ["HOD", "PRINCIPAL"];

    // Multi-level workflow requires HOD & PRINCIPAL (2 votes)
    const vote1 = await decideAutomationApproval(approvalId, "APPROVED", "Approved by HOD");
    expect(vote1.approvalStatus).toBe("PENDING");

    // Same approver cannot vote twice via DB unique constraint/state, switch to second reviewer
    mockState.userId = "00000000-0000-4000-8000-000000000888";
    const vote2 = await decideAutomationApproval(approvalId, "APPROVED", "Approved by Principal");
    expect(vote2.approvalStatus).toBe("APPROVED");
    expect(vote2.resumeOutcome?.finalStatus).toBe("COMPLETED");

    const details = await getExecutionDetails(liveRun.execution.id);
    expect(details.status).toBe("COMPLETED");
  });

  it("blocks cross-tenant workflow access, approvals, cancellation, and retries cleanly", async () => {
    const { workflow } = await installTemplateWorkflow(
      "tpl-finance-overdue-fee-followup-escalation",
      "School A Overdue Fees",
    );
    await publishWorkflowVersion(workflow.id);
    await setWorkflowActivationState(workflow.id, "ACTIVATE");

    const liveRun = await triggerWorkflowRun(workflow.id, {
      dryRun: false,
      payload: { invoice: { outstandingMinor: 25000 } },
    });
    expect(liveRun.result?.finalStatus).toBe("WAITING");

    // Cross-tenant attacker on School B attempts to read/cancel/retry School A execution
    mockState.schoolId = SCHOOL_B;
    await expect(getExecutionDetails(liveRun.execution.id)).rejects.toThrow(/not found/i);
    await expect(cancelExecution(liveRun.execution.id, "Malicious cancel")).rejects.toThrow(/not found/i);
    await expect(retryExecutionFromCheckpoint(liveRun.execution.id)).rejects.toThrow(/not found/i);

    // Switch back to School A and verify clean cancellation works
    mockState.schoolId = SCHOOL_A;
    const cancelled = await cancelExecution(liveRun.execution.id, "Invoice paid manually");
    expect(cancelled.status).toBe("CANCELLED");
  });

  it("executes the full 3-school simulation cleanly and enforces platform aggregate privacy", async () => {
    const sim = await runThreeSchoolAutomationSimulation();
    expect(sim.crossTenantBoundaryVerified).toBe(true);
    expect(sim.scenarios.length).toBeGreaterThanOrEqual(6);
    expect(sim.scenarios.every((s) => s.passed)).toBe(true);

    const overview = await getPlatformAutomationOverview({
      userId: mockState.userId,
      platformMembershipId: mockState.platformMembershipId,
      twoFactorVerifiedAt: new Date(),
    });
    expect(overview.queueName).toBe("arclivo-automation");
    expect(overview.privacyGuarantee).toContain("strictly excludes");
  });

  it("renders WorkflowCanvas, Template Gallery, Portal Hub, and responsive ApprovalInbox cleanly via React SSR", () => {
    const sampleTpl = BUILTIN_AUTOMATION_TEMPLATES[0]!;
    const builderHtml = renderToStaticMarkup(
      <WorkflowCanvas
        workflowId="wf-ssr-1"
        initialName={sampleTpl.name}
        initialStatus="DRAFT"
        initialGraph={sampleTpl.graph}
      />,
    );
    expect(builderHtml).toContain("Node Library");
    expect(builderHtml).toContain("Save Draft");

    const templatesHtml = renderToStaticMarkup(<AutomationPortalSection mode="TEMPLATES" />);
    expect(templatesHtml).toContain("Workflow Automation Engine");
    expect(templatesHtml).toContain("New Admission Application Acknowledgement");

    const approvalsHtml = renderToStaticMarkup(
      <ApprovalInbox
        approvals={[
          {
            id: "ap-1",
            title: "Approve Fee Refund Voucher",
            description: "Review student withdrawal refund",
            requiredApproverRole: "PRINCIPAL",
            status: "PENDING",
            currentApprovals: 0,
            requiredApprovals: 1,
            createdAt: "2027-02-01T10:00:00.000Z",
          },
        ]}
        onApprove={() => {}}
        onReject={() => {}}
      />,
    );
    expect(approvalsHtml).toContain("Approve Fee Refund Voucher");
    expect(approvalsHtml).toContain("PRINCIPAL");
  });
});
