/**
 * Raoprime Admin Portal Logic (Secured with Cryptographic HMAC Authentication)
 * Mobile-First High-Performance Architecture
 */

// ─── Global Cache (must be at top before any function uses it) ───────────────
var adminChatCache = {};
window.adminChatCache = adminChatCache;

const CHUNK_SIZE = 2 * 1024 * 1024; // 2MB chunks (Optimized for Vercel Serverless & Mobile)

let allChats = [];
let activeChatId = null;
let activeChatIsEnded = false;

// End Chat & Session Conclusion Control
async function toggleAdminEndChat() {
  if (!activeChatId) {
    showToast('Please select a client chat first.');
    return;
  }
  const isCurrentlyEnded = Boolean(window.activeChatIsEnded);
  const action = isCurrentlyEnded ? 'reopen' : 'end';
  
  const clientName = document.getElementById('activeClientName')?.textContent || activeChatId;
  const confirmMsg = isCurrentlyEnded
    ? `Reopen consultation with ${clientName}? The client will be able to send messages and documents again.`
    : `Conclude consultation with ${clientName}? The client will see 'Your chat Ends' and their typing & document attachments will be disabled.`;
    
  if (!confirm(confirmMsg)) return;

  try {
    const res = await fetch('/api/admin/chat/end', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': adminToken
      },
      body: JSON.stringify({ chatId: activeChatId, action })
    });
    const data = await res.json();
    if (data.success) {
      window.activeChatIsEnded = data.isEnded;
      updateAdminEndChatButton(data.isEnded);
      showToast(data.isEnded ? '🔒 Consultation ended for client' : '🔓 Consultation reopened for client');
      loadActiveMessages();
      loadAdminChats();
    } else {
      showToast('Error: ' + (data.error || 'Failed to update'));
    }
  } catch (err) {
    showToast('Failed to update session: ' + err.message);
  }
}

function updateAdminEndChatButton(isEnded) {
  window.activeChatIsEnded = Boolean(isEnded);
  const btn = document.getElementById('endChatBtn');
  const txt = document.getElementById('endChatBtnText');
  const icon = document.getElementById('endChatBtnIcon');
  if (!btn || !txt) return;

  if (isEnded) {
    txt.textContent = 'Reopen Chat';
    btn.className = 'h-8 sm:h-9 px-2.5 sm:px-3 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 active:bg-emerald-500/30 text-emerald-300 hover:text-emerald-200 border border-emerald-500/20 backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm active:scale-95 shrink-0 cursor-pointer';
    btn.title = 'Reopen chat for this client';
    if (icon) {
      icon.className = 'w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400';
      icon.innerHTML = '<path d="M7 11V7a5 5 0 0 1 9.9-1"/><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>';
    }
  } else {
    txt.textContent = 'End Chat';
    btn.className = 'h-8 sm:h-9 px-2.5 sm:px-3 rounded-full bg-rose-500/10 hover:bg-rose-500/20 active:bg-rose-500/30 text-[#d4af37] hover:text-red-200 border border-rose-500/20 backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm active:scale-95 shrink-0 cursor-pointer';
    btn.title = 'End conversation with this client';
    if (icon) {
      icon.className = 'w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-400';
      icon.innerHTML = '<circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>';
    }
  }
}

// Native OS Notification Alerts for Admin Desk
function initAdminNotifications() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js?v=2.3').catch(() => {});
  }
  if ('Notification' in window && Notification.permission === 'default') {
    // Quietly request notification permission when admin interacts
    document.addEventListener('click', function reqOnce() {
      Notification.requestPermission();
      document.removeEventListener('click', reqOnce);
    }, { once: true });
  }
}

function showAdminDeviceNotification(msg, roomName) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  if (!document.hidden && document.hasFocus()) return;

  const clientTitle = roomName ? decodeURIComponent(roomName) : (msg.sender || 'Client');
  let bodyText = '';
  if (msg.type === 'file' && msg.file) {
    bodyText = '📎 Sent file: ' + (msg.file.originalName || 'Document') + ' (' + (msg.file.formattedSize || '') + ')';
  } else {
    bodyText = msg.text || 'New confidential message';
    if (bodyText.length > 120) bodyText = bodyText.slice(0, 117) + '...';
  }

  const notifOptions = {
    body: bodyText,
    icon: '/assets/rp-logo.jpg',
    badge: '/assets/rp-logo.jpg',
    tag: 'raoprime-admin-' + (roomName || 'default'),
    renotify: true,
    vibrate: [250, 100, 250],
    data: {
      url: window.location.href,
      chatId: roomName,
      messageId: msg.id
    }
  };

  if (navigator.serviceWorker && navigator.serviceWorker.ready) {
    navigator.serviceWorker.ready.then(reg => {
      reg.showNotification(clientTitle, notifOptions);
    }).catch(() => {
      try {
        const n = new Notification(clientTitle, notifOptions);
        n.onclick = () => { window.focus(); n.close(); };
      } catch (e) {}
    });
  } else {
    try {
      const n = new Notification(clientTitle, notifOptions);
      n.onclick = () => { window.focus(); n.close(); };
    } catch (e) {}
  }
}

let lastMsgCount = 0;
let isUploading = false;
let typingTimeout = null;
let isCurrentlyTyping = false;
let adminToken = localStorage.getItem('raoprime_admin_token') || '';
let pollIntervals = [];

// ⚡ Ultra-Low-Latency WebSocket Real-Time Engine for Admin
let adminWs = null;
let isAdminWsConnected = false;
let adminWsReconnectTimer = null;
let pendingSdpOffer = null;

function initAdminWebSocket() {
  if (!adminToken) return;
  if (adminWs && (adminWs.readyState === WebSocket.OPEN || adminWs.readyState === WebSocket.CONNECTING)) {
    return;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${protocol}//${window.location.host}/ws`;

  try {
    adminWs = new WebSocket(wsUrl);

    adminWs.onopen = () => {
      isAdminWsConnected = true;
      console.log('⚡ Raoprime Admin Ultra-fast WebSocket connected');
      sendAdminWsEvent('join', { chatId: activeChatId || 'all', role: 'Raoprime', sender: 'Raoprime' });
      loadAdminChats();
      if (activeChatId) loadActiveMessages();
    };

    adminWs.onmessage = async (evt) => {
      try {
        const payload = JSON.parse(evt.data);
        handleAdminWsEvent(payload);
      } catch (err) {
        console.warn('Admin WS parse warning:', err);
      }
    };

    adminWs.onerror = () => {};

    adminWs.onclose = () => {
      isAdminWsConnected = false;
      if (adminToken) {
        if (adminWsReconnectTimer) clearTimeout(adminWsReconnectTimer);
        adminWsReconnectTimer = setTimeout(initAdminWebSocket, 3000);
      }
    };
  } catch (err) {
    if (adminWsReconnectTimer) clearTimeout(adminWsReconnectTimer);
    adminWsReconnectTimer = setTimeout(initAdminWebSocket, 5000);
  }
}

function sendAdminWsEvent(event, data = {}) {
  if (adminWs && adminWs.readyState === WebSocket.OPEN) {
    try {
      const targetChat = data.chatId || activeChatId || 'all';
      adminWs.send(JSON.stringify({ event, chatId: targetChat, role: 'Raoprime', sender: 'Raoprime', token: adminToken, ...data }));
      return true;
    } catch (e) {
      console.warn('Admin WS send error:', e);
    }
  }
  return false;
}

async function handleAdminWsEvent(payload) {
  const { event, chatId } = payload;
  const normChatId = (chatId || '').toLowerCase().trim();
  const normActiveChatId = (activeChatId || '').toLowerCase().trim();

  switch (event) {
        
    case 'demo:submitted': {
      showToast('🎵 New artist demo from ' + (payload.demo?.artistName || 'Artist'));
      loadAdminDemos();
      break;
    }

    case 'chat:telemetry-updated': {
      const target = allChats.find(c => c.chatId.toLowerCase() === normChatId);
      if (target) {
        target.intel = payload.intel;
        if (payload.intel.phone) target.phoneNumber = payload.intel.phone;
        if (payload.intel.email) target.verifiedEmail = payload.intel.email;
        if (payload.intel.photoUrl) target.verifiedPhoto = payload.intel.photoUrl;
      }
      if (normChatId === normActiveChatId) {
        updateAdminActiveClientIntelBadges(payload.intel);
      }
      filterChats();
      break;
    }

    case 'chat:verification-updated': {
      const target = allChats.find(c => c.chatId === payload.chatId);
      if (target) {
        target.isVerified = Boolean(payload.verified);
        target.verificationStatus = payload.status || (payload.verified ? 'verified' : (payload.photoUrl ? 'pending' : 'none'));
        if (payload.photoUrl !== undefined) target.verifiedPhoto = payload.photoUrl || null;
        if (payload.phoneNumber !== undefined) target.phoneNumber = payload.phoneNumber || null;
        if (payload.email !== undefined) target.verifiedEmail = payload.email || null;
        if (payload.name) {
          target.displayName = payload.name;
          target.clientName = payload.name;
        }
        if (payload.role !== undefined) target.role = payload.role || '';
        if (payload.bio !== undefined) target.bio = payload.bio || '';
        target.remainingMinutes = payload.remainingMinutes || 0;
      }
      if (activeChatId === payload.chatId) {
        const displayName = (target && (target.displayName || target.clientName)) || payload.name || activeChatId;
        const nameEl = document.getElementById('activeClientName');
        if (nameEl) nameEl.textContent = displayName;

        const avatarEl = document.getElementById('activeClientAvatar');
        if (payload.photoUrl) {
          const safeUrl = sanitizeSafeUrl(payload.photoUrl);
        if (safeUrl) {
          avatarEl.innerHTML = `<img src="${escapeHtml(safeUrl)}" class="w-full h-full object-cover rounded-full cursor-pointer" data-photo="${escapeHtml(safeUrl)}" data-name="${escapeHtml(displayName)}" data-phone="${escapeHtml(payload.phoneNumber || '')}" data-status="${escapeHtml(payload.status || '')}" data-chatid="${escapeHtml(payload.chatId)}" onclick="viewClientVerifiedPhoto(this.dataset.photo, this.dataset.name, this.dataset.phone, this.dataset.status, this.dataset.chatid)">`;
        }
        } else if (payload.photoUrl === null) {
          avatarEl.textContent = displayName.charAt(0).toUpperCase();
        }
        updateAdminVerificationBadge(target || {
          chatId: payload.chatId,
          clientName: displayName,
          isVerified: payload.verified,
          verificationStatus: payload.status,
          verifiedPhoto: payload.photoUrl,
          phoneNumber: payload.phoneNumber,
          remainingMinutes: payload.remainingMinutes
        });
      }
      filterChats();
      break;
    }
    case 'chat:ended': {
      if (normChatId === normActiveChatId) {
        updateAdminEndChatButton(payload.isEnded);
        loadActiveMessages();
      }
      loadAdminChats();
      break;
    }

    case 'chat:message': {
      const msg = payload.message;
      if (!msg) return;
      const msgChatId = (payload.chatId || msg.chatId || '').toLowerCase().trim();
      const curActiveChatId = (activeChatId || '').toLowerCase().trim();

      // 1. If currently viewing this chat, update active messages view in 0ms
      if (msgChatId === curActiveChatId) {
        if (!window.currentAdminCachedMessages) window.currentAdminCachedMessages = [];
        const inDom = document.querySelector(`.admin-message-row[data-msg-id="${msg.id}"]`);
        if (!inDom) {
          window.currentAdminCachedMessages.push(msg);
          renderAdminMessages(window.currentAdminCachedMessages);
          scrollAdminToBottom();
          if (msg.sender !== 'Raoprime' && msg.sender !== 'RP') {
            playConnectChime();
            sendAdminWsEvent('chat:read', { chatId: activeChatId, reader: 'Raoprime' });
          }
        }
      } else {
        // Message from another client conversation!
        if (msg.sender !== 'Raoprime' && msg.sender !== 'RP') {
          playConnectChime();
          showAdminDeviceNotification(msg, payload.chatId || msg.chatId);
        }
      }

      // 2. Update allChats list in sidebar in 0ms
      let foundChat = allChats.find(c => c.chatId.toLowerCase().trim() === msgChatId);
      if (foundChat) {
        foundChat.lastMessage = msg;
        foundChat.lastActivity = msg.timestamp || new Date().toISOString();
        if (msgChatId !== curActiveChatId && msg.sender !== 'Raoprime' && msg.sender !== 'RP') {
          foundChat.unseenCount = (foundChat.unseenCount || 0) + 1;
        }
        allChats = [foundChat, ...allChats.filter(c => c !== foundChat)];
        filterChats();
      } else {
        loadAdminChats();
      }
      break;
    }

    case 'chat:typing': {
      if (normChatId === normActiveChatId && payload.sender !== 'Raoprime') {
        updateAdminTypingUI(true, Boolean(payload.isTyping));
      }
      const target = allChats.find(c => c.chatId.toLowerCase().trim() === normChatId);
      if (target) {
        target.isTyping = Boolean(payload.isTyping);
        filterChats();
      }
      break;
    }

    case 'chat:presence': {
      if (normChatId === normActiveChatId) {
        updateAdminTypingUI(Boolean(payload.isClientOnline), false);
      }
      const target = allChats.find(c => c.chatId.toLowerCase().trim() === normChatId);
      if (target) {
        target.isOnline = Boolean(payload.isClientOnline);
        filterChats();
      }
      break;
    }

    case 'chat:read': {
      if (normChatId === normActiveChatId && window.currentAdminCachedMessages) {
        let changed = false;
        window.currentAdminCachedMessages.forEach(m => {
          if ((m.sender === 'Raoprime' || m.sender === 'RP') && m.status !== 'seen') {
            m.status = 'seen';
            changed = true;
          }
        });
        if (changed) renderAdminMessages(window.currentAdminCachedMessages);
      }
      break;
    }

    case 'chat:reaction': {
      if (normChatId === normActiveChatId && window.currentAdminCachedMessages && payload.messageId) {
        const target = window.currentAdminCachedMessages.find(m => m.id === payload.messageId);
        if (target) {
          target.reactions = payload.reactions;
          renderAdminMessages(window.currentAdminCachedMessages);
        }
      }
      break;
    }

    case 'chat:edited': {
      if (normChatId === normActiveChatId && window.currentAdminCachedMessages && payload.messageId) {
        const target = window.currentAdminCachedMessages.find(m => m.id === payload.messageId);
        if (target) {
          target.text = payload.text;
          target.isEdited = true;
          renderAdminMessages(window.currentAdminCachedMessages);
        }
      }
      break;
    }

    case 'chat:deleted': {
      if (normChatId === normActiveChatId && window.currentAdminCachedMessages && payload.messageId) {
        window.currentAdminCachedMessages = window.currentAdminCachedMessages.filter(m => m.id !== payload.messageId);
        renderAdminMessages(window.currentAdminCachedMessages);
      }
      break;
    }

    case 'chat:renamed': {
      if (activeChatId && activeChatId.toLowerCase() === (payload.oldChatId || '').toLowerCase()) {
        activeChatId = payload.newChatId;
        const nameEl = document.getElementById('activeClientName');
        if (nameEl) nameEl.textContent = payload.newChatId;
      }
      loadAdminChats();
      break;
    }

    case 'call:incoming':
    case 'call:signal':
    case 'call:accepted':
    case 'call:ended': {
      break;
    }
  }
}

// WhatsApp-grade Action States
let adminEditingMessageId = null;
let adminReplyingMessageId = null;
let adminContextTargetMessage = null;
let adminIgnoreNextClickUntil = 0;

document.addEventListener('DOMContentLoaded', async () => {
  if (window.lucide) window.lucide.createIcons();
  initAdminNotifications();

  setupMobileViewport();

  const msgInput = document.getElementById('adminMessageInput');
  msgInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendAdminTextMessage();
    } else if (e.key === 'Escape' && adminEditingMessageId) {
      e.preventDefault();
      cancelAdminEditingMessage();
    }
  });

  let lastAdminTypingTime = 0;
  msgInput.addEventListener('input', () => {
    // Auto-expand textarea dynamically up to 140px
    msgInput.style.height = 'auto';
    msgInput.style.height = Math.min(msgInput.scrollHeight, 140) + 'px';

    if (!activeChatId) return;
    const now = Date.now();
    if (now - lastAdminTypingTime > 1000) {
      lastAdminTypingTime = now;
      sendAdminTypingStatus(true);
    }
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
      lastAdminTypingTime = 0;
      sendAdminTypingStatus(false);
    }, 2500);
  });

  msgInput.addEventListener('focus', () => {
    setTimeout(scrollAdminToBottom, 300);
  });

  // Admin Message Context Menu (Right-click & Long-press)
  setupAdminMessageContextMenu();

  // Admin Heartbeat Loop (15s fallback pinger)
  setInterval(sendAdminHeartbeat, 15000);

  // Resume polling & WS on window visibility
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && adminToken) {
      if (!isAdminWsConnected) initAdminWebSocket();
      triggerAdminChatsPoll();
      if (activeChatId) triggerActiveMsgsPoll();
    }
  });

  // Verify authentication before loading chats
  await checkAuthStatus();
});

