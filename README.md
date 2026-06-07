# 🤖 My AI Dev Assistant

A personal AI assistant connected to GitHub, Vercel, and Supabase. Built with Next.js, powered by Groq (free, unlimited for personal use).

## Features

- 💬 Chat with your AI about your projects
- 🐙 GitHub: list repos, create repos, manage code
- ▲ Vercel: list projects, check deployments
- 🟢 Supabase: query tables, inspect data
- 🔒 Auth via GitHub OAuth (only you can sign in)
- 🆓 Free AI via Groq (14,400 requests/day)

## Setup

1. Clone the repo
2. Copy `.env.example` to `.env.local` and fill in your keys
3. Install dependencies: `npm install`
4. Run locally: `npm run dev`
5. Open [http://localhost:3000](http://localhost:3000)

## Get your API keys

- **Groq** (free AI): [console.groq.com](https://console.groq.com)
- **GitHub OAuth**: [github.com/settings/developers](https://github.com/settings/developers)
- **Vercel token**: [vercel.com/account/tokens](https://vercel.com/account/tokens)
- **Supabase**: [supabase.com](https://supabase.com) → your project → Settings → API

## Deploy to Vercel

```bash
npx vercel --prod
```

Add all `.env.local` variables in Vercel dashboard under Settings → Environment Variables.

## GitHub OAuth callback URLs

- Local: `http://localhost:3000/api/auth/callback/github`
- Production: `https://yourdomain.com/api/auth/callback/github`
