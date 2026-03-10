import { useState, useRef, useEffect, useCallback } from "react";

// ─── Design System ───────────────────────────────────────────────────
const T = {
  bg: "#07070C",
  panel: "#0E0E16",
  card: "#13131E",
  cardHover: "#191928",
  edge: "#1C1C30",
  edgeActive: "#E63956",
  pop: "#E63956",
  popDim: "rgba(230,57,86,0.12)",
  popGlow: "rgba(230,57,86,0.35)",
  iris: "#7C5CFC",
  irisDim: "rgba(124,92,252,0.12)",
  mint: "#00CCA3",
  mintDim: "rgba(0,204,163,0.12)",
  amber: "#F5B731",
  amberDim: "rgba(245,183,49,0.12)",
  sky: "#38BDF8",
  skyDim: "rgba(56,189,248,0.12)",
  white: "#EAEAF2",
  mid: "#8888A0",
  dim: "#55556A",
  void: "#2A2A40",
};

const NICHES = [
  { id: "fitness_men", label: "Men's Fitness", icon: "💪", tags: ["gym", "lifting", "muscle", "shred", "bulk", "workout", "gains"] },
  { id: "weight_loss", label: "Weight Loss", icon: "⚖️", tags: ["fat loss", "deficit", "cardio", "transformation", "cutting", "diet"] },
  { id: "nutrition", label: "Nutrition / Meal Prep", icon: "🥗", tags: ["protein", "meal prep", "macros", "budget meals", "recipes", "supplements"] },
  { id: "mindset", label: "Mindset & Discipline", icon: "🧠", tags: ["motivation", "habits", "consistency", "discipline", "self-improvement", "accountability"] },
  { id: "lifestyle", label: "Lifestyle & Travel", icon: "✈️", tags: ["travel", "routine", "day in the life", "balance", "aesthetic", "vlog"] },
  { id: "coaching", label: "Online Coaching", icon: "📱", tags: ["coaching", "clients", "business", "DMs", "lead gen", "testimonials", "social proof"] },
];

const CLIP_LIBRARY = [
  { id: "c1", name: "Gym Wide Angle", dur: 8, tags: ["gym", "b-roll"], color: "#E63956", category: "gym" },
  { id: "c2", name: "Meal Prep Close-up", dur: 6, tags: ["food", "prep"], color: "#7C5CFC", category: "nutrition" },
  { id: "c3", name: "Outdoor Run", dur: 10, tags: ["cardio", "outdoor"], color: "#00CCA3", category: "cardio" },
  { id: "c4", name: "Before Photo Pan", dur: 4, tags: ["transformation"], color: "#F5B731", category: "transformation" },
  { id: "c5", name: "After Photo Reveal", dur: 4, tags: ["transformation", "results"], color: "#FF9F43", category: "transformation" },
  { id: "c6", name: "Supplement Stack", dur: 5, tags: ["food", "supplement"], color: "#38BDF8", category: "nutrition" },
  { id: "c7", name: "Deadlift PR", dur: 6, tags: ["gym", "lift", "PR"], color: "#E63956", category: "gym" },
  { id: "c8", name: "Morning Routine", dur: 12, tags: ["lifestyle", "routine"], color: "#7C5CFC", category: "lifestyle" },
  { id: "c9", name: "Progress Mirror", dur: 3, tags: ["transformation"], color: "#00CCA3", category: "transformation" },
  { id: "c10", name: "Cooking Timelapse", dur: 8, tags: ["food", "timelapse"], color: "#F5B731", category: "nutrition" },
  { id: "c11", name: "Client Testimonial", dur: 5, tags: ["social-proof", "results"], color: "#FF9F43", category: "coaching" },
  { id: "c12", name: "City Walk B-Roll", dur: 7, tags: ["lifestyle", "outdoor"], color: "#38BDF8", category: "lifestyle" },
  { id: "c13", name: "Bench Press Set", dur: 7, tags: ["gym", "lift", "chest"], color: "#E63956", category: "gym" },
  { id: "c14", name: "Grocery Haul", dur: 9, tags: ["food", "budget"], color: "#7C5CFC", category: "nutrition" },
  { id: "c15", name: "Weighted Pull-ups", dur: 5, tags: ["gym", "lift", "back"], color: "#00CCA3", category: "gym" },
  { id: "c16", name: "Sunset Stretch", dur: 6, tags: ["outdoor", "recovery"], color: "#F5B731", category: "lifestyle" },
];

const fmt = (n) => {
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return String(n);
};

// ─── AI Agent: calls Claude via Anthropic API ────────────────────────
async function callAgent(systemPrompt, userPrompt) {
  try {
    const res = await fetch("/api/anthropic/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      }),
    });
    const data = await res.json();
    const text = (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
    return text;
  } catch (e) {
    console.error("Agent error:", e);
    return null;
  }
}