function sendAdminHeartbeat() {
  if (!adminToken || isAdminWsConnected) return; // WebSocket maintains continuous presence automatically
  fetch('/api/chat/heartbeat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatId: activeChatId || 'all', sender: 'Raoprime' })
  }).catch(() => {});
}

// ──────────────────────────────────────────────────────────────
// Mobile Viewport & Virtual Keyboard Handler
// ──────────────────────────────────────────────────────────────

function setupMobileViewport() {
  if (window.visualViewport) {
    const handleViewport = () => {
      scrollAdminToBottom();
    };
    window.visualViewport.addEventListener('resize', handleViewport);
  }
}

// ──────────────────────────────────────────────────────────────
// Authentication & Security Handlers
// ──────────────────────────────────────────────────────────────

async function checkAuthStatus() {
  if (!adminToken) {
    showLoginGateway();
    return;
  }

  try {
    const res = await fetch('/api/admin/verify', {
      headers: { 'x-admin-token': adminToken }
    });
    const data = await res.json();
    if (data.success) {
      hideLoginGateway();
      startPolling();
    } else {
      showLoginGateway();
    }
  } catch (e) {
    showLoginGateway();
  }
}

function showLoginGateway() {
  const gateway = document.getElementById('loginGateway');
  if (gateway) {
    gateway.classList.remove('hidden');
    setTimeout(() => document.getElementById('adminPasswordInput')?.focus(), 200);
  }
}

function hideLoginGateway() {
  const gateway = document.getElementById('loginGateway');
  if (gateway) gateway.classList.add('hidden');
}

function startPolling() {
  initAdminWebSocket();
  triggerAdminChatsPoll();
  triggerActiveMsgsPoll();
  loadAdminDemos();
}

async function handleAdminLogin(e) {
  e.preventDefault();
  const input = document.getElementById('adminPasswordInput');
  const errorBox = document.getElementById('loginErrorMsg');
  const unlockBtn = document.getElementById('unlockBtn');
  const password = input.value.trim();

  if (!password) return;

  unlockBtn.disabled = true;
  unlockBtn.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin"></i><span>Verifying...</span>`;
  if (window.lucide) window.lucide.createIcons();
  errorBox.classList.add('hidden');

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    const data = await res.json();

    if (data.success && data.token) {
      adminToken = data.token;
      localStorage.setItem('raoprime_admin_token', adminToken);
      input.value = '';
      hideLoginGateway();
      startPolling();
      loadAdminDemos();
      showToast('Vault unlocked. Welcome, Admin.');
    } else {
      errorBox.textContent = data.error || 'Authentication failed';
      errorBox.classList.remove('hidden');
      input.focus();
    }
  } catch (err) {
    errorBox.textContent = 'Server connection error. Please retry.';
    errorBox.classList.remove('hidden');
  } finally {
    unlockBtn.disabled = false;
    unlockBtn.innerHTML = `<i data-lucide="shield-check" class="w-4 h-4"></i><span>Unlock Admin Vault</span>`;
    if (window.lucide) window.lucide.createIcons();
  }
}

async function handleAdminLogout() {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      headers: { 'x-admin-token': adminToken }
    });
  } catch (e) {}

  if (adminWs) {
    try { adminWs.close(); } catch (e) {}
    adminWs = null;
    isAdminWsConnected = false;
  }

  adminToken = '';
  localStorage.removeItem('raoprime_admin_token');
  if (adminChatsPollTimer) clearTimeout(adminChatsPollTimer);
  if (activeMsgsPollTimer) clearTimeout(activeMsgsPollTimer);
  pollIntervals.forEach(clearInterval);
  showLoginGateway();
  showToast('Admin session locked.');
}

async function sendAdminTypingStatus(isTyping) {
  if (!activeChatId) return;
  if (sendAdminWsEvent('chat:typing', { chatId: activeChatId, sender: 'Raoprime', isTyping })) return;
  try {
    await fetch('/api/chat/typing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId: activeChatId,
        sender: 'Raoprime',
        isTyping
      })
    });
  } catch (e) {}
}

let lastAdminTypingSig = '';

function updateAdminTypingUI(isOnline, isTyping) {
  const meta = document.getElementById('activeClientMeta');
  const bubble = document.getElementById('adminTypingBubbleContainer');
  const radarDot = document.getElementById('activeClientRadarDot');
  const clientName = document.getElementById('activeClientName')?.textContent || 'Client';

  const typingSig = `${clientName}:${isOnline}:${isTyping}`;
  if (typingSig === lastAdminTypingSig) return;
  lastAdminTypingSig = typingSig;

  if (isTyping) {
    if (meta) {
      meta.innerHTML = `
        <span class="text-rose-400 font-semibold flex items-center gap-1.5 animate-pulse">
          <span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span> ${escapeHtml(clientName)} is typing...
        </span>`;
    }
    if (bubble && bubble.classList.contains('hidden')) {
      bubble.classList.remove('hidden');
      scrollAdminToBottom();
    }
    if (radarDot) {
      radarDot.className = 'absolute bottom-0 right-0 w-2.5 h-2.5 bg-rose-500 border-2 border-[#0a0c12] rounded-full animate-ping';
    }
  } else if (isOnline) {
    if (meta) {
      meta.innerHTML = `
        <span class="text-emerald-400 font-semibold flex items-center gap-1">
          <span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Active now
        </span>`;
    }
    if (bubble) bubble.classList.add('hidden');
    if (radarDot) {
      radarDot.className = 'absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-[#0a0c12] rounded-full radar-pulse';
    }
  } else {
    // Offline
    if (meta) {
      meta.innerHTML = `
        <span class="text-slate-400 font-medium flex items-center gap-1">
          <span class="w-1.5 h-1.5 rounded-full bg-slate-500"></span> Offline
        </span>`;
    }
    if (bubble) bubble.classList.add('hidden');
    if (radarDot) {
      radarDot.className = 'absolute bottom-0 right-0 w-2.5 h-2.5 bg-slate-500 border-2 border-[#0a0c12] rounded-full';
    }
  }
}

// ──────────────────────────────────────────────────────────────
// Load Conversations List (Sequential Non-Blocking & DOM Diffed)
// ──────────────────────────────────────────────────────────────

let lastChatsSig = '';
let lastRenderedActiveChatId = '';
let isPollingAdminChats = false;
let adminChatsPollTimer = null;

async function triggerAdminChatsPoll() {
  if (!adminToken) return;
  if (isPollingAdminChats) return;
  isPollingAdminChats = true;
  try {
    await loadAdminChats();
  } catch (e) {
  } finally {
    isPollingAdminChats = false;
    const interval = document.hidden ? 10000 : 3500;
    if (adminChatsPollTimer) clearTimeout(adminChatsPollTimer);
    adminChatsPollTimer = setTimeout(triggerAdminChatsPoll, interval);
  }
}

async function loadAdminChats() {
  if (!adminToken) return;
  try {
    const res = await fetch('/api/admin/chats', {
      headers: { 'x-admin-token': adminToken }
    });
    if (res.status === 401) {
      handleAdminLogout();
      return;
    }
    const data = await res.json();
    if (data.success && data.chats) {
      allChats = data.chats;

      const currentSig = data.chats.map(c =>
        `${c.chatId}:${c.totalMessages}:${c.unseenCount}:${c.isOnline ? 1 : 0}:${c.isTyping ? 1 : 0}:${c.lastMessage?.status || ''}:${c.lastMessage?.timestamp || ''}:${c.isVerified ? 1 : 0}:${c.verificationStatus || ''}:${c.verifiedPhoto ? '1' : '0'}`
      ).join('|');

      const isSearchActive = document.activeElement === document.getElementById('searchInput');

      const isInitialLoading = Boolean(document.getElementById('chatsContainer')?.textContent.includes('Loading conversations'));
      if (currentSig !== lastChatsSig || activeChatId !== lastRenderedActiveChatId || isInitialLoading) {
        lastChatsSig = currentSig;
        lastRenderedActiveChatId = activeChatId;
        if (!isSearchActive) {
          filterChats();
        }
      }

      // On desktop: if no chat selected and we have chats, auto-select the first one
      if (!activeChatId && allChats.length > 0) {
        if (window.innerWidth >= 768) {
          selectChat(allChats[0].chatId, false);
        } else {
          // On mobile, keep first chat referenced without forcing workspace open
          activeChatId = allChats[0].chatId;
        }
      }
    }
  } catch (err) {
    console.warn('Admin chats poll error:', err);
  }
}

function filterChats() {
  if (typeof activeAdminSidebarTab !== 'undefined' && activeAdminSidebarTab === 'demos') {
    renderAdminDemos();
    return;
  }
  const query = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
  const container = document.getElementById('chatsContainer');
  if (!container) return;

  let list = allChats;
  if (query) {
    list = list.filter(c => 
      c.clientName.toLowerCase().includes(query) ||
      (c.lastMessage && c.lastMessage.text && c.lastMessage.text.toLowerCase().includes(query))
    );
  }

  if (list.length === 0) {
    container.innerHTML = `
      <div class="py-16 text-center text-slate-500 text-xs space-y-1">
        <i data-lucide="inbox" class="w-8 h-8 mx-auto text-slate-600"></i>
        <p class="font-medium text-slate-400">No active conversations</p>
        <p class="text-[11px] text-slate-600">Share your link with clients to start</p>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  container.innerHTML = list.map(c => {
    const isActive = c.chatId === activeChatId;
    const initial = (c.clientName || 'C').charAt(0).toUpperCase();
    const timeFormatted = c.lastMessage?.timestamp 
      ? new Date(c.lastMessage.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
    const isLiveOnline = Boolean(c.isOnline);
    const isClientTyping = Boolean(c.isTyping);
    const snippetHtml = isClientTyping
      ? `<span class="text-rose-400 font-semibold animate-pulse flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span> typing...</span>`
      : escapeHtml(c.lastMessage?.text || 'No messages yet');

    return `
      <div onclick="selectChat('${c.chatId}', true)" class="chat-item p-3.5 flex items-center gap-3 cursor-pointer hover:bg-slate-900/60 active:bg-white/[0.04] transition-colors ${isActive ? 'active' : ''}">
        <div class="relative shrink-0">
          <div class="w-11 h-11 rounded-full bg-gradient-to-tr from-[#161a26] to-[#252f48] flex items-center justify-center text-white font-extrabold text-sm shadow-md ring-1 ring-black overflow-hidden relative cursor-pointer" ${c.verifiedPhoto ? `onclick="event.stopPropagation(); viewClientVerifiedPhoto('${c.verifiedPhoto}', '${escapeHtml(c.clientName)}', '${c.phoneNumber || ''}', '${c.verificationStatus || (c.isVerified ? 'verified' : 'pending')}', '${c.chatId}')"` : ''}>
          ${c.verifiedPhoto ? `<img src="${c.verifiedPhoto}" class="w-full h-full object-cover">` : initial}
        </div>
        ${c.isVerified ? `<span class="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#00D26A] border-2 border-[#090b10] text-white flex items-center justify-center text-[8px] font-bold shadow-sm" title="Google Verified Identity">✓</span>` : ''}
          <span class="absolute bottom-0 right-0 w-2.5 h-2.5 ${isLiveOnline ? 'bg-emerald-500 radar-pulse' : 'bg-slate-500'} border-2 border-[#090b10] rounded-full"></span>
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center justify-between">
            <h4 class="text-xs font-bold text-white truncate max-w-[130px] sm:max-w-[150px]">${escapeHtml(c.clientName)}</h4>
            <span class="text-[10px] text-slate-500 shrink-0 ml-1">${timeFormatted}</span>
          </div>
          <div class="flex items-center justify-between mt-1">
            <p class="text-[11px] text-slate-400 truncate max-w-[140px] sm:max-w-[160px]">${snippetHtml}</p>
            <div class="flex items-center gap-1 shrink-0 ml-1">
              ${c.unseenCount > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[9px] font-bold bg-sky-500 text-white shadow-sm animate-pulse">${c.unseenCount}</span>` : ''}
              ${c.totalFiles > 0 ? `<span class="px-1.5 py-0.2 rounded-full text-[9px] font-mono font-bold bg-rose-900/40 text-[#d4af37] border border-rose-700/40">${c.totalFiles} files</span>` : ''}
            </div>
          </div>
        </div>
        <button onclick="event.stopPropagation(); confirmDeleteChat('${c.chatId}', '${escapeHtml(c.clientName)}')" class="w-7 h-7 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-950/40 flex items-center justify-center transition-all shrink-0 ml-0.5 cursor-pointer active:scale-90" title="Delete chat">
          <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
        </button>
      </div>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}

