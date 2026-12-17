# Button and form coverage inventory

A source scan found 1124 literal JSX candidates: 1022 button-like lines and 102 form opening-tag lines.

Every candidate is REVIEW_REQUIRED with no behavior test ID. This static scan is not an exhaustive interaction inventory: it can miss controls expressed through custom components, spreads, or multiline syntax. No controls were blindly clicked. Review candidates in BUTTON_FORM_CANDIDATES.json, then map approved interactions to isolated scenarios before execution.
