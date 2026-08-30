# Make Orders Functional + Add to Sales Menu

## Context

The Orders module has a complete backend but a stub UI:

- Schema `packages/db/src/schema/orders.ts` — single-product orders, statuses `pending|processing|completed|refunded|cancelled`.
- API (all working, audited, admin-role-gated for mutations): `GET/POST /api/orders`, `GET/PATCH/DELETE /api/orders/[id]`.
- Page `apps/web/app/(dashboard)/dashboard/orders/page.tsx` — read-only table using `resolveAdminOnly(actor, "orders")` (non-admins get view only).
- Row actions in `apps/web/components/data-table/columns/orders-columns.tsx` are "Coming soon" toasts. No create form, no details view, no status update.
- Sidebar: `salesNav` in `apps/web/components/app-sidebar.tsx:113-115` exists with only Customers; Orders is missing (reachable only via dashboard "View all orders" link).

**Decisions (confirmed with user):**
1. Sales nav gets **Orders only** (Products stays out of the nav).
2. Full action set: **View details, Update status, Refund, Cancel, Delete**.
3. Details shown in a **Dialog** (not a dedicated page).
4. **"New order" create form** (Sheet in page header, admin-only).
5. No schema/API changes — backend stays as-is. No stock decrement on order create (out of scope). No order line items / invoices.

**Conventions to follow** (mirror the Customers module): server components query Drizzle directly and pass props; client components mutate via `fetch` + `router.refresh()`; manual FormData forms with `Spinner` + error line + `toast` (see `components/admin/customer-form.tsx`); Sheet-based create (see `components/admin/new-customer-button.tsx`); callback-style columns (see `customers-columns.tsx` + `customers-data-table.tsx`); `PageHeader` with `action` slot; `formatCurrency` (IDR) from `lib/format.ts`; no new dependencies.

## Tasks

### 1. Add Orders to the Sales menu
`apps/web/components/app-sidebar.tsx`
- Import `ShoppingCart` from `lucide-react`.
- Add to `salesNav`: `{ title: "Orders", url: "/dashboard/orders", icon: ShoppingCart, resource: "orders" }` (before or after Customers; Customers first, then Orders).
- No other wiring needed: the layout already computes `allowedResources` from `orders.view` and drops empty groups; the permissions matrix UI already lists Orders from the catalog.

### 2. Extend the page to feed the create form
`apps/web/app/(dashboard)/dashboard/orders/page.tsx`
- Replace the raw `h1`/`p` block with `PageHeader` (title "Orders", same description) and pass `action={perms.canCreate ? <NewOrderButton customers={...} products={...} /> : null}`.
- Add two lightweight RSC queries (direct `db` access — avoids `products.view` API permission issues for dropdown data):
  - Active customers: `id, name` from `schema.customers` where `status = "active"`, ordered by `name`.
  - Active products: `id, name, price` from `schema.products` where `status = "active"`, ordered by `name`.
- Add `unitPrice` to the existing orders select and to the `OrderRow` mapping (needed by the details dialog).
- Keep `resolveAdminOnly` — `canCreate/canUpdate/canDelete` are admin-only, matching the admin-role gate in the API routes.

### 3. New order form + button (new files)
- `apps/web/components/admin/order-form.tsx` ("use client", modeled on `customer-form.tsx`):
  - Props: `customers: { id: string; name: string }[]`, `products: { id: string; name: string; price: number }[]`, `onDone?: () => void`.
  - Fields: customer `Select`, product `Select`, quantity `Input type="number" min=1 defaultValue 1` (controlled to compute live total).
  - Live preview line: `formatCurrency(product.price * quantity)` when a product is selected.
  - Submit `POST /api/orders` with `{ customerId, productId, quantity }` (status defaults to `pending` server-side). Handle `err?.error?.formErrors?.[0] ?? err.error`, toast success/error, `router.refresh()`, call `onDone`.
  - Disable submit while submitting; guard empty customer/product lists with a hint ("Add a customer/product first").
