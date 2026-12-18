# Responsive test matrix

The registry defines 320, 360, 390, 430, 600, 768, 1024, 1280, 1440, 1920, and 2560 pixel widths, with suitable viewport heights. The quick helper matrix is 320, 390, 768, and 1440. Tablet landscape and portrait are represented separately.

All 48,708 generated feature/role/theme/language/viewport combinations are currently blocked, with zero browser combinations executed. `pnpm qa:responsive:check` validates the matrix tooling only; it does not claim application layouts passed. See the generated route and combination statuses in the visual coverage JSON.
