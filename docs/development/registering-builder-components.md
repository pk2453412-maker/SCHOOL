# Developer Guide: Registering Visual Builder Components

Because `PropertiesInspector`, `ComponentLibrary`, `LayersPanel`, and server validation read directly from `@arclivo/website-builder/registry`, adding a component in Phase 13+ automatically integrates into the visual builder without editing inspector components.

## Checklist for Adding a New Component

1. **Define Strict Zod Config Schema (`src/schemas/components.schema.ts`)**:
   - Always use `.strict()`. Keep repeater items strictly typed (avoid adding transient client keys such as `_id` that would fail server Zod checks).
   - Use `safeTextSchema`, `richTextStringSchema`, `safeHrefSchema`, `hexColorSchema`, and optional UUID asset references.
2. **Create Pure React Section Component (`src/components/<category>/<Component>.tsx`)**:
   - Wrap with `WebsiteSection` and pass `style={style}`, avoiding hardcoded school brand names or unsafe HTML rendering.
3. **Register Component Metadata (`src/registry/component-registry.ts`)**:
   - Add entry via `defineComponent({ key, version, category, displayName, description, configSchema, defaultConfig, previewMetadata, editorFields, mediaRequirements, accessibilityRequirements, isPremium })`.
   - Populate `editorFields` accurately using supported `EditorFieldType` primitives (`text`, `long-text`, `rich-text`, `number`, `boolean`, `select`, `multi-select`, `radio`, `color`, `image`, `media-reference`, `link`, `icon`, `repeater`, `layout-preset`, `spacing-preset`, `alignment`).
   - Add key mapping inside `sectionComponentMap` and `registeredComponentKeys` (`src/schemas/page.schema.ts`).
4. **Verify**:
   - Run `vitest run` and `tsc --noEmit` in `packages/website-builder` to confirm `registry-and-templates.test.tsx` validates schema, defaults, and metadata fields.
