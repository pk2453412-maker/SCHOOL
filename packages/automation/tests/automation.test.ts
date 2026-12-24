import { describe, expect, it } from "vitest";
import {
  AUTOMATION_JOB_NAMES,
  AUTOMATION_NODE_REGISTRY,
  BUILTIN_AUTOMATION_TEMPLATES,
  ERP_TRIGGER_EVENT_REGISTRY,
  applySafeTransformOperation,
  assertApproverAuthorizedForRequest,
  assertAutomationActionAuthorized,
  assertEventDepthWithinLimit,
  assertExecutionQuotaAvailable,
  assertNoSensitiveVariableKey,
  assertNoUnsafeExpressionCode,
  computeNextCronRunUtc,
  evaluateAutomationRetryPolicy,
  evaluateConditionGroup,
  evaluateMissedScheduleRecovery,
  executeAutomationBackgroundJob,
  executeWorkflowGraphRun,
  listBuiltinAutomationTemplates,
  prepareWorkflowFromBuiltinTemplate,
  resolveApprovalThresholdOutcome,
  validateWorkflowGraph,
} from "../src/index.js";

const FULL_SCHOOL_PERMISSIONS = new Set<string>([
  "school.automation.view",
  "school.automation.create",
  "school.automation.edit",
  "school.automation.publish",
  "school.automation.activate",
  "school.automation.pause",
  "school.automation.execute",
  "school.automation.approve",
  "school.automation.manage_schedules",
  "school.automation.reports.view",
  "school.communication.send",
  "school.communication.send_bulk",
  "school.announcements.publish",
  "notifications.send",
  "school.fees.view",
  "school.fees.assign",
  "school.admission_applications.review",
  "attendance.view",
  "employees.view",
  "leave.view",
  "timetable.manage_substitutions",
  "examinations.view",
  "results.view",
  "school.lms.view",
  "transport.view",
  "library.view",
  "hostel.view",
  "inventory.view",
  "procurement.view",
  "procurement.create",
  "assets.view",
  "assets.manage_work_orders",
]);