// ──────────────────────────────────────────────────────────────
// Select & Load Active Conversation (Mobile-Responsive Switcher)
// ──────────────────────────────────────────────────────────────

function selectChat(chatId, isUserTap = false) {
  if (activeChatId === chatId && !isUserTap) return;
  activeChatId = chatId;
  sendAdminWsEvent('join', { chatId, role: 'Raoprime', sender: 'Raoprime' });
  lastAdminMsgSig = '';
  lastAdminTypingSig = '';
  lastMsgCount = 0;
  lastRenderedActiveChatId = chatId;

  const current = allChats.find(c => c.chatId === chatId);
  updateAdminEndChatButton(current?.isEnded);
  const clientName = current ? current.clientName : decodeURIComponent(chatId);

  document.getElementById('activeClientName').textContent = clientName;
  const avatarEl = document.getElementById('activeClientAvatar');
  const safeAvatarUrl = current?.verifiedPhoto ? sanitizeSafeUrl(current.verifiedPhoto) : '';
  if (safeAvatarUrl) {
    avatarEl.innerHTML = `<img src="${escapeHtml(safeAvatarUrl)}" class="w-full h-full object-cover rounded-full cursor-pointer" data-photo="${escapeHtml(safeAvatarUrl)}" data-name="${escapeHtml(clientName)}" data-phone="${escapeHtml(current.phoneNumber || '')}" data-status="${escapeHtml(current.verificationStatus || (current.isVerified ? 'verified' : 'pending'))}" data-chatid="${escapeHtml(current.chatId)}" onclick="viewClientVerifiedPhoto(this.dataset.photo, this.dataset.name, this.dataset.phone, this.dataset.status, this.dataset.chatid)">`;
  } else {
    avatarEl.textContent = clientName.charAt(0).toUpperCase();
  }
  updateAdminVerificationBadge(current);
  const isOnline = Boolean(current?.isOnline);
  document.getElementById('activeClientMeta').innerHTML = isOnline
    ? `<span class="text-emerald-400 font-semibold flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-emerald-400 radar-pulse"></span> Active now</span>`
    : `<span class="text-slate-400 font-medium flex items-center gap-1.5"><span class="w-2 h-2 rounded-full bg-slate-500"></span> Offline</span>`;

  const radarDot = document.getElementById('activeClientRadarDot');
  if (radarDot) {
    radarDot.className = isOnline 
      ? 'absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-[#0a0c12] rounded-full radar-pulse'
      : 'absolute bottom-0 right-0 w-2.5 h-2.5 bg-slate-500 border-2 border-[#0a0c12] rounded-full';
  }
  document.getElementById('adminMessageInput').placeholder = `Reply as Raoprime to ${clientName}...`;

    // Check if we already have messages in memory cache for this chat
  const container = document.getElementById('adminMessagesList');
  if (container) {
    if (adminChatCache[chatId] && Array.isArray(adminChatCache[chatId])) {
      window.currentAdminCachedMessages = adminChatCache[chatId];
      renderAdminMessages(adminChatCache[chatId]);
      scrollAdminToBottom();
    } else {
      window.currentAdminCachedMessages = [];
      container.innerHTML = `
        <div class="admin-chat-loading-placeholder flex items-center justify-center h-48 text-slate-500 text-xs">
          <div class="flex items-center gap-2">
            <div class="w-2 h-2 rounded-full bg-rose-500 animate-ping"></div>
            <span>Loading ${escapeHtml(clientName)}'s conversation...</span>
          </div>
        </div>`;
    }
  }

  filterChats();

  // Reset poll lock and trigger immediate fetch
  if (activeMsgsPollTimer) clearTimeout(activeMsgsPollTimer);
  isPollingActiveMsgs = false;
  triggerActiveMsgsPoll();

  // On mobile: switch views only if explicitly tapped
  if (window.innerWidth < 768 && isUserTap) {
    const inbox = document.getElementById('inboxSidebar');
    const workspace = document.getElementById('chatWorkspace');
    if (inbox && workspace) {
      inbox.classList.add('hidden');
      workspace.classList.remove('hidden');
      workspace.classList.add('flex');
    }
  }
}

function showInboxOnMobile() {
  const inbox = document.getElementById('inboxSidebar');
  const workspace = document.getElementById('chatWorkspace');
  if (inbox && workspace) {
    inbox.classList.remove('hidden');
    workspace.classList.add('hidden');
    workspace.classList.remove('flex');
  }
}

// ──────────────────────────────────────────────────────────────
// Message Stream for Active Chat (Real-time Seen / Delivered / Active)
// ──────────────────────────────────────────────────────────────

let lastAdminMsgSig = '';
let isPollingActiveMsgs = false;
let activeMsgsPollTimer = null;

function renderAdminMessageStatus(status, isRaoprime) {
  if (!isRaoprime) return '';
  const s = status || 'delivered';
  if (s === 'seen') {
    return `<span class="inline-flex items-center text-sky-400 shrink-0 select-none ml-1" title="Seen by Client">
      <svg class="w-3.5 h-3.5 inline" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 6L7 17l-5-5"></path>
        <path d="M22 10l-7.5 7.5-2-2"></path>
      </svg>
    </span>`;
  }
  if (s === 'delivered') {
    return `<span class="inline-flex items-center text-slate-400/90 shrink-0 select-none ml-1" title="Delivered">
      <svg class="w-3.5 h-3.5 inline" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 6L7 17l-5-5"></path>
        <path d="M22 10l-7.5 7.5-2-2"></path>
      </svg>
    </span>`;
  }
  return `<span class="inline-flex items-center text-slate-400/70 shrink-0 select-none ml-1" title="Sent">
    <svg class="w-3 h-3 inline" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <polyline points="20 6 9 17 4 12"></polyline>
    </svg>
  </span>`;
}

