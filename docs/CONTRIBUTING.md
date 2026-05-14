# Contributing to Soroban Invoice

This project is part of the **Stellar Wave Program** on Drips — contributors earn rewards for resolving open issues.

---

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/YOUR_USERNAME/soroban-invoice`
3. Create a branch: `git checkout -b feat/your-feature-name`
4. Make your changes
5. Run tests: `cd contract && cargo test`
6. Open a pull request

---

## Issue Labels

| Label | Description |
|---|---|
| `Stellar Wave` | Eligible for Wave Program rewards |
| `high complexity` | ~200 points — contract changes, new pages |
| `medium complexity` | ~150 points — features, tests, integrations |
| `trivial` | ~100 points — docs, small fixes, UI polish |
| `bug` | Something is broken |
| `enhancement` | New feature or improvement |
| `testing` | Test coverage improvements |
| `documentation` | Docs and guides |
| `ci` | CI/CD pipeline work |
| `good first issue` | Good for new contributors |

---

## Development Setup

### Contract (Rust)
```bash
cd contract
cargo test                    # run all tests
cargo build --target wasm32-unknown-unknown --release
```

### Frontend (React + TypeScript)
```bash
cd frontend
npm install
npm run dev                   # development server
npm run build                 # production build
npm run lint                  # lint check
```

---

## Code Standards

### Rust / Contract
- All public functions must have doc comments
- New contract functions need corresponding tests in `tests.rs`
- Use `Result<T, InvoiceError>` for all fallible functions
- Follow checks-effects-interactions pattern for token transfers
- No `unwrap()` in production code — use `ok_or(InvoiceError::...)` 

### TypeScript / Frontend
- Strict TypeScript — no `any` types
- All components must be accessible (ARIA labels, keyboard navigation)
- Use existing CSS variables — no hardcoded colors
- New components go in `src/components/`
- New pages go in `src/pages/`

---

## Pull Request Guidelines

- Keep PRs focused — one issue per PR
- Include a clear description of what changed and why
- Reference the issue number: `Closes #42`
- Ensure `cargo test` passes for contract changes
- Ensure `npm run build` passes for frontend changes
- Add tests for new contract functions

---

## Questions?

Open a GitHub Discussion or comment on the relevant issue.
