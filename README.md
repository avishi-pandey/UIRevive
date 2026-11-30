# UIRevive — AI UI/UX Screenshot Analyzer

Upload a website/app screenshot and get structured AI feedback about layout, accessibility, visual hierarchy, typography, consistency and UX.

## Stack
- Frontend: React + Vite
- Backend: Node.js + Express
- AI: OpenAI vision API (model configurable)
- Upload processing: Multer, file type and size limits

## Run locally
1. Install Node.js 18+.
2. In this folder, run `npm run install:all`.
3. Copy `backend/.env.example` to `backend/.env` and add your OpenAI API key.
4. Run `npm run dev`.
5. Open frontend at http://localhost:5173

Without an API key, the app returns a sample analysis so the UI can still be explored.

## Configure
`backend/.env`:
- `OPENAI_API_KEY` — API key (optional for demo mode)
- `OPENAI_MODEL` — default `gpt-4o-mini`
- `PORT` — default `5000`

## Deploy
- Frontend: Vercel/Netlify (set `VITE_API_URL` to your deployed backend URL)
- Backend: Render/Railway (set environment variables)
- Deploy backend and frontend separately, or configure a reverse proxy.
- Never commit `.env` or expose API keys in frontend code.

## API
`POST /api/analyze` multipart form data:
- `image`: image file
- `context`: optional text

`GET /api/health` health status.

## Limitations
Automated image-based analysis is advisory and cannot guarantee WCAG compliance. Verify contrast, keyboard navigation and screen-reader behavior with real tools and testing.
