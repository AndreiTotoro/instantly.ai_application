## Instantly AI — Smart Email Drafting App ✨

Draft high‑impact emails in seconds. Describe your goal, and the app generates a concise subject and body — optimized for either sales outreach or a polite follow‑up. Content streams live into your compose form.

### Table of Contents
- Features
- How It Works
- Assistants
- Quickstart
- API
- Configuration
- Project Structure
- Design Notes
- Troubleshooting

### Features
- **Two focused AI modes**: Sales and Follow‑up (no general assistant)
- **Classifier‑first routing** with LLM; **keyword fallback** when needed
- **Live streaming UX** via SSE (subject then body)
- **Beautiful, responsive UI** (Next.js + MUI)
- **Local persistence** with SQLite + Knex

---

## How It Works
1. Click AI ✨ in the compose modal and describe your email.
2. The backend classifies your prompt as `sales` or `followup` using an LLM.
3. If classification fails, `fallbackAssistantType(prompt)` selects based on keywords.
4. The selected assistant runs with a tailored system prompt.
5. The UI streams the subject first, then the body; you can edit both before saving.

---

## Assistants
- **Sales Assistant**
  - Short, value‑led outreach; 7–10 words/sentence; under 40 words total
  - Includes a crisp subject line
- **Follow‑up Assistant**
  - Polite, appreciative tone; brief nudge for an update
  - Includes a friendly subject line

There is no general assistant; every prompt resolves to `sales` or `followup`.

---

## Quickstart
Prereqs: Node.js 18+, Yarn or npm, OpenAI API key.

1) Backend
```
cd backend
cp .env.example .env  # or create .env as below
yarn
yarn migrate
yarn dev
```

2) Frontend
```
cd frontend
yarn
yarn dev
```

Open `http://localhost:3000`. If the backend runs on a custom port, set `NEXT_PUBLIC_BACKEND_URL` (see Configuration).

---

## API
### POST `/ai/generate`
Request:
```json
{ "prompt": "Book a demo for our analytics tool next week" }
```
Response:
```json
{ "type": "sales", "subject": "Quick demo next week?", "body": "Hi Sarah, quick demo next week to show value?" }
```

### GET `/ai/stream?prompt=...`
Server‑Sent Events (SSE):
- `type`: `{ "type": "sales" | "followup" }`
- `subject`: `{ "token": string, "value": string }`
- `body`: `{ "token": string, "value": string }`
- `done`: `{ "type": string, "subject": string, "body": string }`

### Emails
- `GET /emails` → list saved emails
- `POST /emails` → `{ to, cc?, bcc?, subject, body }` → created email

---

## Configuration
Create `backend/.env`:
```
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini            # optional (generation)
OPENAI_CLASSIFIER_MODEL=gpt-4o-mini  # optional (classification)
PORT=3001                            # optional
```

If the backend runs on a custom URL/port, set in `frontend/.env.local`:
```
NEXT_PUBLIC_BACKEND_URL=http://localhost:3001
```

---

## Project Structure
```
backend/
  index.js                 # Fastify bootstrap
  src/db/index.js          # Knex setup (SQLite)
  src/routes/index.js      # AI endpoints + email CRUD
  migrations/...           # emails table
frontend/
  src/pages/index.js       # Inbox UI + compose + AI modal
  src/api/index.js         # Frontend API helpers
```

---

## Design Notes
- **Routing clarity**: The heuristic router is explicitly named `fallbackAssistantType` and only runs if AI classification fails.
- **No general assistant**: Simpler mental model; clearer prompts and outputs.
- **Streaming first**: Fast perceived performance by streaming subject and body separately.

---

## Troubleshooting
- 401/403 from OpenAI: Check `OPENAI_API_KEY` in `backend/.env`.
- CORS issues: Backend enables CORS; ensure `NEXT_PUBLIC_BACKEND_URL` matches the backend URL.
- Nothing streams: Try the non‑streaming `POST /ai/generate` to validate the pipeline.
- SQLite locked: Stop other processes using the DB or remove the local DB file during dev.

Enjoy drafting — fast, focused, and delightful. ✨
5. Please remove the `node_modules` folders before sending the task
6. Please remove any other ignored files before sending the task

# Structure
This is a monorepo. It has two folders:  
1. `frontend`: This is the frontend of the application. It is built using Next.js.  
2. `backend`: This is the backend of the application. It is built using Fastify.

# Setup
1. `cd frontend` - Go to the frontend folder
2. `yarn install` - Install the dependencies
3. `yarn dev` - Start the development server (http://localhost:3000)
4. `cd ../backend` - Go to the backend folder
5. `yarn install` - Install the dependencies
6. `yarn migrate` - Run the knex db migrations
7. `yarn dev` - Start the development server (http://localhost:3001)

# Design
1. [MUI](https://mui.com/) is installed and used for the design of the frontend.