function formatAdminMessageText(text) {
  if (!text) return '';
  let escaped = escapeHtml(text);

  // Auto-detect & format URLs with clean styling & external icon
  const urlRegex = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/g;
  escaped = escaped.replace(urlRegex, (url) => {
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="underline decoration-rose-300/60 hover:decoration-rose-200 text-zinc-200 font-medium inline-flex items-center gap-1 hover:text-white transition-colors" onclick="event.stopPropagation()">${url}<svg class="w-3.5 h-3.5 inline shrink-0 opacity-80" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></a>`;
  });

  // Format bold **text**
  escaped = escaped.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-white">$1</strong>');

  // Format inline code `code`
  escaped = escaped.replace(/`([^`]+)`/g, '<code class="bg-black/30 border border-white/10 px-1.5 py-0.5 rounded text-[13px] font-mono text-zinc-200">$1</code>');

  return escaped;
}

async function triggerActiveMsgsPoll() {
  if (!adminToken || !activeChatId) {
    if (activeMsgsPollTimer) clearTimeout(activeMsgsPollTimer);
    activeMsgsPollTimer = setTimeout(triggerActiveMsgsPoll, 3000);
    return;
  }
  if (isPollingActiveMsgs) return;
  isPollingActiveMsgs = true;
  try {
    await loadActiveMessages();
  } catch (e) {
  } finally {
    isPollingActiveMsgs = false;
    const interval = document.hidden ? 4000 : 2000; // Always fast-poll for real-time feel
    if (activeMsgsPollTimer) clearTimeout(activeMsgsPollTimer);
    activeMsgsPollTimer = setTimeout(triggerActiveMsgsPoll, interval);
  }
}

async function loadActiveMessages() {
  if (!activeChatId || !adminToken) return;
  const requestedChatId = activeChatId;

  try {
    const res = await fetch(`/api/chat/messages?chatId=${encodeURIComponent(requestedChatId)}&reader=Raoprime`, {
      headers: { 'x-admin-token': adminToken || '' }
    });
    // Discard response if user switched to another chat while request was pending
    if (requestedChatId !== activeChatId) return;

    if (!res.ok) {
      console.warn('loadActiveMessages HTTP error:', res.status);
      if (res.status === 401) {
        handleAdminLogout();
        return;
      }
      const container = document.getElementById('adminMessagesList');
      if (container && container.querySelector('.admin-chat-loading-placeholder')) {
        container.innerHTML = `
          <div class="flex flex-col items-center justify-center h-48 text-slate-500 text-xs gap-3">
            <p>Unable to load conversation right now.</p>
            <button onclick="triggerActiveMsgsPoll()" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer">Retry</button>
          </div>`;
      }
      return;
    }

    const data = await res.json();
    if (requestedChatId !== activeChatId) return;

    if (data.success && Array.isArray(data.messages)) {
      adminChatCache[requestedChatId] = data.messages;
      window.currentAdminCachedMessages = data.messages;
      if (typeof data.isEnded !== 'undefined') updateAdminEndChatButton(data.isEnded);

      const container = document.getElementById('adminMessagesList');
      const isPlaceholderStillShowing = Boolean(container && container.querySelector('.admin-chat-loading-placeholder'));
      const currentSig = data.messages.map(m => `${m.id}:${m.status || ''}:${m.isEdited ? '1' : '0'}:${JSON.stringify(m.reactions || {})}:${m.text || ''}`).join('|');

      if (currentSig !== lastAdminMsgSig || isPlaceholderStillShowing || data.messages.length === 0) {
        const isNewLength = data.messages.length !== lastMsgCount;
        lastAdminMsgSig = currentSig;
        lastMsgCount = data.messages.length;
        renderAdminMessages(data.messages);
        if (isNewLength || isPlaceholderStillShowing) {
          scrollAdminToBottom();
        }
      }

      // Check if client is typing or actively online
      const isClientTyping = Boolean(data.typing && (data.typing.Client || data.typing[requestedChatId]));
      const isClientOnline = Boolean(data.online && data.online.Client);
      updateAdminTypingUI(isClientOnline, isClientTyping);
    }
  } catch (err) {
    console.error('loadActiveMessages error:', err);
    const container = document.getElementById('adminMessagesList');
    if (container && container.querySelector('.admin-chat-loading-placeholder')) {
      container.innerHTML = `
        <div class="flex flex-col items-center justify-center h-48 text-slate-500 text-xs gap-3">
          <p>Connection issue. Retrying...</p>
          <button onclick="triggerActiveMsgsPoll()" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer">Retry</button>
        </div>`;
    }
  }
}

function renderAdminSingleMessageHtml(msg, index, messages) {
    const isRaoprime = msg.sender === 'Raoprime' || msg.sender === 'RP';
    const prevMsg = index > 0 ? messages[index - 1] : null;
    const nextMsg = index < messages.length - 1 ? messages[index + 1] : null;

    const msgDate = new Date(msg.timestamp);
    const dateFormatted = msgDate.toDateString();
    const prevDate = prevMsg ? (new Date(prevMsg.timestamp)).toDateString() : null;
    const isNewDay = !prevDate || dateFormatted !== prevDate;
    let dateDividerHtml = '';

    if (isNewDay) {
      const now = new Date();
      let label = msgDate.toLocaleDateString([], { month: 'short', day: 'numeric', year: msgDate.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
      if (dateFormatted === now.toDateString()) label = 'Today';
      const yesterday = new Date();
      yesterday.setDate(now.getDate() - 1);
      if (dateFormatted === yesterday.toDateString()) label = 'Yesterday';

      dateDividerHtml = `
        <div class="flex items-center gap-3 my-4 select-none">
          <div class="flex-1 h-px bg-white/[0.06]"></div>
          <span class="text-[11px] font-medium text-zinc-500 tracking-wide">
            ${label}
          </span>
          <div class="flex-1 h-px bg-white/[0.06]"></div>
        </div>
      `;
    }

    const isSameSenderAsPrev = !isNewDay && prevMsg && (prevMsg.sender === msg.sender || ((prevMsg.sender === 'Raoprime' || prevMsg.sender === 'RP') && isRaoprime));
    const isSameSenderAsNext = nextMsg && (nextMsg.sender === msg.sender || ((nextMsg.sender === 'Raoprime' || nextMsg.sender === 'RP') && isRaoprime)) && (new Date(nextMsg.timestamp)).toDateString() === dateFormatted;

    const topSpacing = isNewDay ? 'mt-1' : (isSameSenderAsPrev ? 'mt-1' : 'mt-3.5');
    const midClass = isSameSenderAsNext ? 'bubble-mid' : '';

    const timeFormatted = msgDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const editedBadge = msg.isEdited ? `<span class="text-[9.5px] ${isRaoprime ? 'text-zinc-200/80' : 'text-slate-400/80'} italic mr-0.5" title="Edited message">(edited)</span>` : '';
    const canEdit = Boolean(msg && msg.type === 'text');
    const isEditingThis = adminEditingMessageId === msg.id;

    // Quoted Reply card
    const quotedReplyHtml = msg.replyTo ? `
      <div class="mb-1.5 p-2 rounded-xl bg-black/25 border-l-[3px] border-[#8AB4F8]/80 text-xs select-none">
        <div class="font-semibold text-[#8AB4F8] text-[11px] leading-tight">${escapeHtml(msg.replyTo.sender)}</div>
        <div class="text-slate-300 truncate text-[12px] mt-0.5 leading-snug">${escapeHtml(msg.replyTo.text)}</div>
      </div>
    ` : '';

    // Non-overlapping reaction row below bubble
    const reactionEntries = Object.entries(msg.reactions || {});
    const reactionBadgeHtml = reactionEntries.length ? `
      <div class="mt-1 flex ${isRaoprime ? 'justify-end' : 'justify-start'} select-none" title="Reactions: ${reactionEntries.map(([s, e]) => `${s}: ${e}`).join(', ')}">
        <div class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#18191D] border border-white/10 text-[11px] shadow-sm">
          ${Array.from(new Set(reactionEntries.map(([, e]) => e))).map(e => `<span>${e}</span>`).join('')}
        </div>
      </div>
    ` : '';

    // In-bubble time & status element
    const timeStatusHtml = `
      <span class="inline-flex items-center gap-0.5 shrink-0 select-none text-[10.5px] leading-none ${isRaoprime ? 'text-zinc-200/80' : 'text-slate-400'}">
        ${editedBadge}
        <span class="tracking-tight">${timeFormatted}</span>
        ${renderAdminMessageStatus(msg.status, isRaoprime)}
      </span>
    `;

    if (msg.type === 'system') {
      return `
        ${dateDividerHtml}
        <div class="flex justify-center my-4 select-none animate-in fade-in zoom-in-95 duration-200">
          <div class="px-4 py-2 rounded-2xl bg-[#0c0e14] border border-white/[0.1] text-zinc-300 text-xs font-semibold flex items-center gap-2 backdrop-blur-md shadow-lg">
            <span class="w-2 h-2 rounded-full bg-rose-400 animate-pulse"></span>
            <span>${escapeHtml(msg.text || 'Your chat Ends')}</span>
          </div>
        </div>
      `;
    }

    let bubbleContent = '';

    if (msg.action && msg.action.kind === 'demo_submit_invite') {
      bubbleContent = `
        <div class="p-3.5 sm:p-4 space-y-2.5 min-w-[230px] max-w-[300px]">
          ${quotedReplyHtml}
          <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#E11D48]/15 text-[#F3D6DC] text-[10px] font-bold uppercase tracking-wider">
            <span>Demo Submit Box Sent</span>
          </div>
          <div class="text-[14.5px] font-semibold text-white">${escapeHtml(msg.action.title || 'Demo Submission Unlocked')}</div>
          <div class="text-xs text-slate-300 leading-relaxed">${escapeHtml(msg.action.subtitle || '')}</div>
          <div class="px-3 py-2 rounded-full bg-white/10 text-center text-xs font-semibold text-white">
            ${escapeHtml(msg.action.ctaLabel || 'Open Submit Studio')}
          </div>
          <div class="flex items-center justify-end gap-1 mt-1 -mb-0.5">
            ${timeStatusHtml}
          </div>
        </div>
      `;
    } else if (msg.type === 'text') {
      bubbleContent = `
        <div class="px-3.5 pt-2 pb-1.5 min-w-[105px] w-fit">
          ${quotedReplyHtml}
          <div class="text-[14.5px] sm:text-[15px] bubble-text select-text">${formatAdminMessageText(msg.text)}</div>
          <div class="flex items-center justify-end gap-1 mt-1 -mb-0.5">
            ${timeStatusHtml}
          </div>
        </div>
      `;
    } else if (msg.type === 'file' && msg.file) {
      const f = msg.file;
      const ext = (f.originalName.split('.').pop() || '').toLowerCase();
      const isImg = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
      const isAudio = ['wav', 'mp3', 'flac', 'm4a', 'aiff', 'ogg'].includes(ext);
      const isVideo = ['mp4', 'mov', 'webm'].includes(ext);

      if (isImg) {
        bubbleContent = `
          <div class="overflow-hidden rounded-2xl min-w-[200px]">
            ${quotedReplyHtml ? `<div class="p-2">${quotedReplyHtml}</div>` : ''}
            <a href="${f.downloadUrl}" target="_blank" rel="noopener" class="block bg-black/40 relative">
              <img src="${f.downloadUrl}" alt="${escapeHtml(f.originalName)}" loading="lazy" class="max-w-[280px] sm:max-w-sm max-h-72 w-full object-cover hover:scale-[1.01] transition-transform duration-300" onerror="this.onerror=null; this.style.display='none'; this.nextElementSibling.classList.remove('hidden');">
              <div class="hidden p-6 text-center text-xs text-slate-400 bg-white/[0.02] flex flex-col items-center justify-center gap-1.5">
                <svg class="w-6 h-6 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
                <span>Photo preview unavailable</span>
              </div>
            </a>
            <div class="p-2 sm:p-2.5 flex items-center justify-between text-xs border-t border-white/10 bg-black/30 backdrop-blur-md">
              <div class="min-w-0 pr-2">
                <span class="truncate block font-semibold text-[13px] text-white">${escapeHtml(f.originalName)}</span>
                <div class="flex items-center gap-1.5 mt-0.5">
                  <span class="font-mono text-[10.5px] text-slate-300/80">${f.formattedSize}</span>
                  <span class="text-slate-500">•</span>
                  ${timeStatusHtml}
                </div>
              </div>
              <a href="${f.downloadUrl}" download class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 flex items-center justify-center text-white shrink-0 transition-all" aria-label="Download image" title="Download">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              </a>
            </div>
          </div>
        `;
      } else if (isAudio) {
        const audioPlayerId = 'ap_adm_' + Math.random().toString(36).substring(2, 9);
        const barsHtml = renderWaveformBarsHtml(f.originalName || f.downloadUrl);
        bubbleContent = `
          <div class="p-3 sm:p-3.5 space-y-2.5 max-w-[300px] sm:max-w-sm min-w-[240px]">
            ${quotedReplyHtml}
            <div class="flex items-center gap-2 min-w-0">
              <div class="w-7 h-7 rounded-xl bg-[#741728]/30 border border-[#741728]/50 text-rose-300 flex items-center justify-center shrink-0">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>
              </div>
              <span class="text-[12.5px] font-semibold truncate text-white">${escapeHtml(f.originalName)}</span>
            </div>

            <!-- Luxury Velvet Waveform Player with YouTube Ambient Glow -->
            <div id="${audioPlayerId}" class="raoprime-waveform-player bg-black/50 border border-white/10 rounded-2xl p-2.5 space-y-2 select-none yt-ambient-glow" data-src="${f.downloadUrl}">
              <div class="flex items-center gap-2.5">
                <button type="button" onclick="toggleWaveformAudio('${audioPlayerId}')" class="audio-toggle-btn w-9 h-9 rounded-full bg-gradient-to-br from-[#741728] to-[#3e0a14] hover:brightness-110 active:scale-95 text-white flex items-center justify-center shrink-0 shadow-md shadow-[#741728]/30 transition-all cursor-pointer" aria-label="Play or Pause Voice Note">
                  <svg class="audio-icon-play w-4 h-4 ml-0.5 fill-current" viewBox="0 0 24 24"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                  <svg class="audio-icon-pause w-4 h-4 fill-current hidden" viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
                </button>
                <div class="audio-bars-container flex-1 flex items-center gap-[2.5px] h-8 cursor-pointer py-1" onclick="seekWaveformAudio(event, '${audioPlayerId}')" title="Click to seek playback position">
                  ${barsHtml}
                </div>
                <button type="button" onclick="cycleAudioPlaybackRate('${audioPlayerId}')" class="audio-speed-btn px-2 py-0.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-[10px] font-bold text-slate-300 hover:text-white transition-all cursor-pointer" title="Playback Speed">
                  1x
                </button>
              </div>
              <div class="flex items-center justify-between text-[10px] text-slate-400 font-mono px-0.5">
                <span class="audio-timer">0:00</span>
                <span class="text-slate-500 font-mono">${f.formattedSize}</span>
              </div>
              <audio preload="metadata" src="${f.downloadUrl}" class="hidden"></audio>
            </div>

            <div class="flex items-center justify-between text-[10.5px] opacity-90 pt-0.5">
              <button type="button" onclick="openDocumentPreview('${f.downloadUrl}', '${escapeHtml(f.originalName)}', '${f.formattedSize}')" class="text-xs text-rose-300 hover:text-white font-medium flex items-center gap-1 cursor-pointer">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                <span>Inspect</span>
              </button>
              <div class="flex items-center gap-2">
                <a href="${f.downloadUrl}" download class="hover:underline font-semibold text-[#d4af37]">Download</a>
                ${timeStatusHtml}
              </div>
            </div>
          </div>
        `;
      } else if (isVideo) {
        bubbleContent = `
          <div class="overflow-hidden rounded-2xl max-w-[280px] sm:max-w-sm min-w-[220px]">
            ${quotedReplyHtml ? `<div class="p-2">${quotedReplyHtml}</div>` : ''}
            <video src="${f.downloadUrl}" controls playsinline webkit-playsinline class="w-full max-h-72 object-cover bg-black"></video>
            <div class="p-2 sm:p-2.5 flex items-center justify-between text-xs border-t border-white/10 bg-black/30 backdrop-blur-md">
              <div class="min-w-0 pr-2">
                <span class="truncate block font-semibold text-[13px] text-white">${escapeHtml(f.originalName)}</span>
                <div class="flex items-center gap-1.5 mt-0.5">
                  <span class="font-mono text-[10.5px] text-slate-300/80">${f.formattedSize}</span>
                  <span class="text-slate-500">•</span>
                  ${timeStatusHtml}
                </div>
              </div>
              <a href="${f.downloadUrl}" download class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 active:scale-90 flex items-center justify-center text-white shrink-0 transition-all" title="Download">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
              </a>
            </div>
          </div>
        `;
      } else {
        const tag = (ext || 'FILE').toUpperCase().slice(0, 4);
        const isPdf = ext === 'pdf';
        bubbleContent = `
          <div class="p-3 sm:p-3.5 max-w-[280px] sm:max-w-sm min-w-[220px]">
            ${quotedReplyHtml}
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-3 min-w-0 cursor-pointer" onclick="openDocumentPreview('${f.downloadUrl}', '${escapeHtml(f.originalName)}', '${f.formattedSize}')" title="Click to preview document">
                <div class="w-10 h-10 rounded-xl bg-white/[0.06] text-[#d4af37] flex flex-col items-center justify-center shrink-0 border border-white/[0.1] hover:border-rose-500/50 transition-colors">
                  <span class="text-[10px] font-black tracking-tighter uppercase ${isPdf ? 'text-rose-400 font-mono' : ''}">${tag}</span>
                </div>
                <div class="min-w-0">
                  <p class="text-[13px] font-semibold truncate text-white leading-tight hover:text-rose-300 transition-colors" title="${escapeHtml(f.originalName)}">${escapeHtml(f.originalName)}</p>
                  <p class="text-[10.5px] text-slate-300/80 font-mono mt-0.5">${f.formattedSize}</p>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="openDocumentPreview('${f.downloadUrl}', '${escapeHtml(f.originalName)}', '${f.formattedSize}')" class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white flex items-center justify-center transition-all shadow-sm cursor-pointer" title="Preview in App">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                </button>
                <a href="${f.downloadUrl}" download class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 active:scale-95 text-white flex items-center justify-center transition-all shadow-sm" title="Download">
                  <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>
                </a>
              </div>
            </div>
            <div class="flex items-center justify-between mt-2 pt-1.5 border-t border-white/5 text-[10.5px]">
              <button type="button" onclick="openDocumentPreview('${f.downloadUrl}', '${escapeHtml(f.originalName)}', '${f.formattedSize}')" class="text-rose-400 hover:text-rose-300 font-semibold cursor-pointer text-[11px] flex items-center gap-1">
                <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/><path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                <span>View Document</span>
              </button>
              ${timeStatusHtml}
            </div>
          </div>
        `;
      }
    }

    // Sender Label:
    // Never show for outgoing Raoprime messages.
    // For incoming client messages, only show at start of cluster.
    const showSenderLabel = !isRaoprime && !isSameSenderAsPrev;
    const clientName = document.getElementById('activeClientName')?.textContent || msg.sender || 'Client';
    const senderHeaderHtml = showSenderLabel ? `
      <div class="text-[11px] font-medium text-zinc-400 mb-1 px-1.5 select-none flex items-center gap-1">
        <span>${escapeHtml(clientName)}</span>
      </div>
    ` : '';

    return `
      ${dateDividerHtml}
      <div class="admin-message-row flex flex-col ${isRaoprime ? 'items-end' : 'items-start'} ${topSpacing} group relative" data-msg-id="${msg.id}" data-msg-sender="${msg.sender}">
        ${senderHeaderHtml}

        <div class="relative flex items-center gap-1.5 ${isRaoprime ? 'flex-row-reverse' : 'flex-row'} max-w-full">
          <div class="flex flex-col ${isRaoprime ? 'items-end' : 'items-start'} max-w-[82%] min-w-0">
            <!-- Main Bubble -->
            <div class="${isRaoprime ? 'bubble-admin-out' : 'bubble-admin-in'} ${midClass} cursor-pointer select-text relative group/bubble ${isEditingThis ? 'ring-2 ring-[#8AB4F8]/70' : ''}">
              ${bubbleContent}

              <!-- Bubble Chevron Button (Desktop Hover Only) -->
              <button type="button" onclick="openAdminMessageContextMenuById('${msg.id}', event)" class="message-action-btn absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/40 hover:bg-black/70 text-slate-300 hover:text-white opacity-0 sm:group-hover/bubble:opacity-100 flex items-center justify-center transition-all shadow-sm cursor-pointer z-10" title="Options">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>
            </div>
            ${reactionBadgeHtml}
          </div>

          <!-- Desktop Quick Actions Pill (1-Click Copy, Edit, Reply, React) -->
          <div class="hidden sm:flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity select-none z-10 px-1 py-0.5 rounded-full bg-[#121622]/95 border border-white/10 backdrop-blur-md shadow-lg shrink-0">
            <button type="button" onclick="quickAdminReactMessage('${msg.id}', '👍', event)" class="p-1 hover:scale-125 transition-transform text-xs" title="React 👍">👍</button>
            <button type="button" onclick="quickAdminCopyMessage('${msg.id}', event)" class="p-1.5 text-slate-400 hover:text-sky-300 hover:bg-white/10 rounded-full transition-colors cursor-pointer" title="Copy Text">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
            </button>
            ${canEdit ? `
              <button type="button" onclick="quickAdminEditMessage('${msg.id}', event)" class="p-1.5 text-slate-400 hover:text-[#d4af37] hover:bg-white/10 rounded-full transition-colors cursor-pointer" title="Edit Message">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
              </button>
            ` : ''}
            <button type="button" onclick="quickAdminReplyMessage('${msg.id}', event)" class="p-1.5 text-slate-400 hover:text-emerald-300 hover:bg-white/10 rounded-full transition-colors cursor-pointer" title="Reply">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="9 17 4 12 9 7"></polyline>
                <path d="M20 18v-2a4 4 0 0 0-4-4H4"></path>
              </svg>
            </button>
            <button type="button" onclick="quickAdminDeleteMessage('${msg.id}', event)" class="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/20 rounded-full transition-colors cursor-pointer" title="Delete Message (Admin Freedom)">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
            </button>
          </div>
        </div>
      </div>
    `;
}

function renderAdminMessages(messages) {
  const container = document.getElementById('adminMessagesList');
  if (!container) return;

  if (!messages || messages.length === 0) {
    container.innerHTML = `
      <div class="empty-chat-state py-16 text-center text-slate-500 text-xs">
        <p>No messages yet in this conversation.</p>
        <p class="text-[11px] text-slate-600 mt-1">Send a message or document below to initiate.</p>
      </div>`;
    return;
  }

  // Seamless Zero-Flash append: if container already has all previous messages, append only the last one!
  const renderedRows = container.querySelectorAll('.admin-message-row');
  if (renderedRows.length > 0 && renderedRows.length === messages.length - 1) {
    const lastMsg = messages[messages.length - 1];
    if (container.querySelector(`[data-msg-id="${lastMsg.id}"]`)) return; // Already rendered!
    try {
      const singleHtml = renderAdminSingleMessageHtml(lastMsg, messages.length - 1, messages);
      container.insertAdjacentHTML('beforeend', singleHtml);
      if (window.lucide) window.lucide.createIcons();
      return;
    } catch (appendErr) {
      console.error('render single message error:', appendErr);
      // Fall through to full render
    }
  }

  const renderedItems = [];
  for (let i = 0; i < messages.length; i++) {
    try {
      renderedItems.push(renderAdminSingleMessageHtml(messages[i], i, messages));
    } catch (msgErr) {
      console.error('renderAdminSingleMessageHtml error for msg:', messages[i], msgErr);
      const isRaoprime = messages[i]?.sender === 'Raoprime' || messages[i]?.sender === 'RP';
      renderedItems.push(`
        <div class="admin-message-row flex flex-col ${isRaoprime ? 'items-end' : 'items-start'} mt-2" data-msg-id="${messages[i]?.id || ''}">
          <div class="px-3.5 py-2 rounded-2xl bg-slate-800 text-xs text-slate-200">
            ${escapeHtml(messages[i]?.text || (messages[i]?.file ? (messages[i].file.originalName || 'Attachment') : 'Message'))}
          </div>
        </div>
      `);
    }
  }

  container.innerHTML = renderedItems.join('');
  if (window.lucide) window.lucide.createIcons();
}

// ──────────────────────────────────────────────────────────────
// Send Reply as Raoprime & Message Edit
// ──────────────────────────────────────────────────────────────

let isAdminSendingText = false;
async function sendAdminTextMessage() {
  if (isAdminSendingText) return;
  if (!activeChatId) {
    showToast('Please select a client conversation from the list first');
    return;
  }

  const input = document.getElementById('adminMessageInput');
  const text = input ? input.value.trim() : '';
  if (!text) return;

  isAdminSendingText = true;
  setTimeout(() => { isAdminSendingText = false; }, 600);

  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }

  // If in edit mode, save edited message
  if (adminEditingMessageId) {
    try {
      const res = await fetch('/api/chat/message/edit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          chatId: activeChatId,
          messageId: adminEditingMessageId,
          text,
          sender: 'Raoprime'
        })
      });
      const data = await res.json();
      if (!data.success) {
        showToast('Edit error: ' + (data.error || 'Failed to edit'));
        return;
      }
      cancelAdminEditingMessage();
      loadActiveMessages();
      loadAdminChats();
      showToast('✓ Message updated');
    } catch (err) {
      showToast('Failed to edit message: ' + err.message);
    }
    return;
  }

  // Quoted reply payload if replying
  let replyPayload = undefined;
  if (adminReplyingMessageId) {
    const rMsg = (window.currentAdminCachedMessages || []).find(m => m.id === adminReplyingMessageId);
    if (rMsg) {
      replyPayload = {
        id: rMsg.id,
        sender: (rMsg.sender === 'Raoprime' || rMsg.sender === 'RP') ? 'Raoprime' : (rMsg.sender || 'Client'),
        text: rMsg.type === 'text' ? rMsg.text : (rMsg.file ? `[File] ${rMsg.file.originalName}` : 'Attachment')
      };
    }
    cancelAdminReplyMessage();
  }

  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }

  // Reset typing immediately
  clearTimeout(typingTimeout);
  isCurrentlyTyping = false;
  sendAdminTypingStatus(false);

  // 1. Instant 0ms Optimistic UI Rendering (guarantees message appears instantly)
  const clientMsgId = 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const optimisticMsg = {
    id: clientMsgId,
    chatId: activeChatId,
    sender: 'Raoprime',
    type: 'text',
    text,
    status: 'sent',
    timestamp: new Date().toISOString(),
    replyTo: replyPayload
  };
  if (!window.currentAdminCachedMessages) window.currentAdminCachedMessages = [];
  window.currentAdminCachedMessages.push(optimisticMsg);
  renderAdminMessages(window.currentAdminCachedMessages);
  scrollAdminToBottom();

  // 2. High-speed WebSocket delivery (0ms)
  const sentViaWs = sendAdminWsEvent('chat:message', {
    id: clientMsgId,
    chatId: activeChatId,
    sender: 'Raoprime',
    role: 'Raoprime',
    text,
    replyTo: replyPayload
  });

  // 3. Fallback to HTTP only if WebSocket is disconnected or failed
  if (!sentViaWs) {
    try {
      const res = await fetch('/api/chat/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          id: clientMsgId,
          chatId: activeChatId,
          sender: 'Raoprime',
          text,
          replyTo: replyPayload
        })
      });
      const data = await res.json();
      if (data.success && data.message) {
        const idx = window.currentAdminCachedMessages.findIndex(m => m.id === clientMsgId);
        if (idx >= 0) {
          window.currentAdminCachedMessages[idx] = data.message;
          renderAdminMessages(window.currentAdminCachedMessages);
        }
      } else if (data.error) {
        showToast('Notice: ' + data.error);
      }
      triggerActiveMsgsPoll();
      triggerAdminChatsPoll();
    } catch (err) {
      console.warn('HTTP send notice:', err);
    }
  }
}