// ─── Agent Definitions ───────────────────────────────────────────────
const AGENTS = {
  nicheCurator: {
    name: "Niche Curator",
    icon: "🎯",
    color: T.iris,
    system: `You are a social media niche analyst for fitness content creators. You analyze reels and determine their viral potential within specific fitness sub-niches. You respond ONLY in valid JSON.

When given reel data and a niche filter, you must:
1. Score each reel's relevance to the niche (0-100)
2. Explain WHY certain reels went viral in that niche
3. Identify content gaps / untapped angles

Respond ONLY with a JSON object, no markdown fences:
{
  "nicheAnalysis": "brief summary of what works in this niche",
  "topPatterns": ["pattern1", "pattern2", "pattern3"],
  "contentGaps": ["gap1", "gap2"],
  "reelScores": [{"title": "reel title", "nicheScore": 85, "reason": "why"}]
}`,
  },
  scriptWriter: {
    name: "Script Writer",
    icon: "✍️",
    color: T.mint,
    system: `You are a top-of-funnel Instagram Reel script writer for a fitness coach. You write TEXT-OVERLAY scripts only — NO voiceover. The creator's brand is direct, conversational, experience-based. He went from 130lbs to 178lbs to 160lbs with visible abs. Target audience: busy men in their mid-20s.

Rules:
- Each segment gets a text overlay (2-8 words max per overlay)
- Text must be punchy, scroll-stopping, and emotionally triggering
- No generic motivational fluff — be specific and real
- Use pattern interrupts, curiosity gaps, and identity-based hooks

Respond ONLY with a JSON object, no markdown fences:
{
  "hookText": "the opening text overlay",
  "segments": [{"label": "segment name", "overlay": "text overlay", "suggestedClipType": "what footage works here"}],
  "ctaText": "the closing CTA overlay",
  "estimatedViralScore": 75,
  "reasoning": "why this script should perform well"
}`,
  },
  clipMatcher: {
    name: "Clip Matcher",
    icon: "🎬",
    color: T.amber,
    system: `You are a video editor AI that matches footage clips to reel segments. Given a script with segments and a clip library, you select the best clip for each segment based on mood, pacing, and visual storytelling.

Rules:
- Match clip tags to segment intent
- Vary clip types — never use the same category twice in a row
- Prioritize visual contrast between segments
- Consider pacing: shorter clips for hooks, longer for proof

Respond ONLY with a JSON object, no markdown fences:
{
  "assignments": [{"segmentIndex": 0, "clipId": "c1", "reason": "why this clip fits"}],
  "pacingNotes": "brief notes on the overall flow",
  "suggestedMusic": "music mood/genre suggestion"
}`,
  },
  trendScout: {
    name: "Trend Scout",
    icon: "📡",
    color: T.sky,
    system: `You are an Instagram Reels trend analyst specializing in fitness content. You identify trending formats, sounds, and hooks that are currently going viral in the fitness niche.

Given a niche and recent performance data, identify:
1. Current trending formats in this niche
2. Hook patterns that are outperforming
3. Optimal posting times and content cadence
4. Emerging sub-trends to jump on

Respond ONLY with a JSON object, no markdown fences:
{
  "trendingFormats": [{"format": "name", "description": "how it works", "viralPotential": "high/medium/low"}],
  "hotHooks": ["hook template 1", "hook template 2", "hook template 3"],
  "timingAdvice": "when to post",
  "emergingTrends": ["trend1", "trend2"],
  "weeklyContentPlan": [{"day": "Monday", "contentType": "type", "angle": "specific angle"}]
}`,
  },
};

// ─── Reusable UI ─────────────────────────────────────────────────────
const Pill = ({ children, color = T.pop, active, onClick, style }) => (
  <button
    onClick={onClick}
    style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      padding: "5px 13px", borderRadius: 20, fontSize: 11, fontWeight: 700,
      letterSpacing: "0.02em", cursor: onClick ? "pointer" : "default",
      border: `1px solid ${active ? color : T.edge}`,
      background: active ? color + "1A" : "transparent",
      color: active ? color : T.dim, fontFamily: "inherit",
      transition: "all 0.2s", ...style,
    }}
  >{children}</button>
);

const GlowBtn = ({ children, onClick, disabled, secondary, small, style }) => (
  <button
    onClick={onClick} disabled={disabled}
    style={{
      padding: small ? "7px 16px" : "10px 24px", borderRadius: 10, border: "none",
      background: disabled ? T.void : secondary ? T.irisDim : `linear-gradient(135deg, ${T.pop}, ${T.iris})`,
      color: disabled ? T.dim : secondary ? T.iris : "#fff",
      fontSize: small ? 12 : 13, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer",
      fontFamily: "inherit", transition: "all 0.25s", opacity: disabled ? 0.5 : 1,
      border: secondary ? `1px solid ${T.iris}33` : "none", ...style,
    }}
  >{children}</button>
);

