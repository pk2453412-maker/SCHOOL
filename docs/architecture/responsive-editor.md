# Architecture: Responsive Design & Preview Engine

The visual editor supports simultaneous design across desktop, laptop, tablet, mobile, and small mobile viewports without maintaining separate rendering templates or resizing static screenshots.

## Supported Viewport Presets

| Preset ID | Viewport Width | Breakpoint Context |
| --- | --- | --- |
| `desktop` | `1440px` | `desktop` |
| `laptop` | `1280px` | `desktop` |
| `tablet` | `768px` | `tablet` |
| `mobile` | `390px` | `mobile` |
| `small-mobile` | `360px` | `mobile` |

## Independent Breakpoint Override Inheritance

Editing responsive fields via `ResponsiveInspector` commits overrides strictly into `section.style.responsiveOverrides[breakpoint]` (`desktop | tablet | mobile`) without mutating base desktop settings. During rendering in `EditorCanvas` and `FullscreenPreview`, `resolveSectionStyle` and `SectionRenderer` receive `activeBreakpoint`, merging device-specific spacing, alignment, padding, font scale, and breakpoint visibility (`hideOnMobile` / `hideOnTablet` / `hideOnDesktop`) directly so compact viewports in a scaled canvas behave deterministically.
