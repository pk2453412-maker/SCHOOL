# Mobile Design System Architecture (Phase 2)

Location: `apps/mobile/src/design-system/`

## Architecture Layers
```text
apps/mobile/src/design-system/
├── tokens/
│   ├── palette.ts       # Light & Dark baseline palettes, WCAG AA contrast ratio & accessible brand resolver
│   ├── typography.ts    # Platform system / Devanagari-aware scale with tabular numerals
│   ├── spacing.ts       # 4dp scale (4,8,12,16,20,24,32), radius tokens, 44pt/48dp touch targets, layout bounds
│   └── motion.ts        # Subtle timing constants, Android vibration feedback, AccessibilityInfo reduce-motion hook
├── themes/
│   └── ThemeProvider.tsx # Unified React context merging System/Light/Dark + validated school branding accent
├── icons/
│   └── AppIcon.tsx      # Standardized Lucide sizing (14–22) & 1.75 strokeWidth
├── typography/
│   └── AppText.tsx      # Semantic typography variants (screenTitle, sectionTitle, rowTitle, body, meta, micro, metric)
├── layouts/
│   ├── AppScreen.tsx    # SafeAreaView + KeyboardAvoidingView + RefreshControl + centered maxWidth (680dp tablet frame)
│   ├── ScreenHeader.tsx # 5 header patterns: DashboardHeader, Standard ScreenHeader, DetailHeader, ModalHeader, SearchHeader
│   └── AppBar.tsx       # Native-style Expo Router tab bar styling & 4–5 tab density
├── primitives/
│   ├── Buttons.tsx      # BaseButton, PrimaryButton, SecondaryButton, TextButton, IconButton, AppButton
│   ├── Inputs.tsx       # TextInputField, PasswordInput, SearchInput, SelectInput, DatePickerField
│   └── Indicators.tsx   # Avatar, StatusIndicator, FilterChip, SegmentedControl, ProgressIndicator, FloatingActionButton
├── components/
│   ├── SectionAndList.tsx # SectionHeader, SurfaceGroup, MetricTile, ListRow, PersonRow, DocumentRow, NotificationRow
│   ├── Overlays.tsx     # BottomSheet, ConfirmationDialog, ActionMenu, Toast
│   ├── FeedbackStates.tsx # Dashboard/List/Profile/Report/Timetable/Notification/Doc Skeletons, Empty/SearchEmpty/Error/Offline states
│   └── DataViz.tsx      # ChartContainer (SVG bars), AgendaList, ScheduleCalendar (Day/Week/Agenda)
└── index.ts
```

## Compatibility Bridge Strategy
`src/theme/ThemeProvider.tsx`, `src/theme/tokens.ts`, `src/components/ui/primitives.tsx`, `src/components/feedback/states.tsx`, `src/components/cards/domain-cards.tsx`, and `src/components/navigation/workspace-bars.tsx` delegate directly to `@/design-system` so there is only **one** theme context, **one** palette resolver, and zero competing style systems across all 76 TSX files.
