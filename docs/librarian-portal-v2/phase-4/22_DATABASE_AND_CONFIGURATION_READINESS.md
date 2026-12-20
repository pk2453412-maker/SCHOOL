# Database and configuration

QA used `arclivo_qa` on loopback port 55433 and Redis on the dedicated QA service. The setup script verified the database identity, restricted runtime and routing marker before migrations. It applied the new library history reader without resetting fixture data.

Deploy the additive migration through the existing controlled process only after release authorization. Reverify privileges with the restricted application account. The function grants access to the two scoped library action histories and does not grant general audit table reads.
