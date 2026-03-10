# ReelPulse

**AI-powered Instagram outlier reel discovery & content creation engine.**

Find viral outlier reels (10x+ view-to-follower ratio), analyze niche patterns with AI agents, and auto-generate top-of-funnel reels from your footage library — no voiceover needed.

---

## Quick Start

### Prerequisites

- **Node.js** v18+ — [Download here](https://nodejs.org/)
- **npm** (comes with Node.js)
- **Anthropic API key** — [Get one here](https://console.anthropic.com/)

### 1. Create the project

```bash
mkdir reelpulse && cd reelpulse
npm create vite@latest . -- --template react
npm install
```

### 2. Add the app file

Copy `reelpulse-ai.jsx` into your project:

```bash
cp reelpulse-ai.jsx src/ReelPulse.jsx
```

### 3. Update your entry point

Replace the contents of `src/App.jsx` with:

```jsx
import ReelPulse from "./ReelPulse";
export default function App() {
  return <ReelPulse />;
}
```

### 4. Set up the API proxy

The app calls the Anthropic API directly from the browser. Since the API doesn't support browser CORS, you need a lightweight proxy.

**Option A — Vite dev proxy (fastest for local dev)**

Add this to `vite.config.js`:

```js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api/anthropic": {
        target: "https://api.anthropic.com",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/anthropic/, ""),
        headers: {
          "x-api-key": process.env.ANTHROPIC_API_KEY,
          "anthropic-version": "2023-06-01",
        },
      },
    },
  },
});
```

Then update the fetch URL inside `reelpulse-ai.jsx`. Find this line:

```js
const res = await fetch("https://api.anthropic.com/v1/messages", {
```

Replace with:

```js
const res = await fetch("/api/anthropic/v1/messages", {
```

**Option B — Standalone Express proxy**

```bash
npm install express cors
```

Create `proxy.js`:

```js
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

app.post("/v1/messages", async (req, res) => {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(req.body),
  });
  const data = await response.json();
  res.json(data);
});

app.listen(3001, () => console.log("Proxy running on :3001"));
```

Run it:

```bash
ANTHROPIC_API_KEY=sk-ant-... node proxy.js
```

Then update the fetch URL in `reelpulse-ai.jsx` to `http://localhost:3001/v1/messages`.

### 5. Run the app

```bash
ANTHROPIC_API_KEY=sk-ant-your-key-here npm run dev
```

Open `http://localhost:5173` in your browser.

---

## How It Works

### Tab 1: Outlier Discovery

1. Enter a creator's **@username** and **follower count**
2. The app scans their reels and flags any with a **10x+ view-to-follower ratio**
3. Filter by **niche** (Men's Fitness, Weight Loss, Nutrition, Mindset, Lifestyle, Coaching)
4. Hit **AI Niche Analysis** to have the Niche Curator agent break down:
   - Why certain reels went viral in that niche
   - Top viral patterns to replicate
   - Content gaps you can exploit

### Tab 2: AI Reel Builder

A 4-step wizard powered by 4 AI agents:

| Step | What happens |
|------|-------------|
| **1. Choose Niche** | Select your fitness sub-niche to focus the AI |
| **2. Pick Template** | Choose a reel structure (Hook→Proof→CTA, Listicle, Before/After, Myth vs Reality). Optionally run the **Trend Scout** to see what's hot right now |
| **3. AI Build** | Three agents run in sequence — see below |
| **4. Review & Edit** | Tweak text overlays, swap clips, then export |

### The 4 AI Agents

| Agent | Role | What it produces |
|-------|------|-----------------|
| **Trend Scout** 📡 | Scans current viral patterns in your niche | Hot hooks, trending formats, posting cadence |
| **Script Writer** ✍️ | Writes text-overlay scripts (no voiceover) | Hook text, segment overlays (2-8 words each), CTA, viral score |
| **Clip Matcher** 🎬 | Auto-assigns footage from your library | Clip-to-segment mapping, pacing notes, music mood |
| **Niche Curator** 🎯 | Analyzes reels within a specific niche | Niche scores, viral patterns, content gaps |

---

## Project Structure

```
reelpulse/
├── src/
│   ├── ReelPulse.jsx    ← The entire app (single-file React component)
│   └── App.jsx           ← Entry point wrapper
├── proxy.js              ← Optional Express API proxy
├── vite.config.js        ← Vite config with optional proxy
└── package.json
```

---

## Customization

### Adding your own clips

Find the `CLIP_LIBRARY` array near the top of `ReelPulse.jsx`:

```js
const CLIP_LIBRARY = [
  { id: "c1", name: "Gym Wide Angle", dur: 8, tags: ["gym", "b-roll"], color: "#E63956", category: "gym" },
  // Add your clips here...
];
```

Each clip needs:
- `id` — unique string
- `name` — display name
- `dur` — duration in seconds
- `tags` — array of tags for filtering and AI matching
- `color` — hex color for the timeline visualization
- `category` — primary category string

### Adding niches

Find the `NICHES` array and add entries:

```js
{ id: "yoga", label: "Yoga & Mobility", icon: "🧘", tags: ["yoga", "flexibility", "mobility", "recovery", "stretch"] },
```

### Adjusting the outlier threshold

Change the ratio check in the `generateMockReels` function:

```js
isOutlier: ratio >= 10,  // Change 10 to your preferred multiplier
```

### Tuning agent personalities

Each agent's system prompt is in the `AGENTS` object. You can adjust tone, rules, and output format there. The Script Writer agent is pre-configured with your brand voice (130→178→160 transformation, targeting busy mid-20s men).

---

## Connecting Real Instagram Data

The app currently uses mock data for the discovery tab. To connect real data:

### Option 1: Apify Instagram Scraper

```bash
npm install apify-client
```

Replace the `generateMockReels` function with an Apify API call:

```js
import { ApifyClient } from "apify-client";

const client = new ApifyClient({ token: "your-apify-token" });

async function fetchRealReels(username) {
  const run = await client.actor("apify/instagram-reel-scraper").call({
    usernames: [username],
    resultsLimit: 50,
  });
  const { items } = await client.dataset(run.defaultDatasetId).listItems();
  return items.map(transformToReelFormat);
}
```

### Option 2: RapidAPI

Use the Instagram API on RapidAPI to fetch reel data by username.

### Option 3: Instagram Graph API (official)

Requires a Facebook Developer account and an approved app. Best for your own account's analytics.

---

## Future Roadmap

- **Clip upload** — Drag-and-drop video files into the library
- **FFmpeg export** — Server-side clip stitching with text burns via `ffmpeg`
- **Caption & hashtag agent** — AI-generated captions optimized for reach
- **Content calendar** — Weekly posting schedule based on niche trends
- **Analytics feedback loop** — Import your actual reel performance to train the agents
- **Multi-platform** — Extend to TikTok and YouTube Shorts

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| AI agents return nothing | Check that your `ANTHROPIC_API_KEY` is set and the proxy is running |
| CORS errors in console | You need the API proxy — the Anthropic API doesn't allow browser requests directly |
| Blank screen on load | Make sure you ran `npm install` and `npm run dev` |
| Clips not dragging | Drag from the clip library on the right and drop onto a timeline slot on the left |

---

## License

Personal use. Built with React + Vite + Anthropic Claude API.