- `apps/web/components/admin/new-order-button.tsx`: Sheet wrapper copying `new-customer-button.tsx`, receives and forwards `customers`/`products`.

### 4. Wire row actions
- `apps/web/components/data-table/columns/orders-columns.tsx`:
  - Change `createOrderColumns` to callback style: `createOrderColumns({ canUpdate, canDelete, onView, onStatus, onDelete })` where `onStatus(order, presetStatus?)`.
  - Remove `toast` stubs; menu items become:
    - **View details** → `onView(order)` (under `canUpdate`).
    - **Update status** → `onStatus(order)` (under `canUpdate`).
    - **Refund** → `onStatus(order, "refunded")`; hide when status is `refunded` or `cancelled`.
    - **Cancel** → `onStatus(order, "cancelled")`; move under `canUpdate` (it is a status change, not a delete); hide when status is `cancelled`, `refunded`, or `completed`.
    - **Delete** (new, destructive, under `canDelete`) → `onDelete(order)`.
  - Keep `orderColumns` alias working (pass no-op handlers or update its signature accordingly — prefer deleting the alias if it has no consumers; grep first: only `orders-columns.tsx` defines it; check consumers before removal).

### 5. Action dialogs + delete in the table wrapper
- `apps/web/components/admin/orders-data-table.tsx` (mirror `customers-data-table.tsx`):
  - `React.useState` for `detailsTarget: OrderRow | null` and `statusTarget: { order: OrderRow; preset?: string } | null`.
  - `handleDelete`: `window.confirm`("Delete order #XXXXXXXX? This cannot be undone.") → `fetch("/api/orders/${id}", { method: "DELETE" })` → toast + `router.refresh()` (error handling same as customers).
  - `handleStatus(status)`: `PATCH /api/orders/${id}` with `{ status }` → toast + refresh.
  - Memoize columns with the handlers.
- New `apps/web/components/admin/order-details-dialog.tsx` ("use client"): `Dialog` showing order ID, customer, product, quantity, unit price, total, status badge (reuse the `statusVariant` map — export it from `orders-columns.tsx`), created date (`formatDateTime`). Null-safe `?? "—"` for customer/product names.
- New `apps/web/components/admin/order-status-dialog.tsx` ("use client"): `Dialog` with a `Select` of the five statuses (prefilled from `preset` if given), submit → `handleStatus`, warning copy when preset is `refunded`/`cancelled` ("This will mark order #X as refunded.").
- Update `searchKey`/caption only if needed — otherwise leave `DataTable` props untouched.

### 6. Out of scope (do not change)
- No edits to `packages/db` schema, seed, or API routes; no stock mutations; no Products nav entry; no new permissions (catalog already has full `orders` CRUD; seed grants `orders.view` to member/viewer — UI hides all actions for them via `resolveAdminOnly`).

## Risks / notes
- Order rows always show an actions column only for admins (`resolveAdminOnly`); members/viewers keep the read-only table.
- The create form's dropdowns come from server props, so no extra client fetches or permission edge cases.
- `customers` FK cascades on order delete; `products` FK restricts — deleting a referenced product via Products UI is a pre-existing behavior, unaffected.
- Existing `PATCH/DELETE` already write audit logs; nothing extra needed.

## Validation
1. `pnpm typecheck` and `pnpm lint` pass.
2. `pnpm dev`, sign in as `admin@office.dev` / `office123`:
   - Sidebar shows **Sales → Orders** (and Customers) with correct active-state highlighting on `/dashboard/orders`.
   - Create: New order → pick customer/product → total preview updates → save → row appears with status `pending`.
   - Row menu: View details shows all fields; Update status changes the badge; Refund/Cancel prefill and hide per rules; Delete removes after confirm.
   - Toasts + table refresh on every mutation.
3. Sign in as a member/viewer (e.g. `user1@office.dev` / `office123`): Orders visible under Sales, no action column, no New order button.
