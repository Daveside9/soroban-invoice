# Soroban Invoice — 65 Open Issues for Stellar Wave Program

This project is open for contribution through the [Stellar Wave Program](https://www.drips.network/wave/stellar). Contributors earn rewards for resolving issues.

---

## HIGH COMPLEXITY — 200 points each

### Issue 1: feat: add batch invoice creation
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Currently only one invoice can be created per transaction. Add a `create_invoices_batch` function accepting a `Vec` of invoice params.

**Requirements:**
- Accept up to 10 invoices in one call
- Validate all entries before processing any (all-or-nothing)
- Emit `inv_crtd` event for each invoice
- Write tests: happy path, partial invalid input

**Acceptance Criteria:**
- [ ] Function compiles and all tests pass
- [ ] PR includes updated CONTRACT.md

---

### Issue 2: feat: implement invoice templates
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Allow freelancers to save reusable invoice templates on-chain so they can quickly create recurring invoices.

**Requirements:**
- New `InvoiceTemplate` type in `types.rs`
- `save_template`, `get_template`, `delete_template` functions
- Templates stored per freelancer address
- Frontend: template selector in CreateInvoiceForm

**Acceptance Criteria:**
- [ ] Templates persist across sessions
- [ ] UI allows selecting a template to pre-fill the form

---

### Issue 3: feat: build admin dashboard page
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Build a `/admin` route showing all invoices, open disputes, and platform stats. Only accessible when connected wallet matches the admin address.

**Requirements:**
- List all invoices with status filters
- Show all open disputes with resolve action
- Display PlatformStats aggregate
- Route protected — hidden for non-admins

**Acceptance Criteria:**
- [ ] Admin page renders correctly
- [ ] Resolve dispute action works end-to-end
- [ ] Route is inaccessible to non-admin wallets

---

### Issue 4: feat: implement token allowance check before funding
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Before `fund_invoice` is called, the client must approve the contract to spend their USDC. Currently this step is missing from the UI — users get a confusing error.

**Requirements:**
- Check current USDC allowance before submitting
- If insufficient, show "Approve USDC" button first
- After approval confirms, auto-proceed to fund
- Show clear status: "Approving…", "Approved ✓", "Funding…"

**Acceptance Criteria:**
- [ ] Two-step flow works end-to-end on testnet
- [ ] No duplicate approval if allowance already sufficient

---

### Issue 5: feat: add invoice expiry and auto-refund logic
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Add an `expire_invoice` function that anyone can call after the due date passes on a Funded/InProgress invoice, triggering an automatic refund to the client.

**Requirements:**
- `expire_invoice(env, invoice_id)` — callable by anyone
- Only valid if `current_time > due_date` and status is Funded or InProgress
- Refunds full remaining escrow to client
- Emits new `EXPIRED` event
- Tests: expire before due date fails, expire after due date succeeds

**Acceptance Criteria:**
- [ ] Function compiles and tests pass
- [ ] Event emitted correctly

---

### Issue 6: feat: add transfer_invoice function
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Allow a freelancer to transfer an invoice to a new freelancer address (e.g. subcontracting). Requires auth from both old and new freelancer.

**Requirements:**
- `transfer_invoice(env, invoice_id, new_freelancer)` — requires dual auth
- Only valid for Draft or Funded invoices
- Update freelancer index in storage
- Emit `TRANSFERRED` event
- Tests: successful transfer, transfer of completed invoice fails

**Acceptance Criteria:**
- [ ] Schedule accessible under new address after transfer
- [ ] Old address no longer listed as freelancer

---

### Issue 7: feat: implement invoice amendment before funding
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Allow the freelancer to update the title, description, or due date of a Draft invoice before the client funds it.

**Requirements:**
- `amend_invoice(env, invoice_id, title, description, due_date)` — freelancer only
- Only valid for Draft status
- Emit `AMENDED` event
- Tests: amend draft succeeds, amend funded invoice fails

**Acceptance Criteria:**
- [ ] Amendment compiles and tests pass
- [ ] Frontend shows edit button on Draft invoices

---

### Issue 8: feat: add co-signer approval role
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Add an optional approver address. When set, `create_invoice` requires both freelancer and approver signatures.

**Requirements:**
- `set_approver(env, approver)` — admin only
- `remove_approver(env)` — admin only
- When approver set, `create_invoice` calls `approver.require_auth()`
- Store in `DataKey::Approver`
- Tests: create with approver set, create without approver

**Acceptance Criteria:**
- [ ] Invoice creation blocked without approver sig when approver is set
- [ ] Works normally when no approver configured

---

### Issue 9: feat: build dispute history page
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Build a dedicated page showing all past disputes — both open and resolved — with filtering by status and outcome.

**Requirements:**
- Query all invoices and filter those with disputes
- Show: invoice ID, raised by, reason, resolution, refund %
- Filter: all / open / resolved
- Link each row to the full invoice card

**Acceptance Criteria:**
- [ ] Page renders all disputes correctly
- [ ] Filters work
- [ ] Empty state handled

---

### Issue 10: feat: add partial payment release
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Allow the client to release a partial amount from escrow before full approval — useful for progress-based payments without milestones.

**Requirements:**
- `release_partial(env, invoice_id, amount)` — client only
- Valid for Funded or InProgress invoices
- `amount` must be <= remaining unreleased funds
- Deduct protocol fee on partial release
- Tests: partial release, over-release fails

**Acceptance Criteria:**
- [ ] Partial release transfers correct amount
- [ ] Over-release returns `InvalidAmount` error

---

### Issue 11: feat: implement recurring invoice support
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Allow freelancers to mark an invoice as recurring. When a recurring invoice is completed, a new draft is automatically created for the next period.

**Requirements:**
- New `recurring: bool` and `recurrence_interval: u64` fields on Invoice
- On `approve_invoice`, if recurring, create next invoice automatically
- Frontend: recurring toggle in CreateInvoiceForm

**Acceptance Criteria:**
- [ ] Next invoice created on approval of recurring invoice
- [ ] Non-recurring invoices unaffected

---

### Issue 12: feat: add invoice PDF export
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Generate a downloadable PDF receipt for completed invoices using browser-native APIs (no server required).

**Requirements:**
- "Export PDF" button on completed InvoiceCard
- PDF includes: invoice ID, parties, amount, dates, milestones, status
- Use `window.print()` with a print-specific CSS layout
- No new npm dependencies

**Acceptance Criteria:**
- [ ] PDF downloads in Chrome and Firefox
- [ ] All invoice fields present

---

### Issue 13: feat: add multi-token support per invoice
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** The contract currently uses a single global token. Allow each invoice to specify its own payment token so XLM and USDC invoices can coexist.

**Requirements:**
- `token` field already exists on Invoice — wire it through `fund_invoice` and `claim`
- Remove global token dependency from escrow functions
- Keep `get_token()` returning the default token
- Tests: two invoices with different tokens

**Acceptance Criteria:**
- [ ] Two invoices with different tokens can coexist
- [ ] All existing tests pass

---

### Issue 14: feat: build in-app notification system
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Show dismissible banner notifications for key events: invoice funded, work submitted, dispute raised, payment released.

**Requirements:**
- `useNotifications` hook with add/dismiss actions
- Notifications stored in component state (not localStorage)
- Show max 3 at once, auto-dismiss after 5 seconds
- Use existing CSS variables — no new dependencies

**Acceptance Criteria:**
- [ ] Notifications appear on relevant actions
- [ ] Auto-dismiss works
- [ ] Accessible (role="alert")

---

### Issue 15: feat: add invoice search and date range filter
**Labels:** `Stellar Wave` `enhancement` `high complexity`

**Summary:** Add a search bar and date range picker to filter invoices by title, client address, or creation/due date.

**Requirements:**
- Search input filters by title and address (client-side)
- Date range picker for created_at and due_date
- Filters combine (AND logic)
- Clear filters button

**Acceptance Criteria:**
- [ ] Search filters results in real time
- [ ] Date range filter works correctly
- [ ] Clear button resets all filters

---

## MEDIUM COMPLEXITY — 150 points each

### Issue 16: feat: add get_invoice_count contract function
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add a read-only `get_invoice_count()` function returning the total number of invoices ever created. Write a test verifying the count increments correctly.

---

### Issue 17: feat: add CSV export for invoice history
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add an "Export CSV" button (owner/freelancer view) that downloads all invoices as a CSV. Columns: ID, Title, Client, Amount, Status, Created, Due Date. No server required — use browser download.

---

### Issue 18: feat: add real-time invoice status polling
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add a `useInvoicePolling` hook that re-fetches invoice data every 15 seconds when the tab is visible. Use `document.visibilityState` to pause polling when tab is hidden.

---

### Issue 19: feat: add transaction history panel
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Query the Stellar RPC for contract events filtered by the connected wallet address. Display: date, event type, invoice ID, amount, transaction hash (linked to Stellar Expert).

---

### Issue 20: feat: add dark/light theme toggle
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add a sun/moon toggle button in the header. Add light theme CSS variables to `global.css`. Persist preference in `localStorage`. Apply theme class to `<html>` element.

---

### Issue 21: feat: add copy-to-clipboard for all addresses
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Create a reusable `CopyButton` component. Show "Copied!" for 2 seconds then revert. Add to: freelancer address, client address, contract ID in footer. Must be keyboard accessible.

---

### Issue 22: feat: add invoice due date countdown
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Show a live countdown (e.g. "3 days 4 hours remaining") on active invoices. Use `setInterval` with 1-minute tick. Show "Overdue" in red when past due date.

---

### Issue 23: feat: add get_claimable_at query function
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add `get_releasable_at(env, invoice_id, timestamp)` — read-only — returning how much would be releasable at a given timestamp. Reuse existing logic. Write tests for past, present, and future timestamps.

---

### Issue 24: feat: add storage TTL extension
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

In `set_invoice` and `get_invoice` in `storage.rs`, call `env.storage().persistent().extend_ttl()` to keep invoice entries alive. Add a public `extend_invoice_ttl(env, invoice_id)` anyone can call.

---

### Issue 25: feat: add invoice notes field
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add an optional `notes: Option<String>` field to Invoice visible only to freelancer and client. Add to `create_invoice` params and display in InvoiceCard (collapsed by default).

---

### Issue 26: feat: add milestone reordering in create form
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add drag-to-reorder or up/down arrow buttons for milestones in `CreateInvoiceForm`. Reordering only affects display order — amounts and titles stay linked to their index.

---

### Issue 27: feat: add invoice duplication
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add a "Duplicate" button on Draft and Completed invoices. Pre-fills the CreateInvoiceForm with the same title, description, amount, and milestones as the original.

---

### Issue 28: feat: add client address book
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Store frequently used client addresses with nicknames in `localStorage`. Show a dropdown in the client address field of CreateInvoiceForm. Add/remove entries from a settings panel.

---

### Issue 29: feat: add invoice share link
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Generate a shareable URL (`/invoice/:id`) that shows invoice details to anyone — no wallet required. Add a route in App.tsx and a read-only InvoiceCard view.

---

### Issue 30: feat: add wallet network mismatch warning
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Compare Freighter's current network passphrase against `VITE_NETWORK_PASSPHRASE`. If they differ, show a prominent warning banner with instructions to switch networks.

---

### Issue 31: test: add full milestone lifecycle integration test
**Labels:** `Stellar Wave` `testing` `medium complexity`

Write a test in `tests.rs` covering: initialize → create with 3 milestones → fund → start → submit each milestone → approve each milestone → verify Completed status and correct token balances.

---

### Issue 32: test: add fuzz tests for fee calculation
**Labels:** `Stellar Wave` `testing` `medium complexity`

Add `proptest` as a dev-dependency. Write property tests for `calculate_fee`: result always >= 0, result always <= amount, result is 0 when fee_rate is 0.

---

### Issue 33: test: add dispute resolution edge case tests
**Labels:** `Stellar Wave` `testing` `medium complexity`

Add tests for: 0% refund (all to freelancer), 100% refund (all to client), 50% split — each verifying exact token balances including fee deduction.

---

### Issue 34: test: add pause/unpause coverage for all functions
**Labels:** `Stellar Wave` `testing` `medium complexity`

Add a test that calls every state-changing function while the contract is paused and asserts each returns `ContractPaused`. Then unpause and verify they all succeed.

---

### Issue 35: feat: add invoice activity log
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Show a collapsible timeline of status changes on each InvoiceCard. Query contract events for the invoice ID and display: timestamp, event type, actor address.

---

### Issue 36: feat: add skeleton loading states
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Replace all plain "Loading…" text with animated skeleton cards. Use `@keyframes shimmer` (already in global.css). Show 3 skeleton cards while invoice list loads.

---

### Issue 37: feat: add error toast notifications
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Create a `Toast` component and `useToast` hook. Show success/error toasts for all contract actions. Auto-dismiss after 4 seconds. Stack up to 3 toasts.

---

### Issue 38: feat: add mobile-responsive header
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add a hamburger menu for screens < 640px. Clicking it opens a slide-down nav with the tab buttons and wallet button. Close on outside click or Escape key.

---

### Issue 39: feat: show USD equivalent for USDC amounts
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Fetch the USDC/USD rate from a public API (e.g. Stellar Expert or CoinGecko). Show the USD equivalent in small text next to all USDC amounts. Cache the rate for 60 seconds.

---

### Issue 40: feat: add keyboard shortcuts
**Labels:** `Stellar Wave` `enhancement` `medium complexity`

Add global keyboard shortcuts: `N` = open new invoice form, `Escape` = close modal, `F` = switch to freelancer tab, `C` = switch to client tab. Show a shortcuts help modal on `?`.

---

## TRIVIAL — 100 points each

### Issue 41: fix: use StrKey.isValidEd25519PublicKey for address validation
**Labels:** `Stellar Wave` `bug` `trivial`

Replace the regex check in `CreateInvoiceForm.tsx` with `StrKey.isValidEd25519PublicKey()` from `@stellar/stellar-sdk`. No new dependencies needed.

---

### Issue 42: docs: add mainnet deployment section to DEPLOYMENT.md
**Labels:** `Stellar Wave` `documentation` `trivial`

Expand `docs/DEPLOYMENT.md` with a full mainnet deployment section. Include: network passphrase, real XLM funding, env variable changes, and a security checklist with at least 8 items.

---

### Issue 43: chore: replace all relative imports with @/ alias
**Labels:** `Stellar Wave` `chore` `trivial`

The `@/` alias is already configured in `vite.config.ts` and `tsconfig.json`. Replace all `../../` relative imports in `src/` with `@/` equivalents. Verify `npm run build` passes.

---

### Issue 44: ci: add frontend build check to GitHub Actions
**Labels:** `Stellar Wave` `ci` `trivial`

Add a second job to `.github/workflows/contract-tests.yml` (or a new file) that runs `npm ci && npm run build` in the `frontend/` directory on every PR.

---

### Issue 45: docs: add JSDoc comments to all contract.ts functions
**Labels:** `Stellar Wave` `documentation` `trivial`

Add JSDoc `/** */` comments to every exported function in `frontend/src/services/contract.ts` describing params, return value, and possible errors.

---

### Issue 46: fix: add aria-live region for transaction status
**Labels:** `Stellar Wave` `bug` `trivial`

Add a visually hidden `aria-live="polite"` region that announces transaction success/failure messages to screen readers. Update it whenever a contract action completes.

---

### Issue 47: chore: add .editorconfig file
**Labels:** `Stellar Wave` `chore` `trivial`

Add a `.editorconfig` file to the repo root enforcing: `indent_style = space`, `indent_size = 2` for TS/TSX/CSS, `indent_size = 4` for Rust, `end_of_line = lf`, `trim_trailing_whitespace = true`.

---

### Issue 48: docs: add inline comments to escrow.rs
**Labels:** `Stellar Wave` `documentation` `trivial`

Add explanatory inline comments to `calculate_fee`, `release_to_freelancer`, `refund_to_client`, and `deposit_to_escrow` in `contract/src/escrow.rs`.

---

### Issue 49: fix: update browser tab title per view
**Labels:** `Stellar Wave` `bug` `trivial`

Update `document.title` dynamically: "Soroban Invoice — Freelancer" or "Soroban Invoice — Client" based on active tab. Use a `useEffect` in Dashboard.tsx.

---

### Issue 50: chore: add Prettier config for frontend
**Labels:** `Stellar Wave` `chore` `trivial`

Add `.prettierrc` with: `singleQuote: true`, `semi: true`, `tabWidth: 2`, `trailingComma: "es5"`. Run `npx prettier --write src` and commit the formatted files.

---

### Issue 51: docs: add FAQ section to README
**Labels:** `Stellar Wave` `documentation` `trivial`

Add a "Frequently Asked Questions" section to `README.md` answering: What tokens are supported? How are disputes resolved? What is the protocol fee? How do I get testnet USDC?

---

### Issue 52: fix: handle missing VITE_CONTRACT_ID gracefully
**Labels:** `Stellar Wave` `bug` `trivial`

When `VITE_CONTRACT_ID` is empty, show a clear setup banner: "Contract not configured — set VITE_CONTRACT_ID in your .env file" instead of silently failing.

---

### Issue 53: feat: add favicon and Open Graph meta tags
**Labels:** `Stellar Wave` `enhancement` `trivial`

Create a `favicon.svg` (simple lightning bolt or invoice icon). Add `og:title`, `og:description`, and `og:image` meta tags to `index.html`.

---

### Issue 54: fix: truncate long invoice titles in card header
**Labels:** `Stellar Wave` `bug` `trivial`

Long invoice titles break the InvoiceCard layout. Add `overflow: hidden; text-overflow: ellipsis; white-space: nowrap` to `.invoice-card__title` and cap at `max-width`.

---

### Issue 55: docs: document all environment variables in .env.example
**Labels:** `Stellar Wave` `documentation` `trivial`

Add a comment above each variable in `frontend/.env.example` explaining what it is, where to get the value, and whether it is required or optional.

---

### Issue 56: chore: add cargo clippy to CI
**Labels:** `Stellar Wave` `ci` `trivial`

Add a `cargo clippy -- -D warnings` step to `.github/workflows/contract-tests.yml` after the test step. Fix any existing clippy warnings in the contract.

---

### Issue 57: fix: add loading spinner to WalletButton
**Labels:** `Stellar Wave` `bug` `trivial`

The WalletButton shows "Connecting…" text but no visual spinner. Add the `.spinner` CSS class (already defined in global.css) to the button while `isConnecting` is true.

---

### Issue 58: feat: add empty state SVG illustration
**Labels:** `Stellar Wave` `enhancement` `trivial`

Replace the plain emoji in `.empty-state__icon` with an inline SVG illustration for the "no invoices" empty state. Keep it simple — a document icon or inbox is fine.

---

### Issue 59: docs: add architecture diagram to README
**Labels:** `Stellar Wave` `documentation` `trivial`

Add a simple ASCII or Mermaid diagram to `README.md` showing: Freelancer → creates invoice → Contract (escrow) → Client funds → Freelancer claims. Include the dispute flow.

---

### Issue 60: fix: format large USDC amounts with thousand separators
**Labels:** `Stellar Wave` `bug` `trivial`

Update `formatAmount()` in `contract.ts` to format the whole-number part with `toLocaleString()` so 1000000 displays as "1,000,000" instead of "1000000".

---

### Issue 61: chore: add MIT LICENSE file
**Labels:** `Stellar Wave` `chore` `trivial`

Add a `LICENSE` file to the repository root with the standard MIT license text. Update the README license badge to link to it.

---

### Issue 62: fix: add focus-visible styles for keyboard navigation
**Labels:** `Stellar Wave` `bug` `trivial`

Add `:focus-visible` CSS rules to all interactive elements (buttons, inputs, links) in `global.css`. Remove any `outline: none` rules that suppress focus indicators.

---

### Issue 63: docs: add video walkthrough link to README
**Labels:** `Stellar Wave` `documentation` `trivial`

Record a 2–3 minute screen recording showing the full invoice flow (create → fund → work → approve). Upload to YouTube or Loom and add the link to README.md.

---

### Issue 64: feat: add print stylesheet
**Labels:** `Stellar Wave` `enhancement` `trivial`

Add a `@media print` block to `global.css` that hides the header, footer, action buttons, and filter bar — leaving only the invoice card content for clean printing.

---

### Issue 65: chore: add Dependabot config
**Labels:** `Stellar Wave` `chore` `trivial`

Add `.github/dependabot.yml` configured to check for updates weekly for both `npm` (in `frontend/`) and `cargo` (in `contract/`). Set `open-pull-requests-limit: 5`.

---

## Summary

| Complexity | Count | Points Each | Total |
|---|---|---|---|
| High | 15 | 200 | 3,000 |
| Medium | 25 | 150 | 3,750 |
| Trivial | 25 | 100 | 2,500 |
| **Total** | **65** | | **9,250** |
