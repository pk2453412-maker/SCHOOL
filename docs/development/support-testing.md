# Support testing

The support package tests cover lifecycle transitions, sanitized text, SLA
deadline arithmetic, ticket input validation, and feedback constraints.

Database integration tests require PostgreSQL with restricted runtime roles.
Verify tenant ticket isolation, internal-note visibility, attachment access,
support grants, SLA snapshots, alert deduplication, public status publication,
and private log access before production use.

## Executed local verification

The support package Vitest suite passed with 6 tests, including a business-
calendar deadline case and approved attachment signatures. The support package
TypeScript check passed. Web, database, storage test, and live database
workspace validation could not complete because workspace package commands,
complete dependencies, PostgreSQL, and Redis were unavailable in this sandbox
session.

## Executed local verification

The support package Vitest suite passed with 5 tests, including a business-
calendar deadline case. The support package TypeScript check passed. Web and
database workspace validation could not complete because workspace package
commands and complete dependencies were unavailable in this sandbox session.
