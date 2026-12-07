/**
 * Flagship Generator: Raoprime Dedicated Studio Chat (/chat & /studio)
 * Design System: Official Google Gemini / Messages Material Design 3 Dark
 * Surfaces: #131314 smooth canvas, #1E1F20 low containers (borderless tonal separation),
 *           #282A2C high containers (pill inputs), Roboto + Outfit typography.
 */
const fs = require('fs');
const path = require('path');

const OUT_PATH = path.join(__dirname, '..', 'public', 'chat.html');

const YT_ICON_SVG = `<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`;

const VERIFIED_SVG = `<svg class="w-4 h-4 text-[#A8C7FA] shrink-0 inline-block" viewBox="0 0 24 24" fill="currentColor" aria-label="Verified"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-1.9 14.7L6 12.6l1.5-1.5 2.6 2.6 6.4-6.4 1.5 1.5-7.9 7.9z"/></svg>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <meta name="theme-color" content="#131314">
  <title>Direct Chat — Raoprime</title>
  <meta name="description" content="Direct Material Design 3 messaging workspace for Raoprime artists: real-time chat, voice memos, lossless stems, and shared files vault.">
  <link rel="icon" type="image/jpeg" href="/assets/rp-logo.jpg">
  <link rel="apple-touch-icon" href="/assets/rp-logo.jpg">
  <link rel="manifest" href="/manifest.json">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">

  <link rel="stylesheet" href="/assets/app.css">
  <script src="https://unpkg.com/lucide@latest"></script>
  <script src="/chat-app.js" defer></script>

  <style>
    :root {
      --md-surface: #131314;
      --md-surface-low: #1E1F20;
      --md-surface-high: #282A2C;
      --md-surface-highest: #323538;
      --md-on-surface: #E3E3E3;
      --md-on-surface-variant: #AAAAAA;
      --md-primary: #8AB4F8;
    }

    * { box-sizing: border-box; }

    html, body {
      margin: 0;
      padding: 0;
      height: 100dvh;
      max-height: 100dvh;
      overflow: hidden;
      background-color: var(--md-surface);
      color: var(--md-on-surface);
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
      -webkit-font-smoothing: antialiased;
    }

    .font-display {
      font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
      font-weight: 500;
      letter-spacing: -0.02em;
    }

    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }

    .studio-scroll::-webkit-scrollbar { width: 6px; }
    .studio-scroll::-webkit-scrollbar-track { background: transparent; }
    .studio-scroll::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.14);
      border-radius: 9999px;
    }

    .press-btn {
      transition: transform 100ms ease-out, background-color 150ms ease, opacity 150ms ease;
    }
    .press-btn:active { transform: scale(0.96); }

    /* Refined Obsidian Studio Bubbles (Calm Tonal Depth, Zero Neon Glare) */
    .bubble-out, .bubble-client-out {
      background: #1A2536;
      color: #F3F6FA;
      border: 1px solid rgba(138, 180, 248, 0.22);
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.28);
      border-radius: 18px 18px 4px 18px;
      min-width: 84px;
      width: fit-content;
      max-width: min(76%, 540px);
      word-break: normal;
      overflow-wrap: break-word;
    }

    .bubble-in, .bubble-admin-in {
      background: #18191D;
      color: #ECEEF2;
      border: 1px solid rgba(255, 255, 255, 0.07);
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22);
      border-radius: 18px 18px 18px 4px;
      min-width: 84px;
      width: fit-content;
      max-width: min(76%, 540px);
      word-break: normal;
      overflow-wrap: break-word;
    }

    .bubble-mid { border-radius: 20px !important; }
    .bubble-text { font-size: 14.5px; line-height: 1.5; white-space: pre-wrap; overflow-wrap: break-word; }

    /* Animations */
    @keyframes storyBarFill { from { width: 0%; } to { width: 100%; } }
    .story-progress-bar { animation: storyBarFill 5s linear forwards; }

    @keyframes igFlyingEmoji {
      0% { opacity: 1; transform: translate3d(0, 0, 0) scale(0.6) rotate(0deg); }
      40% { opacity: 0.95; transform: translate3d(var(--drift-x, 0px), -140px, 0) scale(1.35) rotate(var(--rot, 12deg)); }
      100% { opacity: 0; transform: translate3d(calc(var(--drift-x, 0px) * 1.5), -320px, 0) scale(0.9) rotate(var(--rot, -15deg)); }
    }
    .ig-flying-emoji-item { position: absolute; pointer-events: none; z-index: 60; animation: igFlyingEmoji 1.4s ease-out forwards; }

    @keyframes igHeartBurst {
      0% { opacity: 0; transform: scale(0.3) rotate(-15deg); }
      40% { opacity: 1; transform: scale(1.3) rotate(0deg); }
      70% { opacity: 1; transform: scale(0.95) rotate(3deg); }
      100% { opacity: 0; transform: scale(1.4) translateY(-30px); }
    }
    .ig-heart-pop { animation: igHeartBurst 0.85s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards; }

    @keyframes dotBounce {
      0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
      30% { transform: translateY(-4px); opacity: 1; }
    }
    .dot-1 { animation: dotBounce 1.3s infinite 0ms; }
    .dot-2 { animation: dotBounce 1.3s infinite 180ms; }
    .dot-3 { animation: dotBounce 1.3s infinite 360ms; }

    @media (prefers-reduced-motion: reduce) {
      .story-progress-bar, .dot-1, .dot-2, .dot-3 { animation: none !important; }
    }
  </style>
</head>
<body class="h-[100dvh] w-full flex overflow-hidden bg-[#131314] text-[#E3E3E3] selection:bg-[#8AB4F8] selection:text-[#131314]">

  <!-- ======================================================== -->
  <!-- 1. LEFT MATERIAL NAVIGATION DRAWER (#1E1F20 — ZERO BORDERS)-->
  <!-- ======================================================== -->
  <aside class="hidden md:flex md:w-[300px] lg:w-[325px] shrink-0 flex-col bg-[#1E1F20] h-full select-none">
    
    <!-- Header -->
    <div class="h-16 px-4 flex items-center justify-between gap-2 shrink-0">
      <div class="flex items-center gap-2.5 min-w-0">
        <a href="/" class="press-btn w-9 h-9 rounded-full hover:bg-[#282A2C] flex items-center justify-center text-[#AAAAAA] hover:text-[#E3E3E3] shrink-0" title="Back to main site" aria-label="Back to website">
          <i data-lucide="arrow-left" class="w-4 h-4"></i>
        </a>
        <div class="flex items-center gap-1.5 min-w-0">
          <span class="font-display text-lg font-bold text-[#F1F1F1] truncate">Raoprime</span>
          ${VERIFIED_SVG}
        </div>
      </div>

      <button type="button" onclick="startFreshNewChat()" class="press-btn w-9 h-9 rounded-full hover:bg-[#282A2C] text-[#AAAAAA] hover:text-[#F1F1F1] flex items-center justify-center cursor-pointer" title="New conversation room" aria-label="New conversation room">
        <i data-lucide="square-pen" class="w-4 h-4"></i>
      </button>
    </div>

    <!-- Google M3 High Container Search Pill -->
    <div class="px-4 pb-3 shrink-0">
      <div class="flex items-center gap-2.5 bg-[#282A2C] rounded-full px-3.5 py-2 border border-transparent focus-within:border-[#8AB4F8]">
        <i data-lucide="search" class="w-4 h-4 text-[#AAAAAA] shrink-0"></i>
        <input id="inboxFilterInput" type="text" oninput="filterInboxTopics(this.value)" placeholder="Search rooms..." class="w-full bg-transparent text-xs text-[#E3E3E3] placeholder-[#AAAAAA] focus:outline-none">
      </div>
    </div>

    <!-- Inbox Thread List -->
    <div class="flex-1 overflow-y-auto studio-scroll px-2.5 space-y-1">
      <div class="px-3 py-1.5 flex items-center justify-between">
        <span class="text-xs font-medium text-[#AAAAAA]">Direct conversation</span>
      </div>

      <!-- Active Selected Thread Pill (Clean Workspace Thread Label without Repeating Red Badge) -->
      <div class="inbox-item p-3 rounded-2xl bg-[#282A2C] flex items-center gap-3 cursor-pointer" data-label="raoprime direct desk" onclick="document.getElementById('messageInput')?.focus()">
        <div class="relative w-10 h-10 rounded-xl bg-[#131314] border border-white/[0.08] text-[#A8C7FA] flex items-center justify-center shrink-0">
          <i data-lucide="headphones" class="w-4 h-4"></i>
          <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2BA640] border-2 border-[#282A2C]"></span>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-1">
            <span class="text-xs font-medium text-[#F1F1F1] truncate">Producer Desk</span>
          </div>
          <p id="inboxLastSnippet" class="text-[11px] text-[#AAAAAA] truncate mt-0.5">Active · Zero login room</p>
        </div>
      </div>

      <div class="px-3 pt-4 pb-1.5">
        <span class="text-[11px] font-medium tracking-wide uppercase text-[#8E918F]">Studio shortcuts</span>
      </div>

      <button type="button" onclick="useQuickPrompt('Hi Raoprime, sharing a raw acoustic take for mixing feedback.')" class="inbox-item w-full p-2.5 rounded-2xl hover:bg-[#282A2C]/90 flex items-center gap-3 text-left transition-colors cursor-pointer" data-label="mix master feedback vocal acoustic">
        <div class="w-10 h-10 rounded-xl bg-[#282A2C] border border-white/[0.07] text-[#A8C7FA] flex items-center justify-center shrink-0">
          <i data-lucide="sliders-horizontal" class="w-4 h-4"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-xs font-medium text-[#F1F1F1] truncate">Mix &amp; Mastering Desk</div>
          <div class="text-[11px] text-[#AAAAAA] truncate">Send raw vocals · Free cleanup</div>
        </div>
      </button>

      <button type="button" onclick="triggerSpecificUpload('audio')" class="inbox-item w-full p-2.5 rounded-2xl hover:bg-[#282A2C]/90 flex items-center gap-3 text-left transition-colors cursor-pointer" data-label="lossless stems upload wav zip audio">
        <div class="w-10 h-10 rounded-xl bg-[#282A2C] border border-white/[0.07] text-[#E3E3E3] flex items-center justify-center shrink-0">
          <i data-lucide="disc-3" class="w-4 h-4"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-xs font-medium text-[#F1F1F1] truncate">Lossless Stems Transfer</div>
          <div class="text-[11px] text-[#AAAAAA] truncate">Upload .wav / .zip multitracks</div>
        </div>
      </button>

      <button type="button" onclick="useQuickPrompt('Hey team! Interested in collaborating for @raoprime YouTube.')" class="inbox-item w-full p-2.5 rounded-2xl hover:bg-[#282A2C]/90 flex items-center gap-3 text-left transition-colors cursor-pointer" data-label="youtube @raoprime broadcast collab">
        <div class="w-10 h-10 rounded-xl bg-[#282A2C] border border-white/[0.07] text-[#FF4E45] flex items-center justify-center shrink-0">
          ${YT_ICON_SVG}
        </div>
        <div class="min-w-0 flex-1">
          <div class="text-xs font-medium text-[#F1F1F1] truncate">@raoprime Broadcast Collabs</div>
          <div class="text-[11px] text-[#AAAAAA] truncate">Live video sessions &amp; releases</div>
        </div>
      </button>
    </div>

    <!-- Bottom Connected User Profile & Room Pill -->
    <div class="p-3 border-t border-white/[0.06] shrink-0">
      <div id="sidebarAccountCard" role="button" tabindex="0" onclick="openUserProfileModal()" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();openUserProfileModal();}" class="w-full p-2.5 rounded-2xl bg-[#282A2C]/65 hover:bg-[#282A2C] border border-white/[0.06] flex items-center justify-between gap-2.5 transition-colors cursor-pointer group" title="Open your user profile">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="relative shrink-0">
            <img id="sidebarUserAvatarImg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="Profile avatar" class="w-9 h-9 rounded-full object-cover hidden">
            <div id="sidebarUserAvatarInitial" class="w-9 h-9 rounded-full bg-[#18181E] border border-white/20 text-[#F4F4F6] text-xs font-semibold flex items-center justify-center">G</div>
            <span class="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#2BA640] border-2 border-[#1E1F20]"></span>
          </div>
          <div class="min-w-0">
            <div class="flex items-center gap-1">
              <span id="sidebarUserName" class="text-xs font-semibold text-[#F1F1F1] truncate">Guest Artist</span>
              <span id="sidebarUserVerifiedTick" class="hidden text-[#A8C7FA] text-[10px] font-bold" title="Verified">✓</span>
            </div>
            <div id="sidebarRoomId" class="text-[11px] text-[#AAAAAA] truncate">@connecting</div>
          </div>
        </div>
        <button type="button" onclick="event.stopPropagation(); copyClientChatLink()" class="press-btn px-2.5 py-1 rounded-full bg-[#1E1F20] hover:bg-[#323538] border border-white/[0.06] text-[11px] font-medium text-[#E3E3E3] cursor-pointer shrink-0" title="Copy direct room link">
          Copy
        </button>
      </div>
    </div>
  </aside>

  <!-- ======================================================== -->
  <!-- 2. CENTER WORKSPACE STAGE (#0F0F11 ULTRA-CLEAN SURFACE)  -->
  <!-- ======================================================== -->
  <main id="chatContainer" class="flex-1 min-w-0 h-[100dvh] flex flex-col bg-[#0F0F11] relative overflow-hidden">

    <!-- Seamless Top Header -->
    <header class="h-16 px-4 sm:px-6 bg-[#0F0F11]/95 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0 z-20">
      <div class="flex items-center gap-3 min-w-0">
        <a href="/" class="md:hidden w-8 h-8 rounded-full hover:bg-[#1E1F20] flex items-center justify-center text-[#E3E3E3] shrink-0" aria-label="Back to website">
          <i data-lucide="arrow-left" class="w-4 h-4"></i>
        </a>

        <div class="relative shrink-0">
          <img src="/assets/rp-logo.jpg" alt="Raoprime" class="w-9 h-9 rounded-full object-cover">
          <span id="headerRadarDot" class="absolute bottom-0 right-0 w-2.5 h-2.5 bg-[#2BA640] border-2 border-[#131314] rounded-full"></span>
        </div>

        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <h1 id="chatHeading" class="text-sm sm:text-base font-medium text-[#F1F1F1] truncate">Raoprime</h1>
            ${VERIFIED_SVG}
          </div>
          <p id="headerStatus" class="text-xs text-[#AAAAAA] truncate">Active now</p>
        </div>
      </div>

      <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <span class="hidden"><span id="roleText">Client</span></span>
        <span id="headerProfileBtn" class="sr-only">Studio online</span>

        <button type="button" onclick="copyClientChatLink()" class="w-9 h-9 rounded-full hover:bg-[#1E1F20] text-[#AAAAAA] hover:text-[#F1F1F1] flex items-center justify-center transition-colors cursor-pointer" title="Copy room link" aria-label="Copy link">
          <i data-lucide="link-2" class="w-4 h-4"></i>
        </button>

        <button type="button" id="notifBellBtn" onclick="toggleOrRequestNotification()" class="relative w-9 h-9 rounded-full hover:bg-[#1E1F20] text-[#AAAAAA] hover:text-[#F1F1F1] flex items-center justify-center transition-colors cursor-pointer" title="Alerts" aria-label="Notifications">
          <i id="notifBellIcon" data-lucide="bell" class="w-4 h-4"></i>
          <span id="notifBellDot" class="hidden absolute top-2 right-2 w-2 h-2 rounded-full bg-[#8AB4F8]"></span>
          <span id="notifBellBadge" class="hidden absolute top-1 right-1 px-1 rounded-full bg-[#8AB4F8] text-[#131314] text-[9px] font-bold">!</span>
        </button>

        <button type="button" onclick="toggleRightVaultDrawer()" class="hidden lg:flex w-9 h-9 rounded-full hover:bg-[#1E1F20] text-[#AAAAAA] hover:text-[#F1F1F1] items-center justify-center transition-colors cursor-pointer" title="Toggle studio details &amp; shared media" aria-label="Details">
          <i data-lucide="info" class="w-4 h-4"></i>
        </button>

        <button type="button" id="headerUserProfileBtn" onclick="openUserProfileModal()" class="press-btn inline-flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full bg-[#1E1F20] hover:bg-[#282A2C] border border-white/[0.08] text-xs font-medium text-[#E3E3E3] transition-colors cursor-pointer shrink-0" title="Open your artist profile" aria-label="User Profile">
          <img id="headerUserAvatarImg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="Your profile" class="w-6 h-6 rounded-full object-cover hidden">
          <span id="headerUserAvatarInitial" class="w-6 h-6 rounded-full bg-gradient-to-br from-[#1B6EF3] to-[#0B57D0] text-white text-[11px] font-bold flex items-center justify-center">G</span>
          <span id="headerUserName" class="hidden sm:inline max-w-[96px] truncate text-[#F1F1F1]">Profile</span>
          <span id="headerUserVerifiedTick" class="hidden text-[#A8C7FA] text-[10px] font-bold">✓</span>
        </button>
      </div>
    </header>

    <!-- Notification Banner -->
    <div id="notifPermissionBanner" class="hidden px-4 sm:px-6 py-2 bg-[#1E1F20] flex items-center justify-between gap-2 text-xs shrink-0">
      <span class="text-[#E3E3E3] truncate">Enable sound alerts for producer replies?</span>
      <div class="flex items-center gap-2 shrink-0">
        <button type="button" onclick="requestNotificationPermission()" class="px-3 py-1 rounded-full bg-[#F1F1F1] text-[#0F0F0F] font-medium text-[11px] cursor-pointer">Enable</button>
        <button type="button" onclick="dismissNotificationBanner()" class="text-[#AAAAAA] hover:text-white text-xs cursor-pointer">✕</button>
      </div>
    </div>

    <!-- Sleek Frosted Studio Context Ribbon (2026 Quick Actions, Replaces Dated Circle Rings) -->
    <div id="storyHighlightsBar" class="px-4 sm:px-6 py-2 bg-[#0F0F11] border-b border-white/[0.05] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
      <button type="button" onclick="openStoryViewerModal('official')" class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#18191D] hover:bg-[#22242A] border border-white/[0.07] text-xs font-medium text-[#E3E3E3] shrink-0 cursor-pointer transition-colors">
        <span class="w-2 h-2 rounded-full bg-[#3EA6FF]"></span>
        <span>Raoprime</span>
      </button>

      <button type="button" onclick="openStoryViewerModal('vault')" class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#18191D] hover:bg-[#22242A] border border-white/[0.07] text-xs font-medium text-[#D1D5DB] shrink-0 cursor-pointer transition-colors">
        <img src="/assets/cover-underground.jpg" alt="Stems" class="w-4 h-4 rounded-full object-cover">
        <span>Stems Vault</span>
      </button>

      <button type="button" onclick="openStoryViewerModal('audio')" class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#18191D] hover:bg-[#22242A] border border-white/[0.07] text-xs font-medium text-[#D1D5DB] shrink-0 cursor-pointer transition-colors">
        <img src="/assets/cover-acoustic.jpg" alt="Voice Notes" class="w-4 h-4 rounded-full object-cover">
        <span>Voice Notes</span>
      </button>

      <button type="button" onclick="openStoryViewerModal('security')" class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#18191D] hover:bg-[#22242A] border border-white/[0.07] text-xs font-medium text-[#D1D5DB] shrink-0 cursor-pointer transition-colors">
        <span class="w-2 h-2 rounded-full bg-[#2BA640]"></span>
        <span>Dil Bada</span>
      </button>
    </div>

    <!-- Scrollable Isolated Message Stream (Strictly Clipped Above Docked Composer) -->
    <div id="chatStream" class="flex-1 min-h-0 overflow-y-auto overscroll-contain studio-scroll px-4 sm:px-6 pt-4 pb-8 bg-[#0F0F11]">
      <div class="max-w-3xl mx-auto w-full flex flex-col justify-start min-h-full pb-2">
        
        <div id="messagesList" class="w-full flex flex-col">
          <!-- Gemini / Google Studio Intro Card -->
          <div class="welcome-empty-state mx-auto my-8 text-center max-w-lg space-y-5">
            <img src="/assets/rp-logo.jpg" alt="Raoprime" class="w-16 h-16 rounded-full object-cover mx-auto">
            <div class="space-y-1.5">
              <div class="font-display text-2xl sm:text-3xl font-bold bg-gradient-to-r from-[#F1F1F1] to-[#A8C7FA] bg-clip-text text-transparent">
                Hello from Raoprime
              </div>
              <p class="text-xs text-[#AAAAAA]">@raoprime · Non-Profit Music Collective · Free Mixing & Stems</p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left pt-2">
              <button type="button" onclick="useQuickPrompt('Hi Raoprime team, I want mixing feedback on my raw vocal demo.')" class="p-3.5 rounded-2xl bg-[#1E1F20] hover:bg-[#282A2C] border border-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] text-xs text-[#E3E3E3] transition-colors cursor-pointer space-y-1">
                <div class="font-medium text-[#F1F1F1]">Mix feedback</div>
                <div class="text-[11px] text-[#AAAAAA]">Share raw vocal demo</div>
              </button>
              <button type="button" onclick="useQuickPrompt('How do free independent releases and 100% artist rights work?')" class="p-3.5 rounded-2xl bg-[#1E1F20] hover:bg-[#282A2C] border border-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] text-xs text-[#E3E3E3] transition-colors cursor-pointer space-y-1">
                <div class="font-medium text-[#F1F1F1]">Release charter</div>
                <div class="text-[11px] text-[#AAAAAA]">100% artist ownership</div>
              </button>
              <button type="button" onclick="useQuickPrompt('I want to collaborate on a live session for @raoprime.')" class="p-3.5 rounded-2xl bg-[#1E1F20] hover:bg-[#282A2C] border border-white/[0.06] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] text-xs text-[#E3E3E3] transition-colors cursor-pointer space-y-1">
                <div class="font-medium text-[#F1F1F1]">@raoprime live</div>
                <div class="text-[11px] text-[#AAAAAA]">Pitch YouTube session</div>
              </button>
            </div>
          </div>
        </div>

        <div id="typingBubbleContainer" class="hidden flex items-start mt-3">
          <div class="px-4 py-2.5 rounded-full bg-[#1E1F20] flex items-center gap-1.5">
            <span class="w-1.5 h-1.5 rounded-full bg-[#AAAAAA] dot-1"></span>
            <span class="w-1.5 h-1.5 rounded-full bg-[#AAAAAA] dot-2"></span>
            <span class="w-1.5 h-1.5 rounded-full bg-[#AAAAAA] dot-3"></span>
          </div>
        </div>

        <div id="activeUploadCard" class="hidden flex justify-end mt-3">
          <div class="bubble-client-out p-3.5 max-w-xs w-full space-y-2">
            <div class="flex items-center justify-between text-xs font-medium">
              <span id="uploadingFileName" class="truncate max-w-[180px]">Uploading...</span>
              <span id="uploadingPercent" class="tabular-nums ml-2">0%</span>
            </div>
            <div class="w-full bg-black/30 rounded-full h-1.5 overflow-hidden">
              <div id="uploadingBar" class="h-full bg-[#D3E3FD] rounded-full transition-all duration-200" style="width: 0%"></div>
            </div>
            <div class="flex items-center justify-between text-[11px] opacity-85 tabular-nums">
              <span id="uploadingBytes">0 / 0 MB</span>
              <div class="flex items-center gap-2">
                <span id="uploadingSpeed">0 MB/s</span>
                <span id="uploadingEta"></span>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>

    <!-- Ended Session Dock -->
    <div id="chatEndedDock" class="hidden p-4 bg-[#1E1F20] text-center space-y-2 shrink-0">
      <p class="text-xs text-[#AAAAAA]">This studio consultation has concluded.</p>
      <button type="button" onclick="startFreshNewChat()" class="px-5 py-2 rounded-full bg-[#F1F1F1] text-[#0F0F0F] text-xs font-medium cursor-pointer">
        Start fresh conversation
      </button>
    </div>

    <!-- Docked Obsidian Composer Stage (Cleanly Separated Above Stream) -->
    <footer id="messageComposerContainer" class="relative z-30 px-3 sm:px-6 pt-2.5 pb-4 bg-[#0F0F11]/95 backdrop-blur-xl border-t border-white/[0.06] shrink-0">
      <div class="max-w-3xl mx-auto w-full relative space-y-2">
        
        <div id="replyBanner" class="hidden px-4 py-2 bg-[#1E1F20] rounded-2xl flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div id="replySenderLabel" class="text-[11px] font-medium text-[#8AB4F8]">Replying</div>
            <div id="replyPreviewText" class="text-xs text-[#AAAAAA] truncate max-w-sm">...</div>
          </div>
          <button type="button" onclick="cancelReplyMessage()" class="text-[#AAAAAA] hover:text-white text-xs p-1 cursor-pointer">✕</button>
        </div>

        <div id="editBanner" class="hidden px-4 py-2 bg-[#1E1F20] rounded-2xl flex items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-[11px] font-medium text-[#8AB4F8]">Editing message</div>
            <div id="editingPreviewText" class="text-xs text-[#AAAAAA] truncate max-w-sm">...</div>
          </div>
          <button type="button" onclick="cancelEditingMessage()" class="text-[#AAAAAA] hover:text-white text-xs p-1 cursor-pointer">✕</button>
        </div>

        <!-- Emoji Picker Bar -->
        <div id="emojiPickerPopover" class="hidden absolute bottom-full left-0 mb-2 p-2 rounded-full bg-[#282A2C] shadow-2xl flex items-center gap-1 z-30">
          <button type="button" onclick="insertEmoji('🔥')" class="w-8 h-8 rounded-full hover:bg-white/10 text-base cursor-pointer">🔥</button>
          <button type="button" onclick="insertEmoji('❤️')" class="w-8 h-8 rounded-full hover:bg-white/10 text-base cursor-pointer">❤️</button>
          <button type="button" onclick="insertEmoji('🎵')" class="w-8 h-8 rounded-full hover:bg-white/10 text-base cursor-pointer">🎵</button>
          <button type="button" onclick="insertEmoji('🎸')" class="w-8 h-8 rounded-full hover:bg-white/10 text-base cursor-pointer">🎸</button>
          <button type="button" onclick="insertEmoji('🎙️')" class="w-8 h-8 rounded-full hover:bg-white/10 text-base cursor-pointer">🎙️</button>
          <button type="button" onclick="insertEmoji('🙌')" class="w-8 h-8 rounded-full hover:bg-white/10 text-base cursor-pointer">🙌</button>
          <button type="button" onclick="insertEmoji('✨')" class="w-8 h-8 rounded-full hover:bg-white/10 text-base cursor-pointer">✨</button>
        </div>

        <!-- Attachment Drawer -->
        <div id="attachmentDrawerModal" class="hidden absolute bottom-full left-0 right-0 mb-2 p-3 rounded-2xl bg-[#282A2C] shadow-2xl grid grid-cols-3 gap-2 z-30">
          <button type="button" onclick="triggerSpecificUpload('audio')" class="p-3 rounded-xl bg-[#1E1F20] hover:bg-[#323538] flex flex-col items-center gap-1.5 text-xs font-medium text-[#F1F1F1] cursor-pointer">
            <i data-lucide="disc" class="w-5 h-5 text-[#8AB4F8]"></i>
            <span>Audio / Stems</span>
          </button>
          <button type="button" onclick="triggerSpecificUpload('image')" class="p-3 rounded-xl bg-[#1E1F20] hover:bg-[#323538] flex flex-col items-center gap-1.5 text-xs font-medium text-[#F1F1F1] cursor-pointer">
            <i data-lucide="image" class="w-5 h-5 text-[#81C995]"></i>
            <span>Cover / Photo</span>
          </button>
          <button type="button" onclick="triggerSpecificUpload('document')" class="p-3 rounded-xl bg-[#1E1F20] hover:bg-[#323538] flex flex-col items-center gap-1.5 text-xs font-medium text-[#F1F1F1] cursor-pointer">
            <i data-lucide="file-text" class="w-5 h-5 text-[#E3E3E3]"></i>
            <span>Lyrics / Docs</span>
          </button>
        </div>

        <input type="file" id="filePicker" multiple accept="*/*" class="hidden" onchange="onFilesChosen(event)">

        <!-- Voice Recording Pill -->
        <div id="voiceRecordingBar" class="hidden px-4 py-2.5 bg-[#2A1F21] rounded-full items-center justify-between gap-2">
          <button type="button" id="voiceCancelBtn" onclick="cancelVoiceNoteRecording()" class="px-3.5 py-1 rounded-full bg-black/40 hover:bg-black/70 text-xs font-medium text-[#F1F1F1] cursor-pointer">Cancel</button>
          <div class="flex items-center gap-2 text-xs font-medium tabular-nums text-[#F2B8B5]">
            <span class="w-2.5 h-2.5 rounded-full bg-[#FF0033] animate-ping"></span>
            <span id="recordingTimer">0:00</span>
            <span class="hidden sm:inline">Recording voice memo...</span>
          </div>
          <button type="button" id="voiceSendBtn" onclick="stopAndSendVoiceNote()" class="px-4 py-1.5 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-xs font-medium flex items-center gap-1.5 cursor-pointer">
            <i data-lucide="send" class="w-3.5 h-3.5"></i>
            <span>Send</span>
          </button>
        </div>

        <!-- Unified Flagship Input Pill (Self-Contained Multiline Scroll) -->
        <div id="composerInputRow" class="flex items-end gap-1.5 bg-[#18191D] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.04),0_8px_24px_rgba(0,0,0,0.4)] focus-within:border-[#3EA6FF]/60 rounded-[26px] px-2.5 py-1.5 transition-colors">
          <button type="button" onclick="toggleEmojiPopover()" class="w-9 h-9 rounded-full hover:bg-white/[0.08] text-[#9CA3AF] hover:text-[#F1F1F1] flex items-center justify-center cursor-pointer shrink-0" title="Emoji" aria-label="Emoji picker">
            <i data-lucide="smile" class="w-4 h-4"></i>
          </button>

          <textarea id="messageInput" rows="1" placeholder="Message Raoprime..." class="flex-1 min-w-0 max-h-28 overflow-y-auto bg-transparent py-2 px-1 text-sm leading-5 text-[#F1F1F1] placeholder-[#71717A] focus:outline-none resize-none no-scrollbar"></textarea>

          <button type="button" id="voiceNoteMicBtn" onclick="startVoiceNoteRecording()" class="w-9 h-9 rounded-full hover:bg-white/[0.08] text-[#9CA3AF] hover:text-[#F1F1F1] flex items-center justify-center cursor-pointer shrink-0" title="Record voice memo" aria-label="Record Voice Memo">
            <i data-lucide="mic" class="w-4 h-4"></i>
          </button>

          <button type="button" id="chatAttachBtn" onclick="toggleAttachmentDrawer()" class="w-9 h-9 rounded-full hover:bg-white/[0.08] text-[#9CA3AF] hover:text-[#F1F1F1] flex items-center justify-center cursor-pointer shrink-0" title="Attach audio, cover, or document" aria-label="Attach File">
            <i id="attachmentToggleIcon" data-lucide="paperclip" class="w-4 h-4 transition-transform"></i>
          </button>

          <button type="button" id="sendBtn" onclick="sendTextMessage()" class="press-btn w-9 h-9 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] flex items-center justify-center cursor-pointer shrink-0" title="Send message" aria-label="Send Message">
            <i data-lucide="arrow-up" class="w-4 h-4 stroke-[2.25]"></i>
          </button>
        </div>

      </div>
    </footer>

  </main>

  <!-- ======================================================== -->
  <!-- 3. RIGHT MATERIAL DETAILS DRAWER (#1E1F20 — ZERO BORDERS)-->
  <!-- ======================================================== -->
  <aside id="rightVaultDrawer" class="hidden xl:flex w-[300px] shrink-0 flex-col bg-[#1E1F20] h-full overflow-y-auto studio-scroll select-none">
    <div class="h-16 px-5 flex items-center justify-between shrink-0">
      <span class="text-sm font-medium text-[#F1F1F1]">Studio details</span>
      <button type="button" onclick="toggleRightVaultDrawer()" class="xl:hidden p-1.5 rounded-full hover:bg-[#282A2C] text-[#AAAAAA] hover:text-white cursor-pointer">✕</button>
    </div>

    <div class="px-5 pb-5 space-y-6">
      <div class="space-y-3 pb-5 border-b border-white/[0.08]">
        <div class="aspect-video w-full rounded-2xl overflow-hidden bg-black ring-1 ring-white/[0.08]">
          <img src="/assets/studio-hero.jpg" alt="Workspace environment" class="w-full h-full object-cover">
        </div>
        <div class="space-y-1">
          <div class="text-xs font-medium text-[#F1F1F1]">Direct Broadcast &amp; Mixing</div>
          <p class="text-[11px] text-[#AAAAAA] leading-relaxed">Response &lt;48h · 100% artist ownership · Lossless stems &amp; demo review</p>
        </div>
        <div class="flex items-center gap-2 pt-0.5">
          <a href="/#demodrop" class="flex-1 text-center px-3 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#323538] text-xs font-medium text-[#F1F1F1]">Demo Desk</a>
          <a href="https://www.youtube.com/@raoprime" target="_blank" rel="noopener noreferrer" class="flex-1 px-3 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#323538] text-xs font-medium text-[#F1F1F1] inline-flex items-center justify-center gap-1.5">
            <span class="text-[#FF0033]">${YT_ICON_SVG}</span>
            <span>@raoprime</span>
          </a>
        </div>
      </div>

      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-[#F1F1F1]">Shared files & stems</span>
          <span id="sharedVaultCount" class="text-[11px] font-medium text-[#AAAAAA]">0 files</span>
        </div>
        <div id="sharedVaultGrid" class="space-y-2">
          <div class="p-4 rounded-2xl bg-[#131314] text-center space-y-1">
            <p class="text-xs font-medium text-[#AAAAAA]">No files shared yet</p>
            <p class="text-[11px] text-[#71717A]">Uploaded stems, photos, or docs appear here automatically.</p>
          </div>
        </div>
      </div>
    </div>
  </aside>

  <!-- ======================================================== -->
  <!-- 4. MODALS, LIGHTBOXES & TOAST                            -->
  <!-- ======================================================== -->
  <div id="dropOverlay" class="fixed inset-0 bg-black/75 backdrop-blur-md z-50 hidden flex items-center justify-center p-6 pointer-events-none">
    <div class="p-8 rounded-3xl bg-[#1E1F20] border border-dashed border-[#8AB4F8]/50 text-center space-y-2 shadow-2xl">
      <i data-lucide="upload-cloud" class="w-8 h-8 text-[#8AB4F8] mx-auto"></i>
      <h4 class="text-sm font-bold text-[#F1F1F1]">Drop audio stems or files to send</h4>
      <p class="text-xs text-[#AAAAAA]">Instant chunk upload ready</p>
    </div>
  </div>

  <div id="contextMenuBackdrop" class="fixed inset-0 z-50 hidden bg-black/25 backdrop-blur-[1px]" onclick="closeMessageContextMenu()"></div>
  <div id="messageContextMenu" class="fixed z-50 hidden bg-[#282A2C] rounded-2xl shadow-2xl p-1.5 min-w-[180px] text-xs font-medium text-[#E3E3E3] select-none">
    <div class="flex items-center justify-between gap-1 px-2 py-1.5 border-b border-white/[0.08] mb-1">
      <button type="button" onclick="handleContextReact('👍')" class="p-1 hover:scale-125 transition-transform cursor-pointer">👍</button>
      <button type="button" onclick="handleContextReact('❤️')" class="p-1 hover:scale-125 transition-transform cursor-pointer">❤️</button>
      <button type="button" onclick="handleContextReact('😂')" class="p-1 hover:scale-125 transition-transform cursor-pointer">😂</button>
      <button type="button" onclick="handleContextReact('😮')" class="p-1 hover:scale-125 transition-transform cursor-pointer">😮</button>
      <button type="button" onclick="handleContextReact('😢')" class="p-1 hover:scale-125 transition-transform cursor-pointer">😢</button>
      <button type="button" onclick="handleContextReact('🙏')" class="p-1 hover:scale-125 transition-transform cursor-pointer">🙏</button>
    </div>
    <button type="button" onclick="handleContextCopy()" class="w-full px-3 py-2 text-left hover:bg-white/[0.08] rounded-xl cursor-pointer">Copy</button>
    <button id="ctxEditBtn" type="button" onclick="handleContextEdit()" class="w-full px-3 py-2 text-left hover:bg-white/[0.08] rounded-xl cursor-pointer">Edit</button>
    <button type="button" onclick="handleContextReply()" class="w-full px-3 py-2 text-left hover:bg-white/[0.08] rounded-xl cursor-pointer">Reply</button>
    <button id="ctxUnsendBtn" type="button" onclick="handleContextUnsend()" class="w-full px-3 py-2 text-left text-[#F2B8B5] hover:bg-white/[0.06] rounded-xl cursor-pointer">Unsend</button>
  </div>

  <!-- Story Viewer Modal -->
  <div id="storyViewerModal" class="fixed inset-0 bg-black/95 backdrop-blur-xl z-50 hidden flex items-center justify-center p-2 sm:p-4">
    <div class="relative w-full max-w-md h-[82vh] max-h-[720px] rounded-3xl overflow-hidden bg-[#1E1F20] shadow-2xl flex flex-col">
      <div id="storyProgressSegments" class="flex gap-1.5 p-3 pb-1 z-20"></div>

      <div class="px-4 py-2 flex items-center justify-between gap-2 z-20">
        <div class="flex items-center gap-2.5 min-w-0">
          <img src="/assets/rp-logo.jpg" alt="Story" class="w-8 h-8 rounded-full object-cover">
          <div class="min-w-0">
            <h4 id="storyHeaderTitle" class="text-xs font-bold text-[#F1F1F1] truncate">Raoprime</h4>
            <p id="storyHeaderTime" class="text-[10px] text-[#AAAAAA] truncate">Official Highlight</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5">
          <button type="button" id="storyAudioBtn" onclick="toggleStoryAudio()" class="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer" title="Story Audio" aria-label="Story Audio">
            <i data-lucide="volume-2" class="w-4 h-4"></i>
          </button>
          <button type="button" onclick="closeStoryViewerModal()" class="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer" title="Close Story" aria-label="Close Story">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <button type="button" onclick="navigateStory(-1)" class="absolute left-0 top-16 bottom-24 w-1/4 z-10 cursor-pointer bg-transparent" aria-label="Previous Story"></button>
      <button type="button" onclick="navigateStory(1)" class="absolute right-0 top-16 bottom-24 w-1/4 z-10 cursor-pointer bg-transparent" aria-label="Next Story"></button>

      <div id="storyEmojiEruptionZone" class="absolute inset-0 pointer-events-none overflow-hidden z-30"></div>

      <div class="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4 z-10">
        <div id="storyCardBadge" class="w-16 h-16 rounded-2xl bg-[#282A2C] flex items-center justify-center"></div>
        <span id="storyStickerTag" class="px-3 py-1 rounded-full bg-[#282A2C] text-[11px] font-medium text-[#A8C7FA]">RAOPRIME</span>
        <h3 id="storyCardHeading" class="font-display text-2xl font-bold text-[#F1F1F1]">Heading</h3>
        <p id="storyCardDesc" class="text-xs text-[#AAAAAA] leading-relaxed max-w-xs">Description</p>
        <button type="button" onclick="handleStoryActionClick()" class="px-5 py-2.5 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-xs font-medium cursor-pointer">
          <span id="storyActionText">Explore</span>
        </button>
      </div>

      <div class="p-3 bg-black/40 space-y-2 z-20">
        <div class="flex items-center justify-center gap-3 text-xl">
          <button type="button" onclick="sendStoryQuickReaction('🔥', event)" class="hover:scale-125 transition-transform cursor-pointer">🔥</button>
          <button type="button" onclick="sendStoryQuickReaction('❤️', event)" class="hover:scale-125 transition-transform cursor-pointer">❤️</button>
          <button type="button" onclick="sendStoryQuickReaction('🎵', event)" class="hover:scale-125 transition-transform cursor-pointer">🎵</button>
          <button type="button" onclick="sendStoryQuickReaction('👏', event)" class="hover:scale-125 transition-transform cursor-pointer">👏</button>
          <button type="button" onclick="sendStoryQuickReaction('🙌', event)" class="hover:scale-125 transition-transform cursor-pointer">🙌</button>
        </div>
        <div class="flex items-center gap-2">
          <input id="storyReplyInput" type="text" placeholder="Reply to story..." class="flex-1 bg-[#282A2C] rounded-full px-4 py-2 text-xs text-white placeholder-[#AAAAAA] focus:outline-none">
          <button type="button" onclick="sendStoryReplyText()" class="px-4 py-2 rounded-full bg-[#F1F1F1] text-[#0F0F0F] text-xs font-medium cursor-pointer">Send</button>
        </div>
      </div>
    </div>
  </div>

  <!-- Photo Lightbox Modal -->
  <div id="photoLightboxModal" onclick="if(event.target === this) closePhotoLightbox()" class="fixed inset-0 bg-black/95 backdrop-blur-md z-50 hidden flex items-center justify-center p-4">
    <div class="relative max-w-4xl w-full flex flex-col items-center gap-3">
      <button type="button" onclick="closePhotoLightbox()" class="self-end p-2 rounded-full bg-[#282A2C] hover:bg-[#323538] text-white cursor-pointer" aria-label="Close photo">✕</button>
      <img id="lightboxPhotoImg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="Preview" class="max-h-[82vh] max-w-full rounded-2xl shadow-2xl object-contain">
    </div>
  </div>

  <!-- Document Preview Modal -->
  <div id="documentPreviewModal" class="fixed inset-0 bg-black/95 backdrop-blur-md z-50 hidden flex flex-col">
    <div class="h-14 px-4 sm:px-6 bg-[#1E1F20] flex items-center justify-between shrink-0">
      <div class="flex items-center gap-3 min-w-0">
        <div id="docPreviewExtTag" class="w-8 h-8 rounded-lg bg-[#004A77] flex items-center justify-center text-[#D3E3FD] font-bold text-xs uppercase">PDF</div>
        <div class="min-w-0">
          <p id="docPreviewTitle" class="text-sm font-medium text-[#F1F1F1] truncate max-w-xs sm:max-w-md">Document Preview</p>
          <p id="docPreviewSub" class="text-[11px] text-[#AAAAAA]">Size</p>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <a id="docPreviewDownloadBtn" href="#" download class="px-4 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#323538] text-[#F1F1F1] text-xs font-medium">Download</a>
        <button type="button" onclick="closeDocumentPreviewModal()" class="w-8 h-8 rounded-full bg-[#282A2C] hover:bg-[#323538] text-[#F1F1F1] cursor-pointer">✕</button>
      </div>
    </div>
    <div class="flex-1 w-full h-full bg-[#131314] flex items-center justify-center p-3">
      <iframe id="docPreviewFrame" src="about:blank" class="w-full h-full max-w-5xl rounded-2xl hidden"></iframe>
      <img id="docPreviewImg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="Preview" class="max-h-[85vh] max-w-[95vw] object-contain rounded-2xl hidden">
      <div id="docPreviewUnsupported" class="hidden text-center p-6 space-y-3">
        <p class="text-sm font-medium text-[#F1F1F1]">Direct preview not supported for this file type</p>
        <a id="docPreviewFallbackBtn" href="#" download class="inline-block px-5 py-2.5 rounded-full bg-[#F1F1F1] text-[#0F0F0F] text-xs font-medium">Download file</a>
      </div>
    </div>
  </div>

  <!-- User Profile Modal (Google Material Design 3 Sheet) -->
  <div id="userProfileModal" onclick="if(event.target === this) closeUserProfileModal()" class="fixed inset-0 bg-black/80 backdrop-blur-md z-50 hidden flex items-center justify-center p-3 sm:p-4">
    <div class="w-full max-w-lg rounded-3xl bg-[#1E1F20] border border-white/[0.08] shadow-[0_28px_70px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col max-h-[90dvh]">
      <!-- Top Obsidian Profile Hero -->
      <div class="relative px-5 sm:px-6 pt-5 pb-4 bg-[#16161B] border-b border-white/[0.07] shrink-0">
        <button type="button" onclick="closeUserProfileModal()" class="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/[0.07] hover:bg-white/[0.15] text-[#CCCCCC] hover:text-white flex items-center justify-center cursor-pointer transition-colors" aria-label="Close profile">
          <i data-lucide="x" class="w-4 h-4"></i>
        </button>

        <div class="flex items-center gap-4 pr-8">
          <div class="relative shrink-0 group">
            <img id="upModalAvatarImg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7" alt="Profile Avatar" class="w-[72px] h-[72px] rounded-full object-cover ring-1 ring-white/20 hidden">
            <div id="upModalAvatarInitial" class="w-[72px] h-[72px] rounded-full bg-[#1E1E26] border border-white/20 text-[#F4F4F6] text-2xl font-semibold flex items-center justify-center">G</div>
            <label for="upAvatarFileInput" class="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] shadow-lg flex items-center justify-center cursor-pointer transition-transform active:scale-95" title="Upload photo">
              <i data-lucide="camera" class="w-3.5 h-3.5"></i>
            </label>
            <input id="upAvatarFileInput" type="file" accept="image/*" class="hidden" onchange="handleUserProfileAvatarUpload(this)">
          </div>

          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-1.5">
              <h2 id="upPreviewName" class="font-display text-lg sm:text-xl font-bold text-[#F1F1F1] truncate">Guest Artist</h2>
              <span id="upAccountBadge" class="px-2 py-0.5 rounded-full bg-[#282A2C] text-[10px] font-medium text-[#A8C7FA] shrink-0">Guest Pass</span>
            </div>
            <p id="upPreviewHandle" class="text-xs text-[#AAAAAA] truncate">@connecting</p>
            <div class="flex items-center gap-2 pt-0.5">
              <button type="button" id="upRemovePhotoBtn" onclick="removeUserProfilePhoto()" class="hidden text-[11px] font-medium text-[#F2B8B5] hover:underline cursor-pointer">Remove photo</button>
              <span id="upPreviewRoleTag" class="text-[11px] text-[#81C995] truncate"></span>
            </div>
          </div>
        </div>
      </div>

      <!-- Editable Profile Form -->
      <div class="px-5 sm:px-6 pt-3 pb-2 bg-[#171718] border-b border-white/[0.06] flex items-center gap-1.5">
        <button type="button" id="chatTabProfileBtn" onclick="switchChatModalTab('profile')" class="flex-1 py-1.5 rounded-xl text-xs font-semibold bg-[#F1F1F1] text-[#0F0F0F] cursor-pointer transition-all">Artist Profile</button>
        <button type="button" id="chatTabLoginBtn" onclick="switchChatModalTab('login')" class="flex-1 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white cursor-pointer transition-all">Sign in</button>
        <button type="button" id="chatTabRegisterBtn" onclick="switchChatModalTab('register')" class="flex-1 py-1.5 rounded-xl text-xs font-medium bg-white/[0.06] text-[#CCCCCC] hover:text-white cursor-pointer transition-all">Create @id</button>
      </div>

      <form id="chatAuthForm" onsubmit="submitChatAuth(event)" class="hidden p-5 sm:p-6 space-y-4 overflow-y-auto studio-scroll flex-1">
        <p class="text-xs text-[#AAAAAA] leading-relaxed">
          Sign in with your unique <span class="text-[#F1F1F1] font-medium">@username</span> and password to keep your chats synced cleanly across Web and Android.
        </p>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <label for="chatAuthUsernameInput" class="text-xs font-medium text-[#CCCCCC]">Username</label>
            <span id="chatAuthUsernameStatus" class="text-[11px] font-medium text-[#8E918F]"></span>
          </div>
          <div class="w-full bg-[#131314] border border-white/[0.08] focus-within:border-[#8AB4F8] rounded-xl px-3.5 py-2.5 flex items-center gap-1.5">
            <span class="text-sm font-semibold text-[#8E918F]">@</span>
            <input id="chatAuthUsernameInput" type="text" autocomplete="username" maxlength="24" placeholder="arjun_beats" oninput="onChatUsernameInput()" class="flex-1 bg-transparent text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
          </div>
        </div>

        <div id="chatAuthDisplayGroup" class="hidden space-y-1.5">
          <label for="chatAuthDisplayInput" class="text-xs font-medium text-[#CCCCCC] block">Display name (optional)</label>
          <input id="chatAuthDisplayInput" type="text" maxlength="80" placeholder="e.g. Arjun Verma" class="w-full bg-[#131314] border border-white/[0.08] focus:border-[#8AB4F8] rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
        </div>

        <div class="space-y-1.5">
          <label for="chatAuthPasswordInput" class="text-xs font-medium text-[#CCCCCC] block">Password</label>
          <div class="w-full bg-[#131314] border border-white/[0.08] focus-within:border-[#8AB4F8] rounded-xl px-3.5 py-2.5 flex items-center gap-2">
            <input id="chatAuthPasswordInput" type="password" autocomplete="current-password" maxlength="128" placeholder="At least 8 characters" class="flex-1 bg-transparent text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
            <button type="button" onclick="const i=document.getElementById('chatAuthPasswordInput');if(i)i.type=i.type==='password'?'text':'password';" class="text-[11px] text-[#AAAAAA] hover:text-white cursor-pointer shrink-0">Show</button>
          </div>
        </div>

        <label id="chatAuthLinkRow" class="hidden items-center gap-2.5 p-2.5 rounded-xl bg-white/[0.04] border border-white/[0.06] cursor-pointer">
          <input id="chatAuthLinkCheck" type="checkbox" checked class="rounded border-white/20 bg-black text-[#8AB4F8]">
          <span class="text-xs text-[#CCCCCC]">Keep &amp; attach current studio chat history</span>
        </label>

        <p id="chatAuthError" class="hidden text-xs text-[#F2B8B5] bg-[#5F1B1B]/40 border border-[#F2B8B5]/25 rounded-xl px-3 py-2"></p>

        <div class="flex items-center justify-end gap-2.5 pt-2">
          <button type="button" onclick="closeUserProfileModal()" class="px-4 py-2 rounded-full bg-[#282A2C] hover:bg-[#323538] text-xs font-medium text-[#E3E3E3] cursor-pointer">Cancel</button>
          <button type="submit" id="chatAuthSubmitBtn" class="press-btn px-5 py-2 rounded-full bg-[#8AB4F8] hover:bg-[#A8C7FA] text-[#0F0F0F] text-xs font-semibold cursor-pointer">Sign in</button>
        </div>
      </form>

      <form id="userProfileForm" onsubmit="saveUserProfile(event)" class="p-5 sm:p-6 space-y-4 overflow-y-auto studio-scroll flex-1">
        <!-- Google Sync Card -->
        <div id="upGoogleSyncCard" class="p-3.5 rounded-2xl bg-[#131314] border border-white/[0.06] flex items-center justify-between gap-3">
          <div class="min-w-0">
            <div id="upGoogleStatusTitle" class="text-xs font-medium text-[#F1F1F1]">Sync with Google Account</div>
            <div id="upGoogleStatusSub" class="text-[11px] text-[#AAAAAA] truncate">Auto-import verified badge, Gmail &amp; photo</div>
          </div>
          <button type="button" id="upGoogleConnectBtn" onclick="initiateGoogleAuth()" class="press-btn px-3.5 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#323538] border border-white/[0.08] text-xs font-medium text-[#F1F1F1] cursor-pointer shrink-0">
            Connect Google
          </button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div class="space-y-1.5">
            <label for="upNameInput" class="text-xs font-medium text-[#CCCCCC] block">Display or stage name</label>
            <input id="upNameInput" type="text" maxlength="80" placeholder="e.g. Kabir Verma" class="w-full bg-[#131314] border border-white/[0.08] focus:border-[#8AB4F8] rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
          </div>

          <div class="space-y-1.5">
            <label for="upRoleInput" class="text-xs font-medium text-[#CCCCCC] block">Role / Craft</label>
            <select id="upRoleInput" class="w-full bg-[#131314] border border-white/[0.08] focus:border-[#8AB4F8] rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] focus:outline-none">
              <option value="Indie Vocalist">Indie Vocalist</option>
              <option value="Music Producer">Music Producer</option>
              <option value="Songwriter / Lyricist">Songwriter / Lyricist</option>
              <option value="Instrumentalist">Instrumentalist</option>
              <option value="Sound Engineer">Sound Engineer</option>
              <option value="Fan / Listener">Fan / Listener</option>
            </select>
          </div>
        </div>

        <div class="space-y-1.5">
          <label for="upBioInput" class="text-xs font-medium text-[#CCCCCC] block">Bio / Sound focus</label>
          <textarea id="upBioInput" rows="2" maxlength="260" placeholder="Tell our producers about your voice, genre, or project..." class="w-full bg-[#131314] border border-white/[0.08] focus:border-[#8AB4F8] rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none resize-none"></textarea>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div class="space-y-1.5">
            <label for="upPhoneInput" class="text-xs font-medium text-[#CCCCCC] block">Phone / WhatsApp (optional)</label>
            <input id="upPhoneInput" type="tel" maxlength="40" placeholder="+91 98XXXXXX10" class="w-full bg-[#131314] border border-white/[0.08] focus:border-[#8AB4F8] rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
          </div>
          <div class="space-y-1.5">
            <label for="upEmailInput" class="text-xs font-medium text-[#CCCCCC] block">Email (optional)</label>
            <input id="upEmailInput" type="email" maxlength="120" placeholder="artist@email.com" class="w-full bg-[#131314] border border-white/[0.08] focus:border-[#8AB4F8] rounded-xl px-3.5 py-2.5 text-sm text-[#F1F1F1] placeholder-[#71717A] focus:outline-none">
          </div>
        </div>

        <!-- Preferences & Quick Utilities -->
        <div class="pt-2 border-t border-white/[0.07] space-y-3">
          <label class="flex items-center justify-between gap-3 cursor-pointer select-none">
            <span class="text-xs font-medium text-[#E3E3E3]">Message notification chime</span>
            <input id="upSoundCheckbox" type="checkbox" onchange="toggleSoundPreference(this.checked)" class="w-4 h-4 accent-[#1B6EF3] cursor-pointer">
          </label>

          <div class="flex flex-wrap items-center gap-2">
            <a href="/download/android" download="Raoprime-v5.4.0.apk" class="px-3 py-1.5 rounded-full bg-white hover:bg-zinc-200 text-[11px] font-semibold text-[#0F0F0F]">Android APK</a>
            <button type="button" onclick="copyClientChatLink()" class="px-3 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#323538] text-[11px] font-medium text-[#E3E3E3] cursor-pointer">Copy room link</button>
            <button type="button" onclick="copyMobileSyncCode()" class="px-3 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#323538] text-[11px] font-medium text-[#8AB4F8] cursor-pointer">Sync Mobile App</button>
            <button type="button" onclick="exportChatTranscript()" class="px-3 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#323538] text-[11px] font-medium text-[#E3E3E3] cursor-pointer">Export transcript (.txt)</button>
            <button type="button" onclick="startFreshNewChat()" class="px-3 py-1.5 rounded-full bg-[#282A2C] hover:bg-[#323538] text-[11px] font-medium text-[#F2B8B5] cursor-pointer">New room</button>
          </div>
        </div>

        <div class="flex items-center justify-end gap-2.5 pt-2">
          <button type="button" onclick="closeUserProfileModal()" class="px-4 py-2 rounded-full bg-[#282A2C] hover:bg-[#323538] text-xs font-medium text-[#E3E3E3] cursor-pointer">Cancel</button>
          <button type="submit" id="upSaveProfileBtn" class="press-btn px-5 py-2 rounded-full bg-[#F1F1F1] hover:bg-white text-[#0F0F0F] text-xs font-semibold cursor-pointer">Save Profile</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Toast -->
  <div id="toast" class="fixed bottom-6 right-4 sm:right-6 z-[70] bg-[#282A2C] text-[#F1F1F1] text-xs font-medium px-4 py-2.5 rounded-full shadow-2xl hidden transition-opacity pointer-events-none max-w-[88vw]"></div>

  <script>
    function copyMobileSyncCode() {
      const id = window.currentChatId || localStorage.getItem('raoprime_client') || '';
      if (id && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(id).then(() => {
          if (typeof showToast === 'function') showToast('Copied @' + id + ' for Raoprime Mobile App');
        }).catch(() => {});
      }
    }

    function useQuickPrompt(text) {
      const input = document.getElementById('messageInput');
      if (!input) return;
      input.value = text;
      input.focus();
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }

    function filterInboxTopics(q) {
      const term = String(q || '').trim().toLowerCase();
      document.querySelectorAll('.inbox-item').forEach(el => {
        const lbl = (el.getAttribute('data-label') || el.textContent || '').toLowerCase();
        el.style.display = !term || lbl.includes(term) ? '' : 'none';
      });
    }

    function toggleEmojiPopover() {
      const pop = document.getElementById('emojiPickerPopover');
      if (pop) pop.classList.toggle('hidden');
    }

    function insertEmoji(emoji) {
      const input = document.getElementById('messageInput');
      if (!input) return;
      input.value += emoji;
      input.focus();
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const pop = document.getElementById('emojiPickerPopover');
      if (pop) pop.classList.add('hidden');
    }

    function toggleRightVaultDrawer() {
      const d = document.getElementById('rightVaultDrawer');
      if (!d) return;
      if (d.classList.contains('hidden')) {
        d.classList.remove('hidden', 'xl:flex');
        d.classList.add('flex');
      } else {
        d.classList.add('hidden');
        d.classList.remove('flex');
      }
    }

    function syncSharedVaultAndSnippet() {
      const msgs = Array.isArray(window.currentCachedMessages) ? window.currentCachedMessages : [];
      const snipEl = document.getElementById('inboxLastSnippet');
      if (snipEl && msgs.length) {
        const last = msgs[msgs.length - 1];
        snipEl.textContent = last.text ? last.text : (last.file ? ('Shared ' + last.file.originalName) : 'Active room');
      }
      const files = msgs.filter(m => m && m.type === 'file' && m.file);
      const countEl = document.getElementById('sharedVaultCount');
      const gridEl = document.getElementById('sharedVaultGrid');
      if (countEl) countEl.textContent = files.length + (files.length === 1 ? ' file' : ' files');
      if (gridEl && files.length) {
        gridEl.innerHTML = files.slice(-8).reverse().map(m => {
          const name = String(m.file.originalName || 'File').replace(/</g, '&lt;');
          const url = encodeURI(m.file.downloadUrl || '#');
          const sz = String(m.file.formattedSize || '').replace(/</g, '&lt;');
          return '<a href="' + url + '" target="_blank" rel="noopener" class="block p-2.5 rounded-xl bg-[#131314] hover:bg-[#282A2C] text-xs"><div class="font-medium text-[#F1F1F1] truncate">' + name + '</div><div class="text-[10px] text-[#AAAAAA] mt-0.5">' + sz + '</div></a>';
        }).join('');
      }
    }

    document.addEventListener('DOMContentLoaded', () => {
      const syncHandles = () => {
        const id = window.currentChatId || localStorage.getItem('raoprime_client') || 'studio';
        const sideEl = document.getElementById('sidebarRoomId');
        if (sideEl) sideEl.textContent = '@' + id;
        syncSharedVaultAndSnippet();
      };
      syncHandles();
      setTimeout(syncHandles, 300);

      const listEl = document.getElementById('messagesList');
      if (listEl && 'MutationObserver' in window) {
        new MutationObserver(syncSharedVaultAndSnippet).observe(listEl, { childList: true });
      }
    });
  </script>
</body>
</html>`;

fs.writeFileSync(OUT_PATH, html, 'utf8');
console.log('✅ OFFICIAL GOOGLE M3 / GEMINI CHAT BUILT AT:', OUT_PATH);
