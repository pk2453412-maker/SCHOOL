ALTER TABLE "portal_service_requests"
  ADD COLUMN "routed_department" VARCHAR(80);

CREATE INDEX "portal_service_requests_school_route_status_idx"
  ON "portal_service_requests"("school_id", "routed_department", "status");

ALTER TABLE "school_payment_orders"
  ADD COLUMN "checkout_session_id" VARCHAR(500);
