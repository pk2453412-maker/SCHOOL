import { beforeEach, describe, expect, it } from "vitest";
import { dbStore, mockState, resetMockAutoDb, SCHOOL_A, SCHOOL_B } from "./db-mock";
import {
  createOrRevokeServiceIdentity,
  createWorkflow,
  getAutomationLimitsAndUsage,
  getWorkflowDetails,
  installTemplateWorkflow,
  listSchoolVariables,
  listTemplates,
  listWorkflows,
  publishWorkflowVersion,
  setWorkflowActivationState,
  updateAutomationLimits,
  updateWorkflowDraftGraph,
  validateStoredWorkflow,
} from "@/server/automation/workflow-registry.service";
import { BUILTIN_AUTOMATION_TEMPLATES } from "@arclivo/automation/templates";
import { erpModuleRegistry, evaluateERPModuleAccess } from "@/features/navigation/erp-module-registry";
import { dashboardWidgetRegistry, isWidgetPermittedForSubject } from "@/features/dashboard-widgets/widget-registry";
import { quickActionsRegistry } from "@/features/dashboard-widgets/quick-actions";
import { globalSearchProviderRegistry } from "@/server/search/search.service";

describe("Phase 26 Workflow Lifecycle, 50 Templates, Quotas & ERP Integration", () => {
  beforeEach(() => {
    resetMockAutoDb();
  });

  it("enforces workflow draft -> validate -> publish immutable version -> activate lifecycle separation", async () => {
    const created = await createWorkflow({
      name: "Overdue Fee Reminder Flow",
      category: "FEES_FINANCE",
      graph: {
        name: "Overdue Fee Reminder Flow",
        version: 1,
        nodes: [
          { id: "t1", type: "trigger.manual", label: "Manual", config: {}, position: { x: 80, y: 120 } },
          { id: "c1", type: "condition.fee_outstanding", label: "Check Balance", config: {}, position: { x: 320, y: 120 } },
          { id: "a1", type: "task.create", label: "Create Follow-Up", config: { title: "Follow up unpaid invoice" }, position: { x: 580, y: 120 } },
        ],
        edges: [
          { id: "e1", source: "t1", sourceHandle: "default", target: "c1" },
          { id: "e2", source: "c1", sourceHandle: "true", target: "a1" },
        ],
      },
    });

    expect(created.workflow.status).toBe("DRAFT");
    expect(created.validation.valid).toBe(true);

    // Must not activate before publishing
    await expect(
      setWorkflowActivationState(created.workflow.id, "ACTIVATE"),
    ).rejects.toThrow(/Invalid workflow status transition from DRAFT to ACTIVE/i);

    const validation = await validateStoredWorkflow(created.workflow.id);
    expect(validation.valid).toBe(true);

    const pub = await publishWorkflowVersion(created.workflow.id);
    expect(pub.workflow.status).toBe("PUBLISHED");

    const activated = await setWorkflowActivationState(created.workflow.id, "ACTIVATE");
    expect(activated.status).toBe("ACTIVE");

    // Editing a published workflow forks cleanly to v2 DRAFT without corrupting active v1!
    const updatedDraft = await updateWorkflowDraftGraph(created.workflow.id, {
      name: "Overdue Fee Reminder Flow v2",
      graph: {
        name: "Overdue Fee Reminder Flow v2",
        version: 2,
        nodes: [
          { id: "t1", type: "trigger.manual", label: "Manual", config: {} },
          { id: "a1", type: "task.create", label: "Direct Task", config: { title: "Direct check" } },
        ],
        edges: [{ id: "e1", source: "t1", sourceHandle: "default", target: "a1" }],
      },
    });
    expect(updatedDraft.workflow.latestVersionNumber).toBe(2);

    const details = await getWorkflowDetails(created.workflow.id);
    expect(details.versions.length).toBe(2);

    const paused = await setWorkflowActivationState(created.workflow.id, "PAUSE", "Summer recess");
    expect(paused.status).toBe("PAUSED");
  });

  it("seeds all 50 templates and installs any chosen template strictly as an inactive DRAFT", async () => {
    const templates = await listTemplates();
    expect(templates.length).toBe(BUILTIN_AUTOMATION_TEMPLATES.length);
    expect(templates.length).toBe(50);

    const installed = await installTemplateWorkflow(
      "tpl-inventory-low-stock-reorder-draft",
      "School A Store Reorder Flow",
    );
    expect(installed.workflow.status).toBe("DRAFT");
    expect(installed.workflow.activeVersionId).toBeNull();
    expect(installed.validation.valid).toBe(true);

    const workflows = await listWorkflows();
    expect(workflows.length).toBe(1);
    expect(workflows[0].name).toBe("School A Store Reorder Flow");
  });

  it("blocks cyclic graph updates from becoming publishable and rejects sensitive custom variables", async () => {
    const created = await createWorkflow({
      name: "Cycle Guard Test",
      category: "GENERAL",
      graph: {
        name: "Cycle Guard Test",
        version: 1,
        nodes: [
          { id: "t1", type: "trigger.manual", label: "Manual", config: {} },
          { id: "a1", type: "task.create", label: "Task", config: {} },
        ],
        edges: [{ id: "e1", source: "t1", sourceHandle: "default", target: "a1" }],
      },
    });

    const cycleUpdate = await updateWorkflowDraftGraph(created.workflow.id, {
      graph: {
        name: "Cycle Guard Test",
        version: 1,
        nodes: [
          { id: "t1", type: "trigger.manual", label: "Manual", config: {} },
          { id: "a1", type: "task.create", label: "A", config: {} },
          { id: "a2", type: "task.escalate", label: "B", config: {} },
        ],
        edges: [
          { id: "e1", source: "t1", sourceHandle: "default", target: "a1" },
          { id: "e2", source: "a1", sourceHandle: "default", target: "a2" },
          { id: "e3", source: "a2", sourceHandle: "default", target: "a1" },
        ],
      },
    });
    expect(cycleUpdate.validation.valid).toBe(false);

    await expect(publishWorkflowVersion(created.workflow.id)).rejects.toThrow(/validation failed/i);

    const vars = await listSchoolVariables();
    expect(vars.allowlistedRegistry.some((v) => v.key === "invoice.outstanding_amount")).toBe(true);
    expect(vars.allowlistedRegistry.some((v) => v.key.includes("password"))).toBe(false);
  });

  it("manages execution limits, scoped service identities, and registers automation in ERP nav, widgets, quick actions, and global search", async () => {
    await updateAutomationLimits({ maxActiveWorkflows: 15, maxMonthlyExecutions: 5000, isGlobalPaused: false });
    const usage = await getAutomationLimitsAndUsage();
    expect(usage.limits?.maxActiveWorkflows).toBe(15);

    const identity = await createOrRevokeServiceIdentity({
      action: "CREATE",
      name: "Attendance Workflow Identity",
      allowedPermissions: ["school.automation.execute"],
    });
    expect(identity.isRevoked).toBe(false);

    const revoked = await createOrRevokeServiceIdentity({
      action: "REVOKE",
      identityId: identity.id,
    });
    expect(revoked.isRevoked).toBe(true);

    // ERP navigation & RBAC
    const hubMod = erpModuleRegistry.find((m) => m.key === "automation.hub")!;
    expect(hubMod.route).toBe("/portal/automation");
    const access = evaluateERPModuleAccess(hubMod, {
      schoolStatus: "ACTIVE",
      permissions: new Set(["school.automation.view"]),
      enabledFeatures: new Set(["automation"]),
    });
    expect(access.accessible).toBe(true);

    // Dashboard widgets
    const widget = dashboardWidgetRegistry.find((w) => w.key === "automation.active_workflows")!;
    expect(
      isWidgetPermittedForSubject(widget, {
        permissions: new Set(["school.automation.view"]),
        enabledFeatures: new Set(["automation"]),
        branchScopeMode: "ALL_AUTHORIZED",
        hasSchoolWideAccess: true,
      }).allowed,
    ).toBe(true);

    // Quick actions & Global search registry
    expect(quickActionsRegistry.some((q) => q.key === "create_workflow")).toBe(true);
    expect(globalSearchProviderRegistry.some((s) => s.key === "automation")).toBe(true);

    // Switch tenant school: School B sees 0 workflows from School A
    mockState.schoolId = SCHOOL_B;
    const schoolBWorkflows = await listWorkflows();
    expect(schoolBWorkflows.length).toBe(0);
    expect(dbStore.automationAuditEvents.some((e) => e.schoolId === SCHOOL_A)).toBe(true);
  });
});
