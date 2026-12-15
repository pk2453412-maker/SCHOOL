"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  Textarea,
} from "@arclivo/ui";
import { z } from "zod";

const reviewSchema = z.object({
  id: z.uuid(),
  status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
  reason: z.string(),
  dueAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  createdAt: z.string(),
  _count: z.object({ items: z.number().int().nonnegative() }),
  items: z.array(z.object({
    id: z.uuid(),
    assignmentId: z.uuid(),
    membershipId: z.uuid(),
    membership: z.object({ user: z.object({ displayName: z.string() }) }),
    roleKey: z.string(),
    authorizationSnapshot: z.object({
      branchId: z.uuid().nullable(),
      startsAt: z.string(),
      expiresAt: z.string().nullable(),
      assignmentScopes: z.array(z.object({
        scope: z.string(),
        branchId: z.uuid().nullable(),
      })),
      grants: z.array(z.object({
        permissionKey: z.string(),
        allowedScopes: z.array(z.string()),
        restricted: z.boolean(),
      })),
    }),
    status: z.enum(["PENDING", "RETAINED", "REVOKED"]),
    decisionReason: z.string().nullable(),
    reviewedAt: z.string().nullable(),
  })),
});

const responseSchema = z.object({ reviews: z.array(reviewSchema) });
type Review = z.infer<typeof reviewSchema>;

function formatDate(value: string | null): string {
  if (!value) return "No due date";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString();
}

