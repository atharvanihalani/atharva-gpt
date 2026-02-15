# atharva-gpt

A chatbot that talks like me. Built with Next.js and OpenRouter.

## Setup

```bash
npm install
cp .env.example .env
# Add your OpenRouter API key to .env
npm run dev
```

## Features

- Streams responses via OpenRouter (supports Claude, GPT, Gemini)
- Model selector in the header
- Collapsible sidebar with usage stats and optional custom API key (session-only, never persisted)
- Light/dark mode
- Deployed on Vercel
