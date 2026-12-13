# Ticket management

Tickets use unique atomic `TKT-` numbering through the existing platform
number-series service. Status changes use an explicit transition table and are
recorded in append-only history. Customer and support replies are persisted
messages; internal notes are separate records and are not returned to school
ticket reads.

School ticket creation is idempotent by hashed submission key. Category,
branch, priority, and tenant ownership are validated on the server.