// ──────────────────────────────────────────────────────────────
// WhatsApp-grade Admin Actions (Copy, Edit, Reply, Reactions)
// ──────────────────────────────────────────────────────────────

async function sendAdminDemoInvite() {
  if (!activeChatId) {
    showToast('Select an artist conversation first');
    return;
  }
  const clientMsgId = 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const actionPayload = {
    kind: 'demo_submit_invite',
    title: 'Demo Submission Unlocked',
    subtitle: 'Raoprime Studio invited you to upload your unreleased track, vocal memo, or Drive link.',
    ctaLabel: 'Open Submit Studio'
  };
  const optimisticMsg = {
    id: clientMsgId,
    sender: 'Raoprime',
    type: 'action',
    text: actionPayload.subtitle,
    action: actionPayload,
    status: 'sending',
    timestamp: new Date().toISOString()
  };
  if (!Array.isArray(window.currentAdminCachedMessages)) window.currentAdminCachedMessages = [];
  window.currentAdminCachedMessages.push(optimisticMsg);
  renderAdminMessages(window.currentAdminCachedMessages);
  scrollAdminToBottom();

  const sentViaWs = sendAdminWsEvent('chat:message', {
    id: clientMsgId,
    chatId: activeChatId,
    sender: 'Raoprime',
    role: 'Raoprime',
    text: actionPayload.subtitle,
    action: actionPayload
  });

  if (!sentViaWs) {
    try {
      const res = await fetch('/api/chat/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken
        },
        body: JSON.stringify({
          id: clientMsgId,
          chatId: activeChatId,
          sender: 'Raoprime',
          text: actionPayload.subtitle,
          action: actionPayload
        })
      });
      const data = await res.json();
      if (data.success && data.message) {
        const idx = window.currentAdminCachedMessages.findIndex(m => m.id === clientMsgId);
        if (idx >= 0) {
          window.currentAdminCachedMessages[idx] = data.message;
          renderAdminMessages(window.currentAdminCachedMessages);
        }
      }
      triggerActiveMsgsPoll();
      triggerAdminChatsPoll();
    } catch (err) {
      console.warn('Demo invite send notice:', err);
    }
  }
  showToast('Submit box sent to artist chat');
}

async function copyAdminTextToClipboard(text) {
  if (!text) return false;

  // 1. Modern Async Clipboard API
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (err) {
      console.warn('Admin clipboard API failed, attempting fallback:', err);
    }
  }

  // 2. Synchronous textarea fallback (tested on iOS Safari & Android WebView)
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '-9999px';
    ta.style.width = '2em';
    ta.style.height = '2em';
    ta.style.padding = '0';
    ta.style.border = 'none';
    ta.style.outline = 'none';
    ta.style.boxShadow = 'none';
    ta.style.background = 'transparent';
    ta.style.fontSize = '16px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const successful = document.execCommand('copy');
    document.body.removeChild(ta);
    return successful;
  } catch (err) {
    console.error('All admin copy methods failed:', err);
    return false;
  }
}

async function quickAdminCopyMessage(msgId, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }
  const msg = (window.currentAdminCachedMessages || []).find(m => m.id === msgId);
  if (!msg) return;

  let textToCopy = '';
  if (msg.type === 'text') {
    textToCopy = msg.text;
  } else if (msg.type === 'file' && msg.file) {
    textToCopy = window.location.origin + msg.file.downloadUrl;
  }
  if (!textToCopy) return;

  const ok = await copyAdminTextToClipboard(textToCopy);
  if (ok) {
    showToast('✓ Message copied to clipboard');
  } else {
    showToast('Failed to copy');
  }
}

function quickAdminEditMessage(msgId, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }
  const msg = (window.currentAdminCachedMessages || []).find(m => m.id === msgId);
  if (!msg) return;
  startAdminEditingMessage(msg);
}

function quickAdminReplyMessage(msgId, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }
  const msg = (window.currentAdminCachedMessages || []).find(m => m.id === msgId);
  if (!msg) return;
  startAdminReplyingMessage(msg);
}

async function quickAdminReactMessage(msgId, emoji, event) {
  if (event) {
    event.stopPropagation();
    event.preventDefault();
  }
  await reactToAdminMessage(msgId, emoji);
}

function setupAdminMessageContextMenu() {
  const container = document.getElementById('adminMessagesList');
  if (!container) return;

  // 1. Mouse Right-Click (Desktop)
  container.addEventListener('contextmenu', (e) => {
    const row = e.target.closest('.admin-message-row');
    if (!row) return;
    const msgId = row.dataset.msgId;
    if (!msgId) return;

    e.preventDefault();
    openAdminMessageContextMenuById(msgId, e);
  });

  // 2. Mobile Touch Long-Press (380ms)
  let touchTimer = null;
  let touchStartX = 0;
  let touchStartY = 0;
  let touchTargetRow = null;

  container.addEventListener('touchstart', (e) => {
    if (e.target.closest('button, a, input, audio, video')) return;
    const row = e.target.closest('.admin-message-row');
    if (!row) return;
    const touch = e.touches[0];
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
    touchTargetRow = row;

    if (touchTimer) clearTimeout(touchTimer);
    touchTimer = setTimeout(() => {
      if (touchTargetRow) {
        const msgId = touchTargetRow.dataset.msgId;
        if (msgId) {
          if (navigator.vibrate) {
            try { navigator.vibrate(40); } catch (err) {}
          }
          adminIgnoreNextClickUntil = Date.now() + 450;
          openAdminMessageContextMenuById(msgId, { clientX: touchStartX, clientY: touchStartY });
        }
      }
    }, 380);
  }, { passive: true });

  container.addEventListener('touchmove', (e) => {
    if (!touchTimer) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - touchStartX);
    const dy = Math.abs(touch.clientY - touchStartY);
    if (dx > 8 || dy > 8) {
      clearTimeout(touchTimer);
      touchTimer = null;
      touchTargetRow = null;
    }
  }, { passive: true });

  container.addEventListener('touchend', () => {
    if (touchTimer) {
      clearTimeout(touchTimer);
      touchTimer = null;
    }
    touchTargetRow = null;
  });

  container.addEventListener('touchcancel', () => {
    if (touchTimer) {
      clearTimeout(touchTimer);
      touchTimer = null;
    }
    touchTargetRow = null;
  });

  // Suppress synthetic clicks immediately after long-press release
  document.addEventListener('click', (e) => {
    if (Date.now() < adminIgnoreNextClickUntil) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    const menu = document.getElementById('adminMessageContextMenu');
    if (menu && !menu.classList.contains('hidden')) {
      if (!menu.contains(e.target) && !e.target.closest('.message-action-btn')) {
        closeAdminMessageContextMenu();
      }
    }
  }, true);

  const chatStream = document.getElementById('adminChatStream');
  if (chatStream) {
    chatStream.addEventListener('scroll', closeAdminMessageContextMenu, true);
  }
  window.addEventListener('scroll', closeAdminMessageContextMenu, true);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAdminMessageContextMenu();
      if (adminEditingMessageId) cancelAdminEditingMessage();
      if (adminReplyingMessageId) cancelAdminReplyMessage();
    }
  });
}

function openAdminMessageContextMenuById(msgId, event) {
  if (event) {
    if (typeof event.stopPropagation === 'function') event.stopPropagation();
    if (typeof event.preventDefault === 'function' && event.cancelable) event.preventDefault();
  }
  const msg = (window.currentAdminCachedMessages || []).find(m => m.id === msgId);
  if (!msg) return;

  adminContextTargetMessage = msg;
  const menu = document.getElementById('adminMessageContextMenu');
  const backdrop = document.getElementById('adminContextMenuBackdrop');
  if (!menu) return;

  const editBtn = document.getElementById('adminCtxEditBtn');
  const canEdit = canAdminEditMessage(msg);
  if (editBtn) {
    if (canEdit) {
      editBtn.classList.remove('hidden');
    } else {
      editBtn.classList.add('hidden');
    }
  }

  const deleteBtn = document.getElementById('adminCtxDeleteBtn');
  if (deleteBtn) {
    deleteBtn.classList.remove('hidden'); // Admin has freedom to delete BOTH!
  }

  if (backdrop) backdrop.classList.remove('hidden');
  menu.classList.remove('hidden');

  let targetX = 0;
  let targetY = 0;

  if (event && event.clientX && event.clientY) {
    targetX = event.clientX;
    targetY = event.clientY;
  } else {
    const row = document.querySelector(`.admin-message-row[data-msg-id="${msgId}"]`);
    if (row) {
      const rect = row.getBoundingClientRect();
      targetX = rect.left + rect.width / 2;
      targetY = rect.top + 25;
    }
  }

  const menuWidth = 200;
  const menuHeight = canEdit ? 180 : 135;

  let posX = targetX;
  let posY = targetY;

  if (posX + menuWidth > window.innerWidth - 12) {
    posX = window.innerWidth - menuWidth - 12;
  }
  if (posX < 12) posX = 12;

  if (posY + menuHeight > window.innerHeight - 12) {
    posY = Math.max(12, posY - menuHeight - 10);
  }
  if (posY < 12) posY = 12;

  menu.style.left = `${posX}px`;
  menu.style.top = `${posY}px`;

  if (window.lucide) window.lucide.createIcons();
}

function closeAdminMessageContextMenu() {
  const menu = document.getElementById('adminMessageContextMenu');
  const backdrop = document.getElementById('adminContextMenuBackdrop');
  if (menu && !menu.classList.contains('hidden')) {
    menu.classList.add('hidden');
  }
  if (backdrop && !backdrop.classList.contains('hidden')) {
    backdrop.classList.add('hidden');
  }
}

async function handleAdminContextCopy() {
  if (!adminContextTargetMessage) return;
  const msg = adminContextTargetMessage;

  let textToCopy = '';
  if (msg.type === 'text') {
    textToCopy = msg.text;
  } else if (msg.type === 'file' && msg.file) {
    textToCopy = window.location.origin + msg.file.downloadUrl;
  }
  if (!textToCopy) return;

  const ok = await copyAdminTextToClipboard(textToCopy);
  closeAdminMessageContextMenu();

  if (ok) {
    showToast('✓ Message copied to clipboard');
  } else {
    showToast('Failed to copy');
  }
}