const SectionLabel = ({ children }) => (
  <div style={{ fontSize: 10, fontWeight: 800, color: T.dim, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>
    {children}
  </div>
);

const AgentBubble = ({ agent, message, thinking }) => (
  <div style={{
    display: "flex", gap: 12, padding: 16, borderRadius: 14,
    background: agent.color + "08", border: `1px solid ${agent.color}22`,
    animation: thinking ? "agentPulse 1.5s ease-in-out infinite" : "none",
  }}>
    <div style={{
      width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
      background: agent.color + "1A", fontSize: 18, flexShrink: 0,
    }}>{agent.icon}</div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: agent.color, marginBottom: 4 }}>{agent.name}</div>
      <div style={{ fontSize: 12, color: T.mid, lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
        {thinking ? "Analyzing..." : message}
      </div>
    </div>
  </div>
);

// ─── Outlier Discovery ──────────────────────────────────────────────
const generateMockReels = (username, fc) => {
  const topics = [
    "Morning routine hack nobody talks about", "This changed my physique in 30 days",
    "Stop doing this at the gym", "What I eat in a day (no BS)", "The truth about protein timing",
    "3 exercises you're doing wrong", "Why you're not losing fat", "Simple meal prep under $50/week",
    "My honest transformation story", "The workout split that actually works",
    "Sleep hack for better gains", "How I stay consistent traveling", "Unpopular fitness opinion",
    "Beginner mistakes I still see daily", "This supplement is overhyped",
    "One tip I'd give my younger self", "Gym etiquette nobody follows",
    "Why cardio isn't killing your gains", "The diet mindset shift", "Real talk: motivation is a myth",
  ];
  const nicheTags = {
    "Morning routine hack nobody talks about": ["mindset", "lifestyle"],
    "This changed my physique in 30 days": ["fitness_men", "weight_loss"],
    "Stop doing this at the gym": ["fitness_men", "coaching"],
    "What I eat in a day (no BS)": ["nutrition"],
    "The truth about protein timing": ["nutrition", "fitness_men"],
    "3 exercises you're doing wrong": ["fitness_men"],
    "Why you're not losing fat": ["weight_loss", "nutrition"],
    "Simple meal prep under $50/week": ["nutrition"],
    "My honest transformation story": ["mindset", "fitness_men", "coaching"],
    "The workout split that actually works": ["fitness_men"],
    "Sleep hack for better gains": ["mindset", "lifestyle"],
    "How I stay consistent traveling": ["lifestyle", "mindset"],
    "Unpopular fitness opinion": ["mindset", "fitness_men"],
    "Beginner mistakes I still see daily": ["fitness_men", "coaching"],
    "This supplement is overhyped": ["nutrition"],
    "One tip I'd give my younger self": ["mindset", "coaching"],
    "Gym etiquette nobody follows": ["fitness_men", "lifestyle"],
    "Why cardio isn't killing your gains": ["fitness_men", "weight_loss"],
    "The diet mindset shift": ["mindset", "nutrition", "weight_loss"],
    "Real talk: motivation is a myth": ["mindset", "coaching"],
  };
  return topics.map((title, i) => {
    const isOutlier = Math.random() < 0.18;
    const views = Math.floor(isOutlier ? fc * (10 + Math.random() * 35) : fc * (0.3 + Math.random() * 1.8));
    const likes = Math.floor(views * (0.02 + Math.random() * 0.08));
    const comments = Math.floor(likes * (0.05 + Math.random() * 0.15));
    const shares = Math.floor(likes * (0.02 + Math.random() * 0.1));
    const saves = Math.floor(likes * (0.1 + Math.random() * 0.3));
    const daysAgo = Math.floor(Math.random() * 90) + 1;
    const ratio = Math.round((views / fc) * 10) / 10;
    return {
      id: `r_${i}`, title, views, likes, comments, shares, saves, daysAgo, ratio,
      isOutlier: ratio >= 10,
      niches: nicheTags[title] || ["fitness_men"],
    };
  });
};

const DiscoverPanel = () => {
  const [username, setUsername] = useState("");
  const [followers, setFollowers] = useState("");
  const [reels, setReels] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [sortBy, setSortBy] = useState("ratio");
  const [showOutliersOnly, setShowOutliersOnly] = useState(false);
  const [nicheFilter, setNicheFilter] = useState(null);
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const doSearch = () => {
    if (!username.trim() || !followers.trim()) return;
    setLoading(true); setSearched(true); setAiAnalysis(null);
    setTimeout(() => {
      setReels(generateMockReels(username.trim(), parseInt(followers.replace(/,/g, "")) || 10000));
      setLoading(false);
    }, 1000);
  };

  const runNicheAnalysis = async () => {
    if (!reels.length || !nicheFilter) return;
    setAiLoading(true);
    const niche = NICHES.find((n) => n.id === nicheFilter);
    const filteredReels = reels.filter((r) => r.niches.includes(nicheFilter));
    const prompt = `Analyze these ${niche.label} reels for @${username} (${followers} followers):\n${JSON.stringify(filteredReels.map((r) => ({ title: r.title, views: r.views, ratio: r.ratio, isOutlier: r.isOutlier })))}`;
    const raw = await callAgent(AGENTS.nicheCurator.system, prompt);
    try {
      const parsed = JSON.parse(raw);
      setAiAnalysis(parsed);
    } catch {
      setAiAnalysis({ nicheAnalysis: raw || "Analysis complete — check the patterns below.", topPatterns: [], contentGaps: [], reelScores: [] });
    }
    setAiLoading(false);
  };

  const displayed = [...reels]
    .filter((r) => (!showOutliersOnly || r.isOutlier) && (!nicheFilter || r.niches.includes(nicheFilter)))
    .sort((a, b) => sortBy === "ratio" ? b.ratio - a.ratio : sortBy === "views" ? b.views - a.views : a.daysAgo - b.daysAgo);

  const outlierCount = reels.filter((r) => r.isOutlier).length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {/* Search */}
      <div style={{ background: T.panel, borderRadius: 16, padding: 22, border: `1px solid ${T.edge}` }}>
        <SectionLabel>Search Creator</SectionLabel>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="@username"
            onKeyDown={(e) => e.key === "Enter" && doSearch()}
            style={{ flex: 2, minWidth: 160, padding: "11px 15px", borderRadius: 10, border: `1px solid ${T.edge}`, background: T.bg, color: T.white, fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
          <input value={followers} onChange={(e) => setFollowers(e.target.value)} placeholder="Follower count"
            onKeyDown={(e) => e.key === "Enter" && doSearch()}
            style={{ flex: 1, minWidth: 120, padding: "11px 15px", borderRadius: 10, border: `1px solid ${T.edge}`, background: T.bg, color: T.white, fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
          <GlowBtn onClick={doSearch} disabled={loading}>{loading ? "Scanning..." : "Find Outliers"}</GlowBtn>
        </div>
      </div>

      {/* Niche Filter Bar */}
      {searched && reels.length > 0 && (
        <div style={{ background: T.panel, borderRadius: 16, padding: "16px 22px", border: `1px solid ${T.edge}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12, flexWrap: "wrap" }}>
            <SectionLabel style={{ margin: 0 }}>Niche Filter</SectionLabel>
            <div style={{ flex: 1 }} />
            {nicheFilter && (
              <GlowBtn small secondary onClick={runNicheAnalysis} disabled={aiLoading}>
                {aiLoading ? "🎯 Analyzing..." : "🎯 AI Niche Analysis"}
              </GlowBtn>
            )}
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <Pill active={!nicheFilter} color={T.white} onClick={() => { setNicheFilter(null); setAiAnalysis(null); }}>All Niches</Pill>
            {NICHES.map((n) => {
              const count = reels.filter((r) => r.niches.includes(n.id)).length;
              return (
                <Pill key={n.id} active={nicheFilter === n.id} color={T.iris} onClick={() => { setNicheFilter(n.id); setAiAnalysis(null); }}>
                  {n.icon} {n.label} <span style={{ opacity: 0.6 }}>({count})</span>
                </Pill>
              );
            })}
          </div>
        </div>
      )}

      {/* AI Analysis Panel */}
      {aiAnalysis && (
        <div style={{ background: T.panel, borderRadius: 16, padding: 22, border: `1px solid ${T.iris}33` }}>
          <AgentBubble agent={AGENTS.nicheCurator} message={aiAnalysis.nicheAnalysis} />
          {aiAnalysis.topPatterns?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.mint, marginBottom: 8 }}>🔥 Top Viral Patterns</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {aiAnalysis.topPatterns.map((p, i) => (
                  <span key={i} style={{ padding: "6px 12px", borderRadius: 8, background: T.mintDim, color: T.mint, fontSize: 11, fontWeight: 600 }}>{p}</span>
                ))}
              </div>
            </div>
          )}
          {aiAnalysis.contentGaps?.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: T.amber, marginBottom: 8 }}>💡 Content Gaps to Exploit</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {aiAnalysis.contentGaps.map((g, i) => (
                  <span key={i} style={{ padding: "6px 12px", borderRadius: 8, background: T.amberDim, color: T.amber, fontSize: 11, fontWeight: 600 }}>{g}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Stats */}
      {searched && reels.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(145px, 1fr))", gap: 10 }}>
          {[
            { l: "Reels Scanned", v: displayed.length, c: "white" },
            { l: "Outliers", v: displayed.filter((r) => r.isOutlier).length, c: "pop" },
            { l: "Avg Ratio", v: displayed.length ? (displayed.reduce((s, r) => s + r.ratio, 0) / displayed.length).toFixed(1) + "x" : "—", c: "iris" },
            { l: "Best Ratio", v: displayed[0] ? displayed[0].ratio + "x" : "—", c: "amber" },
          ].map((s) => (
            <div key={s.l} style={{ background: T.panel, borderRadius: 12, padding: "14px 16px", border: `1px solid ${T.edge}` }}>
              <div style={{ fontSize: 10, color: T.dim, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase" }}>{s.l}</div>
              <div style={{ fontSize: 24, fontWeight: 800, color: T[s.c], marginTop: 2, letterSpacing: "-0.02em" }}>{s.v}</div>
            </div>
          ))}
        </div>
      )}

      {/* Sort / Filter Row */}
      {searched && reels.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: 11, color: T.dim, fontWeight: 700, marginRight: 4 }}>Sort:</span>
          {[{ id: "ratio", l: "Ratio" }, { id: "views", l: "Views" }, { id: "recent", l: "Recent" }].map((s) => (
            <Pill key={s.id} active={sortBy === s.id} color={T.white} onClick={() => setSortBy(s.id)}>{s.l}</Pill>
          ))}
          <div style={{ flex: 1 }} />
          <Pill active={showOutliersOnly} color={T.pop} onClick={() => setShowOutliersOnly(!showOutliersOnly)}>
            {showOutliersOnly ? "✦ Outliers Only" : "Show All"}
          </Pill>
        </div>
      )}

      {/* Reel Cards */}
      {loading && (
        <div style={{ textAlign: "center", padding: 60, color: T.dim }}>
          <div style={{ fontSize: 28, marginBottom: 10, animation: "spin 1s linear infinite" }}>⟳</div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Scanning @{username}...</div>
        </div>
      )}

      {!loading && searched && displayed.length === 0 && (
        <div style={{ textAlign: "center", padding: 50, color: T.dim, fontSize: 13 }}>
          No reels match your filters.
        </div>
      )}

      {!loading && displayed.map((r) => (
        <div key={r.id} style={{
          background: r.isOutlier ? `linear-gradient(135deg, ${T.panel}, ${T.pop}06)` : T.panel,
          borderRadius: 14, padding: 18, border: `1px solid ${r.isOutlier ? T.pop + "33" : T.edge}`,
          display: "flex", gap: 16, alignItems: "flex-start", position: "relative", overflow: "hidden",
        }}>
          {r.isOutlier && <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: `linear-gradient(90deg, ${T.pop}, ${T.iris}, ${T.amber})` }} />}
          <div style={{ width: 64, height: 90, borderRadius: 10, background: `linear-gradient(135deg, ${T.edge}, ${T.card})`, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, position: "relative" }}>
            ▶
            <div style={{ position: "absolute", bottom: 3, left: 3, right: 3, textAlign: "center", fontSize: 9, fontWeight: 700, color: "#fff", background: "rgba(0,0,0,0.6)", borderRadius: 4, padding: "1px 0" }}>{r.daysAgo}d</div>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 5 }}>
              {r.isOutlier && <Pill color={T.pop} active style={{ cursor: "default", padding: "2px 8px" }}>✦ OUTLIER</Pill>}
              <Pill color={r.ratio >= 20 ? T.amber : r.ratio >= 10 ? T.mint : T.iris} active style={{ cursor: "default", padding: "2px 8px" }}>{r.ratio}x</Pill>
              {r.niches.map((n) => {
                const niche = NICHES.find((x) => x.id === n);
                return niche ? <Pill key={n} color={T.dim} active style={{ cursor: "default", padding: "2px 8px", border: "none", background: T.void }}>{niche.icon} {niche.label}</Pill> : null;
              })}
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: T.white, marginBottom: 6, lineHeight: 1.4 }}>{r.title}</div>
            <div style={{ display: "flex", gap: 14, fontSize: 11, color: T.mid, flexWrap: "wrap" }}>
              <span><b style={{ color: T.white }}>{fmt(r.views)}</b> views</span>
              <span><b style={{ color: T.white }}>{fmt(r.likes)}</b> likes</span>
              <span><b style={{ color: T.white }}>{fmt(r.comments)}</b> comments</span>
              <span><b style={{ color: T.white }}>{fmt(r.shares)}</b> shares</span>
              <span><b style={{ color: T.white }}>{fmt(r.saves)}</b> saves</span>
            </div>
          </div>
        </div>
      ))}

      {!searched && !loading && (
        <div style={{ textAlign: "center", padding: "70px 20px", color: T.dim }}>
          <div style={{ fontSize: 44, marginBottom: 14, opacity: 0.4 }}>🔍</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: T.mid, marginBottom: 6 }}>Discover Viral Outliers</div>
          <div style={{ fontSize: 12, maxWidth: 380, margin: "0 auto", lineHeight: 1.6 }}>
            Enter a creator's handle and follower count. We'll find reels with 10x+ view-to-follower ratio, then let AI agents analyze niche patterns.
          </div>
        </div>
      )}
    </div>
  );
};

// ─── AI Reel Builder ─────────────────────────────────────────────────
const TEMPLATES = [
  { id: "hook-proof", name: "Hook → Proof → CTA", dur: 15,
    segments: [
      { label: "Hook (1-3s)", dur: 3, type: "hook" },
      { label: "Proof B-Roll (4-12s)", dur: 8, type: "proof" },
      { label: "CTA Card (13-15s)", dur: 3, type: "cta" },
    ], desc: "Classic TOFU — text overlays carry the story" },
  { id: "listicle", name: "Listicle (3 Tips)", dur: 16,
    segments: [
      { label: "Title Hook", dur: 2, type: "hook" },
      { label: "Tip 1", dur: 4, type: "tip" },
      { label: "Tip 2", dur: 4, type: "tip" },
      { label: "Tip 3", dur: 4, type: "tip" },
      { label: "CTA", dur: 2, type: "cta" },
    ], desc: "Numbered tips on b-roll. High save rate." },
  { id: "before-after", name: "Before / After", dur: 16,
    segments: [
      { label: "Hook", dur: 2, type: "hook" },
      { label: "Before", dur: 5, type: "before" },
      { label: "Transition", dur: 1, type: "transition" },
      { label: "After Reveal", dur: 6, type: "after" },
      { label: "CTA", dur: 2, type: "cta" },
    ], desc: "Transformation reveal — no talking needed." },
  { id: "myth", name: "Myth vs Reality", dur: 16,
    segments: [
      { label: "Myth", dur: 3, type: "myth" },
      { label: "Reality + B-Roll", dur: 7, type: "reality" },
      { label: "Proof", dur: 3, type: "proof" },
      { label: "Engage CTA", dur: 2, type: "cta" },
    ], desc: "Contrarian take that sparks debate." },
];

const BuilderPanel = () => {
  const [step, setStep] = useState("niche"); // niche → template → ai-build → review
  const [selectedNiche, setSelectedNiche] = useState(null);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [topic, setTopic] = useState("");
  const [agentLog, setAgentLog] = useState([]);
  const [building, setBuilding] = useState(false);
  const [reelPlan, setReelPlan] = useState(null);
  const [clipAssignments, setClipAssignments] = useState({});
  const [textOverlays, setTextOverlays] = useState({});
  const [trendData, setTrendData] = useState(null);
  const [trendLoading, setTrendLoading] = useState(false);
  const [dragClip, setDragClip] = useState(null);
  const [filterTag, setFilterTag] = useState(null);

  const template = TEMPLATES.find((t) => t.id === selectedTemplate);
  const niche = NICHES.find((n) => n.id === selectedNiche);
  const allTags = [...new Set(CLIP_LIBRARY.flatMap((c) => c.tags))];
  const filteredClips = filterTag ? CLIP_LIBRARY.filter((c) => c.tags.includes(filterTag)) : CLIP_LIBRARY;

  const addLog = (agent, msg, thinking = false) => {
    setAgentLog((prev) => [...prev, { agent, msg, thinking, ts: Date.now() }]);
  };
  const updateLastLog = (msg) => {
    setAgentLog((prev) => {
      const next = [...prev];
      if (next.length) next[next.length - 1] = { ...next[next.length - 1], msg, thinking: false };
      return next;
    });
  };

  const fetchTrends = async () => {
    if (!niche) return;
    setTrendLoading(true);
    const raw = await callAgent(AGENTS.trendScout.system, `Niche: ${niche.label}. Tags: ${niche.tags.join(", ")}. Analyze current trends for this fitness sub-niche on Instagram Reels.`);
    try { setTrendData(JSON.parse(raw)); } catch { setTrendData(null); }
    setTrendLoading(false);
  };

  const runAIBuild = async () => {
    if (!template || !niche) return;
    setBuilding(true);
    setAgentLog([]);
    setReelPlan(null);

    // Step 1: Trend Scout
    addLog(AGENTS.trendScout, "", true);
    const trendRaw = await callAgent(AGENTS.trendScout.system, `Niche: ${niche.label}. Tags: ${niche.tags.join(", ")}. Topic hint: "${topic || "general"}". Find current viral patterns.`);
    let trends = {};
    try { trends = JSON.parse(trendRaw); } catch {}
    updateLastLog(trends.hotHooks ? `Found ${trends.hotHooks.length} hot hooks and ${trends.trendingFormats?.length || 0} trending formats.` : "Trend analysis complete.");

    // Step 2: Script Writer
    addLog(AGENTS.scriptWriter, "", true);
    const scriptRaw = await callAgent(AGENTS.scriptWriter.system,
      `Template: ${template.name} with segments: ${JSON.stringify(template.segments)}.\nNiche: ${niche.label}.\nTopic: ${topic || "coach's choice"}.\nTrending hooks: ${JSON.stringify(trends.hotHooks || [])}.\nWrite the text-overlay script.`);
    let script = {};
    try { script = JSON.parse(scriptRaw); } catch {}
    updateLastLog(script.hookText ? `Script ready: "${script.hookText}" — Viral score: ${script.estimatedViralScore || "??"}/100` : "Script generated.");

    // Step 3: Clip Matcher
    addLog(AGENTS.clipMatcher, "", true);
    const clipRaw = await callAgent(AGENTS.clipMatcher.system,
      `Script segments: ${JSON.stringify(script.segments || template.segments)}.\nAvailable clips: ${JSON.stringify(CLIP_LIBRARY.map((c) => ({ id: c.id, name: c.name, tags: c.tags, dur: c.dur })))}.\nMatch clips to segments.`);
    let clipPlan = {};
    try { clipPlan = JSON.parse(clipRaw); } catch {}
    updateLastLog(clipPlan.assignments ? `Matched ${clipPlan.assignments.length} clips. Music mood: ${clipPlan.suggestedMusic || "upbeat"}` : "Clip matching complete.");

    // Build final plan
    const overlays = {};
    const assignments = {};
    if (script.segments) {
      script.segments.forEach((seg, i) => { overlays[i] = seg.overlay || ""; });
    }
    if (script.hookText) overlays[0] = script.hookText;
    if (script.ctaText) overlays[template.segments.length - 1] = script.ctaText;
    if (clipPlan.assignments) {
      clipPlan.assignments.forEach((a) => {
        const clip = CLIP_LIBRARY.find((c) => c.id === a.clipId);
        if (clip && a.segmentIndex < template.segments.length) assignments[a.segmentIndex] = clip;
      });
    }

    setTextOverlays(overlays);
    setClipAssignments(assignments);
    setReelPlan({ script, clips: clipPlan, trends });

    addLog({ name: "ReelPulse", icon: "✅", color: T.mint }, "Reel plan ready. Review and tweak below, then export.");
    setBuilding(false);
    setStep("review");
  };

  const handleDrop = (idx) => {
    if (dragClip) { setClipAssignments((p) => ({ ...p, [idx]: dragClip })); setDragClip(null); }
  };

  // ── STEP: Niche Selection ──
  if (step === "niche") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <SectionLabel>Step 1 — Choose Your Niche</SectionLabel>
        <div style={{ fontSize: 13, color: T.mid, marginTop: -12, lineHeight: 1.6 }}>
          AI agents will tailor scripts, hooks, and clip selection to your specific niche. Pick one to start.
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
          {NICHES.map((n) => (
            <button key={n.id} onClick={() => { setSelectedNiche(n.id); setStep("template"); }}
              style={{
                background: T.panel, border: `1px solid ${T.edge}`, borderRadius: 14, padding: 20,
                textAlign: "left", cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = T.iris; e.currentTarget.style.background = T.card; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = T.edge; e.currentTarget.style.background = T.panel; }}
            >
              <div style={{ fontSize: 28, marginBottom: 10 }}>{n.icon}</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: T.white, marginBottom: 6 }}>{n.label}</div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {n.tags.slice(0, 4).map((t) => (
                  <span key={t} style={{ fontSize: 10, padding: "2px 7px", borderRadius: 6, background: T.void, color: T.dim, fontWeight: 600 }}>{t}</span>
                ))}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ── STEP: Template Selection ──
  if (step === "template") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button onClick={() => setStep("niche")} style={{ background: "transparent", border: `1px solid ${T.edge}`, borderRadius: 8, padding: "5px 12px", color: T.dim, fontSize: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}>← Back</button>
          <Pill active color={T.iris} style={{ cursor: "default" }}>{niche?.icon} {niche?.label}</Pill>
        </div>
        <SectionLabel>Step 2 — Pick a Template</SectionLabel>
        <div style={{ fontSize: 13, color: T.mid, marginTop: -12, lineHeight: 1.6 }}>
          Top-of-funnel templates for text-overlay reels. No voiceover — AI writes the overlays.
        </div>

        {/* Trend Scout */}
        <div style={{ background: T.panel, borderRadius: 14, padding: 18, border: `1px solid ${T.edge}` }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: T.sky }}>📡 Trend Scout</div>
            <GlowBtn small secondary onClick={fetchTrends} disabled={trendLoading}>
              {trendLoading ? "Scanning..." : "Get Trends"}
            </GlowBtn>
          </div>
          {trendData && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {trendData.hotHooks?.length > 0 && (
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: T.dim, marginBottom: 6, textTransform: "uppercase" }}>Hot Hooks</div>
                  {trendData.hotHooks.map((h, i) => (
                    <div key={i} onClick={() => setTopic(h)} style={{ padding: "8px 12px", borderRadius: 8, background: T.bg, border: `1px solid ${T.edge}`, marginBottom: 4, fontSize: 12, color: T.mid, cursor: "pointer", transition: "border-color 0.2s" }}
                      onMouseEnter={(e) => e.currentTarget.style.borderColor = T.sky}
                      onMouseLeave={(e) => e.currentTarget.style.borderColor = T.edge}>
                      <span style={{ color: T.sky, fontWeight: 700, marginRight: 6 }}>→</span> {h}
                    </div>
                  ))}
                  <div style={{ fontSize: 10, color: T.dim, marginTop: 4 }}>Click a hook to use it as your topic</div>
                </div>
              )}
              {trendData.trendingFormats?.length > 0 && (
                <div>
                  <div style={{ fontSize: 10, fontWeight: 700, color: T.dim, marginBottom: 6, textTransform: "uppercase" }}>Trending Formats</div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {trendData.trendingFormats.map((f, i) => (
                      <span key={i} style={{ padding: "5px 10px", borderRadius: 8, background: T.skyDim, color: T.sky, fontSize: 10, fontWeight: 700 }}>
                        {f.format} — {f.viralPotential}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Topic Input */}
        <div style={{ background: T.panel, borderRadius: 14, padding: 18, border: `1px solid ${T.edge}` }}>
          <SectionLabel>Topic / Angle (optional)</SectionLabel>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. 'Why you're not losing weight' or leave blank for AI to decide"
            style={{ width: "100%", padding: "11px 15px", borderRadius: 10, border: `1px solid ${T.edge}`, background: T.bg, color: T.white, fontSize: 13, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
        </div>

        {/* Template Cards */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 12 }}>
          {TEMPLATES.map((t) => (
            <button key={t.id} onClick={() => { setSelectedTemplate(t.id); runAIBuild(); setStep("building"); }}
              style={{
                background: T.panel, border: `1px solid ${T.edge}`, borderRadius: 14, padding: 20,
                textAlign: "left", cursor: "pointer", fontFamily: "inherit", transition: "all 0.2s",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = T.pop; e.currentTarget.style.background = T.card; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = T.edge; e.currentTarget.style.background = T.panel; }}
            >
              <div style={{ fontSize: 14, fontWeight: 800, color: T.white, marginBottom: 6 }}>{t.name}</div>
              <div style={{ fontSize: 12, color: T.mid, lineHeight: 1.5, marginBottom: 12 }}>{t.desc}</div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {t.segments.map((s, i) => (
                  <span key={i} style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 6, background: T.popDim, color: T.pop }}>{s.dur}s</span>
                ))}
                <span style={{ fontSize: 10, color: T.dim, alignSelf: "center", marginLeft: 4 }}>= {t.dur}s</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // ── STEP: AI Building ──
  if (step === "building") {
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Pill active color={T.iris} style={{ cursor: "default" }}>{niche?.icon} {niche?.label}</Pill>
          <Pill active color={T.pop} style={{ cursor: "default" }}>{template?.name}</Pill>
          {topic && <Pill active color={T.amber} style={{ cursor: "default" }}>"{topic.slice(0, 30)}{topic.length > 30 ? "..." : ""}"</Pill>}
        </div>
        <SectionLabel>AI Agents Working...</SectionLabel>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {agentLog.map((log, i) => (
            <AgentBubble key={i} agent={log.agent} message={log.msg} thinking={log.thinking} />
          ))}
        </div>
        {building && (
          <div style={{ textAlign: "center", padding: 20 }}>
            <div style={{ fontSize: 24, animation: "spin 1s linear infinite" }}>⟳</div>
          </div>
        )}
      </div>
    );
  }

  // ── STEP: Review & Edit ──
  if (step === "review" && template) {
    const totalDur = template.segments.reduce((s, x) => s + x.dur, 0);
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => setStep("template")} style={{ background: "transparent", border: `1px solid ${T.edge}`, borderRadius: 8, padding: "5px 12px", color: T.dim, fontSize: 12, cursor: "pointer", fontFamily: "inherit", fontWeight: 600 }}>← Back</button>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: T.white }}>{template.name}</div>
              <div style={{ fontSize: 11, color: T.dim }}>{niche?.icon} {niche?.label} · {totalDur}s · AI-generated</div>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <GlowBtn small secondary onClick={() => { setStep("building"); runAIBuild(); }}>🔄 Regenerate</GlowBtn>
            <GlowBtn small onClick={() => alert("Export config:\n\n" + JSON.stringify({ template: template.id, niche: niche?.id, overlays: textOverlays, clips: Object.fromEntries(Object.entries(clipAssignments).map(([k, v]) => [k, v.name])) }, null, 2))}>
              Export Config
            </GlowBtn>
          </div>
        </div>

        {/* Agent Summary */}
        {agentLog.length > 0 && (
          <details style={{ background: T.panel, borderRadius: 14, padding: "12px 18px", border: `1px solid ${T.edge}` }}>
            <summary style={{ fontSize: 12, fontWeight: 700, color: T.mid, cursor: "pointer" }}>View Agent Log ({agentLog.length} steps)</summary>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
              {agentLog.map((log, i) => <AgentBubble key={i} agent={log.agent} message={log.msg} />)}
            </div>
          </details>
        )}

        {/* Viral Score */}
        {reelPlan?.script?.estimatedViralScore && (
          <div style={{ background: T.panel, borderRadius: 14, padding: 18, border: `1px solid ${T.edge}`, display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{
              width: 56, height: 56, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
              background: `conic-gradient(${T.mint} ${reelPlan.script.estimatedViralScore}%, ${T.void} 0)`,
              position: "relative",
            }}>
              <div style={{ width: 44, height: 44, borderRadius: "50%", background: T.panel, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, fontWeight: 800, color: T.mint }}>
                {reelPlan.script.estimatedViralScore}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700, color: T.white }}>AI Viral Score</div>
              <div style={{ fontSize: 11, color: T.mid, lineHeight: 1.5, maxWidth: 500 }}>{reelPlan.script.reasoning}</div>
            </div>
          </div>
        )}

        {/* Timeline + Clips */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 14 }}>
          {/* Timeline */}
          <div style={{ background: T.panel, borderRadius: 14, padding: 18, border: `1px solid ${T.edge}` }}>
            <SectionLabel>Timeline — Edit overlays & swap clips</SectionLabel>
            {/* Progress bar */}
            <div style={{ display: "flex", gap: 2, marginBottom: 18, borderRadius: 6, overflow: "hidden" }}>
              {template.segments.map((seg, i) => {
                const clip = clipAssignments[i];
                return <div key={i} style={{ width: `${(seg.dur / totalDur) * 100}%`, height: 6, background: clip ? clip.color : T.void, transition: "background 0.3s" }} title={seg.label} />;
              })}
            </div>
            {template.segments.map((seg, i) => {
              const clip = clipAssignments[i];
              return (
                <div key={i} onDragOver={(e) => e.preventDefault()} onDrop={() => handleDrop(i)}
                  style={{
                    background: T.bg, border: `1.5px ${clip ? "solid" : "dashed"} ${clip ? clip.color + "66" : T.edge}`,
                    borderRadius: 12, padding: 14, marginBottom: 10, transition: "all 0.2s",
                  }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ width: 20, height: 20, borderRadius: 5, background: clip ? clip.color : T.void, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800, color: clip ? "#fff" : T.dim }}>{i + 1}</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: T.white }}>{seg.label}</span>
                    </div>
                    <span style={{ fontSize: 10, color: T.dim, fontWeight: 600 }}>{seg.dur}s</span>
                  </div>
                  {clip && (
                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                      <div style={{ width: 32, height: 22, borderRadius: 4, background: clip.color, opacity: 0.5 }} />
                      <span style={{ fontSize: 11, color: T.mid, fontWeight: 600 }}>{clip.name}</span>
                      <button onClick={() => { const next = { ...clipAssignments }; delete next[i]; setClipAssignments(next); }}
                        style={{ marginLeft: "auto", background: "transparent", border: "none", color: T.dim, cursor: "pointer", fontSize: 14, fontFamily: "inherit" }}>×</button>
                    </div>
                  )}
                  {!clip && <div style={{ fontSize: 11, color: T.dim, fontStyle: "italic", marginBottom: 8 }}>Drag a clip here</div>}
                  <input value={textOverlays[i] || ""} onChange={(e) => setTextOverlays((p) => ({ ...p, [i]: e.target.value }))}
                    placeholder="Text overlay..."
                    style={{ width: "100%", padding: "7px 11px", borderRadius: 7, border: `1px solid ${T.edge}`, background: T.card, color: T.white, fontSize: 12, fontFamily: "inherit", outline: "none", boxSizing: "border-box" }} />
                </div>
              );
            })}
          </div>

          {/* Clip Library */}
          <div style={{ background: T.panel, borderRadius: 14, padding: 16, border: `1px solid ${T.edge}`, maxHeight: 550, overflowY: "auto" }}>
            <SectionLabel>Clip Library</SectionLabel>
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 12 }}>
              <Pill active={!filterTag} color={T.white} onClick={() => setFilterTag(null)} style={{ padding: "2px 9px" }}>All</Pill>
              {allTags.map((tag) => (
                <Pill key={tag} active={filterTag === tag} color={T.iris} onClick={() => setFilterTag(tag === filterTag ? null : tag)} style={{ padding: "2px 9px", textTransform: "capitalize" }}>{tag}</Pill>
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {filteredClips.map((clip) => (
                <div key={clip.id} draggable onDragStart={() => setDragClip(clip)}
                  style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8, border: `1px solid ${T.edge}`, background: T.bg, cursor: "grab", transition: "border-color 0.2s" }}
                  onMouseEnter={(e) => e.currentTarget.style.borderColor = clip.color}
                  onMouseLeave={(e) => e.currentTarget.style.borderColor = T.edge}>
                  <div style={{ width: 28, height: 20, borderRadius: 4, background: clip.color, opacity: 0.6, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: T.white, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{clip.name}</div>
                    <div style={{ fontSize: 9, color: T.dim }}>{clip.dur}s</div>
                  </div>
                  <div style={{ fontSize: 12, color: T.dim }}>⠿</div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 12, padding: 12, borderRadius: 8, border: `1px dashed ${T.edge}`, textAlign: "center", color: T.dim, fontSize: 11, cursor: "pointer" }}>+ Upload Clips</div>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

// ─── Main App ────────────────────────────────────────────────────────
export default function ReelPulseApp() {
  const [tab, setTab] = useState("discover");

  return (
    <div style={{ minHeight: "100vh", background: T.bg, color: T.white, fontFamily: "'Outfit', 'DM Sans', sans-serif", padding: "22px 18px" }}>
      <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        @keyframes agentPulse { 0%,100% { opacity: 1 } 50% { opacity: 0.7 } }
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: ${T.bg}; }
        ::-webkit-scrollbar-thumb { background: ${T.void}; border-radius: 3px; }
      `}</style>
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ marginBottom: 22 }}>
          <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.04em", background: `linear-gradient(135deg, ${T.pop}, ${T.iris})`, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            ReelPulse
          </div>
          <div style={{ fontSize: 12, color: T.dim, marginTop: 2 }}>AI-powered outlier discovery & reel creation engine</div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 0, background: T.panel, borderRadius: 12, padding: 3, border: `1px solid ${T.edge}`, marginBottom: 22 }}>
          {[
            { id: "discover", label: "Outlier Discovery", icon: "🔍" },
            { id: "create", label: "AI Reel Builder", icon: "🤖" },
          ].map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{
                flex: 1, padding: "11px 18px", border: "none", borderRadius: 10,
                background: tab === t.id ? `linear-gradient(135deg, ${T.pop}, ${T.iris})` : "transparent",
                color: tab === t.id ? "#fff" : T.dim,
                fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", transition: "all 0.3s",
              }}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {tab === "discover" ? <DiscoverPanel /> : <BuilderPanel />}
      </div>
    </div>
  );
}
