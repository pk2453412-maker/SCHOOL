GRANT SELECT, INSERT, UPDATE ON
  "inventory_categories",
  "inventory_items",
  "inventory_warehouses",
  "inventory_storage_locations",
  "inventory_batches",
  "inventory_balances",
  "inventory_transfers",
  "inventory_reservations",
  "inventory_issue_requests",
  "inventory_issue_request_lines",
  "inventory_stocktakes",
  "inventory_stocktake_items",
  "inventory_reorder_rules",
  "front_office_visitors",
  "front_office_appointments",
  "student_pickup_releases",
  "lost_found_items"
TO arclivo_app;

GRANT SELECT, INSERT ON "inventory_movements" TO arclivo_app;
