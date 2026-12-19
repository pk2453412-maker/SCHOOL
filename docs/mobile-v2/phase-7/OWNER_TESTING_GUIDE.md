# Project Owner Testing & Verification Walkthrough

## Step-by-Step Local Execution Instructions

### 1. Environment & Database Setup
```bash
# Install dependencies & generate database client
pnpm install
pnpm db:generate

# Start local PostgreSQL / Docker services
pnpm docker:up
```

### 2. Run Quality Checks
```bash
# Run TypeScript typecheck on mobile app
pnpm --filter @arclivo/mobile typecheck

# Run mobile test suite (Vitest)
pnpm --filter @arclivo/mobile test

# Verify route inventory (147 routes)
pnpm qa:mobile:inventory
```

### 3. Export Standalone Android Bundle
```bash
# Export Android JS & Hermes bytecode bundle to dist/android/
pnpm --filter @arclivo/mobile export:android
```

### 4. Demo School Verification (`SPS-DEMO-001`)
- **School Code:** `SPS-DEMO-001` (Sunrise Public School)
- **Super Admin Account:** `admin@sunriseschool.edu`
- **Student Account:** `student1@sunriseschool.edu`
- **Parent Account:** `parent1@sunriseschool.edu`
- **Teacher Account:** `teacher1@sunriseschool.edu`
- **Employee / HR Account:** `hr@sunriseschool.edu`
- **Accountant Account:** `accountant@sunriseschool.edu`