function handleAdminContextEdit() {
  if (!adminContextTargetMessage) return;
  const msg = adminContextTargetMessage;
  closeAdminMessageContextMenu();
  startAdminEditingMessage(msg);
}

function handleAdminContextReply() {
  if (!adminContextTargetMessage) return;
  const msg = adminContextTargetMessage;
  closeAdminMessageContextMenu();
  startAdminReplyingMessage(msg);
}

async function handleAdminContextReact(emoji) {
  if (!adminContextTargetMessage) return;
  const msgId = adminContextTargetMessage.id;
  closeAdminMessageContextMenu();
  await reactToAdminMessage(msgId, emoji);
}

async function reactToAdminMessage(msgId, emoji) {
  try {
    const res = await fetch('/api/chat/message/react', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': adminToken
      },
      body: JSON.stringify({
        chatId: activeChatId,
        messageId: msgId,
        emoji,
        sender: 'Raoprime'
      })
    });
    const data = await res.json();
    if (data.success) {
      triggerActiveMsgsPoll();
    }
  } catch (e) {
    console.warn('React error:', e);
  }
}

function startAdminEditingMessage(msg) {
  if (!msg || msg.type !== 'text') return;
  if (adminReplyingMessageId) cancelAdminReplyMessage();
  adminEditingMessageId = msg.id;

  const banner = document.getElementById('adminEditBanner');
  const preview = document.getElementById('adminEditingPreviewText');
  const input = document.getElementById('adminMessageInput');
  const sendBtn = document.getElementById('adminSendBtn');

  if (banner) banner.classList.remove('hidden');
  if (preview) preview.textContent = msg.text;

  if (input) {
    input.value = msg.text;
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 140) + 'px';
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
    setTimeout(() => {
      input.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  }

  if (sendBtn) {
    sendBtn.innerHTML = '<svg class="w-5 h-5 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    sendBtn.title = 'Save edited message';
  }

  if (window.currentAdminCachedMessages) {
    renderAdminMessages(window.currentAdminCachedMessages);
  }

  if (window.lucide) window.lucide.createIcons();
}

function cancelAdminEditingMessage() {
  adminEditingMessageId = null;

  const banner = document.getElementById('adminEditBanner');
  const input = document.getElementById('adminMessageInput');
  const sendBtn = document.getElementById('adminSendBtn');

  if (banner) banner.classList.add('hidden');
  if (input) {
    input.value = '';
    input.style.height = 'auto';
  }

  if (sendBtn) {
    sendBtn.innerHTML = '<svg class="w-5 h-5 transition-transform group-hover:-translate-y-0.5 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>';
    sendBtn.title = 'Send Reply';
  }

  if (window.currentAdminCachedMessages) {
    renderAdminMessages(window.currentAdminCachedMessages);
  }

  if (window.lucide) window.lucide.createIcons();
}

function startAdminReplyingMessage(msg) {
  if (!msg) return;
  if (adminEditingMessageId) cancelAdminEditingMessage();
  adminReplyingMessageId = msg.id;

  const banner = document.getElementById('adminReplyBanner');
  const senderLabel = document.getElementById('adminReplySenderLabel');
  const preview = document.getElementById('adminReplyPreviewText');
  const input = document.getElementById('adminMessageInput');

  if (banner) banner.classList.remove('hidden');
  const name = (msg.sender === 'Raoprime' || msg.sender === 'RP') ? 'Raoprime' : (msg.sender || 'Client');
  if (senderLabel) senderLabel.textContent = `Replying to ${name}`;
  if (preview) preview.textContent = msg.type === 'text' ? msg.text : (msg.file ? `[File] ${msg.file.originalName}` : 'Attachment');

  if (input) {
    input.focus();
    setTimeout(() => {
      input.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  }
}

function cancelAdminReplyMessage() {
  adminReplyingMessageId = null;
  const banner = document.getElementById('adminReplyBanner');
  if (banner) banner.classList.add('hidden');
}

// ──────────────────────────────────────────────────────────────
// Admin File Uploading (Mobile-Resilient Streaming, 1GB Support)
// ──────────────────────────────────────────────────────────────

let isAdminCurrentlyUploading = false;

async function onAdminFilesChosen(e) {
  const files = e.target.files;
  if (!files || files.length === 0) return;

  if (!activeChatId) {
    showToast('Please select a client conversation first');
    e.target.value = '';
    return;
  }

  if (isAdminCurrentlyUploading) {
    showToast('An upload is currently in progress. Please wait a moment.');
    return;
  }

  const fileList = Array.from(files);
  e.target.value = '';

  isAdminCurrentlyUploading = true;
  const activeCard = document.getElementById('adminActiveUploadCard');
  const fileNameEl = document.getElementById('adminUploadingFileName');
  const percentEl = document.getElementById('adminUploadingPercent');
  const barEl = document.getElementById('adminUploadingBar');
  const bytesEl = document.getElementById('adminUploadingBytes');
  const speedEl = document.getElementById('adminUploadingSpeed');
  const etaEl = document.getElementById('adminUploadingEta');

  if (activeCard) activeCard.classList.remove('hidden');
  scrollAdminToBottom();

  for (let fIdx = 0; fIdx < fileList.length; fIdx++) {
    const file = fileList[fIdx];
    if (file.size > 1024 * 1024 * 1024) {
      showToast('File "' + file.name + '" exceeds 1GB limit (' + formatBytes(file.size) + '). Max allowed is 1GB.');
      continue;
    }

    if (fileNameEl) fileNameEl.textContent = (fileList.length > 1 ? '(' + (fIdx + 1) + '/' + fileList.length + ') ' : '') + file.name;
    if (barEl) barEl.style.width = '0%';
    if (percentEl) percentEl.textContent = '0%';
    if (bytesEl) bytesEl.textContent = '0 / ' + formatBytes(file.size);
    if (speedEl) speedEl.textContent = '0 MB/s';
    if (etaEl) etaEl.textContent = '';

    const activeChunkSize = file.size > 8 * 1024 * 1024 ? 4 * 1024 * 1024 : 2 * 1024 * 1024;
    const uploadId = 'upl_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
    const totalChunks = Math.max(1, Math.ceil(file.size / activeChunkSize));

    try {
      // 1. Init Upload Session
      const initRes = await fetch('/api/upload/init', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken || ''
        },
        body: JSON.stringify({
          uploadId,
          fileName: file.name,
          fileSize: file.size,
          totalChunks,
          chunkSize: activeChunkSize,
          fileType: file.type || 'application/octet-stream',
          chatId: activeChatId,
          sender: 'Raoprime'
        })
      });
      const initData = await initRes.json();
      if (!initRes.ok || !initData.success) {
        throw new Error(initData.error || 'Server init failed');
      }

      // 2. Stream Chunks with Retry, Speed & ETA tracking
      let lastUploaded = 0;
      let lastTime = Date.now();

      for (let cIdx = 0; cIdx < totalChunks; cIdx++) {
        const start = cIdx * activeChunkSize;
        const end = Math.min(file.size, start + activeChunkSize);
        const chunkBlob = file.slice(start, end);

        let sent = false;
        let retries = 0;
        let lastError = null;

        while (!sent && retries < 10) {
          try {
            const res = await fetch('/api/upload/chunk?uploadId=' + uploadId + '&chunkIndex=' + cIdx + '&totalChunks=' + totalChunks, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/octet-stream',
                'x-upload-id': uploadId,
                'x-chunk-index': cIdx.toString(),
                'x-total-chunks': totalChunks.toString(),
                'x-admin-token': adminToken || ''
              },
              body: chunkBlob
            });
            if (res.ok) {
              const cJson = await res.json();
              if (cJson.success) sent = true;
              else throw new Error(cJson.error || 'Chunk rejected');
            } else {
              throw new Error('HTTP ' + res.status);
            }
          } catch (e) {
            retries++;
            lastError = e;
            await new Promise(r => setTimeout(r, Math.min(3000, 350 * (retries + 1))));
          }
        }

        if (!sent) {
          throw new Error('Failed at chunk ' + (cIdx + 1) + '/' + totalChunks + ': ' + (lastError ? lastError.message : 'Network drop'));
        }

        const uploadedNow = Math.min(file.size, (cIdx + 1) * activeChunkSize);
        const percent = Math.min(99, Math.round((uploadedNow / file.size) * 100));
        if (barEl) barEl.style.width = percent + '%';
        if (percentEl) percentEl.textContent = percent + '%';
        if (bytesEl) bytesEl.textContent = formatBytes(uploadedNow) + ' / ' + formatBytes(file.size);

        const now = Date.now();
        const diff = (now - lastTime) / 1000;
        if (diff > 0.4) {
          const speed = (uploadedNow - lastUploaded) / diff;
          const formattedSpeed = (speed > 1024 * 1024) ? (speed / (1024 * 1024)).toFixed(1) + ' MB/s' : Math.round(speed / 1024) + ' KB/s';
          if (speedEl) speedEl.textContent = formattedSpeed;

          const remainingBytes = file.size - uploadedNow;
          if (speed > 0 && etaEl) {
            const remainingSec = Math.round(remainingBytes / speed);
            if (remainingSec < 60) {
              etaEl.textContent = 'ETA: ' + remainingSec + 's';
            } else {
              const mins = Math.floor(remainingSec / 60);
              const secs = remainingSec % 60;
              etaEl.textContent = 'ETA: ' + mins + 'm ' + secs + 's';
            }
          }
          lastUploaded = uploadedNow;
          lastTime = now;
        }
      }

      // 3. Finalize
      if (percentEl) percentEl.textContent = 'Finalizing...';
      const finRes = await fetch('/api/upload/finalize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken || ''
        },
        body: JSON.stringify({ uploadId })
      });
      const finData = await finRes.json();
      if (!finRes.ok || !finData.success) {
        throw new Error(finData.error || 'Server assembly error');
      }

      if (barEl) barEl.style.width = '100%';
      if (percentEl) percentEl.textContent = '100%';
      showToast('✓ File "' + file.name + '" sent successfully!');

      // Immediate 0ms local message rendering in chat
      if (finData && finData.message) {
        if (!Array.isArray(window.currentAdminCachedMessages)) {
          window.currentAdminCachedMessages = [];
        }
        const exists = window.currentAdminCachedMessages.some(m => m.id === finData.message.id);
        if (!exists) {
          window.currentAdminCachedMessages.push(finData.message);
          renderAdminMessages(window.currentAdminCachedMessages);
          scrollAdminToBottom();
        }
      }

      // Sync active conversation and chats list in background
      loadActiveMessages();
      triggerAdminChatsPoll();
    } catch (err) {
      console.error('Admin upload error:', err);
      showToast('Failed to upload ' + file.name + ': ' + err.message);
    }
  }

  isAdminCurrentlyUploading = false;
  setTimeout(() => {
    if (activeCard) activeCard.classList.add('hidden');
    if (barEl) barEl.style.width = '0%';
    if (percentEl) percentEl.textContent = '0%';
    if (etaEl) etaEl.textContent = '';
  }, 1200);
}

// Standalone single file helper
async function uploadAdminFile(file) {
  return onAdminFilesChosen({ target: { files: [file], value: '' } });
}

// ──────────────────────────────────────────────────────────────
// Helpers & Actions
// ──────────────────────────────────────────────────────────────

function scrollAdminToBottom() {
  const stream = document.getElementById('adminChatStream');
  if (stream) {
    stream.scrollTop = stream.scrollHeight;
  }
}

function copyClientLink() {
  if (!activeChatId) return;
  const base = window.location.origin;
  const link = `${base}/chat?chat=${encodeURIComponent(activeChatId)}`;
  navigator.clipboard.writeText(link).then(() => {
    showToast(`Client link copied!`);
  }).catch(() => {
    prompt('Copy link:', link);
  });
}

function downloadClientZip() {
  if (!activeChatId || !adminToken) return;
  window.location.href = `/api/admin/download-all/${encodeURIComponent(activeChatId)}?token=${encodeURIComponent(adminToken)}`;
}

// ──────────────────────────────────────────────────────────────
// Delete Conversation (Instant Deletion for Tests & Cleanups)
// ──────────────────────────────────────────────────────────────
let pendingDeleteChatId = null;

function confirmDeleteActiveChat() {
  if (!activeChatId) {
    showToast('No active conversation selected.');
    return;
  }
  const clientName = document.getElementById('activeClientName')?.textContent || activeChatId;
  confirmDeleteChat(activeChatId, clientName);
}

function confirmDeleteChat(chatId, clientName) {
  pendingDeleteChatId = chatId;
  const span = document.getElementById('deleteClientNameSpan');
  if (span) span.textContent = clientName || chatId;
  const modal = document.getElementById('deleteChatModal');
  if (modal) {
    modal.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
  }
}

function closeDeleteModal() {
  pendingDeleteChatId = null;
  const modal = document.getElementById('deleteChatModal');
  if (modal) modal.classList.add('hidden');
}

async function executeDeleteChat() {
  if (!pendingDeleteChatId || !adminToken) return;
  const targetId = pendingDeleteChatId;
  closeDeleteModal();

  try {
    const res = await fetch(`/api/admin/chat/${encodeURIComponent(targetId)}?token=${encodeURIComponent(adminToken)}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Chat "${targetId}" deleted.`);
      if (activeChatId === targetId) {
        activeChatId = null;
        lastMsgCount = 0;
        const container = document.getElementById('adminMessagesList');
        if (container) container.innerHTML = '';
        closeWorkspaceMobile();
      }
      await loadAdminChats();
    } else {
      showToast('Delete failed: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    showToast('Delete error: ' + err.message);
  }
}


function showToast(text) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = text;
  toast.classList.remove('hidden');
  toast.style.opacity = '1';
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.classList.add('hidden'), 300);
  }, 3000);
}

function sanitizeSafeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s) || s.startsWith('/assets/') || s.startsWith('/api/download/') || /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(s)) {
    return s;
  }
  return '';
}

function escapeHtml(string) {
  const entityMap = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(string).replace(/[&<>"']/g, s => entityMap[s]);
}

// ──────────────────────────────────────────────────────────────
// Ultra HD WebRTC Calling Suite (Admin / Raoprime Console)
// Dynamic Authenticated TURN • Mobile-Resilient • Zero Echo
// ──────────────────────────────────────────────────────────────
const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ],
  iceCandidatePoolSize: 10
};

async function getRtcConfiguration() {
  try {
    const res = await fetch('/api/call/ice-servers');
    const data = await res.json();
    if (data.success && data.config) {
      return data.config;
    }
  } catch (e) {
    console.warn('Admin ICE server fetch notice:', e);
  }
  return RTC_CONFIG;
}

function playConnectChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch (e) {}
}

// Calling functionality disabled as requested
var isCallActive = false;
var peerConnection = null;
var pendingCall = null;
var pendingCallChatId = null;
var pendingCandidates = [];

function startAdminCall() {}
function acceptIncomingCall() {}
function rejectIncomingCall() {}
function endAdminCall() {}
function cleanupCall() {}
function showAdminIncomingModal() {}
function handleIncomingSignal() {}
function sendAdminCallSignal() {}
function toggleAdminMic() {}
function toggleAdminCam() {}
function flipAdminCamera() {}
function checkAdminIncomingCalls() {}

async function adminDeleteMessageById(msgId) {
  if (!msgId) return;
  const msg = (window.currentAdminCachedMessages || []).find(m => m.id === msgId);
  if (!msg) return;

  // 1. Instant 0ms Optimistic UI Removal
  window.currentAdminCachedMessages = (window.currentAdminCachedMessages || []).filter(m => m.id !== msgId);
  renderAdminMessages(window.currentAdminCachedMessages);

  // 2. High-speed WebSocket delivery
  sendAdminWsEvent('chat:delete', { messageId: msgId, chatId: activeChatId });

  // 3. Guaranteed HTTP Database Persistence
  try {
    await fetch('/api/chat/message/delete', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': adminToken
      },
      body: JSON.stringify({
        chatId: activeChatId,
        messageId: msgId,
        sender: 'Raoprime'
      })
    });
    showToast('Message deleted');
  } catch (err) {
    console.warn('Admin delete HTTP notice:', err);
  }
}

async function quickAdminDeleteMessage(msgId, event) {
  if (event) event.stopPropagation();
  adminDeleteMessageById(msgId);
}

async function handleAdminContextDelete() {
  if (!adminContextTargetMessage) return;
  const msgId = adminContextTargetMessage.id;
  closeAdminMessageContextMenu();
  adminDeleteMessageById(msgId);
}


// ──────────────────────────────────────────────────────────────
// Admin Client Rename Modal Functions
// ──────────────────────────────────────────────────────────────

function openRenameModal() {
  if (!activeChatId) {
    showToast('Please select a client chat first');
    return;
  }
  const modal = document.getElementById('renameChatModal');
  const input = document.getElementById('renameClientInput');
  if (modal) modal.classList.remove('hidden');
  if (input) {
    input.value = activeChatId;
    setTimeout(() => input.focus(), 100);
  }
}

function closeRenameModal() {
  const modal = document.getElementById('renameChatModal');
  if (modal) modal.classList.add('hidden');
}

async function submitRenameChat() {
  if (!activeChatId) return;
  const input = document.getElementById('renameClientInput');
  const newName = input ? input.value.trim() : '';
  if (!newName) {
    showToast('Please enter a valid client name');
    return;
  }
  if (newName === activeChatId) {
    closeRenameModal();
    return;
  }

  const btn = document.getElementById('saveRenameBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Saving...';
  }

  try {
    const res = await fetch('/api/admin/chat/rename', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': adminToken
      },
      body: JSON.stringify({
        oldChatId: activeChatId,
        newChatId: newName
      })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Client renamed to '${newName}'`);
      activeChatId = newName;
      const nameEl = document.getElementById('activeClientName');
      if (nameEl) nameEl.textContent = newName;
      closeRenameModal();
      await loadAdminChats();
      await loadActiveMessages();
    } else {
      showToast('Rename error: ' + (data.error || 'Failed'));
    }
  } catch (err) {
    showToast('Rename error: ' + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Save Name';
    }
  }
}


// ──────────────────────────────────────────────────────────────
// Admin Client Photo Verification Handlers
// ──────────────────────────────────────────────────────────────

let currentAdminViewingChatId = null;

function updateAdminVerificationBadge(chat) {
  const area = document.getElementById('activeClientVerifyArea');
  if (!area) return;
  if (!chat) {
    area.innerHTML = '';
    return;
  }

  const isVerified = Boolean(chat.isVerified);
  const email = chat.verifiedEmail || chat.email || '';
  const isGoogle = chat.provider === 'google' || Boolean(email);
  const hasPhoto = Boolean(chat.verifiedPhoto);

  if (isVerified) {
    area.innerHTML = `
      <button type="button" onclick="viewClientVerifiedPhoto('${chat.verifiedPhoto || ''}', '${escapeHtml(chat.clientName)}', '${email}', '${isGoogle ? 'google' : 'custom'}')" class="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10.5px] font-bold flex items-center gap-1.5 hover:bg-emerald-500/25 transition-all cursor-pointer shadow-sm" title="${isGoogle ? `Google Verified: ${email}` : 'Verified Identity'}">
        ${isGoogle ? `
          <svg class="w-3.5 h-3.5 shrink-0 inline" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.8-2.4 3.66v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.15z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.24v3.15C3.26 21.36 7.33 24 12 24z"/>
            <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.24C.45 8.15 0 9.99 0 12s.45 3.85 1.24 5.42l4.04-3.15z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.24 6.58l4.04 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
          </svg>
          <span>Google Verified</span>
        ` : `
          <svg class="w-3 h-3 text-[#00D26A]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>
          <span>Verified DP</span>
        `}
      </button>
    `;
  } else {
    area.innerHTML = `
      <button type="button" onclick="adminRequestPhotoVerification('${chat.chatId}', '${escapeHtml(chat.clientName)}')" class="px-2 py-0.5 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[#d4af37] text-[10.5px] font-semibold flex items-center gap-1 transition-all cursor-pointer active:scale-95" title="Request identity verification">
        <svg class="w-3 h-3 text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
        <span>Request Verify</span>
      </button>
    `;
  }
}

async function adminRequestPhotoVerification(chatId, clientName) {
  if (!adminToken) return;
  try {
    const res = await fetch('/api/admin/request-verification', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-token': adminToken
      },
      body: JSON.stringify({ chatId })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`📢 Verification requested from ${clientName}`);
    } else {
      showToast('Error requesting verification: ' + (data.error || 'Server error'));
    }
  } catch (err) {
    showToast('Network error requesting verification');
  }
}

function viewClientVerifiedPhoto(url, name, email, provider) {
  currentAdminViewingChatId = activeChatId;

  const modal = document.getElementById('adminPhotoModal');
  const img = document.getElementById('adminPhotoModalImg');
  const nameEl = document.getElementById('adminPhotoModalName');
  const statusEl = document.getElementById('adminPhotoModalStatus');
  const phoneEl = document.getElementById('adminPhotoModalPhone');
  const approveBtn = document.getElementById('adminPhotoModalApproveBtn');

  if (modal) {
    if (img) {
      if (url) {
        img.src = url;
        img.classList.remove('hidden');
      } else {
        img.classList.add('hidden');
      }
    }
    if (nameEl) nameEl.textContent = name || 'Client';

    const isGoogle = provider === 'google' || Boolean(email);
    if (statusEl) {
      statusEl.innerHTML = isGoogle
        ? '<span class="w-1.5 h-1.5 rounded-full bg-[#00D26A]"></span> Google Verified Account ✓'
        : '<span class="w-1.5 h-1.5 rounded-full bg-[#00D26A]"></span> Verified Identity Photo';
      statusEl.className = 'text-[11px] text-emerald-400 font-semibold flex items-center gap-1';
    }

    if (phoneEl) {
      phoneEl.textContent = email ? `✉ ${email}` : 'Google Verified Identity';
    }

    if (approveBtn) approveBtn.classList.add('hidden');

    modal.classList.remove('hidden');
  }
}

function closeAdminPhotoModal() {
  const modal = document.getElementById('adminPhotoModal');
  if (modal) modal.classList.add('hidden');
}


// ─── Client Intelligence Dashboard (Deep Specs & Contact Tracking) ───────────
function updateAdminActiveClientIntelBadges(intel, phoneOverride) {
  const phone = phoneOverride || intel?.phone;
  const phoneBadge = document.getElementById('activeClientPhoneBadge');
  if (phoneBadge) {
    if (phone) {
      phoneBadge.textContent = `📞 ${phone}`;
      phoneBadge.classList.remove('hidden');
      const cleanWa = phone.replace(/[^0-9]/g, '');
      phoneBadge.onclick = () => window.open(`https://wa.me/${cleanWa.length === 10 ? '91' + cleanWa : cleanWa}`, '_blank');
    } else {
      phoneBadge.classList.add('hidden');
    }
  }

  const deviceBadge = document.getElementById('activeClientDeviceBadge');
  if (deviceBadge) {
    if (intel && (intel.deviceModel || intel.connection)) {
      deviceBadge.textContent = `📱 ${intel.deviceModel || 'Mobile'} • ${intel.connection || 'Active'}`;
      deviceBadge.classList.remove('hidden');
    } else {
      deviceBadge.classList.add('hidden');
    }
  }
}

async function openClientIntelModal() {
  if (!activeChatId) {
    showToast('Please select a client conversation first');
    return;
  }
  const modal = document.getElementById('clientIntelModal');
  if (!modal) return;

  const current = allChats.find(c => c.chatId === activeChatId) || {};
  let intel = current.intel;

  // Optimistic preview from cache
  renderClientIntelData(current, intel);
  modal.classList.remove('hidden');

  // Always fetch latest real-time intel from server
  try {
    const res = await fetch(`/api/admin/client-intel/${encodeURIComponent(activeChatId)}`, {
      headers: { 'x-admin-token': adminToken }
    });
    const data = await res.json();
    if (data.success && data.intel) {
      current.intel = data.intel;
      renderClientIntelData(current, data.intel);
      updateAdminActiveClientIntelBadges(data.intel, current.phoneNumber);
    }
  } catch (err) {
    console.warn('Intel fetch warning:', err);
  }
}

function renderClientIntelData(current, intel = {}) {
  const clientName = current.displayName || current.clientName || activeChatId;
  const avatarEl = document.getElementById('intelModalAvatar');
  const nameEl = document.getElementById('intelModalClientName');
  const chatEl = document.getElementById('intelModalChatId');

  if (avatarEl) {
    if (current.verifiedPhoto) {
      avatarEl.innerHTML = `<img src="${current.verifiedPhoto}" class="w-full h-full object-cover rounded-full">`;
    } else {
      avatarEl.textContent = clientName.charAt(0).toUpperCase();
    }
  }
  if (nameEl) nameEl.textContent = clientName;
  if (chatEl) chatEl.textContent = `ID: ${activeChatId}`;

  const roleEl = document.getElementById('intelModalRole');
  const bioEl = document.getElementById('intelModalBio');
  if (roleEl) roleEl.textContent = current.role || intel?.role || 'Not specified';
  if (bioEl) bioEl.textContent = current.bio || intel?.bio || 'No artist bio set yet.';

  // Contacts
  const phone = current.phoneNumber || intel?.phone;
  const phoneEl = document.getElementById('intelModalPhone');
  const waLink = document.getElementById('intelModalWhatsAppLink');
  if (phoneEl) {
    phoneEl.textContent = phone ? phone : 'Not provided yet';
  }
  if (waLink) {
    if (phone) {
      const cleanWa = phone.replace(/[^0-9]/g, '');
      waLink.href = `https://wa.me/${cleanWa.length === 10 ? '91' + cleanWa : cleanWa}`;
      waLink.classList.remove('hidden');
    } else {
      waLink.classList.add('hidden');
    }
  }

  const email = current.verifiedEmail || intel?.email;
  const emailEl = document.getElementById('intelModalEmail');
  const emailLink = document.getElementById('intelModalEmailLink');
  if (emailEl) {
    emailEl.textContent = email ? email : 'Not provided yet';
  }
  if (emailLink) {
    if (email) {
      emailLink.href = `mailto:${email}`;
      emailLink.classList.remove('hidden');
    } else {
      emailLink.classList.add('hidden');
    }
  }

  const verifyEl = document.getElementById('intelModalVerifyStatus');
  if (verifyEl) {
    verifyEl.innerHTML = current.isVerified 
      ? `<span class="text-emerald-400 font-bold">✓ Identity Verified</span>`
      : `<span class="text-amber-400 font-medium">⏳ ${current.verificationStatus || 'Unverified'}</span>`;
  }
  const providerEl = document.getElementById('intelModalProvider');
  if (providerEl) {
    providerEl.textContent = `Provider: ${current.provider || (current.isVerified ? 'Google' : 'Portal')}`;
  }

  // Device & Hardware
  const devEl = document.getElementById('intelModalDevice');
  if (devEl) devEl.textContent = intel?.deviceModel || 'Detecting...';
  const osEl = document.getElementById('intelModalOS');
  if (osEl) osEl.textContent = intel?.os || '-';
  const browEl = document.getElementById('intelModalBrowser');
  if (browEl) browEl.textContent = intel?.browser || '-';
  const scrEl = document.getElementById('intelModalScreen');
  if (scrEl) scrEl.textContent = intel?.screen ? `${intel.screen} (@${intel.dpr || 1}x)` : '-';
  const battEl = document.getElementById('intelModalBattery');
  if (battEl) battEl.textContent = intel?.battery || 'Not available';
  const hwEl = document.getElementById('intelModalHardware');
  if (hwEl) {
    const parts = [intel?.ram, intel?.cpuCores ? `${intel.cpuCores} Cores` : null].filter(Boolean);
    hwEl.textContent = parts.length ? parts.join(' • ') : '-';
  }
  const gpuEl = document.getElementById('intelModalGPU');
  if (gpuEl) gpuEl.textContent = intel?.gpu || 'Default Renderer';

  // Geo & Network
  const ipEl = document.getElementById('intelModalIP');
  if (ipEl) ipEl.textContent = intel?.ip || 'Secured / Proxied';
  const cityEl = document.getElementById('intelModalCity');
  if (cityEl) cityEl.textContent = [intel?.city, intel?.region].filter(Boolean).join(', ') || '-';
  const countryEl = document.getElementById('intelModalCountry');
  if (countryEl) countryEl.textContent = intel?.country || '-';
  const ispEl = document.getElementById('intelModalISP');
  if (ispEl) ispEl.textContent = intel?.isp || 'Cellular / ISP';
  const connEl = document.getElementById('intelModalConnection');
  if (connEl) {
    connEl.textContent = intel?.connection ? `${intel.connection}${intel.downlink ? ' (' + intel.downlink + ')' : ''}` : 'Active';
  }

  // Activity
  const localEl = document.getElementById('intelModalLocalTime');
  if (localEl) localEl.textContent = intel?.localTime || '-';
  const tzEl = document.getElementById('intelModalTimezone');
  if (tzEl) tzEl.textContent = intel?.timezone || '-';
  const firstEl = document.getElementById('intelModalFirstSeen');
  if (firstEl) firstEl.textContent = intel?.firstSeen ? new Date(intel.firstSeen).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
  const lastEl = document.getElementById('intelModalLastSeen');
  if (lastEl) lastEl.textContent = intel?.lastSeen ? new Date(intel.lastSeen).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Active now';
}