export function AccessReviewPanel({
  canManage,
  canRevoke,
}: {
  canManage: boolean;
  canRevoke: boolean;
}) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [itemReasons, setItemReasons] = useState<Record<string, string>>({});
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);

  const loadReviews = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch("/api/portal/access-reviews", { cache: "no-store" });
      const payload: unknown = await response.json();
      const parsed = responseSchema.safeParse(payload);
      if (!response.ok || !parsed.success) {
        setLoadError("Access reviews could not be loaded. Try again.");
        return;
      }
      setReviews(parsed.data.reviews);
    } catch {
      setLoadError("Access reviews could not be loaded. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadReviews);
  }, [loadReviews]);

  async function startReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/portal/access-reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          reason,
          ...(dueAt ? { dueAt: new Date(dueAt).toISOString() } : {}),
        }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const errorMessage = z.object({ error: z.string() }).safeParse(payload);
        setFormError(errorMessage.success ? errorMessage.data.error : "The access review could not be started.");
        return;
      }
      setReason("");
      setDueAt("");
      await loadReviews();
    } catch {
      setFormError("The access review could not be started. Check your connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function decide(itemId: string, decision: "RETAIN" | "REVOKE") {
    setItemErrors((current) => ({ ...current, [itemId]: "" }));
    setPendingItemId(itemId);
    try {
      const response = await fetch(`/api/portal/access-reviews/${itemId}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision, reason: itemReasons[itemId] ?? "" }),
      });
      const payload: unknown = await response.json();
      if (!response.ok) {
        const errorMessage = z.object({ error: z.string() }).safeParse(payload);
        setItemErrors((current) => ({
          ...current,
          [itemId]: errorMessage.success ? errorMessage.data.error : "The decision could not be saved.",
        }));
        return;
      }
      setItemReasons((current) => ({ ...current, [itemId]: "" }));
      await loadReviews();
    } catch {
      setItemErrors((current) => ({
        ...current,
        [itemId]: "The decision could not be saved. Check your connection and try again.",
      }));
    } finally {
      setPendingItemId(null);
    }
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Start an access review</CardTitle>
            <p className="text-sm text-muted-foreground">
              Reviews snapshot active school role assignments. Starting and deciding on a review requires recent two-factor verification.
            </p>
          </CardHeader>
          <CardContent>
            <form className="grid gap-4 md:grid-cols-2" onSubmit={startReview}>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="review-reason">Review purpose</Label>
                <Textarea
                  id="review-reason"
                  required
                  minLength={10}
                  maxLength={500}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Explain why this access review is being conducted."
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="review-due-at">Due date (optional)</Label>
                <Input
                  id="review-due-at"
                  type="datetime-local"
                  value={dueAt}
                  onChange={(event) => setDueAt(event.target.value)}
                />
                <p className="text-xs text-muted-foreground">Due dates may be set up to 90 days ahead.</p>
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={isSubmitting || !reason.trim()}>
                  {isSubmitting ? "Starting review..." : "Start access review"}
                </Button>
              </div>
              {formError && <p className="text-sm text-destructive md:col-span-2" role="alert">{formError}</p>}
            </form>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <LoadingState label="Loading access reviews" />
      ) : loadError ? (
        <ErrorState title="Unable to load reviews" description={loadError} onRetry={() => void loadReviews()} />
      ) : reviews.length === 0 ? (
        <EmptyState title="No access reviews" description="Start a review to assess active role assignments for this school." />
      ) : (
        <div className="space-y-4">
          {reviews.map((review) => (
            <Card key={review.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <CardTitle>Access review · {formatDate(review.createdAt)}</CardTitle>
                  <Badge variant={review.status === "COMPLETED" ? "success" : "secondary"}>
                    {review.status.replace("_", " ")}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{review.reason}</p>
                <p className="text-xs text-muted-foreground">
                  {review._count.items} assignments · Due {formatDate(review.dueAt)}
                </p>
              </CardHeader>
              <CardContent>
                {review.items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No active assignments were included.</p>
                ) : (
                  <ul className="divide-y divide-border">
                    {review.items.map((item) => (
                      <li key={item.id} className="space-y-3 py-4 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-medium">{item.membership.user.displayName}</p>
                            <p className="text-sm text-muted-foreground">
                              {item.roleKey} · Membership {item.membershipId}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.authorizationSnapshot.branchId
                                ? `Branch ${item.authorizationSnapshot.branchId}`
                                : "School-wide assignment"}
                              {` · Assigned ${formatDate(item.authorizationSnapshot.startsAt)}`}
                              {item.authorizationSnapshot.expiresAt
                                ? ` · Expires ${formatDate(item.authorizationSnapshot.expiresAt)}`
                                : ""}
                              {item.authorizationSnapshot.grants.length > 0
                                ? ` · ${item.authorizationSnapshot.grants.map(({ permissionKey, restricted }) => `${permissionKey}${restricted ? " (restricted)" : ""}`).join(", ")}`
                                : " · No permission grants"}
                            </p>
                          </div>
                          <Badge variant={item.status === "PENDING" ? "outline" : "secondary"}>
                            {item.status}
                          </Badge>
                        </div>
                        {item.status === "PENDING" && canManage ? (
                          <div className="space-y-2">
                            <Label htmlFor={`decision-reason-${item.id}`}>Decision reason</Label>
                            <Textarea
                              id={`decision-reason-${item.id}`}
                              required
                              minLength={5}
                              maxLength={500}
                              value={itemReasons[item.id] ?? ""}
                              onChange={(event) => setItemReasons((current) => ({
                                ...current,
                                [item.id]: event.target.value,
                              }))}
                              placeholder="Document the access decision."
                            />
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                disabled={pendingItemId !== null || (itemReasons[item.id] ?? "").trim().length < 5}
                                onClick={() => void decide(item.id, "RETAIN")}
                              >
                                Retain access
                              </Button>
                              {canRevoke && (
                                <Button
                                  type="button"
                                  variant="destructive"
                                  disabled={pendingItemId !== null || (itemReasons[item.id] ?? "").trim().length < 5}
                                  onClick={() => void decide(item.id, "REVOKE")}
                                >
                                  Revoke role
                                </Button>
                              )}
                            </div>
                            {itemErrors[item.id] && (
                              <p className="text-sm text-destructive" role="alert">{itemErrors[item.id]}</p>
                            )}
                          </div>
                        ) : item.decisionReason ? (
                          <p className="text-sm text-muted-foreground">Decision: {item.decisionReason}</p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
