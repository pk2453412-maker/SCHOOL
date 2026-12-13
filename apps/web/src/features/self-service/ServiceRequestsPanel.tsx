"use client";

import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@arclivo/ui";
import { Card, CardContent, CardHeader, CardTitle } from "@arclivo/ui";
import { Input } from "@arclivo/ui";
import { Textarea } from "@arclivo/ui";
import { Label } from "@arclivo/ui";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@arclivo/ui";
import { portalApi } from "@arclivo/api-client";
import { Loader2, Plus, Clock, CheckCircle, XCircle, type LucideIcon } from "lucide-react";
import { usePortalLocale } from "./PortalLocaleProvider";

const serviceRequestSchema = z
  .object({
    category: z.enum([
      "PROFILE_CORRECTION",
      "ATTENDANCE_CORRECTION",
      "DOCUMENT_REQUEST",
      "FEE_ENQUIRY",
      "ACADEMIC_ENQUIRY",
      "TECHNICAL_ISSUE",
      "GENERAL_SUPPORT",
      "OTHER",
    ]),
    subject: z.string().trim().min(1, "Subject is required").max(200),
    description: z.string().trim().min(1, "Description is required").max(2000),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
  })
  .strict();

type ServiceRequestForm = z.input<typeof serviceRequestSchema>;
type ServiceRequestSubmission = z.output<typeof serviceRequestSchema>;

const categoryLabels: Record<string, string> = {
  PROFILE_CORRECTION: "Profile correction",
  ATTENDANCE_CORRECTION: "Attendance correction",
  DOCUMENT_REQUEST: "Document request",
  FEE_ENQUIRY: "Fee enquiry",
  ACADEMIC_ENQUIRY: "Academic enquiry",
  TECHNICAL_ISSUE: "Technical issue",
  GENERAL_SUPPORT: "General support",
  OTHER: "Other",
};

const statusLabels: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under review",
  ADDITIONAL_INFORMATION_REQUIRED: "More information required",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const statusIcons: Record<string, LucideIcon> = {
  DRAFT: Clock,
  SUBMITTED: Clock,
  UNDER_REVIEW: Clock,
  ADDITIONAL_INFORMATION_REQUIRED: Clock,
  APPROVED: CheckCircle,
  REJECTED: XCircle,
  COMPLETED: CheckCircle,
  CANCELLED: XCircle,
};

type PortalRequest = {
  id: string;
  category: string;
  subject: string;
  details: string;
  status: string;
  priority?: string;
  assignedToName?: string | null;
  routedDepartment?: string | null;
  resolutionNotes?: string | null;
  createdAt: string;
};

type RequestList = {
  profileRequests: Array<{
    id: string;
    entityType: string;
    status: string;
    reason: string;
    createdAt: string;
  }>;
  serviceRequests: Array<{
    id: string;
    category: string;
    subject: string;
    description: string;
    status: string;
    priority: string;
    assignedToName: string | null;
    routedDepartment: string | null;
    resolutionNotes: string | null;
    createdAt: string;
  }>;
};

