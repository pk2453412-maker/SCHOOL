# API test coverage

pnpm qa:api selects the existing Vitest tests under apps/web/src/server. These currently exercise server services and contracts; they are not a complete HTTP route/API suite.

The automated route inventory identifies 724 route.ts handlers and statically discovered methods; one handler does not declare a method in a form the source scanner recognizes. No general authenticated API request fixture or API mutation helper is implemented yet. API route coverage remains unverified unless a specific test is mapped and executed.

Any future request helper must use the QA app origin, test-only accounts, and the same environment guard as browser mutations. Expected authorization-denied responses should be asserted as expected outcomes.