function closeClientIntelModal() {
  const modal = document.getElementById('clientIntelModal');
  if (modal) modal.classList.add('hidden');
}

// Universal In-App Document & PDF Lightbox Previewer
function openDocumentPreview(url, name, size) {
  const modal = document.getElementById('documentPreviewModal');
  if (!modal) return;

  const titleEl = document.getElementById('docPreviewTitle');
  const subEl = document.getElementById('docPreviewSub');
  const extTag = document.getElementById('docPreviewExtTag');
  const downloadBtn = document.getElementById('docPreviewDownloadBtn');
  const fallbackBtn = document.getElementById('docPreviewFallbackBtn');
  const frame = document.getElementById('docPreviewFrame');
  const img = document.getElementById('docPreviewImg');
  const unsupported = document.getElementById('docPreviewUnsupported');

  const cleanName = name || 'document';
  const cleanSize = size || '';
  const ext = (cleanName.split('.').pop() || '').toLowerCase();

  if (titleEl) titleEl.textContent = cleanName;
  if (subEl) subEl.textContent = cleanSize;
  if (extTag) extTag.textContent = (ext || 'DOC').toUpperCase().slice(0, 4);

  if (downloadBtn) {
    downloadBtn.href = url;
    downloadBtn.setAttribute('download', cleanName);
  }
  if (fallbackBtn) {
    fallbackBtn.href = url;
    fallbackBtn.setAttribute('download', cleanName);
  }

  // Hide all viewers initially
  if (frame) { frame.classList.add('hidden'); frame.src = ''; }
  if (img) { img.classList.add('hidden'); img.src = ''; }
  if (unsupported) unsupported.classList.add('hidden');

  const imageExts = ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg', 'bmp', 'ico'];
  const docExts = ['pdf', 'txt', 'csv', 'json', 'md', 'html', 'htm', 'xml'];

  if (imageExts.includes(ext)) {
    if (img) {
      img.src = url;
      img.classList.remove('hidden');
    }
  } else if (ext === 'pdf') {
    if (frame) {
      frame.src = `${url}#toolbar=1&navpanes=0`;
      frame.classList.remove('hidden');
    }
  } else if (docExts.includes(ext)) {
    if (frame) {
      frame.src = url;
      frame.classList.remove('hidden');
    }
  } else {
    if (unsupported) {
      unsupported.classList.remove('hidden');
    }
  }

  modal.classList.remove('hidden');
}

function closeDocumentPreviewModal() {
  const modal = document.getElementById('documentPreviewModal');
  if (!modal) return;
  modal.classList.add('hidden');
  const frame = document.getElementById('docPreviewFrame');
  const img = document.getElementById('docPreviewImg');
  if (frame) frame.src = '';
  if (img) img.src = '';
}

// Close document preview modal on Escape key press
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeDocumentPreviewModal();
  }
});

// Luxury Velvet Maroon Audio Waveform Player
function renderWaveformBarsHtml(seedStr) {
  const barCount = 28;
  let hash = 0;
  const str = String(seedStr || 'raoprime-waveform-audio');
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  
  let html = '';
  for (let i = 0; i < barCount; i++) {
    const pseudo = Math.abs(Math.sin((i + 1) * 997 + hash));
    const heightPercent = Math.max(16, Math.round(pseudo * 100));
    html += `<span class="waveform-bar inline-block w-[3px] rounded-full bg-slate-500/50 hover:bg-rose-400/80 transition-all duration-150" style="height: ${heightPercent}%;" data-idx="${i}"></span>`;
  }
  return html;
}

function toggleWaveformAudio(playerId) {
  const container = document.getElementById(playerId);
  if (!container) return;
  const audio = container.querySelector('audio');
  const playIcon = container.querySelector('.audio-icon-play');
  const pauseIcon = container.querySelector('.audio-icon-pause');
  const timer = container.querySelector('.audio-timer');
  const bars = container.querySelectorAll('.waveform-bar');
  if (!audio) return;

  // Pause all other audio players on page
  document.querySelectorAll('.raoprime-waveform-player audio').forEach(otherAudio => {
    if (otherAudio !== audio && !otherAudio.paused) {
      otherAudio.pause();
    }
  });

  if (audio.paused) {
    audio.play().then(() => {
      if (playIcon) playIcon.classList.add('hidden');
      if (pauseIcon) pauseIcon.classList.remove('hidden');
    }).catch(e => {
      console.warn('Audio playback error:', e);
    });
  } else {
    audio.pause();
    if (playIcon) playIcon.classList.remove('hidden');
    if (pauseIcon) pauseIcon.classList.add('hidden');
  }

  if (!audio._waveformBound) {
    audio._waveformBound = true;
    
    audio.addEventListener('timeupdate', () => {
      if (!audio.duration || isNaN(audio.duration)) return;
      const progress = audio.currentTime / audio.duration;
      const totalBars = bars.length;
      const activeCount = Math.floor(progress * totalBars);

      bars.forEach((bar, idx) => {
        if (idx <= activeCount) {
          bar.classList.remove('bg-slate-500/50');
          bar.classList.add('bg-rose-400');
        } else {
          bar.classList.remove('bg-rose-400');
          bar.classList.add('bg-slate-500/50');
        }
      });

      if (timer) {
        const curMins = Math.floor(audio.currentTime / 60);
        const curSecs = Math.floor(audio.currentTime % 60).toString().padStart(2, '0');
        const durMins = Math.floor(audio.duration / 60);
        const durSecs = Math.floor(audio.duration % 60).toString().padStart(2, '0');
        timer.textContent = `${curMins}:${curSecs} / ${durMins}:${durSecs}`;
      }
    });

    audio.addEventListener('pause', () => {
      if (playIcon) playIcon.classList.remove('hidden');
      if (pauseIcon) pauseIcon.classList.add('hidden');
    });

    audio.addEventListener('ended', () => {
      if (playIcon) playIcon.classList.remove('hidden');
      if (pauseIcon) pauseIcon.classList.add('hidden');
      bars.forEach(bar => {
        bar.classList.remove('bg-rose-400');
        bar.classList.add('bg-slate-500/50');
      });
      if (timer && audio.duration) {
        const durMins = Math.floor(audio.duration / 60);
        const durSecs = Math.floor(audio.duration % 60).toString().padStart(2, '0');
        timer.textContent = `0:00 / ${durMins}:${durSecs}`;
      }
    });

    audio.addEventListener('loadedmetadata', () => {
      if (timer && audio.duration && !isNaN(audio.duration)) {
        const durMins = Math.floor(audio.duration / 60);
        const durSecs = Math.floor(audio.duration % 60).toString().padStart(2, '0');
        timer.textContent = `0:00 / ${durMins}:${durSecs}`;
      }
    });
  }
}

function seekWaveformAudio(event, playerId) {
  const container = document.getElementById(playerId);
  if (!container) return;
  const audio = container.querySelector('audio');
  const barsContainer = container.querySelector('.audio-bars-container');
  if (!audio || !barsContainer) return;

  const rect = barsContainer.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const ratio = Math.max(0, Math.min(1, clickX / rect.width));

  if (audio.duration && !isNaN(audio.duration)) {
    audio.currentTime = ratio * audio.duration;
    if (audio.paused) {
      toggleWaveformAudio(playerId);
    }
  }
}

function cycleAudioPlaybackRate(playerId) {
  const container = document.getElementById(playerId);
  if (!container) return;
  const audio = container.querySelector('audio');
  const btn = container.querySelector('.audio-speed-btn');
  if (!audio || !btn) return;

  const rates = [1, 1.5, 2];
  const currentRate = audio.playbackRate || 1;
  const nextIdx = (rates.indexOf(currentRate) + 1) % rates.length;
  const nextRate = rates[nextIdx];

  audio.playbackRate = nextRate;
  btn.textContent = `${nextRate}x`;
}


// ──────────────────────────────────────────────────────────────
// Artist Demo Submissions Management (Admin Sidebar Tab)
// ──────────────────────────────────────────────────────────────
let activeAdminSidebarTab = 'chats';
let allDemos = [];

function switchAdminSidebarTab(tab) {
  activeAdminSidebarTab = tab === 'demos' ? 'demos' : 'chats';
  const chatsBtn = document.getElementById('tabChatsBtn');
  const demosBtn = document.getElementById('tabDemosBtn');
  const chatsEl = document.getElementById('chatsContainer');
  const demosEl = document.getElementById('demosContainer');

  if (activeAdminSidebarTab === 'demos') {
    if (chatsBtn) chatsBtn.className = 'flex-1 py-1.5 rounded-full text-[11px] font-bold text-[#aaaaaa] hover:text-[#f1f1f1] transition-all cursor-pointer';
    if (demosBtn) demosBtn.className = 'flex-1 py-1.5 rounded-full text-[11px] font-bold bg-[#f1f1f1] text-[#0f0f0f] transition-all cursor-pointer flex items-center justify-center gap-1.5';
    if (chatsEl) chatsEl.classList.add('hidden');
    if (demosEl) demosEl.classList.remove('hidden');
    loadAdminDemos();
  } else {
    if (chatsBtn) chatsBtn.className = 'flex-1 py-1.5 rounded-full text-[11px] font-bold bg-[#f1f1f1] text-[#0f0f0f] transition-all cursor-pointer';
    if (demosBtn) demosBtn.className = 'flex-1 py-1.5 rounded-full text-[11px] font-bold text-[#aaaaaa] hover:text-[#f1f1f1] transition-all cursor-pointer flex items-center justify-center gap-1.5';
    if (chatsEl) chatsEl.classList.remove('hidden');
    if (demosEl) demosEl.classList.add('hidden');
  }
}

async function loadAdminDemos() {
  if (!adminToken) return;
  try {
    const res = await fetch('/api/admin/demos', {
      headers: { 'x-admin-token': adminToken }
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data.success && Array.isArray(data.demos)) {
      allDemos = data.demos;
      const pendingCount = allDemos.filter(d => d.status === 'pending').length;
      const badge = document.getElementById('demosBadgeCount');
      if (badge) {
        badge.textContent = pendingCount;
        badge.classList.toggle('hidden', pendingCount === 0);
      }
      renderAdminDemos();
    }
  } catch (e) {
    console.warn('Demo load notice:', e.message);
  }
}

function renderAdminDemos() {
  const container = document.getElementById('demosContainer');
  if (!container) return;
  const query = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
  const list = query
    ? allDemos.filter(d =>
        (d.artistName || '').toLowerCase().includes(query) ||
        (d.trackTitle || '').toLowerCase().includes(query) ||
        (d.genre || '').toLowerCase().includes(query)
      )
    : allDemos;

  if (list.length === 0) {
    container.innerHTML = `
      <div class="py-16 text-center text-slate-500 text-xs space-y-2">
        <i data-lucide="music" class="w-8 h-8 mx-auto text-slate-600"></i>
        <p class="font-medium text-slate-400">No artist demos submitted yet</p>
        <p class="text-[11px] text-slate-600">Submissions from the Demo Drop Studio appear here.</p>
      </div>`;
    if (window.lucide) window.lucide.createIcons();
    return;
  }

  container.innerHTML = list.map(d => {
    const statusColors = {
      pending: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      shortlisted: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      reviewed: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
      archived: 'bg-white/10 text-slate-400 border-white/10'
    };
    const badgeCls = statusColors[d.status] || statusColors.pending;
    const isAudioPlayable = d.file && d.file.audioUrl && !String(d.file.storedName || '').endsWith('.zip');
    const safeUrl = d.trackUrl && /^https?:\/\//i.test(d.trackUrl) ? d.trackUrl : '';

    return `
      <div class="p-3.5 rounded-2xl bg-[#101420] border border-white/10 space-y-2.5 text-left select-text">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <h4 class="text-xs font-bold text-white truncate">${escapeHtml(d.trackTitle)}</h4>
            <p class="text-[11px] text-rose-300 font-semibold truncate">${escapeHtml(d.artistName)} • <span class="text-slate-400 font-normal">${escapeHtml(d.genre || 'Indie')}</span></p>
          </div>
          <span class="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${badgeCls} shrink-0">${escapeHtml(d.status || 'pending')}</span>
        </div>

        ${d.contactInfo ? `<p class="text-[10.5px] font-mono text-sky-300 truncate">Contact: ${escapeHtml(d.contactInfo)}</p>` : ''}
        ${d.story ? `<p class="text-[11px] text-slate-400 leading-relaxed line-clamp-3">${escapeHtml(d.story)}</p>` : ''}

        ${isAudioPlayable ? `
          <audio controls preload="none" src="${d.file.audioUrl}?token=${encodeURIComponent(adminToken)}" class="w-full h-8 rounded-lg"></audio>
          <div class="text-[10px] font-mono text-slate-400 truncate">${escapeHtml(d.file.originalName)} (${escapeHtml(d.file.formattedSize || '')})</div>
        ` : (d.file ? `
          <a href="${d.file.audioUrl}?token=${encodeURIComponent(adminToken)}" download class="inline-flex items-center gap-1.5 text-[11px] text-amber-300 underline font-mono">Download ${escapeHtml(d.file.originalName)} (${escapeHtml(d.file.formattedSize || '')})</a>
        ` : '')}

        ${safeUrl ? `
          <a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-[11px] text-sky-300 hover:text-sky-200 underline break-all">Open Track Link ↗</a>
        ` : ''}

        <div class="flex items-center justify-between gap-1.5 pt-1 border-t border-white/5 text-[10px] font-semibold">
          <div class="flex gap-1.5">
            <button type="button" onclick="updateDemoStatus('${d.id}', 'shortlisted')" class="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 cursor-pointer">Shortlist</button>
            <button type="button" onclick="updateDemoStatus('${d.id}', 'reviewed')" class="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 cursor-pointer">Reviewed</button>
          </div>
          <button type="button" onclick="deleteAdminDemo('${d.id}')" class="px-2 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/25 text-rose-300 cursor-pointer">Delete</button>
        </div>
      </div>`;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}

async function updateDemoStatus(id, status) {
  try {
    const res = await fetch(`/api/admin/demos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-admin-token': adminToken },
      body: JSON.stringify({ status })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Demo marked as ${status}`);
      loadAdminDemos();
    }
  } catch (e) {
    showToast('Failed to update demo status');
  }
}

async function deleteAdminDemo(id) {
  if (!confirm('Delete this artist demo submission permanently?')) return;
  try {
    const res = await fetch(`/api/admin/demos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'x-admin-token': adminToken }
    });
    const data = await res.json();
    if (data.success) {
      showToast('Demo deleted');
      loadAdminDemos();
    }
  } catch (e) {
    showToast('Failed to delete demo');
  }
}
