# Codex repair prompt guide

Open a bug record and select **Repair prompt**. The generated prompt includes the bug key, severity, classification, module/role, sanitized description and evidence, and any source file/line recorded by the runner. **Copy prompt** places the text on the clipboard. The prompt is shown for human review and is never automatically sent to Codex or executed by the dashboard.

Prompt content treats test evidence as untrusted data, asks for a focused fix and regression test, and prohibits production/sales system access. Common credential patterns are redacted before display. Combined prompts and specialized module/visual/document/accessibility templates are not implemented yet.
