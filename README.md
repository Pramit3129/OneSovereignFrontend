# one-sovereign-frontend

Web UI for `one-sovereign-backend`. Drop a Freedom Capital Application Form V2.1 PDF and see the extraction as a readable report: combined net worth with the assets / liabilities breakdown, declaration red flags, items that need a human check, applicants, properties (equity and loan-to-value per property), companies and other totals. The raw JSON is one click away.

## Run

```sh
# 1. backend (port 3000)
cd ../one-sovereign-backend && bun run dev

# 2. frontend (port 3001)
pnpm install
pnpm dev            # http://localhost:3001
```

There is no server code in this app: the browser calls the backend directly at `http://localhost:3000`. Point it elsewhere with `NEXT_PUBLIC_API_URL=http://host:port pnpm dev`. The backend only answers browsers from origins in its `CORS_ORIGIN` (default `http://localhost:3001`).

`public/samples/` holds three synthetic PDFs (no real borrower data) behind the "try a sample" buttons: a single applicant, a joint application with warnings, and one where net worth is incomplete.

## Layout

- `app/_lib/api.ts`: API types and client (success, `net_worth_incomplete`, error responses)
- `app/_lib/format.ts`: CAD money, dates, and plain-English names for `missing_inputs` paths
- `app/_components/extractor.tsx`: upload, samples, service status, file bar, JSON view
- `app/_components/report.tsx`: the report sections and error panel
