# SmileCAD B2B Portal

B2B order management portal for IDOC NT-TAINER cases between US lab and SmileCAD Korea manufacturing.

## Workflow

1. **US Lab** submits orders online with STL scan files (matching Excel order form)
2. **SmileCAD Korea** views orders, downloads STL files for production
3. Cases are manufactured in Korea
4. Status updated through production → shipped → delivered

## Getting Started

1. Copy environment file and fill in your IDOC-ULTRAN CRM Supabase credentials:

```bash
cp .env.local.example .env.local
```

Get values from Supabase Dashboard → Project Settings → API:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

2. Ensure `smilecad` schema is exposed: **Project Settings → API → Exposed schemas** → add `smilecad`

3. Auth users must have rows in `smilecad.profiles` (see `supabase/migrations/004_smilecad_seed.sql`)

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Deploy on Vercel

1. Import the GitHub repo in [Vercel](https://vercel.com/new)
2. Add **Environment Variables** (Settings → Environment Variables):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Use the same values as local `.env.local`
4. Redeploy after saving env vars

In Supabase: expose the `smilecad` schema under **Project Settings → API → Exposed schemas**.

## Demo Accounts

| Role | Email | Password |
|------|-------|----------|
| US Lab | lab@idoc.com | lab123 |
| SmileCAD (Manufacturer) | orders@smilecad.co.kr | smile123 |

## Order Form Fields

Based on `SMILECAD_IDOC_주문취합서_NT-TAINER.xlsx`:

- **Product**: NT-TAINER (fixed)
- **Thickness**: 0.38mm (fixed)
- **Qty**: 1 or 2
- **Date, Case No., Arch, Type, Scope**: Required
- **STL File**: Required `.stl` upload per case row (max 50MB each)
- **STL Filename**: Auto-generated as `IDOC_[YYMMDD]_[CaseNo]_NT_[U/L]_[N/S/R].stl`

## Data Storage

- **Database:** `smilecad` schema on IDOC-ULTRAN CRM Supabase
- **STL files:** `smilecad-stl` storage bucket