export function ServiceRequestsPanel() {
  const { t, locale } = usePortalLocale();
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [requests, setRequests] = useState<PortalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const form = useForm<ServiceRequestForm, unknown, ServiceRequestSubmission>({
    resolver: zodResolver(serviceRequestSchema),
    defaultValues: {
      category: "GENERAL_SUPPORT",
      subject: "",
      description: "",
      priority: "NORMAL",
    },
  });

  const loadRequests = useCallback(async (signal?: AbortSignal) => {
    const data = await portalApi.get<RequestList>("/api/v1/school/self-service/requests", {
      signal,
    });
    setRequests(
      [
        ...data.serviceRequests.map((request) => ({ ...request, details: request.description })),
        ...data.profileRequests.map((request) => ({
          id: request.id,
          category: "PROFILE_CORRECTION",
          subject: `Profile correction · ${request.entityType.toLowerCase()}`,
          details: request.reason,
          status: request.status,
          createdAt: request.createdAt,
        })),
      ].sort((left, right) => right.createdAt.localeCompare(left.createdAt)),
    );
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadRequests(controller.signal)
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) {
          setError(cause instanceof Error ? t(cause.message) : t("Requests could not be loaded."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [loadRequests]);

  const onSubmit = async (values: ServiceRequestSubmission) => {
    try {
      setSubmitting(true);
      setError(null);
      setNotice(null);
      await portalApi.post("/api/v1/school/self-service/requests", {
        type: "service_request",
        ...values,
      });
      setShowForm(false);
      form.reset();
      setNotice(t("Your request was submitted."));
      await loadRequests();
    } catch (cause: unknown) {
      setError(cause instanceof Error ? t(cause.message) : t("Your request could not be submitted."));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading service requests"
        className="flex items-center justify-center py-12"
      >
        <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t("Service requests")}</h2>
          <p className="text-muted-foreground">{t("View and submit support requests")}</p>
        </div>
        <Button type="button" onClick={() => setShowForm(!showForm)}>
          {showForm ? (
            t("Cancel")
          ) : (
            <>
              <Plus className="mr-2 h-4 w-4" /> {t("New request")}
            </>
          )}
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="text-primary text-sm">
          {notice}
        </p>
      ) : null}

      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>{t("Submit a request")}</CardTitle>
            <p className="text-muted-foreground text-sm">{t("Fill in the details below. Submitting a request does not change official records.")}</p>
          </CardHeader>
          <CardContent>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="category">{t("Category")}</Label>
                <Select
                  value={form.watch("category")}
                  onValueChange={(value) =>
                    form.setValue("category", value as ServiceRequestForm["category"])
                  }
                >
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(categoryLabels).map(([key, label]) => (
                      <SelectItem key={key} value={key}>
                        {t(label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.category ? (
                  <p role="alert" className="text-destructive text-sm">
                    {form.formState.errors.category.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="subject">{t("Subject")}</Label>
                <Input
                  id="subject"
                  maxLength={200}
                  placeholder={t("Brief description of your request")}
                  {...form.register("subject")}
                />
                {form.formState.errors.subject ? (
                  <p role="alert" className="text-destructive text-sm">
                    {form.formState.errors.subject.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">{t("Description")}</Label>
                <Textarea
                  id="description"
                  maxLength={2000}
                  placeholder={t("Provide details for the school support team")}
                  rows={4}
                  {...form.register("description")}
                />
                {form.formState.errors.description ? (
                  <p role="alert" className="text-destructive text-sm">
                    {form.formState.errors.description.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="priority">{t("Priority")}</Label>
                <Select
                  value={form.watch("priority")}
                  onValueChange={(value) =>
                    form.setValue("priority", value as ServiceRequestForm["priority"])
                  }
                >
                  <SelectTrigger id="priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="LOW">Low</SelectItem>
                    <SelectItem value="NORMAL">Normal</SelectItem>
                    <SelectItem value="HIGH">High</SelectItem>
                    <SelectItem value="URGENT">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-2">
                  <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  {t("Cancel")}
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {t("Submitting…")}
                    </>
                  ) : (
                    t("Submit request")
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {requests.length === 0 ? (
          <Card>
            <CardContent className="text-muted-foreground py-12 text-center">
              {t("No requests found. Select “New request” to contact the school.")}
            </CardContent>
          </Card>
        ) : (
          requests.map((request) => {
            const StatusIcon = statusIcons[request.status] ?? Clock;
            return (
              <Card key={request.id}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusIcon aria-hidden="true" className="h-4 w-4" />
                        <span className="font-medium">
                          {t(categoryLabels[request.category] ?? request.category)}
                        </span>
                        <span className="text-muted-foreground text-sm">
                          · {t(statusLabels[request.status] ?? request.status)}
                        </span>
                      </div>
                      <p className="text-sm font-medium">{request.subject}</p>
                      {request.details ? (
                        <p className="text-muted-foreground text-sm">{request.details}</p>
                      ) : null}
                      {request.assignedToName ? (
                        <p className="text-muted-foreground text-xs">{t("Assigned reviewer")}: {request.assignedToName}</p>
                      ) : null}
                      {request.routedDepartment ? (
                        <p className="text-muted-foreground text-xs">{t("Routed to department")}: {request.routedDepartment}</p>
                      ) : null}
                      {request.resolutionNotes ? (
                        <p className="border-l-primary bg-muted mt-2 border-l-2 px-3 py-2 text-sm"><span className="font-medium">{t("Staff response")}:</span> {request.resolutionNotes}</p>
                      ) : null}
                      <p className="text-muted-foreground text-xs">
                        <time dateTime={request.createdAt}>
                          {new Date(request.createdAt).toLocaleString(locale)}
                        </time>
                      </p>
                    </div>
                    {request.priority && request.priority !== "NORMAL" ? (
                      <span className="bg-secondary rounded-full px-2 py-1 text-xs">
                        {request.priority}
                      </span>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
