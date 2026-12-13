# Runtime configuration

`@arclivo/config/server-env` validates server-only environment values with Zod.
Keep this module out of Client Components and never pass secrets to client
props. `.env.example` documents local values; production secrets must be
injected by the deployment environment.
