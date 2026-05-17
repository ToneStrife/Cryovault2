# CryoVault AI Development Rules

This document outlines the technical stack and architectural rules for the CryoVault application. All AI-generated code should adhere to these guidelines.

## Tech Stack Overview

- **Framework:** React 18+ with Vite for fast bundling and development.
- **Language:** TypeScript with strict type checking enabled.
- **Backend/Auth:** Supabase (PostgreSQL + Auth + Storage) for data persistence and user management.
- **Data Fetching:** TanStack Query (React Query) v5 for managing server state, caching, and synchronization.
- **UI Components:** shadcn/ui built on Radix UI primitives for accessible and consistent interface elements.
- **Styling:** Tailwind CSS for utility-first styling and responsive design.
- **Routing:** React Router v7 for client-side navigation and deep linking.
- **State Management:** React Context for global auth state; Zustand for complex client-side state (when necessary).
- **Icons:** Lucide React for a clean, consistent iconography system.

## Library Usage Rules

### 1. Data Fetching & Mutations
- **Always** use TanStack Query hooks (e.g., `useQuery`, `useMutation`) for interacting with Supabase.
- Avoid using `useEffect` for data fetching.
- Use the central Supabase client located in `@/lib/supabase`.

### 2. UI & Styling
- **Always** prioritize using existing components from `@/components/ui/` (shadcn).
- Use **Tailwind CSS** classes for layout, spacing, and minor stylistic tweaks.
- Icons should exclusively come from the `lucide-react` package.
- All designs must be **responsive** (mobile-first approach).

### 3. Forms & Validation
- Use `react-hook-form` for form state management.
- Use `zod` for schema definition and client-side validation.

### 4. Notifications & Feedback
- Use `sonner` for toast notifications.
- Inform the user of successful actions (creates, updates, deletes) and display errors clearly.

### 5. File Processing
- Use `xlsx` for Excel (.xlsx) file generation and parsing.
- Use `papaparse` for CSV file processing.
- All export/import logic should be handled with these libraries.

### 6. QR Logic
- Use `html5-qrcode` for camera-based scanning.
- Use `qrcode` for generating QR code images from IDs.

### 7. Dates
- Use `date-fns` for any complex date manipulation or relative time formatting.

## Architectural Rules
- **Component File Size:** Keep components small and focused. Aim for under 100 lines. Refactor larger components into smaller sub-components.
- **Project Structure:**
  - Pages: `src/pages/`
  - Reusable Components: `src/components/`
  - UI Library: `src/components/ui/`
  - Business Logic Hooks: `src/hooks/`
  - Global State/Context: `src/context/`
- **Error Handling:** Do not wrap everything in try/catch unless you are explicitly handling a specific error for the UI. Let errors bubble up to the ErrorBoundary when appropriate.