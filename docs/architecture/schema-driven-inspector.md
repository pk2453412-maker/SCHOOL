# Architecture: Schema-Driven Properties Inspector

The Right Panel Inspector (`packages/website-builder/src/editor/inspector/PropertiesInspector.tsx`) renders configuration forms directly from component registry metadata (`EditorFieldDefinition`) and shared section style definitions (`packages/website-builder/src/registry/style-fields.ts`), eliminating per-component custom inspector forms.

## Inspector Tabs & Validation Architecture

- **Content Tab**: Derived automatically from `definition.editorFields` for all 25 approved components. Supports conditional field visibility (`visibleWhen`), reset-to-default, media library integration, link validation (`isSafeHref`), and repeater collections.
- **Style Tab**: Derived from `WEBSITE_STYLE_INSPECTOR_FIELDS` with `ColorPicker` (strict 6-digit hex validation `#RRGGBB`, theme palette swatches, and live WCAG contrast ratio calculation against background colors), approved background gradient presets, border radius, shadow presets, and allowlisted typography overrides.
- **Layout Tab**: Container width, vertical rhythm spacing, padding/margin presets, content alignment, vertical alignment, and minimum height presets mapped via `resolveSectionStyle`.
- **Responsive Tab**: Per-breakpoint visibility toggles (`hideOnDesktop`, `hideOnTablet`, `hideOnMobile`) paired with isolated `responsiveOverrides[breakpoint]` style overrides.
- **Advanced Tab**: Editor layer naming, validated section anchor slug (`^[a-z0-9][a-z0-9-]{0,63}$`), section lock flag, and reveal motion presets.

## Strict Schema Compatibility

All `RepeaterField` editors avoid injecting proprietary metadata keys (`_id`) inside the serialized configuration object, using internal client-side `WeakMap` identity tracking so `.strict()` Zod component schemas never fail server validation.
