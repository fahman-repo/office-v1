# Plan: Surface Customers in sidebar + wire functional CRUD form

## Goal
The Customer module already exists end-to-end at the API, schema, and page level, but:
1. It has no sidebar entry (so it is unreachable from the UI shell).
2. The data-table row actions are stubs ("Coming soon" toasts) and there is no create/edit form, so CRUD is non-functional from the dashboard.

Make Customers discoverable in the sidebar and wire a real create/edit/delete flow that calls the existing API.

## Scope
- Sidebar: add a new collapsible "Sales" group with a Customers entry, gated by the existing `customers` permission resource.
- CRUD: add a `CustomerForm` component, wire `Edit` / `Delete` row actions to it, and add a `New customer` Sheet on the page.
- Phone column: schema has `phone` but columns/page omit it. Add it as a column for parity.

## Out of scope
- Adding Products/Orders entries to the new Sales group (can be a follow-up; sidebar group will be ready to host them).
- Changing the API routes, schema, or audit behavior — they already support POST/PATCH/DELETE with admin gating and zod validation.
- Search filter on the page (the API already accepts `q` and `status`; not needed for parity with other CRUD modules).
- Multi-tenant scoping, bulk actions, export.

## Affected files (paths relative to repo root)
- `apps/web/components/app-sidebar.tsx` — add `salesNav` and a "Sales" group; import a new icon.
- `apps/web/components/admin/customer-form.tsx` — **new**, mirrors `user-form.tsx` patterns.
- `apps/web/components/admin/customers-data-table.tsx` — add Edit Sheet + delete wiring, pass `canCreate`.
- `apps/web/components/data-table/columns/customers-columns.tsx` — replace stub Edit/Delete with real handlers; add `phone` column.
- `apps/web/app/(dashboard)/dashboard/customers/page.tsx` — switch to `resolveCrudPermissions`, render `PageHeader` with `New customer` Sheet.

## Design decisions

### Sidebar placement
- New top-level group **Sales** containing a single `Customers` entry.
- Icon: `Users` (lucide) is already imported; using `UserRound` is more distinct, but `Users` keeps consistency with the people entry. Recommended: `UserRound` to visually distinguish external customers from internal employees. (Final icon: `UserRound`.)
- Group ordering: append after `Operations` (last in `groups` array) so existing ordering is preserved.
- Permission gating: `resource: "customers"` — already declared in `packages/db/src/permissions-catalog.ts`, so the existing `allowedResources` filter in `AppSidebar` will hide the entry for users without `customers.view`.

### Form pattern
Mirror `components/admin/user-form.tsx`:
- Props: `mode: "create" | "edit"`, optional `initial` (id, name, email, company, phone, status), optional `onDone` callback.
- Fields: Name (text, required), Email (email, required, disabled in edit to keep email stable — matches users pattern), Company (text, optional), Phone (tel, optional), Status (`Select` with `active`/`inactive`/`churned`, default `active`).
- Submit: POST to `/api/customers` for create, PATCH to `/api/customers/{id}` for edit; on success `toast.success`, `router.refresh()`, call `onDone()` to close the Sheet.
- Error display: surface API `error.formErrors[0]` or `error` string under the form (same pattern as `user-form.tsx:94`).
- Submit button shows a `Spinner` while in-flight and label flips to "Saving…".
- Delete: keep in the row actions menu (not in the form). Implemented directly in `customers-columns.tsx` using `fetch DELETE /api/customers/{id}` with a `window.confirm` guard and `toast.success`/`toast.error`, then `router.refresh()` (via `useRouter` in the columns file). The columns file is already `"use client"`, so this is safe. We must add `useRouter` import.

### Page header + create Sheet
- Switch `customers/page.tsx` from `resolveAdminOnly` to `resolveCrudPermissions` so `canCreate` is populated for admins (and so we get the full CRUD matrix consistently with `users/page.tsx`).
- Use `PageHeader` (already used in `users/page.tsx`) with an `action` slot that renders an `Add customer` `Button` + `Sheet` containing the create-mode `CustomerForm` when `perms.canCreate` is true.
- The Edit sheet lives inside `CustomersDataTable` (state owned there, mirroring `UsersDataTable`).

### Permissions note
`apps/web/app/api/customers/route.ts:52` and `[id]/route.ts:42,80` enforce `requireRole(user, "admin")` for mutations. That means only admins can create/update/delete via API. The `resolveCrudPermissions` helper already returns all-true for admins (`page-guards.ts:34`). For non-admins, `canCreate/canUpdate/canDelete` are false, so the `Add customer` button and row action menu items are correctly hidden — no UI/API mismatch.

