# No-Code Condition & Transformation Engine

Conditions and transforms execute cleanly without JavaScript `eval`, `Function`, `require`, `process`, or dynamic template code execution (`assertNoUnsafeExpressionCode`).

## Condition Evaluator
- Supports recursive `AND` / `OR` groups across 13 operators: `EQUALS`, `NOT_EQUALS`, `GREATER_THAN`, `LESS_THAN`, `GREATER_OR_EQUAL`, `LESS_OR_EQUAL`, `CONTAINS`, `NOT_CONTAINS`, `IS_EMPTY`, `IS_NOT_EMPTY`, `DATE_BEFORE`, `DATE_AFTER`, `IN_LIST`.
- Explicit handling for paid-invoice live checks (`condition.fee_outstanding`) ensures reminder sequences immediately skip resolved obligations.
- Safe transforms (`applySafeTransformOperation`) perform decimal-safe arithmetic (`evaluateSafeArithmetic`), date formatting, currency formatting, deduplication, and field projection.
