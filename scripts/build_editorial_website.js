/**
 * Flagship Generator: Raoprime Consumer Platform Homepage (public/index.html)
 * Design System: Official YouTube Dark (#0F0F0F / #212121 / #272727 / #F1F1F1 / #3EA6FF / #FF0033)
 *                + YouTube Music Blurred Artwork Ambient Mode + Roboto & Outfit Typography
 * Zero CSS dot-grid noise, zero nested grey bordered box clutter.
 */
const fs = require('fs');
const path = require('path');

const OUT_PATH = path.join(__dirname, '..', 'public', 'index.html');

const YT_ICON_SVG = `<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`;

const VERIFIED_SVG = `<svg class="w-4 h-4 text-[#AAAAAA] shrink-0 inline-block" viewBox="0 0 24 24" fill="currentColor" aria-label="Verified"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-1.9 14.7L6 12.6l1.5-1.5 2.6 2.6 6.4-6.4 1.5 1.5-7.9 7.9z"/></svg>`;

const htmlContent = `<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <meta name="theme-color" content="#0F0F0F">
  <title>Raoprime — Open Music Collective</title>
  <meta name="description" content="Raoprime is an open non-profit music house. Free studio mixing, 4-stem releases, 100% artist ownership, and @raoprime YouTube.">
  <link rel="icon" type="image/jpeg" href="/assets/rp-logo.jpg">
  <link rel="apple-touch-icon" href="/assets/rp-logo.jpg">
  <link rel="manifest" href="/manifest.json">

  <!-- Flagship Google-Scale Typography: Plus Jakarta Sans (Display 400/500/600) + Inter (UI) -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">

  <link rel="stylesheet" href="/assets/app.css">
  <script src="https://unpkg.com/lucide@latest"></script>

  <style id="ytStudioMotion">
    /* Smooth YouTube-grade dark scrolling, tactile cards & Shorts rails */
    html { scroll-behavior: smooth; scrollbar-color: #3a3a40 #0f0f0f; }
    ::-webkit-scrollbar { width: 8px; height: 8px; }
    ::-webkit-scrollbar-track { background: #0f0f0f; }
    ::-webkit-scrollbar-thumb { background: #303036; border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: #4a4a52; }

    #ytScrollProgress {
      position: fixed; top: 0; left: 0; height: 2px; width: 0%;
      z-index: 80; pointer-events: none;
      background: linear-gradient(90deg, #ff0033 0%, #ff6b35 60%, #ffd54f 100%);
      transition: width 80ms linear;
    }

    @keyframes ytCardRise {
      from { opacity: 0; transform: translateY(14px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .yt-popular-row, .yt-latest-row, .yt-short-card {
      animation: ytCardRise 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
      animation-delay: calc(var(--yt-idx, 0) * 45ms);
    }
    .yt-shorts-rail {
      display: flex; gap: 14px; overflow-x: auto; padding: 6px 2px 14px;
      scroll-snap-type: x mandatory; scroll-behavior: smooth;
      scrollbar-width: none; -ms-overflow-style: none;
    }
    .yt-shorts-rail::-webkit-scrollbar { display: none; }
    .yt-short-card {
      scroll-snap-align: start; flex: 0 0 168px;
      transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), border-color 220ms ease, box-shadow 240ms ease;
    }
    @media (min-width: 640px) { .yt-short-card { flex: 0 0 194px; } }
    .yt-short-card:hover { transform: translateY(-4px); }
    .yt-short-card-top {
      box-shadow: 0 12px 32px -12px rgba(255, 0, 51, 0.28);
    }

    section[data-yt-reveal] {
      opacity: 0; transform: translateY(18px);
      transition: opacity 520ms cubic-bezier(0.22, 1, 0.36, 1), transform 520ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    section[data-yt-reveal].yt-revealed {
      opacity: 1; transform: translateY(0);
    }
    @media (prefers-reduced-motion: reduce) {
      html { scroll-behavior: auto; }
      section[data-yt-reveal] { opacity: 1; transform: none; transition: none; }
      .yt-popular-row, .yt-latest-row, .yt-short-card { animation: none; }
    }
  </style>

  <style>
    :root {
      --yt-bg-base: #0F0F0F;
      --yt-bg-surface: #181818;
      --yt-bg-elevated: #212121;
      --yt-bg-chip: #272727;
      --yt-border: #272727;
      --yt-text-primary: #F1F1F1;
      --yt-text-secondary: #AAAAAA;
      --yt-red: #FF0033;
      --yt-blue: #3EA6FF;
      --m3-surface-low: #1E1F20;
      --m3-surface-high: #282A2C;
    }

    * { box-sizing: border-box; }

    html, body {
      margin: 0;
      padding: 0;
      background-color: var(--yt-bg-base);
      color: var(--yt-text-primary);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      overflow-x: hidden;
    }

    .font-display {
      font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
      font-weight: 500;
      letter-spacing: -0.02em;
    }

    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

    /* Tactile Studio Surface Elevation & Specular Rim Lighting */
    .yt-surface-card {
      background: linear-gradient(180deg, #212225 0%, #191A1C 100%);
      border: 1px solid rgba(255, 255, 255, 0.06);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 18px 40px -16px rgba(0, 0, 0, 0.65);
    }

    .yt-recessed-well {
      background: #111214;
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.52);
    }

    /* YouTube Ambient Artwork Scrim */
    .yt-ambient-backdrop {
      filter: blur(85px) saturate(135%);
      transform: scale(1.16);
      transition: opacity 500ms ease;
    }

    .press-btn {
      transition: transform 100ms ease-out, background-color 150ms ease, opacity 150ms ease;
    }
    .press-btn:active { transform: scale(0.96); }

    #floatingDynamicIsland {
      transition: transform 280ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease;
    }

    /* Premium YouTube Section Animations & Tactile Spotlight Surfaces */
    @keyframes ytRowReveal {
      0% { opacity: 0; transform: translateY(20px) scale(0.985); }
      100% { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes ytSpotlightShimmer {
      0% { transform: translateX(-120%) skewX(-18deg); opacity: 0; }
      25% { opacity: 0.45; }
      55% { transform: translateX(220%) skewX(-18deg); opacity: 0; }
      100% { transform: translateX(220%) skewX(-18deg); opacity: 0; }
    }

    @keyframes ytViewsBeacon {
      0%, 100% { box-shadow: 0 0 0 0 rgba(255, 70, 50, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.14); }
      50% { box-shadow: 0 0 22px 2px rgba(255, 70, 50, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.24); }
    }

    .yt-popular-row {
      position: relative;
      overflow: hidden;
      background: linear-gradient(135deg, rgba(31, 31, 37, 0.92) 0%, rgba(18, 18, 22, 0.96) 65%, rgba(28, 19, 23, 0.94) 100%);
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 14px 36px -18px rgba(0, 0, 0, 0.85);
      transition: transform 260ms cubic-bezier(0.22, 1, 0.36, 1), border-color 240ms ease, box-shadow 260ms ease, background-color 240ms ease;
      animation: ytRowReveal 540ms cubic-bezier(0.22, 1, 0.36, 1) both;
      animation-delay: calc(var(--yt-idx, 0) * 65ms);
    }

    .yt-popular-row::after {
      content: "";
      position: absolute;
      inset: 0;
      width: 45%;
      pointer-events: none;
      background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.045), transparent);
      transform: translateX(-120%) skewX(-18deg);
    }

    .yt-popular-row:hover {
      transform: translateY(-2px);
      border-color: rgba(255, 92, 64, 0.38);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 22px 46px -18px rgba(255, 45, 70, 0.22), 0 12px 28px -14px rgba(0, 0, 0, 0.9);
    }

    .yt-popular-row:hover::after {
      animation: ytSpotlightShimmer 1.3s ease-out forwards;
    }

    .yt-popular-row-top::before {
      content: "";
      position: absolute;
      left: 0;
      top: 12%;
      bottom: 12%;
      width: 3px;
      border-radius: 0 3px 3px 0;
      background: linear-gradient(180deg, #FF0033, #FF8A3D);
    }

    .yt-views-spotlight {
      background: linear-gradient(135deg, rgba(255, 0, 51, 0.16) 0%, rgba(255, 118, 45, 0.12) 100%);
      border: 1px solid rgba(255, 96, 64, 0.38);
      animation: ytViewsBeacon 3.4s ease-in-out infinite;
    }

    .yt-latest-row {
      transition: background-color 180ms ease, transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
      animation: ytRowReveal 460ms cubic-bezier(0.22, 1, 0.36, 1) both;
      animation-delay: calc(var(--yt-idx, 0) * 45ms);
    }

    .yt-latest-row:hover {
      background-color: rgba(255, 255, 255, 0.035);
      transform: translateX(3px);
    }

    @media (prefers-reduced-motion: reduce) {
      #floatingDynamicIsland { transition: opacity 150ms ease !important; transform: none !important; }
      .yt-popular-row, .yt-latest-row, .yt-views-spotlight { animation: none !important; transition: none !important; transform: none !important; }
    }
  </style>
</head>
<body class="min-h-screen flex flex-col pb-20 md:pb-0 bg-[#0F0F0F] text-[#F1F1F1] selection:bg-[#3EA6FF] selection:text-[#0F0F0F]">

  <!-- ======================================================== -->
  <!-- 1. CLEAN GOOGLE / YOUTUBE NAVIGATION BAR (ZERO PILL SPAM)-->
  <!-- ======================================================== -->
  <header class="sticky top-0 z-50 w-full bg-[#0F0F0F]/88 backdrop-blur-xl border-b border-white/[0.05]">
    <nav class="max-w-[1340px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4">
      
      <a href="#hero" class="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
        <img src="/assets/rp-logo.jpg" alt="Raoprime" class="w-8 h-8 rounded-full object-cover shrink-0">
        <span class="font-display text-[17px] font-semibold text-[#F1F1F1]">Raoprime</span>
        ${VERIFIED_SVG}
      </a>

      <!-- Clean Borderless Text Links (Zero Pill Boxes) -->
      <div class="hidden md:flex items-center gap-7">
        <a href="#music" class="text-[13px] font-medium text-[#AAAAAA] hover:text-[#F1F1F1] transition-colors whitespace-nowrap">YouTube Music</a>
        <a href="#mixer" class="text-[13px] font-medium text-[#AAAAAA] hover:text-[#F1F1F1] transition-colors whitespace-nowrap">Mix Lab</a>
        <a href="#manifesto" class="text-[13px] font-medium text-[#AAAAAA] hover:text-[#F1F1F1] transition-colors whitespace-nowrap">Charter</a>
        <a href="#youtube" class="text-[13px] font-medium text-[#AAAAAA] hover:text-[#F1F1F1] transition-colors whitespace-nowrap">Videos &amp; Shorts</a>
        <a href="#demodrop" class="text-[13px] font-medium text-[#AAAAAA] hover:text-[#F1F1F1] transition-colors whitespace-nowrap">Submit Demo</a>
      </div>

      <!-- Actions: Subtle Chat link + Primary Pill + Profile -->
      <div class="flex items-center gap-2.5 shrink-0">
        <a href="/chat" class="hidden sm:inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-medium text-[#E3E3E3] hover:text-white hover:bg-white/[0.06] transition-colors whitespace-nowrap">
          <span class="w-1.5 h-1.5 rounded-full bg-[#2BA640]"></span>
          <span>Chat</span>
        </a>
        <a href="#demodrop" class="press-btn inline-flex items-center px-4 py-1.5 sm:py-2 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-xs font-medium whitespace-nowrap">
          Drop Demo
        </a>
        <button type="button" id="navUserProfileBtn" onclick="openHomeProfileModal()" class="press-btn inline-flex items-center gap-2 pl-1 pr-2.5 sm:pr-3 py-1 rounded-full bg-[#212225] hover:bg-[#2E3035] border border-white/[0.08] text-xs font-medium text-[#F1F1F1] whitespace-nowrap cursor-pointer shrink-0" title="Sign in or edit artist profile" aria-label="User Profile">
          <img id="homeNavAvatarImg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="Avatar" class="w-6 h-6 rounded-full object-cover hidden">
          <span id="homeNavAvatarInitial" class="w-6 h-6 rounded-full bg-[#18181E] border border-white/20 text-[#F4F4F6] text-[11px] font-semibold flex items-center justify-center">G</span>
          <span id="homeNavUserName" class="hidden sm:inline max-w-[110px] truncate">Sign in</span>
        </button>
      </div>

    </nav>
  </header>

  <!-- ======================================================== -->
  <!-- 2. CINEMA HERO SPOTLIGHT (ZERO PLAYER DUPLICATION)       -->
  <!-- ======================================================== -->
  <section id="hero" class="relative overflow-hidden pt-12 sm:pt-16 pb-20 sm:pb-28 px-4 sm:px-6 scroll-mt-16">
    <!-- Cohesive Obsidian Ambient Scrim -->
    <div class="pointer-events-none absolute inset-0 overflow-hidden z-0">
      <img id="heroAmbientImg" src="/assets/studio-hero.jpg" alt="" aria-hidden="true" class="yt-ambient-backdrop w-full h-full object-cover opacity-35">
      <div class="absolute inset-0 bg-gradient-to-b from-[#0F0F0F]/45 via-[#0F0F0F]/75 to-[#0F0F0F]"></div>
      <div class="absolute inset-0 bg-gradient-to-r from-[#0F0F0F] via-[#0F0F0F]/55 to-transparent"></div>
    </div>

    <div class="max-w-[1340px] mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
      
      <!-- Left 6 Columns: Poised Editorial Type & Single Focal Actions -->
      <div class="lg:col-span-6 space-y-6 text-left">
        <div class="text-xs font-medium tracking-wider uppercase text-[#8E918F]">
          Independent Non-Profit Music House
        </div>

        <h1 class="font-display text-4xl sm:text-5xl lg:text-[62px] font-medium leading-[1.07] text-[#F1F1F1]">
          Music made with heart. Kept free for everyone.
        </h1>

        <p class="text-sm sm:text-base text-[#AAAAAA] max-w-lg leading-relaxed font-normal">
          Free mixing, lossless 4-stem masters, and direct producer collaboration — while independent artists retain 100% of their rights.
        </p>

        <!-- Clean Primary + Secondary Actions -->
        <div class="flex flex-wrap items-center gap-3 pt-1">
          <a href="#ytMusicShowcaseSection" id="heroYtmCta" class="press-btn px-6 py-2.5 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-sm font-semibold inline-flex items-center gap-2 shadow-[0_8px_24px_rgba(255,255,255,0.10)]">
            <span class="text-[#FF0033]">${YT_ICON_SVG}</span>
            <span>Stream YouTube Music</span>
          </a>

          <button type="button" id="heroPlayBtn" onclick="toggleMainPlayer()" class="press-btn px-5 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[#F1F1F1] text-sm font-medium inline-flex items-center gap-2 cursor-pointer whitespace-nowrap">
            <i id="heroPlayIcon" data-lucide="play" class="w-4 h-4 fill-current"></i>
            <i id="heroPauseIcon" data-lucide="pause" class="w-4 h-4 fill-current hidden"></i>
            <span id="heroPlayText">4-Stem Preview</span>
          </button>

          <a href="https://www.youtube.com/@raoprime" target="_blank" rel="noopener noreferrer" class="press-btn px-4 py-2.5 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.06] text-[#D4D4D8] text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap">
            <span>@raoprime</span>
            <i data-lucide="external-link" class="w-3.5 h-3.5 text-[#8E918F]"></i>
          </a>
        </div>

        <!-- Clean Typographic Facts Row -->
        <div class="flex flex-wrap items-center gap-10 sm:gap-14 pt-6 border-t border-white/[0.08]">
          <div>
            <div class="font-display text-2xl sm:text-[28px] font-medium text-[#F1F1F1] tabular-nums">100%</div>
            <div class="text-xs text-[#8E918F] mt-0.5">Artist master rights</div>
          </div>
          <div>
            <div class="font-display text-2xl sm:text-[28px] font-medium text-[#F1F1F1] tabular-nums">₹0</div>
            <div class="text-xs text-[#8E918F] mt-0.5">Studio &amp; mix fee</div>
          </div>
          <div>
            <div id="heroYtMetricVal" class="font-display text-2xl sm:text-[28px] font-medium text-[#F1F1F1] tabular-nums">5.97K+</div>
            <div id="heroYtMetricSub" class="text-xs text-[#8E918F] mt-0.5">633+ YouTube videos</div>
          </div>
        </div>
      </div>

      <!-- Right 6 Columns: Uncluttered Architectural Mastering Room Photography -->
      <div class="lg:col-span-6">
        <div class="relative aspect-video w-full rounded-2xl overflow-hidden bg-black ring-1 ring-white/[0.09] shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9)]">
          <img id="heroFeatureCover" src="/assets/studio-hero.jpg" alt="Raoprime Obsidian Mastering Suite" class="w-full h-full object-cover">
          <div class="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent"></div>

          <div class="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
            <span class="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/[0.08] text-[11px] font-medium text-[#E3E3E3]">
              Studio A · Mastering Suite
            </span>
            <span id="heroSessionStatusPill" class="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/[0.08] text-[11px] font-medium text-[#CCCCCC]">
              Ready
            </span>
          </div>

          <button type="button" onclick="toggleMainPlayer()" class="press-btn absolute bottom-4 right-4 w-11 h-11 rounded-full bg-[#F1F1F1]/95 hover:bg-white text-[#0F0F0F] flex items-center justify-center shadow-2xl cursor-pointer" aria-label="Toggle studio preview">
            <i id="heroDockPlayIcon" data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i>
            <i id="heroDockPauseIcon" data-lucide="pause" class="w-4 h-4 fill-current hidden"></i>
          </button>
        </div>
      </div>

    </div>
  </section>

  <!-- Sticky Quick-Jump Category Rail -->
  <div id="stickyJumpRail" class="sticky top-14 sm:top-16 z-30 w-full bg-[#0F0F0F]/85 backdrop-blur-xl border-y border-white/[0.05]">
    <div class="max-w-[1340px] mx-auto px-4 sm:px-6 h-11 flex items-center gap-2 overflow-x-auto no-scrollbar">
      <a href="#ytMusicShowcaseSection" data-jump-target="ytMusicShowcaseSection" class="jump-chip px-3 py-1 rounded-full text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] whitespace-nowrap transition-colors">YouTube Music</a>
      <a href="#youtube" data-jump-target="youtube" class="jump-chip px-3 py-1 rounded-full text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white whitespace-nowrap transition-colors">Studio Videos</a>
      <a href="#ytShortsSection" data-jump-target="ytShortsSection" class="jump-chip px-3 py-1 rounded-full text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white whitespace-nowrap transition-colors">Shorts</a>
      <a href="#mixer" data-jump-target="mixer" class="jump-chip px-3 py-1 rounded-full text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white whitespace-nowrap transition-colors">Studio Mixes</a>
      <a href="#demodrop" data-jump-target="demodrop" class="jump-chip px-3 py-1 rounded-full text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white whitespace-nowrap transition-colors">Submit Demo</a>
    </div>
  </div>

  <!-- ======================================================== -->
  <!-- 3. STUDIO STREAMS (YOUTUBE MUSIC ON TOP · DEMO STEMS BELOW) -->
  <!-- ======================================================== -->
  <section id="music" class="py-16 sm:py-24 px-4 sm:px-6 border-t border-white/[0.04] scroll-mt-16">
    <div id="soundtrack" class="sr-only"></div>

    <div class="max-w-[1340px] mx-auto space-y-10">

      <!-- TOP PART: OFFICIAL @RAOPRIME YOUTUBE MUSIC CATALOG -->
      <div id="ytMusicShowcaseSection" class="space-y-6">
        <div class="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div class="space-y-1.5">
            <div class="inline-flex items-center gap-2 text-xs font-medium text-[#FF8A80]">
              <span class="w-5 h-5 rounded-full bg-[#FF0033] text-white inline-flex items-center justify-center shrink-0">
                <svg class="w-3 h-3 fill-current ml-0.5" viewBox="0 0 24 24" aria-hidden="true"><polygon points="8 5 19 12 8 19 8 5"/></svg>
              </span>
              <span>Official YouTube Music · @raoprime</span>
            </div>
            <h2 class="font-display text-2xl sm:text-3xl font-medium text-[#F1F1F1]">
              Studio Streams · YouTube Music
            </h2>
            <p class="text-sm text-[#AAAAAA] max-w-2xl">
              Every official release streaming on YouTube Music — tap any song or album to listen right here, or jump straight to YouTube Music.
            </p>
          </div>

          <div class="flex flex-wrap items-center gap-2.5">
            <div class="yt-recessed-well rounded-full px-3.5 py-1.5 flex items-center gap-2 w-full sm:w-56">
              <i data-lucide="search" class="w-3.5 h-3.5 text-[#8E918F] shrink-0"></i>
              <input id="ytMusicSearchInput" type="search" oninput="filterYoutubeMusicCatalog(this.value)" placeholder="Search songs..." class="w-full bg-transparent text-xs text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
            </div>
            <button type="button" onclick="loadLiveYoutubeFeed(true)" id="ytmWebSyncBtn" class="press-btn px-3.5 py-2 rounded-full bg-[#272727] hover:bg-[#3A3A3A] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
              <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
              <span>Sync Music</span>
            </button>
            <a href="https://music.youtube.com/channel/UCvPDJnGcviiuxluDW1zdBFg" target="_blank" rel="noopener noreferrer" class="press-btn px-4 py-2 rounded-full bg-[#FF0033] hover:bg-[#E0002D] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
              <span>YouTube Music</span>
              <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
            </a>
          </div>
        </div>

        <!-- Clean User-Friendly Category Tabs -->
        <div class="flex flex-wrap items-center justify-between gap-3 pb-1">
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="ytmTabAll" onclick="switchYoutubeMusicTab('all')" class="px-4 py-1.5 rounded-full text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer transition-all">All Songs</button>
            <button type="button" id="ytmTabTop" onclick="switchYoutubeMusicTab('mostPlayed')" class="px-4 py-1.5 rounded-full text-xs font-medium bg-[#272727] hover:bg-[#3A3A3A] text-[#F1F1F1] cursor-pointer transition-all">Most Played</button>
            <button type="button" id="ytmTabAlbums" onclick="switchYoutubeMusicTab('albums')" class="px-4 py-1.5 rounded-full text-xs font-medium bg-[#272727] hover:bg-[#3A3A3A] text-[#F1F1F1] cursor-pointer transition-all">Albums</button>
          </div>
          <span id="ytmCountLabel" class="text-xs text-[#8E918F] tabular-nums">Official @raoprime Catalog</span>
        </div>

        <!-- Songs Grid (Official YouTube Music Releases) -->
        <div id="ytMusicSongsGrid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <button type="button" onclick="openYoutubeMusicStaticSong('3XoWYQwEy7w', 'Rohtak 4', 'Amit Saini Rohtakiya', 'https://yt3.googleusercontent.com/xx4xjNlAkaZdF9Njg_ulUO6ia0rt3MjZxDqZHB3h0R7rP4rRZkW9wAIc_GFWbtoDiFNZ6DtdZRdDtBP3=w544-h544-l90-rj', '2:48')" class="yt-surface-card p-3 rounded-2xl text-left group cursor-pointer flex sm:flex-col gap-3.5 hover:border-white/20 transition-all">
            <div class="relative w-20 h-20 sm:w-full sm:h-auto sm:aspect-square rounded-xl overflow-hidden bg-[#141418] shrink-0">
              <img src="https://yt3.googleusercontent.com/xx4xjNlAkaZdF9Njg_ulUO6ia0rt3MjZxDqZHB3h0R7rP4rRZkW9wAIc_GFWbtoDiFNZ6DtdZRdDtBP3=w544-h544-l90-rj" alt="Rohtak 4" class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300">
              <span class="hidden sm:flex absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#FF0033] text-white items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200"><i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i></span>
              <span class="hidden sm:inline-block absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 border border-white/15 text-[10px] font-semibold text-white">4.8M plays</span>
            </div>
            <div class="min-w-0 flex-1 space-y-1">
              <h4 class="text-sm font-semibold text-[#F1F1F1] truncate">Rohtak 4</h4>
              <p class="text-xs text-[#AAAAAA] truncate">Amit Saini Rohtakiya · 2:48</p>
              <span class="inline-block sm:hidden text-[11px] font-semibold text-[#FF8A80]">4.8M plays</span>
            </div>
          </button>

          <button type="button" onclick="openYoutubeMusicStaticSong('L6rE9fgHzkU', 'Dudh Ke Dhoye', 'Amit Saini Rohtakiya', 'https://yt3.googleusercontent.com/7eJOfZ5b-MiNbRdE9A9jnzXTZzsy6Vx7hegHRPrnGw9U-1QO1lxscJMSxHQvxpH7KkgIJe-1igaI8892Eg=w544-h544-l90-rj', '2:50')" class="yt-surface-card p-3 rounded-2xl text-left group cursor-pointer flex sm:flex-col gap-3.5 hover:border-white/20 transition-all">
            <div class="relative w-20 h-20 sm:w-full sm:h-auto sm:aspect-square rounded-xl overflow-hidden bg-[#141418] shrink-0">
              <img src="https://yt3.googleusercontent.com/7eJOfZ5b-MiNbRdE9A9jnzXTZzsy6Vx7hegHRPrnGw9U-1QO1lxscJMSxHQvxpH7KkgIJe-1igaI8892Eg=w544-h544-l90-rj" alt="Dudh Ke Dhoye" class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300">
              <span class="hidden sm:flex absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#FF0033] text-white items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200"><i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i></span>
              <span class="hidden sm:inline-block absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 border border-[#FF6B35]/50 text-[10px] font-semibold text-[#FFD54F]">37M plays</span>
            </div>
            <div class="min-w-0 flex-1 space-y-1">
              <h4 class="text-sm font-semibold text-[#F1F1F1] truncate">Dudh Ke Dhoye</h4>
              <p class="text-xs text-[#AAAAAA] truncate">Amit Saini Rohtakiya · 2:50</p>
              <span class="inline-block sm:hidden text-[11px] font-semibold text-[#FFD54F]">37M plays</span>
            </div>
          </button>

          <button type="button" onclick="openYoutubeMusicStaticSong('yRW1TIpEk5w', 'Beleda Ke Nishan', 'Amit Saini Rohtakiya', 'https://yt3.googleusercontent.com/Cb1andya09E1FPdYOsjESwMQp1B6KQUDi-kyzetKtHDD0RaO9Pw5_vkGpefFU-BabG9hmpaLGsv1JKYa=w544-h544-l90-rj', '3:20')" class="yt-surface-card p-3 rounded-2xl text-left group cursor-pointer flex sm:flex-col gap-3.5 hover:border-white/20 transition-all">
            <div class="relative w-20 h-20 sm:w-full sm:h-auto sm:aspect-square rounded-xl overflow-hidden bg-[#141418] shrink-0">
              <img src="https://yt3.googleusercontent.com/Cb1andya09E1FPdYOsjESwMQp1B6KQUDi-kyzetKtHDD0RaO9Pw5_vkGpefFU-BabG9hmpaLGsv1JKYa=w544-h544-l90-rj" alt="Beleda Ke Nishan" class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300">
              <span class="hidden sm:flex absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#FF0033] text-white items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200"><i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i></span>
              <span class="hidden sm:inline-block absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 border border-white/15 text-[10px] font-semibold text-white">29M plays</span>
            </div>
            <div class="min-w-0 flex-1 space-y-1">
              <h4 class="text-sm font-semibold text-[#F1F1F1] truncate">Beleda Ke Nishan</h4>
              <p class="text-xs text-[#AAAAAA] truncate">Amit Saini Rohtakiya · 3:20</p>
              <span class="inline-block sm:hidden text-[11px] font-semibold text-[#FF8A80]">29M plays</span>
            </div>
          </button>

          <button type="button" onclick="openYoutubeMusicStaticSong('rSsUdbtsoLw', 'Khappar Bharni', 'Amit Saini Rohtakiya', 'https://yt3.googleusercontent.com/Sb9Z6bFFE2NpjSXZl2veOL2dcv_-az3iPNmIqouo9gfHW3S8B1ICMzc_Vbkkti_443a1gubwK6svSR5U=w544-h544-l90-rj', '3:14')" class="yt-surface-card p-3 rounded-2xl text-left group cursor-pointer flex sm:flex-col gap-3.5 hover:border-white/20 transition-all">
            <div class="relative w-20 h-20 sm:w-full sm:h-auto sm:aspect-square rounded-xl overflow-hidden bg-[#141418] shrink-0">
              <img src="https://yt3.googleusercontent.com/Sb9Z6bFFE2NpjSXZl2veOL2dcv_-az3iPNmIqouo9gfHW3S8B1ICMzc_Vbkkti_443a1gubwK6svSR5U=w544-h544-l90-rj" alt="Khappar Bharni" class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300">
              <span class="hidden sm:flex absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#FF0033] text-white items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200"><i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i></span>
              <span class="hidden sm:inline-block absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 border border-white/15 text-[10px] font-semibold text-white">6.2M plays</span>
            </div>
            <div class="min-w-0 flex-1 space-y-1">
              <h4 class="text-sm font-semibold text-[#F1F1F1] truncate">Khappar Bharni</h4>
              <p class="text-xs text-[#AAAAAA] truncate">Amit Saini Rohtakiya · 3:14</p>
              <span class="inline-block sm:hidden text-[11px] font-semibold text-[#FF8A80]">6.2M plays</span>
            </div>
          </button>
        </div>

        <!-- Albums Row (Hidden unless albums exist / selected) -->
        <div id="ytMusicAlbumsWrap" class="hidden pt-2 space-y-3">
          <div class="flex items-center justify-between text-xs text-[#8E918F]">
            <span class="font-medium text-[#E4E4E7]">Official Albums &amp; Compilations</span>
            <span>@raoprime</span>
          </div>
          <div id="ytMusicAlbumsGrid" class="grid grid-cols-1 md:grid-cols-2 gap-4"></div>
        </div>
      </div>

      <!-- BOTTOM PART: DEMO PRACTICE STEMS & INTERACTIVE 4-STEM MIX LAB -->
      <div id="demoStemsShowcaseWrap" class="pt-10 border-t border-white/[0.07] space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div class="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[11px] font-medium text-[#CCCCCC] mb-2">
              Interactive Studio Mixes
            </div>
            <h3 class="font-display text-xl sm:text-2xl font-medium text-[#F1F1F1]">
              Studio Mixes &amp; Mixer
            </h3>
            <p class="text-xs sm:text-sm text-[#AAAAAA] mt-1">
              Adjustable interactive songs — solo vocals, keys, beat, or ambience in real time.
            </p>
          </div>
          <span id="stemEngineStateLabel" class="inline-flex items-center gap-2 text-xs font-medium text-[#AAAAAA] shrink-0 self-start sm:self-auto">
            <span class="w-2 h-2 rounded-full bg-[#2BA640]"></span>
            <span>Lossless Audio Engine</span>
          </span>
        </div>

      <!-- Elevated Tonal Player Strip (Specular Hardware Rim — Clean Unified Scrubber) -->
      <div class="yt-surface-card rounded-2xl p-5 sm:p-6">
        <div class="flex flex-col lg:flex-row items-center justify-between gap-6">
          
          <div class="flex items-center gap-4 w-full lg:w-[350px] shrink-0">
            <img id="activeTrackThumb" src="/assets/cover-acoustic.jpg" alt="Active track cover" class="w-16 h-16 rounded-xl object-cover shrink-0 ring-1 ring-white/[0.12] cursor-pointer" onclick="toggleMainPlayer()">
            <div class="min-w-0">
              <span id="activeTrackBadge" class="text-xs font-medium text-[#3EA6FF] block truncate">Indie Sitar Fusion</span>
              <h3 id="activeTrackTitle" class="text-base font-bold text-[#F1F1F1] truncate mt-0.5">Midnight Ragas (Indie Fusion)</h3>
              <p id="activeTrackArtist" class="text-xs text-[#AAAAAA] truncate">Raoprime Collective ft. Underground Strings</p>
            </div>
          </div>

          <div class="flex-1 w-full space-y-3">
            <div class="flex items-center justify-center gap-3">
              <button type="button" onclick="prevTrack()" class="p-2 text-[#AAAAAA] hover:text-[#F1F1F1] transition-colors cursor-pointer press-btn" title="Previous track" aria-label="Previous Track">
                <i data-lucide="skip-back" class="w-5 h-5"></i>
              </button>
              <button type="button" onclick="toggleMainPlayer()" id="mainPlayPauseBtn" class="w-11 h-11 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] flex items-center justify-center cursor-pointer shadow-lg press-btn" title="Play or Pause" aria-label="Play or Pause">
                <span id="mainPlayBtn" class="sr-only">Play</span>
                <i id="mainPlayIcon" data-lucide="play" class="w-5 h-5 fill-current ml-0.5"></i>
                <i id="mainPauseIcon" data-lucide="pause" class="w-5 h-5 fill-current hidden"></i>
              </button>
              <button type="button" onclick="nextTrack()" class="p-2 text-[#AAAAAA] hover:text-[#F1F1F1] transition-colors cursor-pointer press-btn" title="Next track" aria-label="Next Track">
                <i data-lucide="skip-forward" class="w-5 h-5"></i>
              </button>
              <button type="button" onclick="cyclePlayerSpeed()" id="playerSpeedBtn" class="px-3 py-1 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] border border-white/[0.06] text-xs font-medium text-[#F1F1F1] tabular-nums cursor-pointer transition-colors" title="Playback speed">
                1x
              </button>
            </div>

            <!-- Single Integrated HiDPI Waveform + Flush Playhead Scrubber -->
            <div class="flex items-center gap-3">
              <span id="playerCurrentTime" class="text-[11px] font-medium text-[#AAAAAA] tabular-nums w-9 text-right shrink-0">0:00</span>
              <div class="yt-recessed-well flex-1 h-12 rounded-xl overflow-hidden cursor-pointer px-2.5 relative" onclick="seekMainPlayer(event)" title="Click anywhere to seek">
                <canvas id="spectrumCanvas" class="w-full h-full block"></canvas>
                <div id="playerWaveform" class="sr-only"></div>
                <div class="absolute bottom-0 inset-x-0 h-[2px] bg-white/[0.06] pointer-events-none">
                  <div id="playerProgressBar" class="h-full bg-[#FF0033] w-0 transition-all duration-75"></div>
                </div>
              </div>
              <span id="playerTotalTime" class="text-[11px] font-medium text-[#AAAAAA] tabular-nums w-9 shrink-0">0:20</span>
            </div>
          </div>

          <div class="w-full lg:w-auto flex justify-end shrink-0">
            <a id="activeTrackYtLink" href="https://www.youtube.com/@raoprime" target="_blank" rel="noopener noreferrer" class="press-btn px-4 py-2 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] border border-white/[0.06] text-xs font-medium text-[#F1F1F1] inline-flex items-center gap-2 whitespace-nowrap">
              <span class="text-[#FF0033]">${YT_ICON_SVG}</span>
              <span>Watch on YouTube</span>
            </a>
          </div>

        </div>
      </div>

      <!-- Borderless Release Shelf (Cohesive Obsidian Studio Photography) -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-5">
        
        <button type="button" id="trackCard_0" onclick="selectTrack(0)" class="text-left group cursor-pointer space-y-2.5 focus:outline-none">
          <div class="track-sleeve relative aspect-square rounded-xl overflow-hidden bg-[#181818] ring-2 ring-[#F1F1F1] transition-all shadow-lg">
            <img src="/assets/cover-acoustic.jpg" alt="Midnight Ragas sleeve" class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300">
            <span class="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#F1F1F1] text-[#0F0F0F] flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
              <i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i>
            </span>
            <span class="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-md text-[10.5px] font-medium text-[#E3E3E3]">4 Stems · Preview</span>
          </div>
          <div>
            <h4 class="text-sm font-medium text-[#F1F1F1] truncate">Midnight Ragas</h4>
            <p class="text-xs text-[#8E918F] truncate">Indie Sitar Fusion</p>
          </div>
        </button>

        <button type="button" id="trackCard_1" onclick="selectTrack(1)" class="text-left group cursor-pointer space-y-2.5 focus:outline-none">
          <div class="track-sleeve relative aspect-square rounded-xl overflow-hidden bg-[#181818] transition-all shadow-lg">
            <img src="/assets/cover-vocal.jpg" alt="Dil Se Awaz sleeve" class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300">
            <span class="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#F1F1F1] text-[#0F0F0F] flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
              <i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i>
            </span>
            <span class="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-md text-[10.5px] font-medium text-[#E3E3E3]">4 Stems · Preview</span>
          </div>
          <div>
            <h4 class="text-sm font-medium text-[#F1F1F1] truncate">Dil Se Awaz</h4>
            <p class="text-xs text-[#8E918F] truncate">Acoustic Soul</p>
          </div>
        </button>

        <button type="button" id="trackCard_2" onclick="selectTrack(2)" class="text-left group cursor-pointer space-y-2.5 focus:outline-none">
          <div class="track-sleeve relative aspect-square rounded-xl overflow-hidden bg-[#181818] transition-all shadow-lg">
            <img src="/assets/cover-underground.jpg" alt="Underground Frequency sleeve" class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300">
            <span class="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#F1F1F1] text-[#0F0F0F] flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
              <i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i>
            </span>
            <span class="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-md text-[10.5px] font-medium text-[#E3E3E3]">4 Stems · Preview</span>
          </div>
          <div>
            <h4 class="text-sm font-medium text-[#F1F1F1] truncate">Underground Frequency</h4>
            <p class="text-xs text-[#8E918F] truncate">Spoken Hip-Hop</p>
          </div>
        </button>

        <button type="button" id="trackCard_3" onclick="selectTrack(3)" class="text-left group cursor-pointer space-y-2.5 focus:outline-none">
          <div class="track-sleeve relative aspect-square rounded-xl overflow-hidden bg-[#181818] transition-all shadow-lg">
            <img src="/assets/cover-lofi.jpg" alt="Lofi Chai Beats sleeve" class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300">
            <span class="absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#F1F1F1] text-[#0F0F0F] flex items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
              <i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i>
            </span>
            <span class="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full bg-black/75 backdrop-blur-md text-[10.5px] font-medium text-[#E3E3E3]">4 Stems · Preview</span>
          </div>
          <div>
            <h4 class="text-sm font-medium text-[#F1F1F1] truncate">Lofi Chai Beats</h4>
            <p class="text-xs text-[#8E918F] truncate">Royalty-Free Lofi</p>
          </div>
        </button>

      </div>

      <!-- Mix Lab (Machined Console Channel Strips — Custom Precision Hardware Faders) -->
      <div id="mixer" class="pt-8 border-t border-white/[0.05] space-y-4 scroll-mt-20">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-xl font-medium text-[#F1F1F1]">Mix Lab — 4-Stem Console</h3>
            <p class="text-xs text-[#AAAAAA]">Balance lead melody, chords, bass &amp; drums, or room vinyl foley in real time.</p>
          </div>
          <button type="button" onclick="resetMixerFaders()" class="press-btn px-4 py-1.5 rounded-full bg-[#272729] hover:bg-[#35373B] border border-white/[0.07] text-xs font-medium text-[#F1F1F1] cursor-pointer self-start sm:self-auto">
            Reset all channels
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          <div class="yt-surface-card p-4 rounded-2xl space-y-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-[#F1F1F1]">Lead melody</span>
              <span id="melodyVolText" class="text-xs font-medium text-[#AAAAAA] tabular-nums">85%</span>
            </div>
            <div class="relative h-7 flex items-center select-none">
              <div class="w-full h-2 rounded-full bg-[#101012] border border-white/[0.07] shadow-inner overflow-hidden">
                <div id="stemFill_melody" class="h-full bg-gradient-to-r from-[#5F6368] to-[#F1F1F1] rounded-full" style="width: 85%"></div>
              </div>
              <div id="stemThumb_melody" class="pointer-events-none absolute top-1/2 -translate-y-1/2 w-3.5 h-5 rounded-[4px] bg-gradient-to-b from-[#FFFFFF] to-[#CFCFCF] border border-black/45 shadow-[0_2px_8px_rgba(0,0,0,0.85)] flex items-center justify-center" style="left: calc(85% - 7px)">
                <span class="w-[1px] h-2.5 bg-black/50"></span>
              </div>
              <input id="stemSlider_melody" type="range" min="0" max="100" value="85" oninput="adjustStemVolume('melody', this.value)" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" aria-label="Lead melody stem volume">
            </div>
            <div class="flex items-center gap-2 pt-0.5">
              <button id="stemMute_melody" type="button" onclick="toggleStemMute('melody')" class="flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer">Mute</button>
              <button id="stemSolo_melody" type="button" onclick="soloStem('melody')" class="flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer">Solo</button>
            </div>
          </div>

          <div class="yt-surface-card p-4 rounded-2xl space-y-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-[#F1F1F1]">Acoustic chords</span>
              <span id="chordsVolText" class="text-xs font-medium text-[#AAAAAA] tabular-nums">75%</span>
            </div>
            <div class="relative h-7 flex items-center select-none">
              <div class="w-full h-2 rounded-full bg-[#101012] border border-white/[0.07] shadow-inner overflow-hidden">
                <div id="stemFill_chords" class="h-full bg-gradient-to-r from-[#5F6368] to-[#F1F1F1] rounded-full" style="width: 75%"></div>
              </div>
              <div id="stemThumb_chords" class="pointer-events-none absolute top-1/2 -translate-y-1/2 w-3.5 h-5 rounded-[4px] bg-gradient-to-b from-[#FFFFFF] to-[#CFCFCF] border border-black/45 shadow-[0_2px_8px_rgba(0,0,0,0.85)] flex items-center justify-center" style="left: calc(75% - 7px)">
                <span class="w-[1px] h-2.5 bg-black/50"></span>
              </div>
              <input id="stemSlider_chords" type="range" min="0" max="100" value="75" oninput="adjustStemVolume('chords', this.value)" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" aria-label="Acoustic chords stem volume">
            </div>
            <div class="flex items-center gap-2 pt-0.5">
              <button id="stemMute_chords" type="button" onclick="toggleStemMute('chords')" class="flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer">Mute</button>
              <button id="stemSolo_chords" type="button" onclick="soloStem('chords')" class="flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer">Solo</button>
            </div>
          </div>

          <div class="yt-surface-card p-4 rounded-2xl space-y-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-[#F1F1F1]">Bass &amp; drums</span>
              <span id="bassVolText" class="text-xs font-medium text-[#AAAAAA] tabular-nums">90%</span>
            </div>
            <div class="relative h-7 flex items-center select-none">
              <div class="w-full h-2 rounded-full bg-[#101012] border border-white/[0.07] shadow-inner overflow-hidden">
                <div id="stemFill_bass" class="h-full bg-gradient-to-r from-[#5F6368] to-[#F1F1F1] rounded-full" style="width: 90%"></div>
              </div>
              <div id="stemThumb_bass" class="pointer-events-none absolute top-1/2 -translate-y-1/2 w-3.5 h-5 rounded-[4px] bg-gradient-to-b from-[#FFFFFF] to-[#CFCFCF] border border-black/45 shadow-[0_2px_8px_rgba(0,0,0,0.85)] flex items-center justify-center" style="left: calc(90% - 7px)">
                <span class="w-[1px] h-2.5 bg-black/50"></span>
              </div>
              <input id="stemSlider_bass" type="range" min="0" max="100" value="90" oninput="adjustStemVolume('bass', this.value)" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" aria-label="Bass and drums stem volume">
            </div>
            <div class="flex items-center gap-2 pt-0.5">
              <button id="stemMute_bass" type="button" onclick="toggleStemMute('bass')" class="flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer">Mute</button>
              <button id="stemSolo_bass" type="button" onclick="soloStem('bass')" class="flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer">Solo</button>
            </div>
          </div>

          <div class="yt-surface-card p-4 rounded-2xl space-y-3.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-[#F1F1F1]">Room vinyl foley</span>
              <span id="foleyVolText" class="text-xs font-medium text-[#AAAAAA] tabular-nums">60%</span>
            </div>
            <div class="relative h-7 flex items-center select-none">
              <div class="w-full h-2 rounded-full bg-[#101012] border border-white/[0.07] shadow-inner overflow-hidden">
                <div id="stemFill_foley" class="h-full bg-gradient-to-r from-[#5F6368] to-[#F1F1F1] rounded-full" style="width: 60%"></div>
              </div>
              <div id="stemThumb_foley" class="pointer-events-none absolute top-1/2 -translate-y-1/2 w-3.5 h-5 rounded-[4px] bg-gradient-to-b from-[#FFFFFF] to-[#CFCFCF] border border-black/45 shadow-[0_2px_8px_rgba(0,0,0,0.85)] flex items-center justify-center" style="left: calc(60% - 7px)">
                <span class="w-[1px] h-2.5 bg-black/50"></span>
              </div>
              <input id="stemSlider_foley" type="range" min="0" max="100" value="60" oninput="adjustStemVolume('foley', this.value)" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" aria-label="Room vinyl foley stem volume">
            </div>
            <div class="flex items-center gap-2 pt-0.5">
              <button id="stemMute_foley" type="button" onclick="toggleStemMute('foley')" class="flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer">Mute</button>
              <button id="stemSolo_foley" type="button" onclick="soloStem('foley')" class="flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer">Solo</button>
            </div>
          </div>

        </div>
      </div>

      </div>
    </div>
  </section>

  <!-- ======================================================== -->
  <!-- 4. CENTERED EDITORIAL CHARTER ("BAAKI ISKA DIL BADA HAI")-->
  <!-- ======================================================== -->
  <section id="manifesto" class="py-20 sm:py-28 px-4 sm:px-6 bg-gradient-to-b from-[#0F0F0F] via-[#141416] to-[#0F0F0F] scroll-mt-16">
    <div id="mission" class="sr-only"></div>

    <div class="max-w-4xl mx-auto space-y-12">
      
      <div class="text-center space-y-4">
        <div class="text-xs font-medium tracking-wider uppercase text-[#8E918F]">Open Charter</div>
        <h2 class="font-display text-3xl sm:text-5xl font-medium text-[#F1F1F1]">
          Baaki iska dil bada hai.
        </h2>
        <p class="text-sm sm:text-base text-[#AAAAAA] max-w-2xl mx-auto leading-relaxed">
          Traditional commercial labels claim up to 80% of streaming payouts and lock up copyright forever. Raoprime operates cleanly as a non-profit house — you keep every right and rupee.
        </p>

        <div class="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto text-left">
          <div class="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
            <div class="text-xs font-medium text-[#2BA640]">100% Artist Owned</div>
            <div class="text-sm font-medium text-[#F1F1F1] mt-1">Master rights</div>
          </div>
          <div class="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
            <div class="text-xs font-medium text-[#3EA6FF]">Free Studio Desk</div>
            <div class="text-sm font-medium text-[#F1F1F1] mt-1">Cleanup &amp; mastering</div>
          </div>
          <div class="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.06]">
            <div class="text-xs font-medium text-[#AAAAAA]">All Genres</div>
            <div class="text-sm font-medium text-[#F1F1F1] mt-1">Indie &amp; regional voices</div>
          </div>
        </div>
      </div>

      <div class="yt-surface-card rounded-2xl p-6 sm:p-8 space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 class="font-display text-lg font-medium text-[#F1F1F1]">Royalty Comparison</h3>
            <p class="text-xs text-[#AAAAAA]">Drag to compare commercial 80/20 splits against Raoprime's 0% fee model.</p>
          </div>
          <span id="calcStreamsText" class="text-lg font-medium text-[#F1F1F1] tabular-nums shrink-0">250,000 Streams</span>
        </div>

        <div class="relative h-8 flex items-center select-none">
          <div class="w-full h-2.5 rounded-full bg-[#101012] border border-white/[0.07] shadow-inner overflow-hidden">
            <div id="royaltyFill" class="h-full bg-gradient-to-r from-[#0B57D0] to-[#3EA6FF] rounded-full" style="width: 12%"></div>
          </div>
          <div id="royaltyThumb" class="pointer-events-none absolute top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-full bg-[#F1F1F1] shadow-[0_0_0_3px_#1E1F20,0_4px_12px_rgba(0,0,0,0.8)]" style="left: calc(12% - 3px)"></div>
          <input id="royaltyStreamSlider" type="range" min="10000" max="2000000" step="10000" value="250000" oninput="updateRoyaltyCalc(this.value)" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" aria-label="Estimated monthly streams">
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="yt-recessed-well p-4 rounded-xl space-y-2.5">
            <div class="flex items-center justify-between text-xs">
              <span class="text-[#AAAAAA]">Commercial label (80/20)</span>
              <span id="calcLabelCut" class="font-medium text-[#F1F1F1] text-sm">You keep ₹25,000</span>
            </div>
            <div class="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div class="h-full bg-[#606060] rounded-full" style="width: 20%"></div>
            </div>
            <div id="calcLabelTakes" class="text-[11px] text-[#71717A]">Label keeps ₹1,00,000</div>
          </div>

          <div class="yt-recessed-well p-4 rounded-xl space-y-2.5">
            <div class="flex items-center justify-between text-xs">
              <span class="text-[#F1F1F1]">Raoprime (0% cut)</span>
              <span id="calcArtistKeep" class="font-medium text-[#3EA6FF] text-base">You keep ₹1,25,000</span>
            </div>
            <div class="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden">
              <div class="h-full bg-[#3EA6FF] rounded-full" style="width: 100%"></div>
            </div>
            <div class="text-[11px] text-[#AAAAAA]">100% royalties &amp; copyright stay in your name</div>
          </div>
        </div>
      </div>

    </div>
  </section>

  <!-- ======================================================== -->
  <!-- 5. NATIVE YOUTUBE CHANNEL SHELF (@raoprime)              -->
  <!-- ======================================================== -->
  <section id="youtube" class="py-16 sm:py-24 px-4 sm:px-6 scroll-mt-16">
    <div id="community_yt_anchor" class="sr-only"></div>

    <div class="max-w-[1340px] mx-auto space-y-6">
      
      <!-- Authentic Flush YouTube Channel Header (Zero Card Wrapper Box) -->
      <div class="pb-5 border-b border-[#272727] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div class="flex items-center gap-4 min-w-0">
          <img src="/assets/rp-logo.jpg" alt="@raoprime" class="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-full object-cover shrink-0">
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2">
              <h2 class="font-display text-2xl sm:text-3xl font-medium text-[#F1F1F1] truncate">Raoprime</h2>
              ${VERIFIED_SVG}
            </div>
            <p id="ytChannelStatsBadge" class="text-xs sm:text-sm text-[#AAAAAA] truncate">@raoprime · 5.95K+ subscribers · 627+ videos</p>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button id="ytTabAll" type="button" onclick="switchYoutubeTab('all')" class="px-4 py-2 rounded-full text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer transition-all">All Releases</button>
          <button id="ytTabMostViewed" type="button" onclick="switchYoutubeTab('mostViewed')" class="px-4 py-2 rounded-full text-xs font-medium bg-[#272727] hover:bg-[#3A3A3A] text-[#F1F1F1] cursor-pointer transition-all">Most Viewed</button>
          <button id="ytTabLatest" type="button" onclick="switchYoutubeTab('latest')" class="px-4 py-2 rounded-full text-xs font-medium bg-[#272727] hover:bg-[#3A3A3A] text-[#F1F1F1] cursor-pointer transition-all">Latest Uploads</button>
          <a href="https://www.youtube.com/@raoprime" target="_blank" rel="noopener noreferrer" class="press-btn px-5 py-2 rounded-full bg-[#FF0033] hover:bg-[#D9002B] text-white text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap ml-1">
            ${YT_ICON_SVG}
            <span>Subscribe</span>
          </a>
        </div>
      </div>

      <!-- 1. MOST VIEWED LIST SECTION (Top Priority, Highlighted Views, Animated Rows) -->
      <div id="ytMostViewedSection" class="space-y-4">
        <div class="flex items-center justify-between gap-4">
          <div class="flex items-center gap-2.5">
            <span class="relative flex h-2.5 w-2.5">
              <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF0033] opacity-75"></span>
              <span class="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#FF4D4D]"></span>
            </span>
            <h3 class="font-display text-lg sm:text-xl font-medium text-[#F1F1F1]">Most Viewed Hits</h3>
            <span class="hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#FF0033]/15 text-[#FF8A80] border border-[#FF0033]/25">Top Played on @raoprime</span>
          </div>
          <span id="ytMostViewedMeta" class="text-xs text-[#AAAAAA]">Sorted by views</span>
        </div>

        <div id="ytMostViewedList" class="flex flex-col gap-3.5">
          <button type="button" style="--yt-idx:0" onclick="openVideoModal('Non-Stop Amit Saini Rohtakiya: Rohtak 3, Dhara 302 &amp; More | Official Playlist', 'https://www.youtube.com/embed/kfmYKF_Zil4?autoplay=1')" class="yt-popular-row yt-popular-row-top text-left group cursor-pointer rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4 focus:outline-none">
            <div class="relative w-full sm:w-56 md:w-64 aspect-video rounded-xl overflow-hidden bg-[#141418] ring-1 ring-white/[0.08] shrink-0">
              <img src="https://i.ytimg.com/vi/kfmYKF_Zil4/hqdefault.jpg" alt="Non-Stop Amit Saini Rohtakiya" class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300">
              <span class="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <span class="w-12 h-12 rounded-full bg-black/80 backdrop-blur-md border border-white/25 text-white flex items-center justify-center scale-90 group-hover:scale-100 transition-transform duration-200"><i data-lucide="play" class="w-5 h-5 fill-current ml-0.5"></i></span>
              </span>
            </div>
            <div class="flex-1 min-w-0 space-y-1.5">
              <div class="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                <span class="px-2 py-0.5 rounded-full bg-[#FF0033]/18 text-[#FF8A80] border border-[#FF0033]/25">POPULAR</span>
                <span class="text-[#8E918F]">5 months ago</span>
              </div>
              <h4 class="font-display text-base sm:text-lg font-medium text-[#F1F1F1] line-clamp-2 leading-snug group-hover:text-white transition-colors">Non-Stop Amit Saini Rohtakiya: Rohtak 3, Dhara 302 &amp; More | Official Playlist</h4>
              <p class="text-xs text-[#AAAAAA] flex items-center gap-1.5"><span>Raoprime</span> ${VERIFIED_SVG}</p>
            </div>
            <div class="yt-views-spotlight self-start sm:self-center px-3.5 py-2 rounded-xl flex items-center gap-2 shrink-0">
              <i data-lucide="flame" class="w-4 h-4 text-[#FF6B35]"></i>
              <div class="leading-tight">
                <div class="text-sm font-bold text-white tabular-nums">4.1K views</div>
                <div class="text-[10px] uppercase tracking-wider text-[#FFAB91] font-medium">Most Viewed</div>
              </div>
            </div>
          </button>

          <button type="button" style="--yt-idx:1" onclick="openVideoModal('Khappar Bharni (System Hang) - Amit Saini Rohtakiya New Song', 'https://www.youtube.com/embed/10Q5boSg9cI?autoplay=1')" class="yt-popular-row text-left group cursor-pointer rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4 focus:outline-none">
            <div class="relative w-full sm:w-56 md:w-64 aspect-video rounded-xl overflow-hidden bg-[#141418] ring-1 ring-white/[0.08] shrink-0">
              <img src="https://i.ytimg.com/vi/10Q5boSg9cI/hqdefault.jpg" alt="Khappar Bharni" class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300">
              <span class="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <span class="w-12 h-12 rounded-full bg-black/80 backdrop-blur-md border border-white/25 text-white flex items-center justify-center scale-90 group-hover:scale-100 transition-transform duration-200"><i data-lucide="play" class="w-5 h-5 fill-current ml-0.5"></i></span>
              </span>
            </div>
            <div class="flex-1 min-w-0 space-y-1.5">
              <div class="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                <span class="px-2 py-0.5 rounded-full bg-white/[0.07] text-[#E4E4E7] border border-white/[0.1]">POPULAR</span>
                <span class="text-[#8E918F]">5 months ago</span>
              </div>
              <h4 class="font-display text-base sm:text-lg font-medium text-[#F1F1F1] line-clamp-2 leading-snug group-hover:text-white transition-colors">Khappar Bharni (System Hang) - Amit Saini Rohtakiya New Song | Haryanvi DJ Hits 2026</h4>
              <p class="text-xs text-[#AAAAAA] flex items-center gap-1.5"><span>Raoprime</span> ${VERIFIED_SVG}</p>
            </div>
            <div class="yt-views-spotlight self-start sm:self-center px-3.5 py-2 rounded-xl flex items-center gap-2 shrink-0">
              <i data-lucide="flame" class="w-4 h-4 text-[#FF6B35]"></i>
              <div class="leading-tight">
                <div class="text-sm font-bold text-white tabular-nums">2.8K views</div>
                <div class="text-[10px] uppercase tracking-wider text-[#FFAB91] font-medium">Most Viewed</div>
              </div>
            </div>
          </button>
        </div>
      </div>

      <!-- 2. LATEST RELEASES LIST SECTION (Clean Minimal List, Low View Counts Strictly Hidden) -->
      <div id="ytLatestSection" class="pt-6 border-t border-white/[0.07] space-y-3.5">
        <div class="flex items-center justify-between gap-4">
          <div class="flex items-center gap-2.5">
            <h3 class="font-display text-base sm:text-lg font-medium text-[#F1F1F1]">Latest Releases</h3>
            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/[0.05] text-[#AAAAAA] border border-white/[0.07]">Fresh from Studio</span>
          </div>
          <span class="text-xs text-[#71717A]">@raoprime</span>
        </div>

        <div id="ytLatestList" class="rounded-2xl border border-white/[0.07] bg-[#141418]/75 divide-y divide-white/[0.06] overflow-hidden">
          <button type="button" style="--yt-idx:0" onclick="openVideoModal('ROHTAK 4 (Official Video) | Amit Saini Rohtakiya', 'https://www.youtube.com/embed/YgBO2pRpBdQ?autoplay=1')" class="yt-latest-row w-full text-left group cursor-pointer p-3 sm:px-4 sm:py-3.5 flex items-center gap-3.5 sm:gap-4 focus:outline-none">
            <div class="relative w-28 sm:w-40 aspect-video rounded-lg overflow-hidden bg-[#18181D] shrink-0">
              <img src="https://i.ytimg.com/vi/YgBO2pRpBdQ/mqdefault.jpg" alt="ROHTAK 4" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
              <span class="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity"><i data-lucide="play" class="w-4 h-4 text-white fill-current"></i></span>
            </div>
            <div class="flex-1 min-w-0 space-y-1">
              <h4 class="text-sm sm:text-[15px] font-medium text-[#F1F1F1] line-clamp-2 leading-snug">ROHTAK 4 (Official Video) | Amit Saini Rohtakiya</h4>
              <p class="text-xs text-[#8E918F] flex items-center gap-1.5"><span>Raoprime</span> ${VERIFIED_SVG} <span>· Official Video</span></p>
            </div>
            <span class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.05] group-hover:bg-white group-hover:text-[#0F0F0F] text-xs font-medium text-[#E4E4E7] transition-colors shrink-0">Watch <i data-lucide="play" class="w-3 h-3 fill-current"></i></span>
          </button>

          <button type="button" style="--yt-idx:1" onclick="openVideoModal('Amit Saini Rohtakiya Live | Studio Live Session', 'https://www.youtube.com/embed/fWc-2UZcik4?autoplay=1')" class="yt-latest-row w-full text-left group cursor-pointer p-3 sm:px-4 sm:py-3.5 flex items-center gap-3.5 sm:gap-4 focus:outline-none">
            <div class="relative w-28 sm:w-40 aspect-video rounded-lg overflow-hidden bg-[#18181D] shrink-0">
              <img src="https://i.ytimg.com/vi/fWc-2UZcik4/mqdefault.jpg" alt="Studio Live Session" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
              <span class="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity"><i data-lucide="play" class="w-4 h-4 text-white fill-current"></i></span>
            </div>
            <div class="flex-1 min-w-0 space-y-1">
              <h4 class="text-sm sm:text-[15px] font-medium text-[#F1F1F1] line-clamp-2 leading-snug">Amit Saini Rohtakiya Live | Studio Live Session</h4>
              <p class="text-xs text-[#8E918F] flex items-center gap-1.5"><span>Raoprime</span> ${VERIFIED_SVG} <span>· Studio Live</span></p>
            </div>
            <span class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.05] group-hover:bg-white group-hover:text-[#0F0F0F] text-xs font-medium text-[#E4E4E7] transition-colors shrink-0">Watch <i data-lucide="play" class="w-3 h-3 fill-current"></i></span>
          </button>
        </div>
      </div>

      <!-- 3. YOUTUBE SHORTS SHELF (9:16 Most Viewed Leaderboard + Latest Shorts without low counts) -->
      <div id="ytShortsSection" class="pt-7 border-t border-white/[0.08] space-y-5">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <span class="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FF0033]/18 border border-[#FF0033]/35 text-[#FF3B5C] shrink-0">
              <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true"><path d="M17.77 10.32c-.77-.32-1.2-.5-1.2-.5L18 9.06c1.84-.96 2.53-3.23 1.56-5.06s-3.24-2.53-5.07-1.56L6 6.94c-1.29.68-2.07 2.04-2 3.49.07 1.42.93 2.67 2.22 3.25.03.01 1.2.5 1.2.5L6 14.93c-1.83.97-2.53 3.24-1.56 5.07.97 1.83 3.24 2.53 5.07 1.56l8.5-4.5c1.29-.68 2.06-2.04 1.99-3.49-.07-1.42-.94-2.68-2.23-3.25zM10 14.65v-5.3L15 12l-5 2.65z"/></svg>
            </span>
            <div>
              <div class="flex items-center gap-2">
                <h3 class="font-display text-lg sm:text-xl font-medium text-[#F1F1F1]">Shorts</h3>
                <span class="px-2 py-0.5 rounded-full bg-[#FF0033]/15 border border-[#FF0033]/30 text-[10px] font-bold uppercase tracking-wider text-[#FF8A80]">Top Hits</span>
              </div>
              <p class="text-xs text-[#8E918F]">Most viewed reels spotlighted first · low view counts hidden on latest</p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button type="button" id="ytShortsTabAll" onclick="switchShortsTab('all')" class="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer transition-all">All Shorts</button>
            <button type="button" id="ytShortsTabMost" onclick="switchShortsTab('mostViewed')" class="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#272727] hover:bg-[#3A3A3A] text-[#F1F1F1] cursor-pointer transition-all">Most Viewed</button>
            <button type="button" id="ytShortsTabLatest" onclick="switchShortsTab('latest')" class="px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#272727] hover:bg-[#3A3A3A] text-[#F1F1F1] cursor-pointer transition-all">Latest</button>
            <div class="hidden sm:flex items-center gap-1.5 ml-1">
              <button type="button" onclick="scrollShortsRail(-1)" class="w-8 h-8 rounded-full bg-[#212124] hover:bg-[#323238] border border-white/[0.08] text-[#E4E4E7] flex items-center justify-center cursor-pointer" aria-label="Scroll shorts left">
                <i data-lucide="chevron-left" class="w-4 h-4"></i>
              </button>
              <button type="button" onclick="scrollShortsRail(1)" class="w-8 h-8 rounded-full bg-[#212124] hover:bg-[#323238] border border-white/[0.08] text-[#E4E4E7] flex items-center justify-center cursor-pointer" aria-label="Scroll shorts right">
                <i data-lucide="chevron-right" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
        </div>

        <!-- Most Viewed Shorts Carousel (Highlighted 3M, 1.3M, 1.2M...) -->
        <div id="ytShortsMostWrap" class="space-y-2.5">
          <div id="ytShortsMostList" class="yt-shorts-rail">
            <button type="button" style="--yt-idx:0" onclick="openVideoModal('Amit Saini Rohtakiya New Song', 'https://www.youtube.com/embed/c-k2aNgnpdY?autoplay=1', true)" class="yt-short-card yt-short-card-top group text-left cursor-pointer focus:outline-none">
              <div class="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141418] ring-1 ring-[#FF6B35]/40">
                <img src="https://i.ytimg.com/vi/c-k2aNgnpdY/hqdefault.jpg" alt="Amit Saini Rohtakiya New Song" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300">
                <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"></div>
                <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 border border-[#FF6B35]/50 text-[10px] font-bold text-[#FFD54F]">3M views</span>
                <span class="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"><span class="w-11 h-11 rounded-full bg-black/80 border border-white/25 text-white flex items-center justify-center"><i data-lucide="play" class="w-4 h-4 fill-current ml-0.5"></i></span></span>
                <div class="absolute bottom-2.5 inset-x-2.5 space-y-1">
                  <div class="text-xs font-semibold text-white line-clamp-2 leading-snug">Amit Saini Rohtakiya New Song</div>
                </div>
              </div>
            </button>
            <button type="button" style="--yt-idx:1" onclick="openVideoModal('Amit Saini Rohtakiya #amitsainirohtakiya', 'https://www.youtube.com/embed/xN-MwDYmjOg?autoplay=1', true)" class="yt-short-card group text-left cursor-pointer focus:outline-none">
              <div class="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141418] ring-1 ring-white/[0.12]">
                <img src="https://i.ytimg.com/vi/xN-MwDYmjOg/hqdefault.jpg" alt="Amit Saini Rohtakiya Short" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300">
                <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"></div>
                <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 border border-white/20 text-[10px] font-bold text-white">1.3M views</span>
                <div class="absolute bottom-2.5 inset-x-2.5"><div class="text-xs font-semibold text-white line-clamp-2 leading-snug">Amit Saini Rohtakiya #amitsainirohtakiya</div></div>
              </div>
            </button>
            <button type="button" style="--yt-idx:2" onclick="openVideoModal('Gola Barud | Amit Saini Rohtakiya', 'https://www.youtube.com/embed/2fiiRg7hw8M?autoplay=1', true)" class="yt-short-card group text-left cursor-pointer focus:outline-none">
              <div class="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141418] ring-1 ring-white/[0.12]">
                <img src="https://i.ytimg.com/vi/2fiiRg7hw8M/hqdefault.jpg" alt="Gola Barud" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300">
                <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"></div>
                <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 border border-white/20 text-[10px] font-bold text-white">1.2M views</span>
                <div class="absolute bottom-2.5 inset-x-2.5"><div class="text-xs font-semibold text-white line-clamp-2 leading-snug">Gola Barud | Amit Saini Rohtakiya</div></div>
              </div>
            </button>
            <button type="button" style="--yt-idx:3" onclick="openVideoModal('Chora Gaam Aala', 'https://www.youtube.com/embed/jJM4ZClPOhU?autoplay=1', true)" class="yt-short-card group text-left cursor-pointer focus:outline-none">
              <div class="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141418] ring-1 ring-white/[0.1]">
                <img src="https://i.ytimg.com/vi/jJM4ZClPOhU/hqdefault.jpg" alt="Chora Gaam Aala" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300">
                <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"></div>
                <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 border border-white/15 text-[10px] font-bold text-[#E4E4E7]">512K views</span>
                <div class="absolute bottom-2.5 inset-x-2.5"><div class="text-xs font-semibold text-white line-clamp-2 leading-snug">Chora Gaam Aala</div></div>
              </div>
            </button>
          </div>
        </div>

        <!-- Latest Shorts Shelf (Strictly hides view counts below 1,000) -->
        <div id="ytShortsLatestWrap" class="pt-3 border-t border-white/[0.06] space-y-2.5">
          <div class="flex items-center justify-between text-xs text-[#8E918F]">
            <span class="font-medium text-[#E4E4E7]">Latest Shorts</span>
            <span>@raoprime/shorts</span>
          </div>
          <div id="ytShortsLatestList" class="yt-shorts-rail">
            <button type="button" style="--yt-idx:0" onclick="openVideoModal('Live Soundcheck Cut', 'https://www.youtube.com/embed/FSpNsvLyInQ?autoplay=1', true)" class="yt-short-card group text-left cursor-pointer focus:outline-none">
              <div class="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141418] ring-1 ring-white/[0.08]">
                <img src="https://i.ytimg.com/vi/FSpNsvLyInQ/hqdefault.jpg" alt="Latest Studio Short" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300">
                <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"></div>
                <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/75 border border-white/10 text-[10px] font-medium text-[#D4D4D8]">SHORT</span>
                <div class="absolute bottom-2.5 inset-x-2.5"><div class="text-xs font-medium text-[#F1F1F1] line-clamp-2 leading-snug">Live Soundcheck Cut · @raoprime</div></div>
              </div>
            </button>
          </div>
        </div>
      </div>

    </div>
  </section>

  <!-- ======================================================== -->
  <!-- 6. ARTIST DEMO SUBMISSION DESK                           -->
  <!-- ======================================================== -->
  <section id="demodrop" class="py-16 sm:py-24 px-4 sm:px-6 border-t border-white/[0.04] scroll-mt-16">
    <div id="submit" class="sr-only"></div>

    <div class="max-w-[1340px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
      
      <div class="lg:col-span-5 space-y-5">
        <h2 class="font-display text-3xl sm:text-4xl font-medium text-[#F1F1F1]">
          Submit a demo for studio review.
        </h2>
        <p class="text-sm sm:text-base text-[#AAAAAA] leading-relaxed">
          Phone voice memos, raw vocals, acoustic takes, or finished stems — share whatever captures your idea honestly. Our sound producers respond inside 48 hours.
        </p>

        <dl class="divide-y divide-[#272727] border-t border-b border-[#272727] text-xs">
          <div class="py-3.5 flex items-center justify-between">
            <dt class="text-[#AAAAAA]">Supported formats</dt>
            <dd class="text-[#F1F1F1] font-medium">.mp3, .wav, .flac, .m4a, .zip</dd>
          </div>
          <div class="py-3.5 flex items-center justify-between">
            <dt class="text-[#AAAAAA]">Direct upload limit</dt>
            <dd class="text-[#F1F1F1] font-medium">Up to 50 MB</dd>
          </div>
          <div class="py-3.5 flex items-center justify-between">
            <dt class="text-[#AAAAAA]">Artist copyright</dt>
            <dd class="text-[#2BA640] font-medium">100% Kept by Creator</dd>
          </div>
        </dl>
      </div>

      <div class="lg:col-span-7 yt-surface-card rounded-2xl p-6 sm:p-8">
        <form onsubmit="handleDemoSubmit(event)" class="space-y-4">
          <div id="demoSuccessAlert" class="hidden p-3.5 rounded-xl bg-[#0F5223]/40 text-xs font-medium text-[#C4EED0] flex items-center gap-2">
            <i data-lucide="check-circle-2" class="w-4 h-4 shrink-0"></i>
            <span>Demo received. Saved to the Raoprime Producer Desk for review within 48 hours.</span>
          </div>
          <div id="demoErrorAlert" class="hidden p-3.5 rounded-xl bg-[#601410]/50 text-xs font-medium text-[#F2B8B5]"></div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="space-y-1.5">
              <label for="demoArtistName" class="text-xs font-medium text-[#CCCCCC] block">Artist or stage name</label>
              <input id="demoArtistName" type="text" required placeholder="Kabir & The Strings" class="yt-recessed-well w-full focus:border-[#3EA6FF] rounded-xl px-4 py-3 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
            </div>
            <div class="space-y-1.5">
              <label for="demoTrackTitle" class="text-xs font-medium text-[#CCCCCC] block">Track title</label>
              <input id="demoTrackTitle" type="text" required placeholder="Raat Ki Khamoshi" class="yt-recessed-well w-full focus:border-[#3EA6FF] rounded-xl px-4 py-3 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
            </div>
          </div>

          <div class="space-y-1.5">
            <label for="demoContactInfo" class="text-xs font-medium text-[#CCCCCC] block">Phone or email for studio reply</label>
            <input id="demoContactInfo" type="text" required placeholder="+91 98XXXXXX10 or artist@email.com" class="yt-recessed-well w-full focus:border-[#3EA6FF] rounded-xl px-4 py-3 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
          </div>

          <div class="space-y-2">
            <span class="text-xs font-medium text-[#CCCCCC] block">Genre</span>
            <div class="flex flex-wrap gap-2">
              <button type="button" onclick="selectGenre(this)" class="genre-chip px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer">Indie Acoustic</button>
              <button type="button" onclick="selectGenre(this)" class="genre-chip px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#282A2C] text-[#CCCCCC] hover:text-[#F1F1F1] cursor-pointer">Hip-Hop / Rap</button>
              <button type="button" onclick="selectGenre(this)" class="genre-chip px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#282A2C] text-[#CCCCCC] hover:text-[#F1F1F1] cursor-pointer">Sufi Classical</button>
              <button type="button" onclick="selectGenre(this)" class="genre-chip px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#282A2C] text-[#CCCCCC] hover:text-[#F1F1F1] cursor-pointer">Haryanvi / Folk</button>
              <button type="button" onclick="selectGenre(this)" class="genre-chip px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#282A2C] text-[#CCCCCC] hover:text-[#F1F1F1] cursor-pointer">Lofi Chill</button>
              <button type="button" onclick="selectGenre(this)" class="genre-chip px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#282A2C] text-[#CCCCCC] hover:text-[#F1F1F1] cursor-pointer">Other</button>
            </div>
            <input id="demoGenreVal" type="hidden" value="Indie Acoustic">
          </div>

          <div class="space-y-2">
            <label for="demoFileInput" class="text-xs font-medium text-[#CCCCCC] block">Audio file or private stream link</label>
            <div id="demoDropZone" onclick="document.getElementById('demoFileInput').click()" class="cursor-pointer rounded-xl border border-dashed border-white/[0.14] hover:border-[#3EA6FF] bg-[#111214] shadow-inner p-5 text-center transition-colors">
              <input id="demoFileInput" type="file" accept=".mp3,.wav,.flac,.m4a,.zip,audio/*" class="hidden" onchange="handleFileChosen(this)">
              <i data-lucide="upload-cloud" class="w-6 h-6 text-[#3EA6FF] mx-auto mb-1.5"></i>
              <p id="demoFileLabel" class="text-xs font-medium text-[#F1F1F1]">Click or drop audio (.wav, .mp3, .m4a, .zip)</p>
              <p class="text-[11px] text-[#71717A] mt-0.5">Or paste a SoundCloud / Google Drive link below</p>
            </div>
            <div id="demoPreviewWrap" class="hidden pt-1">
              <audio id="demoPreviewAudio" controls class="w-full h-9 rounded-lg"></audio>
            </div>
            <input id="demoTrackUrl" type="url" placeholder="https://drive.google.com/... or https://soundcloud.com/..." class="yt-recessed-well w-full focus:border-[#3EA6FF] rounded-xl px-4 py-3 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
          </div>

          <div class="space-y-1.5">
            <label for="demoStory" class="text-xs font-medium text-[#CCCCCC] block">Notes for the studio</label>
            <textarea id="demoStory" rows="3" placeholder="Tell us about your song, lyrics, or mixing support you need..." class="yt-recessed-well w-full focus:border-[#3EA6FF] rounded-xl px-4 py-3 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none resize-none"></textarea>
          </div>

          <button id="demoSubmitBtn" type="submit" class="press-btn w-full py-3 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-sm font-medium inline-flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(255,255,255,0.12)] cursor-pointer">
            <i data-lucide="send" class="w-4 h-4"></i>
            <span>Send Demo to Studio</span>
          </button>
        </form>
      </div>

    </div>
  </section>

  <!-- ======================================================== -->
  <!-- 7. QUIET FULL-BLEED DIRECT CHAT INVITATION               -->
  <!-- ======================================================== -->
  <section id="lounge-cta" class="py-20 sm:py-28 px-4 sm:px-6 bg-gradient-to-b from-[#0F0F0F] via-[#13161E] to-[#0F0F0F]">
    <div class="max-w-3xl mx-auto text-center space-y-5">
      <div class="inline-flex items-center gap-2 text-xs font-medium text-[#81C995]">
        <span class="w-1.5 h-1.5 rounded-full bg-[#2BA640]"></span>
        <span>Producers Online · Direct Messaging</span>
      </div>

      <h2 class="font-display text-3xl sm:text-5xl font-medium text-[#F1F1F1]">
        Collaborate live on Raoprime Chat.
      </h2>
      <p class="text-sm sm:text-base text-[#AAAAAA] leading-relaxed max-w-xl mx-auto">
        Full-screen messaging suite to exchange lossless stems, record voice notes, and talk directly with our producers with zero login barriers.
      </p>

      <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
        <a href="/chat" class="press-btn px-7 py-3 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-sm font-medium inline-flex items-center gap-2 shadow-[0_10px_30px_rgba(255,255,255,0.12)] whitespace-nowrap">
          <span>Open Chat</span>
          <i data-lucide="arrow-up-right" class="w-4 h-4"></i>
        </a>
        <a href="#demodrop" class="press-btn px-5 py-3 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[#F1F1F1] text-sm font-medium whitespace-nowrap">
          Drop formal demo
        </a>
      </div>
    </div>
  </section>

  <!-- ======================================================== -->
  <!-- 8. AUDIO-ONLY YOUTUBE MUSIC PLAYER DOCK + MINI MIX DOCK  -->
  <!-- ======================================================== -->
  <audio id="ytMusicAudioEl" preload="metadata" class="hidden"></audio>
  <div id="ytmAudioDock" class="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-auto sm:right-6 sm:w-[390px] z-40 hidden">
    <div class="bg-[#18181D]/95 backdrop-blur-2xl border border-white/[0.12] rounded-2xl p-3 shadow-2xl space-y-2.5">
      <div id="ytmDockEmbedWrap" class="hidden w-full aspect-video max-h-[168px] rounded-xl overflow-hidden bg-black"></div>
      <div class="flex items-center gap-3">
        <img id="ytmDockThumb" src="/assets/rp-logo.jpg" alt="Music cover" class="w-11 h-11 rounded-lg object-cover shrink-0 bg-[#27272A]">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="px-1.5 py-0.5 rounded bg-[#FF0033]/20 text-[9px] font-bold tracking-wider uppercase text-[#FF8A80]">AUDIO ONLY</span>
            <span id="ytmDockTime" class="text-[10px] text-[#8E918F] tabular-nums">0:00 / 0:00</span>
          </div>
          <div id="ytmDockTitle" class="text-xs font-semibold text-[#F1F1F1] truncate mt-0.5">Select a song</div>
          <div id="ytmDockArtist" class="text-[11px] text-[#AAAAAA] truncate">Raoprime · YouTube Music</div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" onclick="stepMusicModal(-1)" class="p-1.5 text-[#AAAAAA] hover:text-white cursor-pointer" title="Previous song" aria-label="Previous song">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/></svg>
          </button>
          <button type="button" onclick="toggleYtmAudioDock()" id="ytmDockPlayPauseBtn" class="w-9 h-9 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] flex items-center justify-center cursor-pointer shadow" title="Play or Pause" aria-label="Play or Pause Audio">
            <svg id="ytmDockPlaySvg" class="w-4 h-4 fill-current ml-0.5" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>
            <svg id="ytmDockPauseSvg" class="w-4 h-4 fill-current hidden" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
          </button>
          <button type="button" onclick="stepMusicModal(1)" class="p-1.5 text-[#AAAAAA] hover:text-white cursor-pointer" title="Next song" aria-label="Next song">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/></svg>
          </button>
          <button type="button" onclick="closeYtmAudioDock()" class="p-1.5 text-[#8E918F] hover:text-white cursor-pointer" title="Close audio player" aria-label="Close music player">
            <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <input id="ytmDockSeek" type="range" min="0" max="100" value="0" oninput="seekYtmAudioDock(this.value)" class="flex-1 h-1 accent-[#FF0033] cursor-pointer bg-white/15 rounded-full">
        <a id="ytmDockExtLink" href="https://music.youtube.com/channel/UCjQBwogDQpqaFnS7e_qNYSQ" target="_blank" rel="noopener noreferrer" class="text-[10px] font-medium text-[#8E918F] hover:text-white shrink-0">YTM ↗</a>
      </div>
    </div>
  </div>

  <div id="floatingDynamicIsland" class="fixed bottom-20 md:bottom-5 left-4 right-4 sm:right-auto sm:left-6 z-40 pointer-events-none transform translate-y-28 opacity-0 flex justify-center sm:justify-start">
    <div class="pointer-events-auto bg-[#212123]/95 backdrop-blur-2xl border border-white/[0.08] rounded-full px-3.5 py-2 flex items-center gap-3 shadow-2xl max-w-full">
      <img id="dockThumb" src="/assets/cover-acoustic.jpg" alt="Now playing sleeve" class="w-8 h-8 rounded-full object-cover shrink-0">
      <div class="flex flex-col min-w-0 max-w-[130px] sm:max-w-[175px]">
        <span id="dockTitle" class="text-xs font-medium text-[#F1F1F1] truncate">Midnight Ragas</span>
        <span id="dockArtist" class="text-[10px] text-[#AAAAAA] truncate">Raoprime</span>
      </div>
      <div class="flex items-center gap-1 shrink-0">
        <button type="button" onclick="toggleMainPlayer()" class="w-8 h-8 rounded-full bg-[#F1F1F1] text-[#0F0F0F] flex items-center justify-center cursor-pointer press-btn" aria-label="Mini Player Toggle">
          <i id="dockPlayIcon" data-lucide="play" class="w-3.5 h-3.5 fill-current ml-0.5"></i>
          <i id="dockPauseIcon" data-lucide="pause" class="w-3.5 h-3.5 fill-current hidden"></i>
        </button>
        <button type="button" onclick="nextTrack()" class="p-1.5 text-[#AAAAAA] hover:text-[#F1F1F1] cursor-pointer" aria-label="Next Track">
          <i data-lucide="skip-forward" class="w-4 h-4"></i>
        </button>
      </div>
      <button type="button" onclick="dismissDynamicIsland()" class="p-1 text-[#AAAAAA] hover:text-[#F1F1F1] cursor-pointer shrink-0" title="Hide mini player" aria-label="Dismiss mini player">
        <i data-lucide="x" class="w-3.5 h-3.5"></i>
      </button>
    </div>
  </div>

  <!-- ======================================================== -->
  <!-- 9. STRUCTURED COMPANY FOOTER                             -->
  <!-- ======================================================== -->
  <footer class="border-t border-white/[0.07] py-14 px-4 sm:px-6 bg-[#0F0F0F]">
    <div class="max-w-[1340px] mx-auto space-y-10">
      <div class="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
        <div class="md:col-span-5 space-y-3">
          <div class="flex items-center gap-2.5">
            <img src="/assets/rp-logo.jpg" alt="Raoprime" class="w-8 h-8 rounded-full object-cover">
            <span class="font-display text-base font-medium text-[#F1F1F1]">Raoprime</span>
            ${VERIFIED_SVG}
          </div>
          <p class="text-xs text-[#8E918F] leading-relaxed max-w-sm">
            An open non-profit music collective dedicated to free mixing, lossless stem education, and 100% artist-owned independent releases.
          </p>
        </div>

        <div class="md:col-span-2 space-y-3">
          <div class="text-xs font-medium text-[#F1F1F1]">Music</div>
          <ul class="space-y-2 text-xs text-[#8E918F]">
            <li><a href="#music" class="hover:text-[#F1F1F1] transition-colors">4-Stem Soundstage</a></li>
            <li><a href="#mixer" class="hover:text-[#F1F1F1] transition-colors">Mix Lab Console</a></li>
            <li><a href="#youtube" class="hover:text-[#F1F1F1] transition-colors">@raoprime YouTube</a></li>
          </ul>
        </div>

        <div class="md:col-span-2 space-y-3">
          <div class="text-xs font-medium text-[#F1F1F1]">Artists</div>
          <ul class="space-y-2 text-xs text-[#8E918F]">
            <li><a href="#manifesto" class="hover:text-[#F1F1F1] transition-colors">100% Rights Charter</a></li>
            <li><a href="#demodrop" class="hover:text-[#F1F1F1] transition-colors">Submit a Demo</a></li>
            <li><a href="/chat" class="hover:text-[#F1F1F1] transition-colors">Direct Chat</a></li>
          </ul>
        </div>

        <div class="md:col-span-3 space-y-3">
          <div class="text-xs font-medium text-[#F1F1F1]">Studio Operations</div>
          <ul class="space-y-2 text-xs text-[#8E918F]">
            <li><a href="/download/android" download="Raoprime-v5.6.0.apk" class="hover:text-[#F1F1F1] transition-colors">Download Android App (.apk)</a></li>
            <li><button type="button" onclick="openHomeSupportModal()" class="hover:text-[#F1F1F1] transition-colors cursor-pointer text-left">Priority Studio Support</button></li>
            <li><a href="/admin" class="hover:text-[#F1F1F1] transition-colors">Producer Desk Login</a></li>
            <li><a href="https://www.youtube.com/@raoprime" target="_blank" rel="noopener noreferrer" class="hover:text-[#F1F1F1] transition-colors">Watch Live Sessions</a></li>
            <li><a href="#hero" class="hover:text-[#F1F1F1] transition-colors">Back to Top</a></li>
          </ul>
        </div>
      </div>

      <div class="pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-[#71717A]">
        <span>© Raoprime Foundation · Independent Non-Profit Music Collective</span>
        <span>0% Label Commission · 100% Creator Copyright</span>
      </div>
    </div>
  </footer>

  <!-- ======================================================== -->
  <!-- 10. NATIVE MOBILE BOTTOM APP TAB BAR (YOUTUBE MOBILE)    -->
  <!-- ======================================================== -->
  <nav class="md:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#0F0F0F]/95 backdrop-blur-xl border-t border-[#272727] grid grid-cols-5 items-center text-[#AAAAAA]" aria-label="Mobile Navigation">
    <a href="#hero" class="flex flex-col items-center justify-center gap-1 text-[#F1F1F1]">
      <i data-lucide="home" class="w-5 h-5"></i>
      <span class="text-[10px] font-medium">Home</span>
    </a>
    <a href="#music" class="flex flex-col items-center justify-center gap-1 hover:text-[#F1F1F1]">
      <i data-lucide="disc" class="w-5 h-5"></i>
      <span class="text-[10px] font-medium">Music</span>
    </a>
    <a href="#youtube" class="flex flex-col items-center justify-center gap-1 hover:text-[#F1F1F1]">
      <i data-lucide="play-circle" class="w-5 h-5"></i>
      <span class="text-[10px] font-medium">YouTube</span>
    </a>
    <a href="#demodrop" class="flex flex-col items-center justify-center gap-1 hover:text-[#F1F1F1]">
      <i data-lucide="upload" class="w-5 h-5"></i>
      <span class="text-[10px] font-medium">Demo</span>
    </a>
    <a href="/chat" class="flex flex-col items-center justify-center gap-1 text-[#3EA6FF] hover:text-white relative">
      <i data-lucide="message-circle" class="w-5 h-5"></i>
      <span class="text-[10px] font-bold">Chat</span>
    </a>
  </nav>

  <!-- ======================================================== -->
  <!-- 11. VIDEO LIGHTBOX & TOAST                               -->
  <!-- ======================================================== -->
  <div id="videoLightboxModal" onclick="if(event.target === this) closeVideoModal()" class="fixed inset-0 bg-black/95 backdrop-blur-md z-50 hidden flex flex-col items-center justify-center p-4">
    <div id="videoModalDialog" class="w-full max-w-4xl space-y-3 transition-all duration-200">
      <div class="flex items-center justify-between gap-3 text-[#F1F1F1]">
        <div class="flex items-center gap-2 min-w-0">
          <span id="videoModalBadge" class="hidden px-2 py-0.5 rounded-md bg-[#FF0033] text-[10px] font-bold uppercase tracking-wider text-white shrink-0">Shorts</span>
          <h4 id="videoModalTitle" class="text-sm font-bold truncate">YouTube Video</h4>
        </div>
        <button type="button" onclick="closeVideoModal()" class="p-1.5 rounded-full bg-[#272727] hover:bg-[#3F3F3F] text-[#F1F1F1] cursor-pointer shrink-0" aria-label="Close modal">
          <i data-lucide="x" class="w-5 h-5"></i>
        </button>
      </div>
      <div id="videoIframeWrap" class="w-full aspect-video rounded-xl overflow-hidden bg-black shadow-2xl ring-1 ring-white/[0.1]">
        <iframe id="videoIframe" class="w-full h-full" src="" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
      </div>
      <div id="videoModalMusicBar" class="hidden pt-1 flex items-center justify-between gap-3">
        <div class="flex items-center gap-2">
          <button type="button" onclick="stepMusicModal(-1)" class="px-3.5 py-1.5 rounded-full bg-[#212124] hover:bg-[#323238] border border-white/[0.1] text-xs font-medium text-[#F1F1F1] cursor-pointer">Previous</button>
          <button type="button" onclick="stepMusicModal(1)" class="px-3.5 py-1.5 rounded-full bg-[#212124] hover:bg-[#323238] border border-white/[0.1] text-xs font-medium text-[#F1F1F1] cursor-pointer">Next Track</button>
        </div>
        <a id="videoModalYtmLink" href="https://music.youtube.com" target="_blank" rel="noopener noreferrer" class="px-4 py-1.5 rounded-full bg-[#FF0033] hover:bg-[#E0002D] text-xs font-semibold text-white inline-flex items-center gap-1.5">
          <span>Open in YouTube Music</span>
        </a>
      </div>
      <div id="videoModalShortsBar" class="hidden pt-1 flex items-center justify-between gap-3">
        <button type="button" onclick="stepShortModal(-1)" class="px-3.5 py-1.5 rounded-full bg-[#212124] hover:bg-[#323238] border border-white/[0.1] text-xs font-medium text-[#F1F1F1] cursor-pointer">Prev Short</button>
        <span id="videoModalShortsCount" class="text-xs text-[#AAAAAA] tabular-nums">1 / 1</span>
        <button type="button" onclick="stepShortModal(1)" class="px-3.5 py-1.5 rounded-full bg-[#212124] hover:bg-[#323238] border border-white/[0.1] text-xs font-medium text-[#F1F1F1] cursor-pointer">Next Short</button>
      </div>
    </div>
  </div>

  <!-- Home Artist Profile & @username Account Modal -->
  <div id="homeProfileModal" onclick="if(event.target === this) closeHomeProfileModal()" class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 hidden flex items-center justify-center p-3 sm:p-4">
    <div class="yt-surface-card w-full max-w-md rounded-3xl overflow-hidden flex flex-col max-h-[90dvh]">
      <div class="px-5 py-4 bg-[#16161B] border-b border-white/[0.08] flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div class="relative shrink-0">
            <img id="homeModalAvatarImg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="Profile avatar" class="w-14 h-14 rounded-full object-cover ring-1 ring-white/20 hidden">
            <div id="homeModalAvatarInitial" class="w-14 h-14 rounded-full bg-[#1E1E26] border border-white/20 text-[#F4F4F6] text-xl font-semibold flex items-center justify-center">G</div>
            <label for="homeAvatarFileInput" class="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] flex items-center justify-center shadow-lg cursor-pointer" title="Upload photo">
              <i data-lucide="camera" class="w-3 h-3"></i>
            </label>
            <input id="homeAvatarFileInput" type="file" accept="image/*" class="hidden" onchange="handleHomeAvatarUpload(this)">
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1.5">
              <h3 id="homePreviewName" class="font-display text-base font-bold text-[#F1F1F1] truncate">Guest Artist</h3>
              <span id="homeAuthStatusChip" class="hidden px-2 py-0.5 rounded-full bg-[#2BA640]/15 border border-[#2BA640]/35 text-[10px] font-semibold text-[#6EE7B7]">Account</span>
            </div>
            <p id="homePreviewHandle" class="text-xs text-[#AAAAAA] truncate">@studio</p>
            <button type="button" id="homeRemovePhotoBtn" onclick="removeHomeProfilePhoto()" class="hidden text-[11px] font-medium text-[#F2B8B5] hover:underline cursor-pointer mt-0.5">Remove photo</button>
          </div>
        </div>
        <button type="button" onclick="closeHomeProfileModal()" class="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-[#CCCCCC] hover:text-white flex items-center justify-center cursor-pointer" aria-label="Close profile">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>

      <!-- Segmented Mode Bar: Profile vs Sign In / Create @username -->
      <div class="px-5 pt-3 pb-2 bg-[#141418] border-b border-white/[0.06] flex items-center gap-1.5">
        <button type="button" id="homeTabProfileBtn" onclick="switchHomeModalTab('profile')" class="flex-1 py-1.5 rounded-xl text-xs font-semibold bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer transition-all">Artist Profile</button>
        <button type="button" id="homeTabLoginBtn" onclick="switchHomeModalTab('login')" class="flex-1 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white cursor-pointer transition-all">Sign in</button>
        <button type="button" id="homeTabRegisterBtn" onclick="switchHomeModalTab('register')" class="flex-1 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white cursor-pointer transition-all">Create @id</button>
      </div>

      <!-- Auth Form: Sign in / Register @username + password -->
      <form id="homeAuthForm" onsubmit="submitHomeAuth(event)" class="hidden p-5 space-y-3.5 overflow-y-auto">
        <p id="homeAuthSubtitle" class="text-xs text-[#AAAAAA] leading-relaxed">
          Sign in with your unique <span class="text-[#F1F1F1] font-medium">@username</span> and password to sync chats and studio identity across Web and Android.
        </p>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <label for="authUsernameInput" class="text-xs font-medium text-[#CCCCCC]">Username</label>
            <span id="authUsernameStatus" class="text-[11px] font-medium text-[#8E918F]"></span>
          </div>
          <div class="yt-recessed-well rounded-xl px-3.5 py-2.5 flex items-center gap-1.5 focus-within:border-[#3EA6FF]">
            <span class="text-sm font-semibold text-[#8E918F]">@</span>
            <input id="authUsernameInput" type="text" autocomplete="username" maxlength="24" placeholder="arjun_beats" oninput="onHomeUsernameInput()" class="flex-1 bg-transparent text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
          </div>
        </div>

        <div id="authDisplayNameGroup" class="hidden space-y-1.5">
          <label for="authDisplayNameInput" class="text-xs font-medium text-[#CCCCCC] block">Display name (optional)</label>
          <input id="authDisplayNameInput" type="text" maxlength="80" placeholder="e.g. Arjun Verma" class="yt-recessed-well w-full rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none focus:border-[#3EA6FF]">
        </div>

        <div class="space-y-1.5">
          <label for="authPasswordInput" class="text-xs font-medium text-[#CCCCCC] block">Password</label>
          <div class="yt-recessed-well rounded-xl px-3.5 py-2.5 flex items-center gap-2 focus-within:border-[#3EA6FF]">
            <input id="authPasswordInput" type="password" autocomplete="current-password" maxlength="128" placeholder="At least 8 characters" class="flex-1 bg-transparent text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
            <button type="button" onclick="togglePasswordEye('authPasswordInput')" class="text-[11px] text-[#AAAAAA] hover:text-white cursor-pointer shrink-0">Show</button>
          </div>
        </div>

        <label id="authLinkChatRow" class="hidden items-center gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] cursor-pointer">
          <input id="authLinkChatCheck" type="checkbox" checked class="rounded border-white/20 bg-black text-[#3EA6FF]">
          <span class="text-xs text-[#CCCCCC]">Keep &amp; link my current studio chat room</span>
        </label>

        <p id="homeAuthError" class="hidden text-xs text-[#F2B8B5] bg-[#5F1B1B]/40 border border-[#F2B8B5]/25 rounded-xl px-3 py-2"></p>

        <div class="pt-1 flex items-center justify-end gap-2.5">
          <button type="button" onclick="closeHomeProfileModal()" class="px-4 py-2 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-xs font-medium text-[#E4E4E7] cursor-pointer">Cancel</button>
          <button type="submit" id="homeAuthSubmitBtn" class="press-btn px-5 py-2 rounded-full bg-[#3EA6FF] hover:bg-[#65B8FF] text-[#0F0F0F] text-xs font-semibold cursor-pointer">Sign in</button>
        </div>
      </form>

      <form id="homeProfileForm" onsubmit="saveHomeProfile(event)" class="p-5 space-y-3.5 overflow-y-auto">
        <div class="space-y-1.5">
          <label for="hpNameInput" class="text-xs font-medium text-[#CCCCCC] block">Display or artist name</label>
          <input id="hpNameInput" type="text" maxlength="80" placeholder="e.g. Kabir Verma" class="yt-recessed-well w-full rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none focus:border-[#3EA6FF]">
        </div>

        <div class="space-y-1.5">
          <label for="hpRoleInput" class="text-xs font-medium text-[#CCCCCC] block">Role / Craft</label>
          <select id="hpRoleInput" class="yt-recessed-well w-full rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] focus:outline-none focus:border-[#3EA6FF]">
            <option value="Indie Vocalist">Indie Vocalist</option>
            <option value="Music Producer">Music Producer</option>
            <option value="Songwriter / Lyricist">Songwriter / Lyricist</option>
            <option value="Instrumentalist">Instrumentalist</option>
            <option value="Sound Engineer">Sound Engineer</option>
            <option value="Fan / Listener">Fan / Listener</option>
          </select>
        </div>

        <div class="space-y-1.5">
          <label for="hpBioInput" class="text-xs font-medium text-[#CCCCCC] block">Bio / Sound focus</label>
          <textarea id="hpBioInput" rows="2" maxlength="260" placeholder="Genre, instruments, or release plans..." class="yt-recessed-well w-full rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none focus:border-[#3EA6FF] resize-none"></textarea>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label for="hpPhoneInput" class="text-xs font-medium text-[#CCCCCC] block">Phone / WhatsApp</label>
            <input id="hpPhoneInput" type="tel" maxlength="40" placeholder="+91 98XXXXXX10" class="yt-recessed-well w-full rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none focus:border-[#3EA6FF]">
          </div>
          <div class="space-y-1.5">
            <label for="hpEmailInput" class="text-xs font-medium text-[#CCCCCC] block">Email</label>
            <input id="hpEmailInput" type="email" maxlength="120" placeholder="artist@email.com" class="yt-recessed-well w-full rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none focus:border-[#3EA6FF]">
          </div>
        </div>

        <div class="p-3 rounded-xl bg-[#131314] border border-white/[0.06] flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-xs font-medium text-[#F1F1F1]">Sync Mobile App</div>
            <div id="homeSyncRoomCode" class="text-[11px] text-[#AAAAAA] truncate">@studio</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <a href="/download/android" download="Raoprime-v5.6.0.apk" class="px-3 py-1.5 rounded-full bg-white text-[#0F0F0F] hover:bg-zinc-200 text-[11px] font-semibold shrink-0">Android APK</a>
            <button type="button" onclick="copyHomeSyncRoomCode()" class="px-3 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#3EA6FF] cursor-pointer shrink-0">Copy Room ID</button>
          </div>
        </div>

        <div class="pt-1 flex items-center justify-between gap-2">
          <div class="flex items-center gap-3">
            <button type="button" onclick="closeHomeProfileModal(); openHomeSupportModal();" class="text-xs font-medium text-[#F1F1F1] hover:underline cursor-pointer inline-flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-[#34D399]"></span>
              <span>Studio Support</span>
            </button>
            <a href="/chat" class="text-xs font-medium text-[#3EA6FF] hover:underline">Chat →</a>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="closeHomeProfileModal()" class="px-4 py-2 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-xs font-medium text-[#F1F1F1] cursor-pointer">Cancel</button>
            <button type="submit" id="hpSaveBtn" class="press-btn px-5 py-2 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-xs font-semibold cursor-pointer">Save Profile</button>
          </div>
        </div>
      </form>
    </div>
  </div>

  <!-- Studio Support & Priority Concierge Modal -->
  <div id="homeSupportModal" onclick="if(event.target === this) closeHomeSupportModal()" class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 hidden flex items-center justify-center p-3 sm:p-4">
    <div class="yt-surface-card w-full max-w-md rounded-3xl overflow-hidden flex flex-col max-h-[90dvh]">
      <div class="px-5 py-4 bg-[#141418] border-b border-white/[0.08] flex items-center justify-between gap-3">
        <div>
          <div class="flex items-center gap-2">
            <span class="w-2 h-2 rounded-full bg-[#34D399]"></span>
            <h3 class="font-display text-base font-semibold text-[#F1F1F1]">Studio Support</h3>
          </div>
          <p id="hsDiagLine" class="text-[11px] text-[#AAAAAA] mt-0.5">Checking live studio telemetry...</p>
        </div>
        <button type="button" onclick="closeHomeSupportModal()" class="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-[#CCCCCC] hover:text-white flex items-center justify-center cursor-pointer" aria-label="Close support">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>
      </div>
      <form id="homeSupportForm" onsubmit="submitHomeSupportTicket(event)" class="p-5 space-y-3.5 overflow-y-auto">
        <div class="space-y-1.5">
          <label for="hsCategory" class="text-xs font-medium text-[#CCCCCC] block">Topic</label>
          <select id="hsCategory" class="yt-recessed-well w-full rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] focus:outline-none">
            <option value="Audio & Stems">Audio &amp; Stems</option>
            <option value="Demo Upload">Demo Upload</option>
            <option value="Room Sync & Chat">Room Sync &amp; Chat</option>
            <option value="Account & Verification">Account &amp; Verification</option>
            <option value="Bug Report">Bug Report</option>
          </select>
        </div>
        <div class="space-y-1.5">
          <label for="hsSubject" class="text-xs font-medium text-[#CCCCCC] block">Subject</label>
          <input id="hsSubject" type="text" required minlength="3" maxlength="140" placeholder="e.g. Mix help or WAV upload question" class="yt-recessed-well w-full rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
        </div>
        <div class="space-y-1.5">
          <label for="hsDescription" class="text-xs font-medium text-[#CCCCCC] block">Details</label>
          <textarea id="hsDescription" rows="3" required minlength="6" maxlength="2000" placeholder="Describe your question or issue..." class="yt-recessed-well w-full rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none resize-none"></textarea>
        </div>
        <div class="flex items-center justify-between gap-2 pt-1">
          <a href="/chat" class="text-xs font-medium text-[#3EA6FF] hover:underline">Open Live Chat →</a>
          <button type="submit" id="hsSubmitBtn" class="press-btn px-5 py-2 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-xs font-semibold cursor-pointer">Submit Ticket</button>
        </div>
      </form>
    </div>
  </div>

  <div id="toast" class="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-[70] bg-[#212121] text-[#F1F1F1] text-xs font-medium px-4 py-2.5 rounded-full shadow-2xl hidden transition-opacity pointer-events-none max-w-[88vw]"></div>

  <!-- ======================================================== -->
  <!-- 12. REAL MULTI-STEM ENGINE & APPLICATION CONTROLLER      -->
  <!-- ======================================================== -->
  <script>
    document.addEventListener('DOMContentLoaded', () => {
      if (window.lucide) window.lucide.createIcons();
      initHomeUserProfile();
      initSpectrumCanvas();
      setupScrollDynamicIsland();
      setupDemoDropDrag();
      loadLiveYoutubeFeed();
      syncMixerUI();
      updateRoyaltyCalc(250000);
    });

    const RAOPRIME_TRACKS = [
      {
        slug: 'midnight-ragas',
        title: 'Midnight Ragas (Indie Fusion)',
        artist: 'Raoprime Collective ft. Underground Strings',
        genre: 'Indie Sitar Fusion',
        ytUrl: 'https://www.youtube.com/@raoprime',
        thumb: '/assets/cover-acoustic.jpg'
      },
      {
        slug: 'dil-se-awaz',
        title: 'Dil Se Awaz (Acoustic Soul)',
        artist: 'Raw Studio Sessions',
        genre: 'Acoustic Soul',
        ytUrl: 'https://www.youtube.com/@raoprime',
        thumb: '/assets/cover-vocal.jpg'
      },
      {
        slug: 'underground-frequency',
        title: 'Underground Frequency',
        artist: 'Hip-Hop & Spoken Word Movement',
        genre: 'Spoken Poetry',
        ytUrl: 'https://www.youtube.com/@raoprime',
        thumb: '/assets/cover-underground.jpg'
      },
      {
        slug: 'lofi-chai',
        title: 'Lofi Chai Beats (Royalty-Free)',
        artist: 'Open Stem Library',
        genre: 'Creator Lofi',
        ytUrl: 'https://www.youtube.com/@raoprime',
        thumb: '/assets/cover-lofi.jpg'
      }
    ];

    const STEMS = ['melody', 'chords', 'bass', 'foley'];
    let stemVols = { melody: 0.85, chords: 0.75, bass: 0.90, foley: 0.60 };
    let stemMuted = { melody: false, chords: false, bass: false, foley: false };
    let soloedStemName = null;

    let currentTrackIdx = 0;
    let isPlaying = false;
    let playbackSpeed = 1.0;
    let currentDurationSec = 20;
    let currentElapsedSec = 0;

    let audioCtx = null;
    let masterGain = null;
    let masterAnalyser = null;
    let stemAudioEls = {};
    let stemGains = {};
    let progressRafId = null;

    function initWebAudio() {
      if (audioCtx) return;
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioContext();
        masterGain = audioCtx.createGain();
        masterAnalyser = audioCtx.createAnalyser();
        masterAnalyser.fftSize = 128;
        masterGain.connect(masterAnalyser);
        masterAnalyser.connect(audioCtx.destination);
      } catch (e) {}
    }

    function stopAllStemAudio() {
      STEMS.forEach(stem => {
        const el = stemAudioEls[stem];
        if (el) {
          el.pause();
          el.src = '';
          el.remove();
        }
      });
      stemAudioEls = {};
      stemGains = {};
    }

    function loadTrackStems(idx) {
      stopAllStemAudio();
      initWebAudio();
      const track = RAOPRIME_TRACKS[idx] || RAOPRIME_TRACKS[0];
      currentElapsedSec = 0;

      STEMS.forEach(stem => {
        const audio = new Audio('/assets/audio/' + track.slug + '_' + stem + '.wav');
        audio.crossOrigin = 'anonymous';
        audio.loop = true;
        audio.preload = 'auto';
        audio.playbackRate = playbackSpeed;

        if (audioCtx) {
          try {
            const srcNode = audioCtx.createMediaElementSource(audio);
            const gNode = audioCtx.createGain();
            gNode.gain.value = stemMuted[stem] ? 0 : stemVols[stem];
            srcNode.connect(gNode);
            gNode.connect(masterGain);
            stemGains[stem] = gNode;
          } catch (e) {
            audio.volume = stemMuted[stem] ? 0 : stemVols[stem];
          }
        } else {
          audio.volume = stemMuted[stem] ? 0 : stemVols[stem];
        }

        if (stem === 'melody') {
          audio.addEventListener('loadedmetadata', () => {
            if (isFinite(audio.duration) && audio.duration > 1) {
              currentDurationSec = Math.round(audio.duration);
              const tot = document.getElementById('playerTotalTime');
              if (tot) tot.textContent = formatSec(currentDurationSec);
            }
          });
        }
        stemAudioEls[stem] = audio;
      });
    }

    function formatSec(sec) {
      const s = Math.max(0, Math.floor(sec));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return m + ':' + (r < 10 ? '0' : '') + r;
    }

    function selectTrack(idx) {
      const wasPlaying = isPlaying;
      currentTrackIdx = idx;
      const t = RAOPRIME_TRACKS[idx];

      document.getElementById('activeTrackTitle').textContent = t.title;
      document.getElementById('activeTrackArtist').textContent = t.artist;
      document.getElementById('activeTrackBadge').textContent = t.genre;
      document.getElementById('activeTrackThumb').src = t.thumb;
      document.getElementById('activeTrackYtLink').href = t.ytUrl;

      document.getElementById('dockTitle').textContent = t.title.split('(')[0].trim();
      document.getElementById('dockArtist').textContent = t.artist;
      document.getElementById('dockThumb').src = t.thumb;

      const hTitle = document.getElementById('heroActiveTrackTitle');
      const hMeta = document.getElementById('heroActiveTrackMeta');
      const hMini = document.getElementById('heroMiniCover');
      const hAmbient = document.getElementById('heroAmbientImg');
      if (hTitle) hTitle.textContent = t.title;
      if (hMeta) hMeta.textContent = t.genre + ' · 4 WAV Stems';
      if (hMini) hMini.src = t.thumb;
      if (hAmbient) hAmbient.src = t.thumb;

      document.querySelectorAll('.track-sleeve').forEach((el, i) => {
        el.classList.toggle('ring-2', i === idx);
        el.classList.toggle('ring-[#F1F1F1]', i === idx);
      });

      if (wasPlaying || Object.keys(stemAudioEls).length > 0) {
        loadTrackStems(idx);
      }

      if (!wasPlaying) toggleMainPlayer(true);
      else STEMS.forEach(s => { if (stemAudioEls[s]) stemAudioEls[s].play().catch(() => {}); });
    }

    async function toggleMainPlayer(forcePlay = false) {
      initWebAudio();
      if (audioCtx && audioCtx.state === 'suspended') {
        try { await audioCtx.resume(); } catch (e) {}
      }

      if (!stemAudioEls.melody) loadTrackStems(currentTrackIdx);
      const nextState = forcePlay ? true : !isPlaying;

      if (nextState) {
        if (typeof pauseYtmAudioOnly === 'function') pauseYtmAudioOnly();
        isPlaying = true;
        const leadEl = stemAudioEls.melody;
        const syncPos = leadEl ? leadEl.currentTime : 0;
        STEMS.forEach(s => {
          const el = stemAudioEls[s];
          if (el) {
            try { el.currentTime = syncPos; } catch (e) {}
            el.play().catch(() => {});
          }
        });
        startProgressLoop();
      } else {
        isPlaying = false;
        STEMS.forEach(s => { if (stemAudioEls[s]) stemAudioEls[s].pause(); });
        stopProgressLoop();
      }

      updatePlaybackIconsUI();
      updateDynamicIslandVisibility();
    }

    function updatePlaybackIconsUI() {
      const togglePair = (playId, pauseId) => {
        const p = document.getElementById(playId);
        const q = document.getElementById(pauseId);
        if (p) p.classList.toggle('hidden', isPlaying);
        if (q) q.classList.toggle('hidden', !isPlaying);
      };
      togglePair('mainPlayIcon', 'mainPauseIcon');
      togglePair('heroPlayIcon', 'heroPauseIcon');
      togglePair('heroDockPlayIcon', 'heroDockPauseIcon');
      togglePair('dockPlayIcon', 'dockPauseIcon');

      const heroBtnText = document.getElementById('heroPlayText');
      if (heroBtnText) heroBtnText.textContent = isPlaying ? 'Pause playback' : 'Play showcase';

      const pill = document.getElementById('heroSessionStatusPill');
      if (pill) {
        pill.textContent = isPlaying ? 'Playing live' : 'Ready';
        pill.className = isPlaying
          ? 'px-2.5 py-1 rounded bg-[#FF0033] text-[11px] font-medium text-white'
          : 'px-2.5 py-1 rounded bg-black/75 text-[11px] font-medium text-[#CCCCCC]';
      }
    }

    function nextTrack() { selectTrack((currentTrackIdx + 1) % RAOPRIME_TRACKS.length); }
    function prevTrack() { selectTrack((currentTrackIdx - 1 + RAOPRIME_TRACKS.length) % RAOPRIME_TRACKS.length); }

    function cyclePlayerSpeed() {
      playbackSpeed = playbackSpeed === 1.0 ? 1.25 : playbackSpeed === 1.25 ? 1.5 : 1.0;
      const btn = document.getElementById('playerSpeedBtn');
      if (btn) btn.textContent = playbackSpeed + 'x';
      STEMS.forEach(s => { if (stemAudioEls[s]) stemAudioEls[s].playbackRate = playbackSpeed; });
    }

    function seekMainPlayer(evt) {
      if (!stemAudioEls.melody) loadTrackStems(currentTrackIdx);
      const rect = evt.currentTarget.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (evt.clientX - rect.left) / rect.width));
      const newSec = ratio * currentDurationSec;
      currentElapsedSec = newSec;
      STEMS.forEach(s => { if (stemAudioEls[s]) { try { stemAudioEls[s].currentTime = newSec; } catch (e) {} } });
      updateTimeBarDOM();
    }

    function startProgressLoop() {
      stopProgressLoop();
      const tick = () => {
        if (!isPlaying) return;
        const lead = stemAudioEls.melody;
        if (lead && isFinite(lead.currentTime)) {
          currentElapsedSec = lead.currentTime % (currentDurationSec || 20);
        }
        updateTimeBarDOM();
        progressRafId = requestAnimationFrame(tick);
      };
      progressRafId = requestAnimationFrame(tick);
    }

    function stopProgressLoop() {
      if (progressRafId) {
        cancelAnimationFrame(progressRafId);
        progressRafId = null;
      }
    }

    function updateTimeBarDOM() {
      const pct = Math.min(100, Math.max(0, (currentElapsedSec / (currentDurationSec || 20)) * 100));
      const bar = document.getElementById('playerProgressBar');
      const cur = document.getElementById('playerCurrentTime');
      if (bar) bar.style.width = pct + '%';
      if (cur) cur.textContent = formatSec(currentElapsedSec);
    }

    function setSliderFill(sliderEl, pct) {
      if (!sliderEl) return;
      sliderEl.style.background = 'linear-gradient(90deg, #F1F1F1 ' + pct + '%, rgba(255,255,255,0.2) ' + pct + '%)';
    }

    function syncMixerUI() {
      STEMS.forEach(stem => {
        const slider = document.getElementById('stemSlider_' + stem);
        const fill = document.getElementById('stemFill_' + stem);
        const thumb = document.getElementById('stemThumb_' + stem);
        const pctEl = document.getElementById(stem + 'VolText');
        const muteBtn = document.getElementById('stemMute_' + stem);
        const soloBtn = document.getElementById('stemSolo_' + stem);
        const pct = Math.round(stemVols[stem] * 100);
        const isMuted = Boolean(stemMuted[stem]);
        const isSolo = soloedStemName === stem;

        if (slider) {
          slider.value = pct;
        }
        if (fill) {
          fill.style.width = pct + '%';
          fill.className = isMuted
            ? 'h-full bg-[#FF4E45]/50 rounded-full transition-[width] duration-75'
            : (isSolo
              ? 'h-full bg-gradient-to-r from-[#0B57D0] to-[#3EA6FF] rounded-full transition-[width] duration-75'
              : 'h-full bg-gradient-to-r from-[#5F6368] to-[#F1F1F1] rounded-full transition-[width] duration-75');
        }
        if (thumb) {
          thumb.style.left = 'calc(' + pct + '% - 7px)';
        }
        if (pctEl) pctEl.textContent = pct + '%';

        if (stemGains[stem] && audioCtx) {
          stemGains[stem].gain.setTargetAtTime(isMuted ? 0 : stemVols[stem], audioCtx.currentTime, 0.015);
        }

        if (muteBtn) {
          muteBtn.textContent = isMuted ? 'MUTED' : 'Mute';
          muteBtn.className = isMuted
            ? 'flex-1 py-1.5 rounded-full bg-[#3F1D20] text-[#FFB4AB] text-[11px] font-medium transition-colors cursor-pointer'
            : 'flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer';
        }
        if (soloBtn) {
          soloBtn.textContent = isSolo ? 'SOLOED' : 'Solo';
          soloBtn.className = isSolo
            ? 'flex-1 py-1.5 rounded-full bg-[#F1F1F1] text-[#0F0F0F] text-[11px] font-bold transition-colors cursor-pointer'
            : 'flex-1 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#3A3C3F] text-[11px] font-medium text-[#F1F1F1] transition-colors cursor-pointer';
        }
      });
    }

    function adjustStemVolume(stem, val) {
      initWebAudio();
      stemVols[stem] = Math.max(0, Math.min(1, Number(val) / 100));
      syncMixerUI();
    }

    function toggleStemMute(stem) {
      initWebAudio();
      soloedStemName = null;
      stemMuted[stem] = !stemMuted[stem];
      syncMixerUI();
    }

    function soloStem(targetStem) {
      initWebAudio();
      if (soloedStemName === targetStem) {
        soloedStemName = null;
        STEMS.forEach(s => { stemMuted[s] = false; });
        syncMixerUI();
        showToast('All 4 stems active');
        return;
      }
      soloedStemName = targetStem;
      STEMS.forEach(s => { stemMuted[s] = (s !== targetStem); });
      syncMixerUI();
      showToast('Solo active: ' + targetStem);
    }

    function resetMixerFaders() {
      initWebAudio();
      soloedStemName = null;
      STEMS.forEach(s => {
        stemMuted[s] = false;
        stemVols[s] = { melody: 0.85, chords: 0.75, bass: 0.90, foley: 0.60 }[s];
      });
      syncMixerUI();
      showToast('Stem mixer channels reset');
    }

    function initSpectrumCanvas() {
      const canvas = document.getElementById('spectrumCanvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const barsCount = 84;
      const peaks = Array.from({ length: barsCount }, (_, i) => {
        const env = Math.sin((i / (barsCount - 1)) * Math.PI);
        const harmonic = Math.abs(Math.sin(i * 0.43) * 0.55 + Math.cos(i * 0.19) * 0.45);
        return Math.max(0.16, Math.min(0.95, 0.20 + env * 0.48 + harmonic * 0.34));
      });

      function render() {
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(240, rect.width || canvas.parentElement?.clientWidth || 600);
        const h = Math.max(36, rect.height || 48);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.floor(w * dpr);
        const targetH = Math.floor(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, w, h);

        let freqData = null;
        if (isPlaying && masterAnalyser) {
          freqData = new Uint8Array(masterAnalyser.frequencyBinCount);
          masterAnalyser.getByteFrequencyData(freqData);
        }

        const totalSlotW = w / barsCount;
        const barW = Math.max(2, Math.min(3.5, totalSlotW * 0.52));
        const progressRatio = Math.max(0, Math.min(1, (currentElapsedSec || 0) / (currentDurationSec || 20)));
        const centerY = h / 2;

        for (let i = 0; i < barsCount; i++) {
          let amp = peaks[i];
          if (isPlaying && freqData && freqData.length) {
            const binIdx = Math.min(freqData.length - 1, Math.floor((i / barsCount) * (freqData.length * 0.72)));
            const liveVal = (freqData[binIdx] || 0) / 255;
            amp = Math.max(0.16, Math.min(0.96, amp * 0.65 + liveVal * 0.45));
          }

          const barH = Math.max(4, amp * (h - 12));
          const x = i * totalSlotW + (totalSlotW - barW) / 2;
          const y = centerY - barH / 2;
          const isPlayed = (i / barsCount) <= progressRatio;

          ctx.fillStyle = isPlayed
            ? '#F1F1F1'
            : (isPlaying ? 'rgba(255, 255, 255, 0.34)' : 'rgba(255, 255, 255, 0.20)');
          if (ctx.roundRect) {
            ctx.beginPath();
            ctx.roundRect(x, y, barW, barH, barW / 2);
            ctx.fill();
          } else {
            ctx.fillRect(x, y, barW, barH);
          }
        }

        // Precision YouTube Red Playhead Needle
        const playheadX = Math.max(2, Math.min(w - 2, progressRatio * w));
        ctx.fillStyle = '#FF0033';
        ctx.fillRect(playheadX - 1, 5, 2, h - 10);

        ctx.restore();
        requestAnimationFrame(render);
      }
      render();
    }

    function updateRoyaltyCalc(streamsVal) {
      const s = Number(streamsVal) || 250000;
      const pct = Math.max(0, Math.min(100, ((s - 10000) / (2000000 - 10000)) * 100));
      const fill = document.getElementById('royaltyFill');
      const thumb = document.getElementById('royaltyThumb');
      if (fill) fill.style.width = pct + '%';
      if (thumb) thumb.style.left = 'calc(' + pct + '% - 3px)';

      const grossRupees = Math.round(s * 0.50);
      const labelTake = Math.round(grossRupees * 0.80);
      const labelKeep = Math.round(grossRupees * 0.20);
      const fmt = (n) => '₹' + n.toLocaleString('en-IN');

      document.getElementById('calcStreamsText').textContent = Number(s).toLocaleString('en-US') + ' Streams';
      document.getElementById('calcArtistKeep').textContent = 'You keep ' + fmt(grossRupees);
      document.getElementById('calcLabelCut').textContent = 'You keep ' + fmt(labelKeep);
      document.getElementById('calcLabelTakes').textContent = 'Label keeps ' + fmt(labelTake);
    }

    let ytFeedData = null;
    const YT_VIEW_THRESHOLD = 1000;

    function formatYtViewsSafe(v) {
      const n = Number(v.views || 0);
      if (n < YT_VIEW_THRESHOLD || v.showViews === false) return null;
      if (v.viewsLabel) return v.viewsLabel;
      if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\\.0$/, '') + 'M views';
      return (n / 1000).toFixed(1).replace(/\\.0$/, '') + 'K views';
    }

    async function loadLiveYoutubeFeed(forceRefresh = false) {
      const syncBtn = document.getElementById('ytmWebSyncBtn');
      if (forceRefresh && syncBtn) syncBtn.classList.add('opacity-60');
      try {
        const res = await fetch('/api/youtube/videos' + (forceRefresh ? '?refresh=1&t=' + Date.now() : ''));
        if (!res.ok) return;
        const data = await res.json();
        if (data.success) {
          ytFeedData = data;
          const badge = document.getElementById('ytChannelStatsBadge');
          if (badge && data.channel) {
            badge.textContent = '@raoprime · ' + data.channel.subscribers + ' subscribers · ' + data.channel.videoCount + ' videos';
          }
          const hVal = document.getElementById('heroYtMetricVal');
          const hSub = document.getElementById('heroYtMetricSub');
          if (hVal && data.channel) hVal.textContent = data.channel.subscribers;
          if (hSub && data.channel) hSub.textContent = data.channel.videoCount + ' YouTube videos';
          switchYoutubeTab('all');
          if (forceRefresh) showToast('Music & YouTube synced (' + (data.musicSongs?.length || 0) + ' songs)');
        }
      } catch (e) {} finally {
        if (syncBtn) syncBtn.classList.remove('opacity-60');
      }
    }

    function escapeYtAttr(s) {
      return String(s || '').replace(/'/g, "\\\\'").replace(/"/g, '&quot;');
    }
    function escapeYtHtml(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function renderMostViewedRows(items) {
      return items.map((v, i) => {
        const title = escapeYtHtml(v.title);
        const safeJsTitle = escapeYtAttr(v.title);
        const thumb = 'https://i.ytimg.com/vi/' + encodeURIComponent(v.id) + '/hqdefault.jpg';
        const viewsText = formatYtViewsSafe(v);
        const ageText = escapeYtHtml(v.published || v.duration || 'Featured Release');
        const isFirst = i === 0;
        const badgeTag = viewsText ? 'POPULAR' : 'FEATURED';
        const badgeStyle = isFirst
          ? 'bg-[#FF0033]/18 text-[#FF8A80] border border-[#FF0033]/30'
          : 'bg-white/[0.07] text-[#E4E4E7] border border-white/[0.1]';

        return \`
          <button type="button" style="--yt-idx:\${i}" onclick="openVideoModal('\${safeJsTitle}', 'https://www.youtube.com/embed/\${encodeURIComponent(v.id)}?autoplay=1')" class="yt-popular-row \${isFirst ? 'yt-popular-row-top' : ''} text-left group cursor-pointer rounded-2xl p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-4 focus:outline-none">
            <div class="relative w-full sm:w-56 md:w-64 aspect-video rounded-xl overflow-hidden bg-[#141418] ring-1 ring-white/[0.08] shrink-0">
              <img src="\${thumb}" alt="\${title}" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300">
              <span class="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <span class="w-12 h-12 rounded-full bg-black/80 backdrop-blur-md border border-white/25 text-white flex items-center justify-center scale-90 group-hover:scale-100 transition-transform duration-200"><svg class="w-5 h-5 fill-current ml-0.5" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg></span>
              </span>
            </div>
            <div class="flex-1 min-w-0 space-y-1.5">
              <div class="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                <span class="px-2 py-0.5 rounded-full \${badgeStyle}">\${badgeTag}</span>
                <span class="text-[#8E918F]">\${ageText}</span>
              </div>
              <h4 class="font-display text-base sm:text-lg font-medium text-[#F1F1F1] line-clamp-2 leading-snug group-hover:text-white transition-colors">\${title}</h4>
              <p class="text-xs text-[#AAAAAA] flex items-center gap-1.5"><span>Raoprime</span> ${VERIFIED_SVG}</p>
            </div>
            \${viewsText ? \`
              <div class="yt-views-spotlight self-start sm:self-center px-3.5 py-2 rounded-xl flex items-center gap-2 shrink-0">
                <svg class="w-4 h-4 text-[#FF6B35] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>
                <div class="leading-tight">
                  <div class="text-sm font-bold text-white tabular-nums">\${escapeYtHtml(viewsText)}</div>
                  <div class="text-[10px] uppercase tracking-wider text-[#FFAB91] font-medium">Most Viewed</div>
                </div>
              </div>\` : ''}
          </button>\`;
      }).join('');
    }

    function renderLatestRows(items) {
      return items.map((v, i) => {
        const title = escapeYtHtml(v.title);
        const safeJsTitle = escapeYtAttr(v.title);
        const thumb = 'https://i.ytimg.com/vi/' + encodeURIComponent(v.id) + '/mqdefault.jpg';
        const viewsText = formatYtViewsSafe(v);
        const tagMeta = escapeYtHtml(v.published || v.duration || 'Latest Release');

        return \`
          <button type="button" style="--yt-idx:\${i}" onclick="openVideoModal('\${safeJsTitle}', 'https://www.youtube.com/embed/\${encodeURIComponent(v.id)}?autoplay=1')" class="yt-latest-row w-full text-left group cursor-pointer p-3 sm:px-4 sm:py-3.5 flex items-center gap-3.5 sm:gap-4 focus:outline-none">
            <div class="relative w-28 sm:w-40 aspect-video rounded-lg overflow-hidden bg-[#18181D] shrink-0">
              <img src="\${thumb}" alt="\${title}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300">
              <span class="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity"><svg class="w-4 h-4 text-white fill-current" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg></span>
            </div>
            <div class="flex-1 min-w-0 space-y-1">
              <h4 class="text-sm sm:text-[15px] font-medium text-[#F1F1F1] line-clamp-2 leading-snug">\${title}</h4>
              <p class="text-xs text-[#8E918F] flex flex-wrap items-center gap-1.5"><span>Raoprime</span> ${VERIFIED_SVG} <span>· \${tagMeta}</span>\${viewsText ? \`<span class="text-[#F1F1F1] font-medium">· \${escapeYtHtml(viewsText)}</span>\` : ''}</p>
            </div>
            <span class="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.05] group-hover:bg-white group-hover:text-[#0F0F0F] text-xs font-medium text-[#E4E4E7] transition-colors shrink-0">Watch <svg class="w-3 h-3 fill-current" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg></span>
          </button>\`;
      }).join('');
    }

    function switchYoutubeTab(mode) {
      const btnAll = document.getElementById('ytTabAll');
      const btnPop = document.getElementById('ytTabMostViewed');
      const btnLat = document.getElementById('ytTabLatest');
      const popSec = document.getElementById('ytMostViewedSection');
      const latSec = document.getElementById('ytLatestSection');
      const popList = document.getElementById('ytMostViewedList');
      const latList = document.getElementById('ytLatestList');
      if (!popList || !latList) return;

      const activeCls = 'px-4 py-2 rounded-full text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer transition-all';
      const idleCls = 'px-4 py-2 rounded-full text-xs font-medium bg-[#272727] hover:bg-[#3A3A3A] text-[#F1F1F1] cursor-pointer transition-all';
      if (btnAll) btnAll.className = mode === 'all' ? activeCls : idleCls;
      if (btnPop) btnPop.className = mode === 'mostViewed' ? activeCls : idleCls;
      if (btnLat) btnLat.className = mode === 'latest' ? activeCls : idleCls;

      if (popSec) popSec.classList.toggle('hidden', mode === 'latest');
      if (latSec) latSec.classList.toggle('hidden', mode === 'mostViewed');
      if (latSec) latSec.classList.toggle('border-t', mode === 'all');
      if (latSec) latSec.classList.toggle('pt-6', mode === 'all');

      if (!ytFeedData) return;
      const popular = (ytFeedData.longVideosMostViewed || ytFeedData.mostViewed || ytFeedData.featured || [])
        .filter(v => Number(v.views || 0) >= YT_VIEW_THRESHOLD && !v.isShort)
        .sort((a, b) => Number(b.views || 0) - Number(a.views || 0))
        .slice(0, mode === 'mostViewed' ? 8 : 5);
      const latest = (ytFeedData.longVideosLatest || ytFeedData.latest || [])
        .filter(v => !v.isShort)
        .slice(0, mode === 'latest' ? 10 : 6);

      if (popular.length) popList.innerHTML = renderMostViewedRows(popular);
      if (latest.length) latList.innerHTML = renderLatestRows(latest);
      if (typeof renderYoutubeShortsSection === 'function') {
        renderYoutubeShortsSection(activeShortsMode);
      }
      if (typeof renderYoutubeMusicCatalog === 'function') {
        renderYoutubeMusicCatalog();
      }
    }

    let islandDismissed = false;
    let isFormOrChatInView = false;

    function dismissDynamicIsland() {
      islandDismissed = true;
      updateDynamicIslandVisibility();
    }

    function isAnySensitiveSectionVisible() {
      const ids = ['music', 'demodrop', 'lounge-cta'];
      const vh = window.innerHeight || 900;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.85 && rect.bottom > 110) return true;
      }
      return false;
    }

    function updateDynamicIslandVisibility() {
      const island = document.getElementById('floatingDynamicIsland');
      if (!island) return;
      const inSensitive = isFormOrChatInView || isAnySensitiveSectionVisible();
      const shouldShow = isPlaying && !islandDismissed && !inSensitive && window.scrollY > 520;
      island.classList.toggle('translate-y-28', !shouldShow);
      island.classList.toggle('opacity-0', !shouldShow);
      island.classList.toggle('pointer-events-none', !shouldShow);
    }

    function setupScrollDynamicIsland() {
      window.addEventListener('scroll', updateDynamicIslandVisibility, { passive: true });
      const sensitiveZones = ['music', 'demodrop', 'lounge-cta'].map(id => document.getElementById(id)).filter(Boolean);
      if ('IntersectionObserver' in window && sensitiveZones.length) {
        const visibleSet = new Set();
        const obs = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) visibleSet.add(entry.target.id);
            else visibleSet.delete(entry.target.id);
          });
          isFormOrChatInView = visibleSet.size > 0;
          updateDynamicIslandVisibility();
        }, { threshold: 0.05 });
        sensitiveZones.forEach(el => obs.observe(el));
      }
      document.addEventListener('focusin', (e) => {
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
          isFormOrChatInView = true;
          updateDynamicIslandVisibility();
        }
      });
    }

    function selectGenre(btn) {
      document.querySelectorAll('.genre-chip').forEach(b => {
        b.className = 'genre-chip px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#282A2C] text-[#CCCCCC] hover:text-[#F1F1F1] cursor-pointer';
      });
      btn.className = 'genre-chip px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer';
      document.getElementById('demoGenreVal').value = btn.textContent;
    }

    let activeDemoObjectUrl = null;
    function handleFileChosen(input) {
      const file = input.files && input.files[0];
      if (!file) return;
      document.getElementById('demoFileLabel').textContent = 'Ready: ' + file.name;
      const previewWrap = document.getElementById('demoPreviewWrap');
      const previewAudio = document.getElementById('demoPreviewAudio');

      if (activeDemoObjectUrl) URL.revokeObjectURL(activeDemoObjectUrl);
      if (!file.name.toLowerCase().endsWith('.zip') && previewAudio && previewWrap) {
        activeDemoObjectUrl = URL.createObjectURL(file);
        previewAudio.src = activeDemoObjectUrl;
        previewWrap.classList.remove('hidden');
      } else if (previewWrap) {
        previewWrap.classList.add('hidden');
      }
    }

    function setupDemoDropDrag() {
      const zone = document.getElementById('demoDropZone');
      const fileInput = document.getElementById('demoFileInput');
      if (!zone || !fileInput) return;

      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.add('border-[#3EA6FF]');
      });
      zone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        zone.classList.remove('border-[#3EA6FF]');
      });
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        zone.classList.remove('border-[#3EA6FF]');
        if (e.dataTransfer?.files?.length) {
          fileInput.files = e.dataTransfer.files;
          handleFileChosen(fileInput);
        }
      });
    }

    async function handleDemoSubmit(e) {
      e.preventDefault();
      const artist = document.getElementById('demoArtistName').value.trim();
      const title = document.getElementById('demoTrackTitle').value.trim();
      const contactInfo = document.getElementById('demoContactInfo').value.trim();
      const genre = document.getElementById('demoGenreVal').value;
      const trackUrl = document.getElementById('demoTrackUrl').value.trim();
      const story = document.getElementById('demoStory').value.trim();
      const fileInput = document.getElementById('demoFileInput');
      const file = fileInput.files && fileInput.files[0];

      const alertBox = document.getElementById('demoSuccessAlert');
      const errBox = document.getElementById('demoErrorAlert');
      const submitBtn = document.getElementById('demoSubmitBtn');

      if (alertBox) alertBox.classList.add('hidden');
      if (errBox) errBox.classList.add('hidden');

      if (!file && !trackUrl) {
        if (errBox) {
          errBox.textContent = 'Attach an audio file (.mp3, .wav, .zip) or paste a track URL before sending.';
          errBox.classList.remove('hidden');
        }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Uploading to studio desk...';
      }

      try {
        const fd = new FormData();
        fd.append('artistName', artist);
        fd.append('trackTitle', title);
        fd.append('contactInfo', contactInfo);
        fd.append('genre', genre);
        fd.append('trackUrl', trackUrl);
        fd.append('story', story);
        if (file) fd.append('audioFile', file);

        const res = await fetch('/api/demos/submit', { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || 'Submission failed');
        }

        if (alertBox) alertBox.classList.remove('hidden');
        document.getElementById('demoFileLabel').textContent = 'Click or drop audio (.wav, .mp3, .m4a, .zip)';
        const previewWrap = document.getElementById('demoPreviewWrap');
        if (previewWrap) previewWrap.classList.add('hidden');
        e.target.reset();
        showToast('Demo received: ' + title);
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message;
          errBox.classList.remove('hidden');
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<i data-lucide="send" class="w-4 h-4"></i><span>Send Demo to Studio</span>';
          if (window.lucide) window.lucide.createIcons();
        }
      }
    }

    let ytmCatalogMode = 'all'; // 'all' | 'mostPlayed' | 'albums'
    let ytmSearchQuery = '';
    let activeYtmPlaylistSongs = [];
    let activeYtmIndex = -1;
    let activeShortsList = [];
    let activeShortModalIdx = -1;

    function openVideoModal(title, embedUrl, isShort, musicContext, shortIdx) {
      const dialog = document.getElementById('videoModalDialog');
      const wrap = document.getElementById('videoIframeWrap');
      const badge = document.getElementById('videoModalBadge');
      const musicBar = document.getElementById('videoModalMusicBar');
      const shortsBar = document.getElementById('videoModalShortsBar');
      const shortsCount = document.getElementById('videoModalShortsCount');
      const ytmLink = document.getElementById('videoModalYtmLink');
      if (dialog && wrap) {
        if (isShort) {
          dialog.className = 'w-full max-w-[390px] space-y-3 transition-all duration-200';
          wrap.className = 'w-full aspect-[9/16] max-h-[80vh] rounded-2xl overflow-hidden bg-black shadow-2xl ring-1 ring-white/[0.14] mx-auto';
        } else {
          dialog.className = 'w-full max-w-4xl space-y-3 transition-all duration-200';
          wrap.className = 'w-full aspect-video rounded-xl overflow-hidden bg-black shadow-2xl ring-1 ring-white/[0.1]';
        }
      }
      if (badge) {
        badge.textContent = musicContext ? 'YouTube Music' : 'Shorts';
        badge.classList.toggle('hidden', !isShort && !musicContext);
      }
      if (musicBar && ytmLink) {
        if (musicContext && musicContext.ytMusicUrl) {
          musicBar.classList.remove('hidden');
          ytmLink.href = musicContext.ytMusicUrl;
        } else {
          musicBar.classList.add('hidden');
          activeYtmIndex = -1;
        }
      }
      if (shortsBar) {
        const showShortsNav = Boolean(isShort) && activeShortsList.length > 1;
        shortsBar.classList.toggle('hidden', !showShortsNav);
        if (showShortsNav && shortsCount && typeof shortIdx === 'number') {
          activeShortModalIdx = shortIdx;
          shortsCount.textContent = (shortIdx + 1) + ' / ' + activeShortsList.length;
        } else if (!isShort) {
          activeShortModalIdx = -1;
        }
      }
      document.getElementById('videoModalTitle').textContent = title;
      document.getElementById('videoIframe').src = embedUrl;
      document.getElementById('videoLightboxModal').classList.remove('hidden');
    }

    function openShortFromList(idx) {
      const s = activeShortsList[idx];
      if (!s) return;
      openVideoModal(s.title || 'YouTube Short', 'https://www.youtube.com/embed/' + encodeURIComponent(s.id) + '?autoplay=1', true, null, idx);
    }

    function stepShortModal(delta) {
      if (!activeShortsList.length) return;
      const base = activeShortModalIdx >= 0 ? activeShortModalIdx : 0;
      const next = (base + delta + activeShortsList.length) % activeShortsList.length;
      openShortFromList(next);
    }

    let ytmDockWired = false;

    function fmtAudioSecs(s) {
      if (!isFinite(s) || s < 0) return '0:00';
      const m = Math.floor(s / 60);
      const sec = Math.floor(s % 60);
      return m + ':' + (sec < 10 ? '0' + sec : sec);
    }

    function updateYtmDockIcons(playing) {
      const p = document.getElementById('ytmDockPlaySvg');
      const q = document.getElementById('ytmDockPauseSvg');
      if (p) p.classList.toggle('hidden', playing);
      if (q) q.classList.toggle('hidden', !playing);
    }

    let ytmUsingYtBridge = false;
    let ytmBridgeMsgWired = false;
    let ytmBridgePlaying = false;
    let ytmCurrentSongId = '';

    function sendWebBridgeCmd(cmd, val) {
      const iframe = document.getElementById('ytmBridgeIframe');
      if (iframe && iframe.contentWindow) {
        try { iframe.contentWindow.postMessage(JSON.stringify({ rpCmd: cmd, val }), '*'); } catch (e) {}
      }
    }

    function stopYtmYtBridge() {
      ytmUsingYtBridge = false;
      ytmBridgePlaying = false;
      const wrap = document.getElementById('ytmDockEmbedWrap');
      if (wrap) {
        wrap.innerHTML = '';
        wrap.classList.add('hidden');
      }
    }

    function activateYtmIframeAudioFallback(videoId) {
      if (!videoId) return;
      ytmUsingYtBridge = true;
      ytmBridgePlaying = true;
      updateYtmDockIcons(true);
      const wrap = document.getElementById('ytmDockEmbedWrap');
      if (wrap) {
        const activeSong = activeYtmPlaylistSongs[activeYtmIndex] || null;
        wrap.style.backgroundImage = activeSong && activeSong.thumbnail ? 'url("' + activeSong.thumbnail + '")' : 'none';
        wrap.style.backgroundSize = 'cover';
        wrap.style.backgroundPosition = 'center';
        wrap.classList.remove('hidden');
        wrap.innerHTML = '<iframe id="ytmBridgeIframe" src="/embed/' + encodeURIComponent(videoId) + '?bridge=1&autoplay=1" class="w-full h-full border-0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>';
      }
      if (!ytmBridgeMsgWired) {
        ytmBridgeMsgWired = true;
        window.addEventListener('message', (ev) => {
          try {
            const d = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
            if (!d || d.type !== 'yt-bridge' || !ytmUsingYtBridge) return;
            const cur = Number(d.currentTime || 0);
            const dur = Number(d.duration || 0);
            const lbl = document.getElementById('ytmDockTime');
            const seek = document.getElementById('ytmDockSeek');
            if (lbl && dur > 0) lbl.textContent = fmtAudioSecs(cur) + ' / ' + fmtAudioSecs(dur);
            if (seek && dur > 0) seek.value = String(Math.round((cur / dur) * 100));
            if (d.event === 'state') {
              if (d.state === 1) { ytmBridgePlaying = true; updateYtmDockIcons(true); }
              else if (d.state === 2) { ytmBridgePlaying = false; updateYtmDockIcons(false); }
              else if (d.state === 0) {
                if (activeYtmPlaylistSongs.length > 1) stepMusicModal(1);
                else { ytmBridgePlaying = false; updateYtmDockIcons(false); }
              }
            }
          } catch (e) {}
        });
      }
    }

    function wireYtmAudioEvents() {
      if (ytmDockWired) return;
      const el = document.getElementById('ytMusicAudioEl');
      if (!el) return;
      ytmDockWired = true;
      el.addEventListener('play', () => {
        ytmUsingYtBridge = false;
        updateYtmDockIcons(true);
      });
      el.addEventListener('pause', () => {
        if (!ytmUsingYtBridge) updateYtmDockIcons(false);
      });
      el.addEventListener('timeupdate', () => {
        if (ytmUsingYtBridge) return;
        const cur = Number(el.currentTime || 0);
        const dur = Number(el.duration || 0);
        const lbl = document.getElementById('ytmDockTime');
        const seek = document.getElementById('ytmDockSeek');
        if (lbl) lbl.textContent = fmtAudioSecs(cur) + ' / ' + fmtAudioSecs(dur);
        if (seek && dur > 0) seek.value = String(Math.round((cur / dur) * 100));
      });
      el.addEventListener('ended', () => {
        if (ytmUsingYtBridge) return;
        if (activeYtmPlaylistSongs.length > 1) {
          stepMusicModal(1);
        } else {
          updateYtmDockIcons(false);
        }
      });
      el.addEventListener('error', () => {
        if (ytmCurrentSongId) {
          activateYtmIframeAudioFallback(ytmCurrentSongId);
        } else {
          updateYtmDockIcons(false);
        }
      });
    }

    function pauseYtmAudioOnly() {
      const el = document.getElementById('ytMusicAudioEl');
      if (el && !el.paused) el.pause();
      if (ytmUsingYtBridge) {
        sendWebBridgeCmd('pause');
        ytmBridgePlaying = false;
        updateYtmDockIcons(false);
      }
    }

    function toggleYtmAudioDock() {
      if (ytmUsingYtBridge) {
        if (ytmBridgePlaying) {
          sendWebBridgeCmd('pause');
          ytmBridgePlaying = false;
          updateYtmDockIcons(false);
        } else {
          if (typeof isPlaying !== 'undefined' && isPlaying && typeof toggleMainPlayer === 'function') toggleMainPlayer(false);
          sendWebBridgeCmd('play');
          ytmBridgePlaying = true;
          updateYtmDockIcons(true);
        }
        return;
      }
      const el = document.getElementById('ytMusicAudioEl');
      if (!el || !el.src) return;
      if (el.paused) {
        if (typeof isPlaying !== 'undefined' && isPlaying && typeof toggleMainPlayer === 'function') {
          toggleMainPlayer(false);
        }
        el.play().catch(() => activateYtmIframeAudioFallback(ytmCurrentSongId));
      } else {
        el.pause();
      }
    }

    function seekYtmAudioDock(pctVal) {
      if (ytmUsingYtBridge) {
        sendWebBridgeCmd('seek', (Number(pctVal || 0) / 100) * 180);
        return;
      }
      const el = document.getElementById('ytMusicAudioEl');
      if (!el || !isFinite(el.duration) || el.duration <= 0) return;
      el.currentTime = (Number(pctVal || 0) / 100) * el.duration;
    }

    function closeYtmAudioDock() {
      const el = document.getElementById('ytMusicAudioEl');
      const dock = document.getElementById('ytmAudioDock');
      stopYtmYtBridge();
      ytmCurrentSongId = '';
      if (el) {
        el.pause();
        el.removeAttribute('src');
        el.load();
      }
      if (dock) dock.classList.add('hidden');
      activeYtmIndex = -1;
    }

    function playYtmAudioTrack(song) {
      if (!song || !song.id) return;
      wireYtmAudioEvents();
      stopYtmYtBridge();
      ytmCurrentSongId = song.id;
      if (typeof isPlaying !== 'undefined' && isPlaying && typeof toggleMainPlayer === 'function') {
        toggleMainPlayer(false);
      }
      if (typeof dismissDynamicIsland === 'function') dismissDynamicIsland();
      const dock = document.getElementById('ytmAudioDock');
      const thumb = document.getElementById('ytmDockThumb');
      const title = document.getElementById('ytmDockTitle');
      const artist = document.getElementById('ytmDockArtist');
      const timeEl = document.getElementById('ytmDockTime');
      const seekEl = document.getElementById('ytmDockSeek');
      const extLink = document.getElementById('ytmDockExtLink');
      const el = document.getElementById('ytMusicAudioEl');
      if (thumb) thumb.src = song.thumbnail || '/assets/rp-logo.jpg';
      if (title) title.textContent = song.title || 'Raoprime Music';
      if (artist) artist.textContent = (song.artist || 'Raoprime') + (song.duration ? ' · ' + song.duration : '');
      if (timeEl) timeEl.textContent = '0:00 / ' + (song.duration || '0:00');
      if (seekEl) seekEl.value = '0';
      if (extLink) extLink.href = song.ytMusicUrl || ('https://music.youtube.com/watch?v=' + encodeURIComponent(song.id));
      if (dock) dock.classList.remove('hidden');

      const isLocal = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
      const useDirectAudio = ytFeedData ? Boolean(ytFeedData.directAudioAvailable) : isLocal;
      if (useDirectAudio && el) {
        el.src = '/api/youtube/audio/' + encodeURIComponent(song.id);
        el.play().catch(() => activateYtmIframeAudioFallback(song.id));
      } else {
        if (el) { el.pause(); el.removeAttribute('src'); }
        activateYtmIframeAudioFallback(song.id);
      }
      if ('mediaSession' in navigator) {
        try {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: song.title || 'Raoprime Music',
            artist: song.artist || 'Raoprime',
            album: song.album || 'YouTube Music',
            artwork: [{ src: song.thumbnail || '/assets/rp-logo.jpg', sizes: '512x512', type: 'image/jpeg' }]
          });
        } catch (e) {}
      }
    }

    function openYoutubeMusicStaticSong(id, title, artist, thumbnail, duration) {
      const staticItem = {
        id: id,
        title: title,
        artist: artist,
        thumbnail: thumbnail,
        duration: duration,
        ytMusicUrl: 'https://music.youtube.com/watch?v=' + encodeURIComponent(id)
      };
      if (!activeYtmPlaylistSongs.length) {
        activeYtmPlaylistSongs = [staticItem];
      }
      activeYtmIndex = Math.max(0, activeYtmPlaylistSongs.findIndex((s) => s.id === id));
      playYtmAudioTrack(staticItem);
    }

    function openYoutubeMusicSong(idx) {
      const list = activeYtmPlaylistSongs.length ? activeYtmPlaylistSongs : getFilteredYtmSongs();
      const s = list[idx];
      if (!s) return;
      activeYtmPlaylistSongs = list;
      activeYtmIndex = idx;
      playYtmAudioTrack(s);
    }

    function stepMusicModal(delta) {
      const list = activeYtmPlaylistSongs.length ? activeYtmPlaylistSongs : getFilteredYtmSongs();
      if (!list.length) return;
      const base = activeYtmIndex >= 0 ? activeYtmIndex : 0;
      const next = (base + delta + list.length) % list.length;
      openYoutubeMusicSong(next);
    }

    function getFilteredYtmSongs() {
      if (!ytFeedData) return [];
      const base = ytmCatalogMode === 'mostPlayed'
        ? (ytFeedData.musicMostPlayed || ytFeedData.musicSongs || [])
        : (ytFeedData.musicSongs || ytFeedData.musicMostPlayed || []);
      const q = ytmSearchQuery.trim().toLowerCase();
      if (!q) return base;
      return base.filter((s) =>
        (s.title || '').toLowerCase().includes(q) || (s.artist || '').toLowerCase().includes(q)
      );
    }

    function filterYoutubeMusicCatalog(val) {
      ytmSearchQuery = String(val || '');
      renderYoutubeMusicCatalog();
    }

    function switchYoutubeMusicTab(mode) {
      ytmCatalogMode = mode;
      const btns = { all: 'ytmTabAll', mostPlayed: 'ytmTabTop', albums: 'ytmTabAlbums' };
      const act = 'px-4 py-1.5 rounded-full text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer transition-all';
      const idl = 'px-4 py-1.5 rounded-full text-xs font-medium bg-[#272727] hover:bg-[#3A3A3A] text-[#F1F1F1] cursor-pointer transition-all';
      Object.entries(btns).forEach(([k, id]) => {
        const el = document.getElementById(id);
        if (el) el.className = mode === k ? act : idl;
      });
      renderYoutubeMusicCatalog();
    }

    function renderYoutubeMusicCatalog() {
      if (!ytFeedData) return;
      const grid = document.getElementById('ytMusicSongsGrid');
      const albWrap = document.getElementById('ytMusicAlbumsWrap');
      const albGrid = document.getElementById('ytMusicAlbumsGrid');
      const countLbl = document.getElementById('ytmCountLabel');
      if (!grid) return;

      const songs = getFilteredYtmSongs().slice(0, ytmSearchQuery ? 24 : (ytmCatalogMode === 'mostPlayed' ? 12 : 12));
      activeYtmPlaylistSongs = songs;
      const albums = Array.isArray(ytFeedData.musicAlbums) ? ytFeedData.musicAlbums : [];

      if (countLbl) {
        countLbl.textContent = ytmCatalogMode === 'albums'
          ? albums.length + ' Albums on YouTube Music'
          : songs.length + ' Songs on YouTube Music';
      }

      if (ytmCatalogMode === 'albums') {
        grid.classList.add('hidden');
      } else {
        grid.classList.remove('hidden');
        if (songs.length === 0) {
          grid.innerHTML = '<div class="col-span-full py-8 text-center text-xs text-[#8E918F]">No matching YouTube Music songs found.</div>';
        } else {
          grid.innerHTML = songs.map((s, i) => {
            const title = escapeYtHtml(s.title);
            const artist = escapeYtHtml((s.artist || 'Raoprime') + (s.duration ? ' · ' + s.duration : ''));
            const thumb = escapeYtHtml(s.thumbnail || ('https://i.ytimg.com/vi/' + encodeURIComponent(s.id) + '/hqdefault.jpg'));
            const plays = s.showPlays && s.playsLabel ? escapeYtHtml(s.playsLabel) : '';
            const isTop = s.rank === 1;
            const badgeCls = isTop
              ? 'border border-[#FF6B35]/50 text-[#FFD54F]'
              : 'border border-white/15 text-white';

            return \`
              <button type="button" style="--yt-idx:\${i}" onclick="openYoutubeMusicSong(\${i})" class="yt-surface-card p-3 rounded-2xl text-left group cursor-pointer flex sm:flex-col gap-3.5 hover:border-white/25 transition-all">
                <div class="relative w-20 h-20 sm:w-full sm:h-auto sm:aspect-square rounded-xl overflow-hidden bg-[#141418] shrink-0">
                  <img src="\${thumb}" alt="\${title}" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300">
                  <span class="hidden sm:flex absolute bottom-2.5 right-2.5 w-10 h-10 rounded-full bg-[#FF0033] text-white items-center justify-center shadow-xl opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200"><svg class="w-4 h-4 fill-current ml-0.5" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg></span>
                  \${plays ? \`<span class="hidden sm:inline-block absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 \${badgeCls} text-[10px] font-semibold">\${plays}</span>\` : ''}
                </div>
                <div class="min-w-0 flex-1 space-y-1">
                  <h4 class="text-sm font-semibold text-[#F1F1F1] truncate">\${title}</h4>
                  <p class="text-xs text-[#AAAAAA] truncate">\${artist}</p>
                  \${plays ? \`<span class="inline-block sm:hidden text-[11px] font-semibold \${isTop ? 'text-[#FFD54F]' : 'text-[#FF8A80]'}">\${plays}</span>\` : ''}
                </div>
              </button>\`;
          }).join('');
        }
      }

      if (albWrap && albGrid) {
        const showAlbs = albums.length > 0 && (ytmCatalogMode === 'albums' || ytmCatalogMode === 'all') && !ytmSearchQuery;
        albWrap.classList.toggle('hidden', !showAlbs);
        if (showAlbs) {
          albGrid.innerHTML = albums.map((a) => {
            const safeTitle = escapeYtHtml(a.title);
            const safeArtist = escapeYtHtml((a.artist || 'Raoprime') + ' · ' + (a.trackCount || 0) + ' tracks');
            const thumb = escapeYtHtml(a.thumbnail || '/assets/rp-logo.jpg');
            const first = (a.tracks && a.tracks[0]) || null;
            const ytmHref = escapeYtHtml(a.ytMusicUrl || 'https://music.youtube.com');
            const clickAttr = first
              ? \`onclick="openYoutubeMusicStaticSong('\${escapeYtAttr(first.id)}', '\${escapeYtAttr(first.title)}', '\${escapeYtAttr(a.artist || 'Raoprime')}', '\${escapeYtAttr(thumb)}', '\${escapeYtAttr(first.duration || '')}')"\`
              : \`onclick="window.open('\${escapeYtAttr(ytmHref)}','_blank')"\`;
            return \`
              <div class="yt-surface-card p-3.5 rounded-2xl flex items-center gap-4 hover:border-white/25 transition-all">
                <button type="button" \${clickAttr} class="relative w-20 h-20 rounded-xl overflow-hidden bg-[#141418] shrink-0 cursor-pointer group">
                  <img src="\${thumb}" alt="\${safeTitle}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform">
                  <span class="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 group-hover:opacity-100 transition-opacity"><svg class="w-5 h-5 text-white fill-current" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg></span>
                </button>
                <div class="min-w-0 flex-1 space-y-1">
                  <span class="text-[10px] font-bold uppercase tracking-wider text-[#FF8A80]">\${escapeYtHtml(a.sub || 'Album')}</span>
                  <h4 class="text-sm font-semibold text-[#F1F1F1] truncate">\${safeTitle}</h4>
                  <p class="text-xs text-[#AAAAAA] truncate">\${safeArtist}</p>
                </div>
                <a href="\${ytmHref}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-full bg-white/[0.08] hover:bg-[#FF0033] text-xs font-medium text-white shrink-0 transition-colors">Play Album</a>
              </div>\`;
          }).join('');
        }
      }
    }

    function closeVideoModal() {
      document.getElementById('videoIframe').src = '';
      document.getElementById('videoLightboxModal').classList.add('hidden');
    }

    let toastTimer = null;
    function showToast(text) {
      const toast = document.getElementById('toast');
      if (!toast) return;
      toast.textContent = text;
      toast.classList.remove('hidden');
      toast.style.opacity = '1';
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.classList.add('hidden'), 300);
      }, 2800);
    }

    let homeProfileState = { name: '', role: 'Indie Vocalist', bio: '', phoneNumber: '', email: '', photoUrl: null };
    let homeAvatarDraft = undefined;

    function getOrInitVisitorRoomId() {
      let id = localStorage.getItem('raoprime_client');
      if (!id) {
        id = 'client_' + Math.random().toString(36).slice(2, 7);
        try { localStorage.setItem('raoprime_client', id); } catch (e) {}
      }
      return id;
    }

    function applyHomeProfileUI() {
      const displayName = (homeProfileState.name && homeProfileState.name.trim()) ? homeProfileState.name.trim() : 'Guest Artist';
      const roomId = getOrInitVisitorRoomId();
      const initChar = (displayName !== 'Guest Artist' ? displayName : roomId).charAt(0).toUpperCase();
      const activePhoto = homeAvatarDraft !== undefined ? homeAvatarDraft : homeProfileState.photoUrl;

      const setAv = (imgId, initId, url) => {
        const img = document.getElementById(imgId);
        const ini = document.getElementById(initId);
        if (ini) ini.textContent = initChar;
        if (url) {
          if (img) { img.src = url; img.classList.remove('hidden'); }
          if (ini) ini.classList.add('hidden');
        } else {
          if (img) { img.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; img.classList.add('hidden'); }
          if (ini) ini.classList.remove('hidden');
        }
      };

      setAv('homeNavAvatarImg', 'homeNavAvatarInitial', homeProfileState.photoUrl);
      setAv('homeModalAvatarImg', 'homeModalAvatarInitial', activePhoto);

      const authHandle = (typeof homeAuthUser !== 'undefined' && homeAuthUser && homeAuthUser.username)
        ? ('@' + homeAuthUser.username)
        : '';
      const navName = document.getElementById('homeNavUserName');
      if (navName) navName.textContent = authHandle || (homeProfileState.name ? displayName : 'Sign in');

      const prevName = document.getElementById('homePreviewName');
      const prevHandle = document.getElementById('homePreviewHandle');
      const syncCodeEl = document.getElementById('homeSyncRoomCode');
      const rmBtn = document.getElementById('homeRemovePhotoBtn');
      const shownHandle = authHandle || ('@' + roomId);
      if (prevName) prevName.textContent = displayName;
      if (prevHandle) prevHandle.textContent = (homeProfileState.role && homeProfileState.name) ? (homeProfileState.role + ' · ' + shownHandle) : shownHandle;
      if (syncCodeEl) syncCodeEl.textContent = '@' + roomId + ' · Paste in Raoprime App → You';
      if (rmBtn) rmBtn.classList.toggle('hidden', !activePhoto);

      // Prefill Demo Drop desk if fields are blank
      const artistIn = document.getElementById('demoArtistName');
      const contactIn = document.getElementById('demoContactInfo');
      if (artistIn && !artistIn.value && homeProfileState.name) artistIn.value = homeProfileState.name;
      if (contactIn && !contactIn.value && (homeProfileState.phoneNumber || homeProfileState.email)) {
        contactIn.value = homeProfileState.phoneNumber || homeProfileState.email;
      }
    }

    async function initHomeUserProfile() {
      try {
        const cached = JSON.parse(localStorage.getItem('raoprime_profile') || 'null');
        if (cached) homeProfileState = { ...homeProfileState, ...cached };
      } catch (e) {}
      applyHomeProfileUI();

      try {
        const roomId = getOrInitVisitorRoomId();
        const res = await fetch('/api/chat/verification?chatId=' + encodeURIComponent(roomId));
        const d = await res.json();
        if (d.success) {
          homeProfileState = {
            ...homeProfileState,
            name: d.name || homeProfileState.name || '',
            role: d.role || homeProfileState.role || 'Indie Vocalist',
            bio: d.bio || homeProfileState.bio || '',
            phoneNumber: d.phoneNumber || homeProfileState.phoneNumber || '',
            email: d.email || homeProfileState.email || '',
            photoUrl: d.photoUrl !== undefined ? d.photoUrl : homeProfileState.photoUrl
          };
          try { localStorage.setItem('raoprime_profile', JSON.stringify(homeProfileState)); } catch (e) {}
          applyHomeProfileUI();
        }
      } catch (e) {}
    }

    function openHomeProfileModal() {
      homeAvatarDraft = undefined;
      document.getElementById('hpNameInput').value = homeProfileState.name || '';
      document.getElementById('hpRoleInput').value = homeProfileState.role || 'Indie Vocalist';
      document.getElementById('hpBioInput').value = homeProfileState.bio || '';
      document.getElementById('hpPhoneInput').value = homeProfileState.phoneNumber || '';
      document.getElementById('hpEmailInput').value = homeProfileState.email || '';
      applyHomeProfileUI();
      document.getElementById('homeProfileModal').classList.remove('hidden');
      if (window.lucide) window.lucide.createIcons();
    }

    function closeHomeProfileModal() {
      homeAvatarDraft = undefined;
      document.getElementById('homeProfileModal').classList.add('hidden');
      applyHomeProfileUI();
    }

    function handleHomeAvatarUpload(input) {
      const file = input?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 256;
          canvas.height = 256;
          const minSide = Math.min(img.width, img.height);
          canvas.getContext('2d').drawImage(img, (img.width - minSide) / 2, (img.height - minSide) / 2, minSide, minSide, 0, 0, 256, 256);
          homeAvatarDraft = canvas.toDataURL('image/jpeg', 0.86);
          applyHomeProfileUI();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
      input.value = '';
    }

    function removeHomeProfilePhoto() {
      homeAvatarDraft = null;
      applyHomeProfileUI();
    }

    function copyHomeSyncRoomCode() {
      const roomId = getOrInitVisitorRoomId();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(roomId).then(() => {
          showToast('Room ID @' + roomId + ' copied for Mobile App sync');
        }).catch(() => {});
      }
    }

    async function saveHomeProfile(e) {
      e.preventDefault();
      const btn = document.getElementById('hpSaveBtn');
      if (btn) { btn.disabled = true; btn.textContent = 'Saving...'; }

      const roomId = getOrInitVisitorRoomId();
      const payload = {
        chatId: roomId,
        name: document.getElementById('hpNameInput').value.trim(),
        role: document.getElementById('hpRoleInput').value,
        bio: document.getElementById('hpBioInput').value.trim(),
        phoneNumber: document.getElementById('hpPhoneInput').value.trim(),
        email: document.getElementById('hpEmailInput').value.trim()
      };
      if (homeAvatarDraft !== undefined) payload.photoUrl = homeAvatarDraft;

      try {
        const res = await fetch('/api/chat/profile/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.error || 'Could not save');
        homeProfileState = {
          ...homeProfileState,
          name: data.profile?.name || '',
          role: data.profile?.role || payload.role,
          bio: data.profile?.bio || '',
          phoneNumber: data.profile?.phoneNumber || '',
          email: data.profile?.email || '',
          photoUrl: data.profile?.photoUrl !== undefined ? data.profile.photoUrl : homeProfileState.photoUrl
        };
        homeAvatarDraft = undefined;
        try { localStorage.setItem('raoprime_profile', JSON.stringify(homeProfileState)); } catch (e2) {}
        applyHomeProfileUI();
        closeHomeProfileModal();
        showToast('User profile updated');
      } catch (err) {
        showToast(err.message || 'Save failed');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Save Profile'; }
      }
    }

    async function openHomeSupportModal() {
      const m = document.getElementById('homeSupportModal');
      if (m) m.classList.remove('hidden');
      if (window.lucide) window.lucide.createIcons();
      const diagEl = document.getElementById('hsDiagLine');
      try {
        const t0 = Date.now();
        const r = await fetch('/api/support/diagnostics');
        const d = await r.json();
        const ms = Math.max(1, Date.now() - t0);
        if (diagEl && d.success) {
          diagEl.textContent = 'Operational · ' + ms + ' ms · Response ' + (d.responseSla || 'Under 2 hrs');
        }
      } catch (e) {
        if (diagEl) diagEl.textContent = 'Studio desk available — submit below';
      }
    }

    function closeHomeSupportModal() {
      const m = document.getElementById('homeSupportModal');
      if (m) m.classList.add('hidden');
    }

    async function submitHomeSupportTicket(e) {
      e.preventDefault();
      const btn = document.getElementById('hsSubmitBtn');
      if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
      try {
        const roomId = getOrInitVisitorRoomId();
        const res = await fetch('/api/support/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chatId: roomId,
            category: document.getElementById('hsCategory').value,
            priority: 'standard',
            subject: document.getElementById('hsSubject').value.trim(),
            description: document.getElementById('hsDescription').value.trim(),
            contact: homeProfileState.email || homeProfileState.phoneNumber || '',
            escalateToChat: true,
            diagnostics: { platform: 'web', appVersion: '5.6.0', serverMode: 'production', wsStatus: 'web' }
          })
        });
        const d = await res.json();
        if (!res.ok || !d.success) throw new Error(d.error || 'Could not submit ticket');
        document.getElementById('hsSubject').value = '';
        document.getElementById('hsDescription').value = '';
        closeHomeSupportModal();
        showToast('Support Ticket #' + d.ticket.ticketCode + ' logged');
      } catch (err) {
        showToast(err.message || 'Submission failed');
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = 'Submit Ticket'; }
      }
    }

    // =========================================================================
    // 12. YOUTUBE SHORTS RENDERER, SMOOTH SCROLL REVEALS & @USERNAME AUTH
    // =========================================================================
    let activeShortsMode = 'all';
    let homeAuthMode = 'profile'; // 'profile' | 'login' | 'register'
    let homeAuthUser = null;
    let homeUsernameCheckTimer = null;

    function scrollShortsRail(dir) {
      const rail = document.getElementById('ytShortsMostList');
      if (rail) rail.scrollBy({ left: dir * 420, behavior: 'smooth' });
    }

    function renderShortsCards(items, isMostViewedSection, baseOffset = 0) {
      return items.map((s, i) => {
        const title = escapeYtHtml(s.title);
        const listIdx = baseOffset + i;
        const thumb = 'https://i.ytimg.com/vi/' + encodeURIComponent(s.id) + '/hqdefault.jpg';
        const viewsText = formatYtViewsSafe(s);
        const badgeText = viewsText ? viewsText : 'SHORT';
        const isHot = isMostViewedSection && i === 0 && Boolean(viewsText);
        const badgeClass = isHot
          ? 'bg-black/80 border border-[#FF6B35]/55 text-[#FFD54F]'
          : isMostViewedSection && viewsText
            ? 'bg-black/80 border border-white/20 text-white'
            : 'bg-black/75 border border-white/10 text-[#D4D4D8]';
        const ringClass = isHot
          ? 'ring-1 ring-[#FF6B35]/45'
          : 'ring-1 ring-white/[0.1] group-hover:ring-white/25';

        return \`
          <button type="button" style="--yt-idx:\${i}" onclick="openShortFromList(\${listIdx})" class="yt-short-card \${isHot ? 'yt-short-card-top' : ''} group text-left cursor-pointer focus:outline-none">
            <div class="relative aspect-[9/16] rounded-2xl overflow-hidden bg-[#141418] \${ringClass} transition-all">
              <img src="\${thumb}" alt="\${title}" loading="lazy" class="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-300">
              <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"></div>
              <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-sm \${badgeClass}">\${escapeYtHtml(badgeText)}</span>
              <span class="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                <span class="w-11 h-11 rounded-full bg-black/80 backdrop-blur-md border border-white/25 text-white flex items-center justify-center scale-90 group-hover:scale-100 transition-transform"><svg class="w-4 h-4 fill-current ml-0.5" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg></span>
              </span>
              <div class="absolute bottom-2.5 inset-x-2.5 space-y-1">
                <div class="text-xs font-semibold text-white line-clamp-2 leading-snug">\${title}</div>
                \${!isMostViewedSection && viewsText ? \`<div class="text-[10px] text-[#D4D4D8]">\${escapeYtHtml(viewsText)}</div>\` : ''}
              </div>
            </div>
          </button>\`;
      }).join('');
    }

    function renderYoutubeShortsSection(mode) {
      if (!ytFeedData) return;
      const mostList = document.getElementById('ytShortsMostList');
      const latList = document.getElementById('ytShortsLatestList');
      const rawMost = Array.isArray(ytFeedData.shortsMostViewed) ? ytFeedData.shortsMostViewed
        : (Array.isArray(ytFeedData.shorts) ? ytFeedData.shorts.filter(s => Number(s.views || 0) >= YT_VIEW_THRESHOLD) : []);
      const popShorts = rawMost
        .filter(s => Number(s.views || 0) >= YT_VIEW_THRESHOLD)
        .sort((a, b) => Number(b.views || 0) - Number(a.views || 0))
        .slice(0, mode === 'mostViewed' ? 14 : 10);

      const popIds = new Set(popShorts.map(s => s.id));
      const rawLat = Array.isArray(ytFeedData.shortsLatest) ? ytFeedData.shortsLatest
        : (Array.isArray(ytFeedData.shorts) ? ytFeedData.shorts : []);
      const latShorts = rawLat.filter(s => mode === 'latest' || !popIds.has(s.id)).slice(0, mode === 'latest' ? 14 : 8);

      activeShortsList = mode === 'mostViewed'
        ? popShorts
        : mode === 'latest'
          ? latShorts
          : [...popShorts, ...latShorts];
      const latOffset = mode === 'all' ? popShorts.length : 0;

      if (mostList && popShorts.length) mostList.innerHTML = renderShortsCards(popShorts, true, 0);
      if (latList && latShorts.length) latList.innerHTML = renderShortsCards(latShorts, false, latOffset);
    }

    function switchShortsTab(mode) {
      activeShortsMode = mode;
      const btnAll = document.getElementById('ytShortsTabAll');
      const btnMost = document.getElementById('ytShortsTabMost');
      const btnLat = document.getElementById('ytShortsTabLatest');
      const mostWrap = document.getElementById('ytShortsMostWrap');
      const latWrap = document.getElementById('ytShortsLatestWrap');

      const activeCls = 'px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer transition-all';
      const idleCls = 'px-3.5 py-1.5 rounded-full text-xs font-medium bg-[#272727] hover:bg-[#3A3A3A] text-[#F1F1F1] cursor-pointer transition-all';
      if (btnAll) btnAll.className = mode === 'all' ? activeCls : idleCls;
      if (btnMost) btnMost.className = mode === 'mostViewed' ? activeCls : idleCls;
      if (btnLat) btnLat.className = mode === 'latest' ? activeCls : idleCls;

      if (mostWrap) mostWrap.classList.toggle('hidden', mode === 'latest');
      if (latWrap) latWrap.classList.toggle('hidden', mode === 'mostViewed');
      renderYoutubeShortsSection(mode);
    }

    function initYoutubeScrollEnvironment() {
      if (!document.getElementById('ytScrollProgress')) {
        const bar = document.createElement('div');
        bar.id = 'ytScrollProgress';
        document.body.prepend(bar);
      }
      const updateBar = () => {
        const bar = document.getElementById('ytScrollProgress');
        if (!bar) return;
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const pct = Math.min(100, Math.max(0, (window.scrollY / max) * 100));
        bar.style.width = pct.toFixed(1) + '%';
      };
      window.addEventListener('scroll', updateBar, { passive: true });
      updateBar();

      const sections = Array.from(document.querySelectorAll('main > section, body > section')).slice(1);
      if ('IntersectionObserver' in window && sections.length) {
        const revObs = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (entry.isIntersecting) {
              entry.target.classList.add('yt-revealed');
              revObs.unobserve(entry.target);
            }
          });
        }, { threshold: 0.06, rootMargin: '0px 0px -40px 0px' });
        sections.forEach(sec => {
          sec.setAttribute('data-yt-reveal', '1');
          revObs.observe(sec);
        });
      }

      const jumpLinks = Array.from(document.querySelectorAll('#stickyJumpRail [data-jump-target]'));
      if ('IntersectionObserver' in window && jumpLinks.length) {
        const activeJumpCls = 'jump-chip px-3 py-1 rounded-full text-xs font-medium bg-[#F1F1F1] text-[#0F0F0F] whitespace-nowrap transition-colors';
        const idleJumpCls = 'jump-chip px-3 py-1 rounded-full text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white whitespace-nowrap transition-colors';
        const spyObs = new IntersectionObserver((entries) => {
          const vis = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (!vis || !vis.target.id) return;
          jumpLinks.forEach(el => {
            el.className = el.getAttribute('data-jump-target') === vis.target.id ? activeJumpCls : idleJumpCls;
          });
        }, { threshold: 0.25, rootMargin: '-80px 0px -45% 0px' });
        jumpLinks.forEach(el => {
          const t = document.getElementById(el.getAttribute('data-jump-target'));
          if (t) spyObs.observe(t);
        });
      }

      window.addEventListener('keydown', (ev) => {
        const modal = document.getElementById('videoLightboxModal');
        if (!modal || modal.classList.contains('hidden')) return;
        if (ev.key === 'Escape') closeVideoModal();
        else if (ev.key === 'ArrowRight' && activeShortModalIdx >= 0) stepShortModal(1);
        else if (ev.key === 'ArrowLeft' && activeShortModalIdx >= 0) stepShortModal(-1);
      });
    }

    function togglePasswordEye(inputId) {
      const el = document.getElementById(inputId);
      if (!el) return;
      el.type = el.type === 'password' ? 'text' : 'password';
    }

    function getHomeAuthToken() {
      try { return localStorage.getItem('raoprime_auth_token') || ''; } catch (e) { return ''; }
    }

    function setHomeAuthToken(token) {
      try {
        if (token) localStorage.setItem('raoprime_auth_token', token);
        else localStorage.removeItem('raoprime_auth_token');
      } catch (e) {}
    }

    function renderHomeAccountChip() {
      const chip = document.getElementById('homeAuthStatusChip');
      const navName = document.getElementById('homeNavUserName');
      const secBox = document.getElementById('homeSignedInActionsBox');
      if (homeAuthUser && homeAuthUser.username) {
        if (chip) { chip.textContent = '@' + homeAuthUser.username; chip.classList.remove('hidden'); }
        if (navName) navName.textContent = '@' + homeAuthUser.username;
        if (secBox) secBox.classList.remove('hidden');
      } else {
        if (chip) chip.classList.add('hidden');
        if (navName && (!homeProfileState.name || homeProfileState.name === 'Guest Artist')) {
          navName.textContent = 'Sign in';
        }
        if (secBox) secBox.classList.add('hidden');
      }
    }

    function switchHomeModalTab(mode) {
      homeAuthMode = mode;
      const pForm = document.getElementById('homeProfileForm');
      const aForm = document.getElementById('homeAuthForm');
      const tProf = document.getElementById('homeTabProfileBtn');
      const tLog = document.getElementById('homeTabLoginBtn');
      const tReg = document.getElementById('homeTabRegisterBtn');
      const errEl = document.getElementById('homeAuthError');
      if (errEl) errEl.classList.add('hidden');

      const activeTabCls = 'flex-1 py-1.5 rounded-xl text-xs font-semibold bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer transition-all';
      const idleTabCls = 'flex-1 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white cursor-pointer transition-all';
      if (tProf) tProf.className = mode === 'profile' ? activeTabCls : idleTabCls;
      if (tLog) tLog.className = mode === 'login' ? activeTabCls : idleTabCls;
      if (tReg) tReg.className = mode === 'register' ? activeTabCls : idleTabCls;

      const isAuth = mode === 'login' || mode === 'register';
      if (pForm) pForm.classList.toggle('hidden', isAuth);
      if (aForm) aForm.classList.toggle('hidden', !isAuth);

      const dnGrp = document.getElementById('authDisplayNameGroup');
      const linkRow = document.getElementById('authLinkChatRow');
      const btn = document.getElementById('homeAuthSubmitBtn');
      const st = document.getElementById('authUsernameStatus');
      const passIn = document.getElementById('authPasswordInput');
      if (dnGrp) dnGrp.classList.toggle('hidden', mode !== 'register');
      if (linkRow) {
        linkRow.classList.toggle('hidden', mode !== 'register');
        linkRow.classList.toggle('flex', mode === 'register');
      }
      if (btn) btn.textContent = mode === 'register' ? 'Create Account' : 'Sign in';
      if (passIn) passIn.autocomplete = mode === 'register' ? 'new-password' : 'current-password';
      if (st) { st.textContent = ''; st.className = 'text-[11px] font-medium text-[#8E918F]'; }
      if (mode === 'register') onHomeUsernameInput();
    }

    function onHomeUsernameInput() {
      const inp = document.getElementById('authUsernameInput');
      const st = document.getElementById('authUsernameStatus');
      if (!inp || !st) return;
      const raw = inp.value.trim().toLowerCase().replace(/^@+/, '');
      if (homeAuthMode !== 'register' || !raw) { st.textContent = ''; return; }
      if (!/^[a-z][a-z0-9_.-]{2,31}$/.test(raw) || /\.\./.test(raw) || /[._-]$/.test(raw)) {
        st.textContent = '3-32 chars (a-z, 0-9, _, -, .)';
        st.className = 'text-[11px] font-medium text-[#FBBF24]';
        return;
      }
      st.textContent = 'Checking...';
      st.className = 'text-[11px] font-medium text-[#AAAAAA]';
      clearTimeout(homeUsernameCheckTimer);
      homeUsernameCheckTimer = setTimeout(async () => {
        try {
          const r = await fetch('/api/auth/check-username?username=' + encodeURIComponent(raw));
          const d = await r.json();
          if (inp.value.trim().toLowerCase().replace(/^@+/, '') !== raw) return;
          if (d.available) {
            st.textContent = '@' + d.normalized + ' available';
            st.className = 'text-[11px] font-semibold text-[#4ADE80]';
          } else {
            st.textContent = d.reason || 'Unavailable';
            st.className = 'text-[11px] font-medium text-[#F87171]';
          }
        } catch (e) { st.textContent = ''; }
      }, 240);
    }

    async function submitHomeAuth(e) {
      e.preventDefault();
      const errEl = document.getElementById('homeAuthError');
      const btn = document.getElementById('homeAuthSubmitBtn');
      const username = (document.getElementById('authUsernameInput')?.value || '').trim();
      const password = document.getElementById('authPasswordInput')?.value || '';
      const displayName = (document.getElementById('authDisplayNameInput')?.value || '').trim();
      const linkChat = Boolean(document.getElementById('authLinkChatCheck')?.checked);

      if (errEl) errEl.classList.add('hidden');
      if (btn) { btn.disabled = true; btn.textContent = homeAuthMode === 'register' ? 'Creating...' : 'Signing in...'; }
      try {
        const endpoint = homeAuthMode === 'register' ? '/api/auth/register' : '/api/auth/login';
        const body = homeAuthMode === 'register'
          ? { username, password, displayName: displayName || undefined, linkGuestChatId: linkChat ? getOrInitVisitorRoomId() : undefined }
          : { username, password };
        const res = await fetch(endpoint, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const d = await res.json();
        if (!res.ok || !d.success) throw new Error(d.error || 'Authentication failed');
        setHomeAuthToken(d.token || '');
        homeAuthUser = d.user;
        try { localStorage.setItem('raoprime_client', d.user.chatId); } catch (e2) {}
        homeProfileState = {
          ...homeProfileState,
          chatId: d.user.chatId,
          username: d.user.username,
          name: d.profile?.name || d.user.displayName || d.user.username,
          role: d.profile?.role || d.user.role || 'Indie Vocalist',
          bio: d.profile?.bio || '',
          phoneNumber: d.profile?.phoneNumber || '',
          email: d.profile?.email || '',
          photoUrl: d.profile?.photoUrl || null
        };
        try { localStorage.setItem('raoprime_profile', JSON.stringify(homeProfileState)); } catch (e3) {}
        if (document.getElementById('authPasswordInput')) document.getElementById('authPasswordInput').value = '';
        applyHomeProfileUI();
        renderHomeAccountChip();
        switchHomeModalTab('profile');
        closeHomeProfileModal();
        showToast((homeAuthMode === 'register' ? 'Created @' : 'Signed in as @') + d.user.username);
      } catch (err) {
        if (errEl) { errEl.textContent = err.message || 'Authentication failed'; errEl.classList.remove('hidden'); }
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = homeAuthMode === 'register' ? 'Create Account' : 'Sign in'; }
      }
    }

    async function signOutHomeAccount() {
      try {
        const tok = getHomeAuthToken();
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: tok ? { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });
      } catch (e) {}
      setHomeAuthToken('');
      homeAuthUser = null;
      renderHomeAccountChip();
      applyHomeProfileUI();
      showToast('Signed out of account');
    }

    async function hydrateHomeAuthSession() {
      const pForm = document.getElementById('homeProfileForm');
      if (pForm && !document.getElementById('homeSignedInActionsBox')) {
        const secWrap = document.createElement('div');
        secWrap.id = 'homeSignedInActionsBox';
        secWrap.className = 'hidden pt-2 border-t border-white/[0.08] space-y-2.5';
        secWrap.innerHTML = \`
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-[#CCCCCC]">Account Security</span>
            <button type="button" onclick="signOutHomeAccount()" class="text-xs font-medium text-[#F2B8B5] hover:underline cursor-pointer">Sign out</button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input id="homeCurPassInput" type="password" placeholder="Current password" class="yt-recessed-well rounded-xl px-3 py-2 text-xs text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
            <input id="homeNewPassInput" type="password" placeholder="New password (8+ chars)" class="yt-recessed-well rounded-xl px-3 py-2 text-xs text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
          </div>
          <button type="button" onclick="changeHomePassword()" class="w-full py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-xs font-medium text-[#F1F1F1] cursor-pointer">Update Password</button>
        \`;
        pForm.appendChild(secWrap);
      }

      try {
        const tok = getHomeAuthToken();
        const res = await fetch('/api/auth/me', {
          credentials: 'same-origin',
          headers: tok ? { Authorization: 'Bearer ' + tok } : {}
        });
        if (!res.ok) {
          if (res.status === 401 && tok) setHomeAuthToken('');
          renderHomeAccountChip();
          return;
        }
        const d = await res.json();
        if (d.success && d.user) {
          homeAuthUser = d.user;
          try { localStorage.setItem('raoprime_client', d.user.chatId); } catch (e2) {}
          homeProfileState = {
            ...homeProfileState,
            chatId: d.user.chatId,
            username: d.user.username,
            name: d.profile?.name || d.user.displayName || homeProfileState.name,
            role: d.profile?.role || d.user.role || homeProfileState.role,
            bio: d.profile?.bio ?? homeProfileState.bio,
            photoUrl: d.profile?.photoUrl !== undefined ? d.profile.photoUrl : homeProfileState.photoUrl
          };
          applyHomeProfileUI();
          renderHomeAccountChip();
        }
      } catch (e) {}
    }

    async function changeHomePassword() {
      const cur = document.getElementById('homeCurPassInput')?.value || '';
      const next = document.getElementById('homeNewPassInput')?.value || '';
      if (!cur || next.length < 8) { showToast('Enter current password and 8+ char new password'); return; }
      try {
        const tok = getHomeAuthToken();
        const res = await fetch('/api/auth/change-password', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
          body: JSON.stringify({ currentPassword: cur, newPassword: next })
        });
        const d = await res.json();
        if (!res.ok || !d.success) throw new Error(d.error || 'Could not update password');
        if (d.token) setHomeAuthToken(d.token);
        document.getElementById('homeCurPassInput').value = '';
        document.getElementById('homeNewPassInput').value = '';
        showToast('Password updated securely');
      } catch (err) {
        showToast(err.message || 'Password update failed');
      }
    }

    window.addEventListener('DOMContentLoaded', () => {
      initYoutubeScrollEnvironment();
      hydrateHomeAuthSession();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeVideoModal();
        closeHomeProfileModal();
        closeHomeSupportModal();
      }
    });
  </script>
</body>
</html>`;

fs.writeFileSync(OUT_PATH, htmlContent, 'utf8');
console.log('✅ OFFICIAL YOUTUBE / AMBIENT HOMEPAGE BUILT AT:', OUT_PATH);