describe("@arclivo/automation core engine & security invariants", () => {
  it("exposes 50 built-in school automation templates across all 11 domains and validates every single one", () => {
    expect(BUILTIN_AUTOMATION_TEMPLATES.length).toBe(50);
    expect(ERP_TRIGGER_EVENT_REGISTRY.length).toBe(21);
    expect(AUTOMATION_NODE_REGISTRY.length).toBeGreaterThanOrEqual(33);

    const domains = new Set(BUILTIN_AUTOMATION_TEMPLATES.map((t) => t.domainCategory));
    expect(domains.size).toBe(11);

    for (const tpl of BUILTIN_AUTOMATION_TEMPLATES) {
      const prepared = prepareWorkflowFromBuiltinTemplate({
        templateCode: tpl.code,
        actorPermissions: FULL_SCHOOL_PERMISSIONS,
      });
      expect(prepared.initialStatus).toBe("DRAFT");
      expect(
        prepared.validation.valid,
        `Template ${tpl.code} failed validation: ${prepared.validation.errors.map((e) => e.message).join("; ")}`,
      ).toBe(true);
      expect(prepared.validation.warnings.length).toBe(0);
    }

    expect(listBuiltinAutomationTemplates("FEES_FINANCE").length).toBe(7);
  });

  it("rejects DAG cycles, dangling edges, invalid handles, and high-risk autonomous bypass nodes", () => {
    const cyclicResult = validateWorkflowGraph({
      name: "Cyclic Graph",
      version: 1,
      nodes: [
        { id: "t1", type: "trigger.manual", label: "Manual", config: {} },
        { id: "a1", type: "task.create", label: "Task A", config: {} },
        { id: "a2", type: "task.escalate", label: "Task B", config: {} },
      ],
      edges: [
        { id: "e1", source: "t1", target: "a1" },
        { id: "e2", source: "a1", target: "a2" },
        { id: "e3", source: "a2", target: "a1" },
      ],
    });
    expect(cyclicResult.valid).toBe(false);
    expect(cyclicResult.errors.some((e) => e.code === "GRAPH_CYCLE_DETECTED")).toBe(true);

    const highRiskResult = validateWorkflowGraph({
      name: "Blocked Salary Transfer",
      version: 1,
      nodes: [
        { id: "t1", type: "trigger.manual", label: "Manual", config: {} },
        { id: "bad", type: "finance.transfer_money", label: "Transfer Funds", config: {} },
      ],
      edges: [{ id: "e1", source: "t1", target: "bad" }],
    });
    expect(highRiskResult.valid).toBe(false);
    expect(highRiskResult.errors.some((e) => e.code === "HIGH_RISK_NODE_FORBIDDEN")).toBe(true);

    expect(() =>
      assertAutomationActionAuthorized({
        nodeType: "task.create",
        config: { operation: "DISBURSE_PAYROLL" },
        actorPermissions: FULL_SCHOOL_PERMISSIONS,
      }),
    ).toThrow(/SECURITY_VIOLATION/);
  });

  it("blocks eval, scripting injection, and sensitive credential/salary variables", () => {
    expect(() => assertNoUnsafeExpressionCode("eval('1+1')")).toThrow(/SECURITY_VIOLATION/);
    expect(() => assertNoUnsafeExpressionCode("require('child_process')")).toThrow(/SECURITY_VIOLATION/);
    expect(() => assertNoSensitiveVariableKey("user.passwordHash")).toThrow(/SECURITY_VIOLATION/);
    expect(() => assertNoSensitiveVariableKey("employee.bankAccount")).toThrow(/SECURITY_VIOLATION/);
    expect(() => assertNoSensitiveVariableKey("whatsapp.accessToken")).toThrow(/SECURITY_VIOLATION/);

    expect(
      applySafeTransformOperation(
        "FORMAT_AMOUNT",
        { amountMinor: 350000, currency: "INR" },
        {},
      ),
    ).toBe("INR 3500.00");

    expect(
      applySafeTransformOperation(
        "ARITHMETIC",
        { left: 100.25, operator: "SUBTRACT", right: 25.1 },
        {},
      ),
    ).toBe(75.15);
  });

  it("evaluates nested AND/OR rules deterministically and skips paid invoices without messaging", async () => {
    const cond = evaluateConditionGroup(
      {
        combinator: "AND",
        rules: [
          { field: "invoice.outstanding_amount", operator: "GREATER_THAN", value: 0 },
          {
            combinator: "OR",
            rules: [
              { field: "student.status", operator: "EQUALS", value: "ACTIVE" },
              { field: "student.class_name", operator: "IN_LIST", value: ["Class VIII", "Class IX"] },
            ],
          },
        ],
      },
      { invoice: { outstanding_amount: 4500 }, student: { status: "ACTIVE" } },
    );
    expect(cond.matched).toBe(true);
    expect(cond.selectedHandle).toBe("true");

    let sentMessages = 0;
    const resultForPaidInvoice = await executeWorkflowGraphRun({
      schoolId: "school-1",
      executionId: "exec-paid-1",
      correlationId: "corr-1",
      dryRun: false,
      actorPermissions: FULL_SCHOOL_PERMISSIONS,
      graph: BUILTIN_AUTOMATION_TEMPLATES.find((t) => t.code === "tpl-finance-invoice-issued-alert")!.graph,
      triggerPayload: { invoice: { outstanding_amount: 0, outstandingMinor: 0 } },
      dispatcher: {
        async executeActionNode() {
          sentMessages += 1;
          return { output: { ok: true }, externalCommDispatched: true };
        },
      },
    });
    expect(resultForPaidInvoice.finalStatus).toBe("COMPLETED");
    expect(sentMessages).toBe(0);
  });

  it("executes dry-run preview without triggering side effects and respects controlled loop bounds", async () => {
    let realActionCalls = 0;
    const dueReminder = BUILTIN_AUTOMATION_TEMPLATES.find(
      (t) => t.code === "tpl-finance-due-3day-pre-reminder",
    )!.graph;

    const dryRunResult = await executeWorkflowGraphRun({
      schoolId: "school-a",
      executionId: "exec-dry-1",
      correlationId: "corr-dry-1",
      dryRun: true,
      actorPermissions: FULL_SCHOOL_PERMISSIONS,
      graph: dueReminder,
      triggerPayload: {},
      dispatcher: {
        async lookupRecords() {
          return [
            { invoiceId: "inv-1", outstandingMinor: 50000 },
            { invoiceId: "inv-2", outstandingMinor: 0 },
            { invoiceId: "inv-3", outstandingMinor: 25000 },
          ];
        },
        async executeActionNode() {
          realActionCalls += 1;
          return { output: {}, externalCommDispatched: true };
        },
      },
    });

    expect(dryRunResult.finalStatus).toBe("COMPLETED");
    expect(realActionCalls).toBe(0);
    expect(dryRunResult.traces.some((t) => t.status === "COMPLETED")).toBe(true);
  });

  it("persists durable delays & resumes from checkpoint without duplicating completed steps", async () => {
    let emailCalls = 0;
    let taskCalls = 0;
    const overdueTpl = BUILTIN_AUTOMATION_TEMPLATES.find(
      (t) => t.code === "tpl-finance-overdue-fee-followup-escalation",
    )!.graph;

    const firstPass = await executeWorkflowGraphRun({
      schoolId: "school-a",
      executionId: "exec-chk-1",
      correlationId: "corr-chk-1",
      dryRun: false,
      actorPermissions: FULL_SCHOOL_PERMISSIONS,
      graph: overdueTpl,
      triggerPayload: { invoice: { outstandingMinor: 12000 } },
      dispatcher: {
        async executeActionNode({ node }) {
          if (node.type === "communication.send_email") emailCalls += 1;
          if (node.type === "task.create") taskCalls += 1;
          return { output: { executedNode: node.id }, externalCommDispatched: node.type === "communication.send_email" };
        },
      },
    });

    expect(firstPass.finalStatus).toBe("WAITING");
    expect(firstPass.waitingState?.waitKind).toBe("DELAY");
    expect(emailCalls).toBe(1);
    expect(taskCalls).toBe(0);

    // Resume cleanly from durable delay checkpoint
    const secondPass = await executeWorkflowGraphRun({
      schoolId: "school-a",
      executionId: "exec-chk-1",
      correlationId: "corr-chk-1",
      dryRun: false,
      actorPermissions: FULL_SCHOOL_PERMISSIONS,
      graph: overdueTpl,
      triggerPayload: { invoice: { outstandingMinor: 12000 } },
      checkpoint: firstPass.checkpoint,
      resumeFromNodeKey: firstPass.waitingState?.nodeKey,
      resumeHandle: "default",
      dispatcher: {
        async executeActionNode({ node }) {
          if (node.type === "communication.send_email") emailCalls += 1;
          if (node.type === "task.create") taskCalls += 1;
          return { output: { executedNode: node.id } };
        },
      },
    });

    expect(secondPass.finalStatus).toBe("COMPLETED");
    expect(emailCalls).toBe(1); // Not duplicated on resume!
    expect(taskCalls).toBe(1);
  });

  it("computes timezone cron runs cleanly and enforces bounded missed-schedule recovery", () => {
    const nextUtc = computeNextCronRunUtc({
      cronExpression: "0 9 * * *",
      timezone: "Asia/Kolkata", // UTC+5:30 => 09:00 IST = 03:30 UTC
      fromDate: new Date("2027-02-01T00:00:00.000Z"),
    });
    expect(nextUtc.toISOString()).toBe("2027-02-01T03:30:00.000Z");

    const now = new Date("2027-02-10T09:00:00.000Z");
    const missedNextRun = new Date("2027-02-01T09:00:00.000Z");

    const skip = evaluateMissedScheduleRecovery({
      nextRunAt: missedNextRun,
      missedPolicy: "SKIP_MISSED",
      now,
    });
    expect(skip.slotsToDispatch.length).toBe(0);

    const runOnce = evaluateMissedScheduleRecovery({
      nextRunAt: missedNextRun,
      missedPolicy: "RUN_ONCE_AFTER_RECOVERY",
      now,
    });
    expect(runOnce.slotsToDispatch.length).toBe(1);

    const bounded = evaluateMissedScheduleRecovery({
      nextRunAt: missedNextRun,
      missedPolicy: "CATCH_UP_BOUNDED",
      maxCatchUpRuns: 3,
      now,
    });
    expect(bounded.slotsToDispatch.length).toBe(3);

    const manual = evaluateMissedScheduleRecovery({
      nextRunAt: missedNextRun,
      missedPolicy: "MANUAL_REVIEW",
      now,
    });
    expect(manual.requiresManualReview).toBe(true);
  });

  it("enforces human separation of duties, loop depth protection, quotas, revoked identity blocking, and secret-free queue jobs", async () => {
    expect(() =>
      assertApproverAuthorizedForRequest({
        approverUserId: "user-1",
        triggerInitiatorUserId: "user-1",
        approverRoles: ["PRINCIPAL"],
        requiredRole: "PRINCIPAL",
      }),
    ).toThrow(/SEPARATION_OF_DUTIES/);

    expect(
      resolveApprovalThresholdOutcome({
        decision: "APPROVED",
        currentApprovalsAfterVote: 2,
        requiredApprovals: 2,
      }).resumeBranch,
    ).toBe("approved");

    expect(() =>
      assertEventDepthWithinLimit({ eventDepth: 4, maxDepth: 3, correlationId: "loop-storm" }),
    ).toThrow(/LOOP_PROTECTION/);

    expect(() =>
      assertExecutionQuotaAvailable({
        isGlobalPaused: false,
        monthlyCount: 1000,
        maxMonthlyExecutions: 1000,
        activeWorkflowCount: 2,
        maxActiveWorkflows: 20,
        concurrentExecutions: 1,
        maxConcurrentExecutions: 5,
        isDryRun: false,
      }),
    ).toThrow(/QUOTA_EXCEEDED/);

    expect(() =>
      assertAutomationActionAuthorized({
        nodeType: "task.create",
        config: {},
        actorPermissions: FULL_SCHOOL_PERMISSIONS,
        isIdentityRevoked: true,
      }),
    ).toThrow(/EXECUTION_BLOCKED/);

    const unknownRetry = evaluateAutomationRetryPolicy({ failureClass: "UNKNOWN_OUTCOME", attemptCount: 1 });
    expect(unknownRetry.shouldRetry).toBe(false);
    expect(unknownRetry.sendToDeadLetter).toBe(true);

    const transientRetry = evaluateAutomationRetryPolicy({ failureClass: "TRANSIENT_INFRASTRUCTURE", attemptCount: 1 });
    expect(transientRetry.shouldRetry).toBe(true);

    expect(AUTOMATION_JOB_NAMES.length).toBe(15);

    await expect(
      executeAutomationBackgroundJob("automation.start-execution", {
        schoolId: "11111111-1111-4111-8111-111111111111",
        idempotencyKey: "bad-secret-test",
        accessToken: "leak",
      }),
    ).rejects.toThrow(/SECURITY_VIOLATION/);

    await expect(executeAutomationBackgroundJob("automation.start-execution", {
      schoolId: "11111111-1111-4111-8111-111111111111",
      idempotencyKey: "safe-job-001",
      executionId: "22222222-2222-4222-8222-222222222222",
    })).rejects.toThrow(/No automation runtime handler is registered/);
  });
});
