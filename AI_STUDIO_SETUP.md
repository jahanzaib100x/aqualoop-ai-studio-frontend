# AquaLoop AI — Standalone Google AI Studio Frontend Setup

## Environment Configuration

Configure these **public client-side** Vite environment variables in Google AI Studio (or local `.env.local`):

| Variable | Where Used | Purpose |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `src/services/apiClient.ts` (line 11) & `src/services/voiceApi.ts` | Set to `https://<your-aqualoop-api-cloud-run-url>/api/v1` as soon as Cloud Run returns the live service URL. |
| `VITE_SUPABASE_URL` | `src/services/supabaseClient.ts` (line 3) | Public Supabase project URL for user login. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `src/services/supabaseClient.ts` (line 4) | Public Supabase anon/publishable key. |

> Never put backend secrets (`DATABASE_URL`, `GOOGLE_API_KEY`, `SUPABASE_SECRET_KEY`, `DEVICE_SECRET_PEPPER`) in this frontend repository.
