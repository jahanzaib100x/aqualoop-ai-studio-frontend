# AquaLoop AI — Google AI Studio Frontend

Standalone React + TypeScript + Vite web operations console for **AquaLoop AI**, packaged for direct import into **Google AI Studio** (`ai.studio/build`) and wired to the live FastAPI + Google ADK + Gemini 3.1 Flash-Lite backend deployed on **Google Cloud Run**.

## Full-Stack Repository
The complete AquaLoop AI platform (FastAPI backend, 10-tool Google ADK autonomous agent, Gemini multimodal voice assistant, Supabase PostgreSQL migrations with 16-table `FORCE RLS`, and dual-core ESP32 safety firmware) lives in the main repository on the `gcp-cloud-run` branch:

- https://github.com/jahanzaib100x/aqualoop-ai/tree/gcp-cloud-run

## Public Client-Side Configuration (`.env`)
This repository contains **only strictly public client-side** Vite variables (zero backend secrets):
- `VITE_API_BASE_URL` — Live Google Cloud Run API base URL (`https://<aqualoop-api-host>/api/v1`)
- `VITE_SUPABASE_URL` — Public Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Public Supabase publishable/anon key

## Local Development
```bash
npm install
npm run dev
```