### Phone column
- Add `phone` to `CustomerRow` type and to the column list between `email` and `status`, rendering `row.original.phone ?? "—"` so empty values stay clean.

## Implementation steps (ordered)

1. **Sidebar** — `apps/web/components/app-sidebar.tsx`
   - Add `UserRound` to the `lucide-react` import list.
   - Add a `salesNav: NavItem[]` array with one entry: `{ title: "Customers", url: "/dashboard/customers", icon: UserRound, resource: "customers" }`.
   - Append `{ label: "Sales", items: salesNav }` to the `groups` array (after `Operations`).

2. **Form** — `apps/web/components/admin/customer-form.tsx` (new)
   - `"use client"`, props `{ mode, initial?, onDone? }`.
   - Local state: `submitting`, `error`, `status` (controlled `Select`).
   - Submit handler as described in "Form pattern".
   - JSX: Labeled `Input`s for name/email/company/phone, `Select` for status, submit `Button` with `Spinner`.

3. **Columns** — `apps/web/components/data-table/columns/customers-columns.tsx`
   - Import `useRouter` from `next/navigation`, drop the `toast` "Coming soon" stubs.
   - Add `phone` to `CustomerRow` and to the column list.
   - Change `createCustomerColumns` signature to accept `onEdit: (row: CustomerRow) => void` and the existing permissions object, matching the users-column pattern (`createUserColumns` at `users-columns.tsx:82`).
   - Edit action: `onSelect: () => onEdit(row.original)`.
   - Delete action: `fetch(/api/customers/{id}, { method: "DELETE" })`, `window.confirm` guard, success/error toasts, then `router.refresh()`.
   - Keep `customerColumns` export compatible (re-export with both perms true for any legacy consumer — there are none in the tree, so optional; keep it for safety).

4. **Data table wrapper** — `apps/web/components/admin/customers-data-table.tsx`
   - Accept new prop `canCreate: boolean` (used to decide whether to render the Edit Sheet; create is owned by the page).
   - Add `useState<CustomerRow | null>(null)` for `editTarget`; pass `setEditTarget` into `createCustomerColumns`.
   - Render a `Sheet` with `<CustomerForm mode="edit" initial={...} onDone={() => setEditTarget(null)} />`.

5. **Page** — `apps/web/app/(dashboard)/dashboard/customers/page.tsx`
   - Switch `resolveAdminOnly` → `resolveCrudPermissions`.
   - Add `PageHeader` with `action` slot: `<Sheet>...<CustomerForm mode="create" /></Sheet>` gated on `perms.canCreate` (mirror `users/page.tsx:88-113`).
   - Pass `canCreate` to `CustomersDataTable`.
   - Map `phone` from the row into `CustomerRow`.

## Validation
- `pnpm --filter web lint` (or `pnpm lint` at repo root) — no new lint errors.
- `pnpm --filter web typecheck` (or `tsc --noEmit`) — passes; the form uses the same primitives as `user-form.tsx`.
- Manual smoke (dev server, signed in as admin):
  1. Sidebar shows `Sales → Customers`; clicking lands on `/dashboard/customers`.
  2. `New customer` opens a Sheet; submitting a valid row appends it to the list and shows a success toast; an invalid email shows the API error inline.
  3. Row `Edit` opens the pre-filled Sheet; saving changes the row in place; email is disabled in edit.
  4. Row `Delete` prompts confirmation, removes the row, refreshes the table.
  5. As a non-admin with only `customers.view`, neither button nor edit/delete actions render.
- Smoke as a user without `customers.view`: sidebar group is not rendered (RBAC filter in `AppSidebar:255-262`).

## Risks / edge cases
- Email is unique (`customers.ts:12`). If a user attempts to create a customer with a duplicate email, the API returns 400; surface that message in the form's `error` state.
- Existing customers without a `phone` will render `—`; the form treats `phone` as optional, so editing one without a phone leaves it blank and submits `null` (matches the API `phone: z.string().optional().nullable()`).
- The `customers` table has a foreign-key relation from `orders` (via `customersRelations`). Deleting a customer with orders will fail with an FK error. The delete handler will surface that as a toast error (no special-casing needed for v1; matches the behavior of the existing DELETE route, which doesn't pre-check).
- The `searchKey` on `CustomersDataTable` is `"name"`; the phone column won't be searchable. Out of scope; matches current state.

## Open questions
None — the only design fork (sidebar group placement) has been resolved.
