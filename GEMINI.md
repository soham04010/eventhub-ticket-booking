# Project Rules

These rules apply to the entire repository (`d:\SG`) and **must be followed in every session without exception**.

1. **Strict TDD (Red -> Green -> Refactor)**
   - Always write a failing test first before writing or changing implementation code.
   - Run the test suite to observe the failure (**RED**), then commit the failing test.
   - Write the minimum implementation required to pass the test (**GREEN**), run the suite to confirm pass, and commit.
   - Clean up/refactor without changing behaviour (**REFACTOR**), run the suite again to confirm green, and commit.

2. **No Mock or Dummy Data in Application Code**
   - Never include mock, dummy, sample, or hardcoded demo data, credentials, or fallback fixtures inside application source files (`backend/src/**`, `frontend/src/**`).
   - Mocks, stubs, and test fixtures are allowed **only** inside test files (`backend/tests/**`, `frontend/tests/**`).

3. **Verify Before Claiming**
   - Never claim a feature, fix, build, or test suite works without actually running the relevant tests and builds after the final edit and showing the observed output.

4. **Meaningful Tests for Every Behaviour Change**
   - Every behaviour change or new endpoint/component/helper requires dedicated tests covering both happy paths and failure/edge cases.
   - No trivial or tautological assertions (e.g., asserting a mock was called without verifying meaningful state, DOM, or HTTP behaviour).

5. **Commit Message Standard**
   - Use **Conventional Commits** (`feat`, `fix`, `test`, `refactor`, `docs`, `chore`, etc. with optional scope, e.g. `feat(bookings): ...`).
   - Include a `Co-authored-by:` trailer at the end of every AI-assisted commit.

6. **Read Before Changing**
   - Before modifying or adding code, read the relevant existing files first and follow the repository's existing patterns, naming conventions, error types, and architectural boundaries.
