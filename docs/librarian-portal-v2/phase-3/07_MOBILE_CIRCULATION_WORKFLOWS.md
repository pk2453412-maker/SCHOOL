# Mobile circulation workflows

- **Issue** looks up one physical copy, confirms a member and sends the server request with a stable operation key. After a successful receipt, Scan Another keeps the member for the same library.
- **Return** checks the active loan, requires the observed copy condition and displays the backend due and fine information. Quotes use integer minor units.
- **Renewal** shows the current due date and protects against retries based on a stale date. The backend applies policy and returns the new date.
- **Lost and damaged** follow the existing lost-loan and copy-status endpoints with staff confirmation. Authorized staff record damage on a checked-out copy through return condition.
- **Reservations** reuse the existing reservation UI and API contracts. Catalog, loans and member history refresh through the shared mobile query client.

Writes require a confirmed response from the ERP. Mobile circulation uses direct API requests and prompts to reconnect when the network is offline.
