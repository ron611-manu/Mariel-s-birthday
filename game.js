// ============================================================================
// CONFIGURACIÓN DE NOTIFICACIÓN POR CORREO (RSVP)
// Cambia "TU_CORREO@ejemplo.com" por tu correo real para recibir las
// confirmaciones con FormSubmit (gratis, sin backend).
// ============================================================================
const RSVP_CONFIG = {
  emailDestino: 'moraosistemas@gmail.com',
  asunto: '🍔 Confirmación Cumple #14 de Mariel Morao',
};

// Elementos del DOM
const rootHtml = document.documentElement;
const gameSection = document.getElementById('game-section');
const inviteSection = document.getElementById('invite-section');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('game-overlay');
const overlayEyebrow = document.getElementById('overlay-eyebrow');
const overlayTitle = document.getElementById('overlay-title');
const overlayDesc = document.getElementById('overlay-desc');
const scoreCountEl = document.getElementById('score-count');

const btnStart = document.getElementById('btn-start');
const btnRestart = document.getElementById('btn-restart');
const btnSkip = document.getElementById('btn-skip');
const btnSkipOverlay = document.getElementById('btn-skip-overlay');
const btnReplay = document.getElementById('btn-replay');

const btnTheme = document.getElementById('btn-theme');
const btnThemeInvite = document.getElementById('btn-theme-invite');
const themeIcon = document.getElementById('theme-icon');
const themeLabel = document.getElementById('theme-label');

const rotateBanner = document.getElementById('rotate-banner');
const btnDismissRotate = document.getElementById('btn-dismiss-rotate');

const rsvpForm = document.getElementById('rsvp-form');
const rsvpStatus = document.getElementById('rsvp-status');
const btnSubmitRsvp = document.getElementById('btn-submit-rsvp');
const rsvpFallback = document.getElementById('rsvp-fallback');
const rsvpMailtoLink = document.getElementById('rsvp-mailto-link');
const btnFullscreen = document.getElementById('btn-fullscreen');
const btnFullscreenInvite = document.getElementById('btn-fullscreen-invite');

// Pantalla de carga
const loadingScreen = document.getElementById('loading-screen');
const loadingText = document.getElementById('loading-text');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingPercent = document.getElementById('loading-percent');
const btnOfflineContinue = document.getElementById('btn-offline-continue');

// Estado del tema ('night' | 'day')
let theme = 'night';
let rotateDismissed = false;
let loadingTimer = null;

// ============================================================================
// PANTALLA DE CARGA Y DETECCIÓN DE CONEXIÓN A INTERNET
// ============================================================================
function showLoading(label = 'CARGANDO...', durationMs = 700, onDone = null) {
  if (loadingTimer) clearInterval(loadingTimer);
  loadingText.textContent = label;
  btnOfflineContinue.classList.add('hidden');
  loadingScreen.classList.remove('hidden', 'fade-out');

  let progress = 0;
  loadingBarFill.style.width = '0%';
  loadingPercent.textContent = '0%';

  const stepTime = 30;
  const increment = 100 / Math.max(1, durationMs / stepTime);

  loadingTimer = setInterval(() => {
    // Si se pierde la conexión a mitad, pausa en 65% hasta que vuelva
    if (!navigator.onLine && progress >= 65) {
      loadingText.textContent = 'SIN CONEXIÓN · ESPERANDO RED...';
      btnOfflineContinue.classList.remove('hidden');
      return;
    }

    progress = Math.min(100, progress + increment);
    const pct = Math.round(progress);
    loadingBarFill.style.width = `${pct}%`;
    loadingPercent.textContent = `${pct}%`;

    if (progress >= 100) {
      clearInterval(loadingTimer);
      loadingTimer = null;
      setTimeout(() => {
        loadingScreen.classList.add('fade-out');
        if (onDone) onDone();
      }, 150);
    }
  }, stepTime);
}

// Carga inicial al abrir la web (detecta si la conexión es lenta)
const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
const isSlowNet = conn && (conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g');
showLoading(
  !navigator.onLine ? 'SIN CONEXIÓN · CARGANDO...' : isSlowNet ? 'CONEXIÓN LENTA · CARGANDO...' : 'CARGANDO...',
  isSlowNet ? 1400 : 900
);

window.addEventListener('offline', () => {
  if (loadingTimer) clearInterval(loadingTimer);
  loadingText.textContent = 'CONEXIÓN INESTABLE · CARGANDO...';
  loadingBarFill.style.width = '45%';
  loadingPercent.textContent = '45%';
  btnOfflineContinue.classList.remove('hidden');
  loadingScreen.classList.remove('hidden', 'fade-out');
});

window.addEventListener('online', () => {
  showLoading('CONEXIÓN RECUPERADA · CARGANDO...', 550);
});

btnOfflineContinue.addEventListener('click', () => {
  if (loadingTimer) clearInterval(loadingTimer);
  loadingBarFill.style.width = '100%';
  loadingPercent.textContent = '100%';
  loadingScreen.classList.add('fade-out');
});

// Dimensiones dinámicas para cualquier pantalla (PC, tablet, móvil)
let viewW = window.innerWidth;
let viewH = window.innerHeight;
let groundY = Math.round(viewH * 0.78);

const TARGET_BURGERS = 5;
const PRAISE_WORDS = ['¡GENIAL!', '¡ÉPICO!', '¡BRUTAL!', '¡SABROSO!', '¡NIVEL 14!'];

let state = 'idle'; // 'idle' | 'playing' | 'gameover' | 'won'
let score = 0;
let speed = 5.6;
let frameCount = 0;
let rafId = null;

// Personaje de Mariel
const player = {
  x: 90,
  y: 0,
  w: 40,
  h: 66,
  vy: 0,
  gravity: 0.74,
  jumpForce: -14.5,
  grounded: true,
};

let obstacles = [];
let burgers = [];
let floatingTexts = [];
let particles = [];
let spawnObstacleTimer = 65;
let spawnBurgerTimer = 40;

// ============================================================================
// RESPONSIVE CANVAS & DETECCIÓN DE MÓVIL/TABLET PARA GIRAR PANTALLA
// ============================================================================
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;

  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  groundY = Math.round(Math.min(viewH * 0.8, viewH - 76));
  player.x = Math.round(Math.max(42, Math.min(130, viewW * 0.14)));

  if (player.grounded || player.y > groundY - player.h) {
    player.y = groundY - player.h;
  }

  checkOrientationPrompt();
}

function checkOrientationPrompt() {
  if (rotateDismissed || !inviteSection.classList.contains('hidden')) {
    rotateBanner.classList.add('hidden');
    return;
  }

  const isTouchDevice =
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0;
  const isPortrait = window.innerHeight > window.innerWidth;

  if (isTouchDevice && isPortrait && window.innerWidth <= 1024) {
    rotateBanner.classList.remove('hidden');
  } else {
    rotateBanner.classList.add('hidden');
  }
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', resizeCanvas);
btnDismissRotate.addEventListener('click', () => {
  rotateDismissed = true;
  rotateBanner.classList.add('hidden');
});

resizeCanvas();

// ============================================================================
// CAMBIO DE MODO DÍA / NOCHE
// ============================================================================
function toggleTheme() {
  theme = theme === 'night' ? 'day' : 'night';
  rootHtml.setAttribute('data-theme', theme);

  const icon = theme === 'night' ? '☀️' : '🌙';
  const label = theme === 'night' ? 'Día' : 'Noche';

  themeIcon.textContent = icon;
  themeLabel.textContent = label;

  document.querySelectorAll('.theme-icon-sync').forEach((el) => (el.textContent = icon));
  document.querySelectorAll('.theme-label-sync').forEach((el) => (el.textContent = label));
}

btnTheme.addEventListener('click', toggleTheme);
btnThemeInvite.addEventListener('click', toggleTheme);

// Pantalla completa para amoldarse a cualquier dispositivo
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    const el = document.documentElement;
    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    }
  } else if (document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

btnFullscreen.addEventListener('click', toggleFullscreen);
btnFullscreenInvite.addEventListener('click', toggleFullscreen);

// ============================================================================
// DIBUJO ATMOSFÉRICO INSPIRADO EN LA REFERENCIA (NOCHE NEÓN / DÍA POP)
// ============================================================================
function drawBackground() {
  const isNight = theme === 'night';

  // 1. Cielo degradado vibrante
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
  if (isNight) {
    skyGrad.addColorStop(0, '#5B7CFF');
    skyGrad.addColorStop(0.45, '#7C3AED');
    skyGrad.addColorStop(1, '#2E1065');
  } else {
    skyGrad.addColorStop(0, '#38BDF8');
    skyGrad.addColorStop(0.55, '#818CF8');
    skyGrad.addColorStop(1, '#F472B6');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, viewW, groundY);

  // 2. Luna luminosa (noche) o Sol radiante (día) en la parte superior central
  const orbX = viewW * 0.5;
  const orbY = Math.max(88, groundY * 0.28);
  const orbR = Math.min(68, Math.max(40, viewW * 0.08));

  const orbGlow = ctx.createRadialGradient(orbX, orbY, orbR * 0.4, orbX, orbY, orbR * 2.3);
  if (isNight) {
    orbGlow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    orbGlow.addColorStop(0.45, 'rgba(186, 230, 253, 0.35)');
    orbGlow.addColorStop(1, 'rgba(124, 58, 237, 0)');
  } else {
    orbGlow.addColorStop(0, 'rgba(254, 240, 138, 0.98)');
    orbGlow.addColorStop(0.5, 'rgba(253, 224, 71, 0.36)');
    orbGlow.addColorStop(1, 'rgba(244, 114, 182, 0)');
  }
  ctx.fillStyle = orbGlow;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR * 2.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isNight ? '#F8FAFC' : '#FEF08A';
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
  ctx.fill();

  // 3. Estrellas o nubes suaves
  if (isNight) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 137) % viewW);
      const sy = 30 + ((i * 73) % Math.max(80, groundY * 0.55));
      ctx.beginPath();
      ctx.arc(sx, sy, (i % 2) + 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    const cloudOffset = (frameCount * 0.4) % (viewW + 200);
    for (let cx = -cloudOffset; cx < viewW + 160; cx += 260) {
      drawCloud(cx + 80, orbY + 12);
    }
  }

  // 4. Colinas en capas (profundidad)
  drawHillLayer(groundY - 38, 0.35, isNight ? '#4C1D95' : '#6366F1', 0.4);
  drawHillLayer(groundY - 16, 0.6, isNight ? '#3B0764' : '#7E22CE', 0.7);

  // 5. Palmeras con luces cálidas (guiño a Paseo Los Ilustres)
  const palmOffset = (frameCount * 1.4) % 280;
  for (let px = 140 - palmOffset; px < viewW + 140; px += 280) {
    drawPalmWithLights(px, groundY, isNight);
  }

  // 6. Pista inferior con brillo neón magenta (estilo referencia)
  const floorGrad = ctx.createLinearGradient(0, groundY, 0, viewH);
  if (isNight) {
    floorGrad.addColorStop(0, '#2E0854');
    floorGrad.addColorStop(1, '#120324');
  } else {
    floorGrad.addColorStop(0, '#581C87');
    floorGrad.addColorStop(1, '#311052');
  }
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, groundY, viewW, viewH - groundY);

  // Línea neón brillante en el borde del suelo
  ctx.save();
  ctx.shadowColor = '#E83BFF';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, groundY, viewW, 3.5);
  ctx.restore();

  // Baldosas / plataformas luminosas deslizantes en la pista
  const tileSpacing = 120;
  const tileOffset = (frameCount * speed) % tileSpacing;
  for (let tx = -tileOffset; tx < viewW + tileSpacing; tx += tileSpacing) {
    ctx.save();
    ctx.strokeStyle = isNight ? 'rgba(232, 59, 255, 0.55)' : 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.fillStyle = isNight ? 'rgba(217, 70, 239, 0.16)' : 'rgba(244, 114, 182, 0.25)';
    roundRect(ctx, tx, groundY + 14, 68, 16, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawCloud(x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 20, 0, Math.PI * 2);
  ctx.arc(x + 22, y - 6, 24, 0, Math.PI * 2);
  ctx.arc(x + 48, y, 18, 0, Math.PI * 2);
  ctx.fill();
}

function drawHillLayer(baseY, parallax, color, ampScale) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  const shift = frameCount * parallax;
  for (let x = 0; x <= viewW + 40; x += 40) {
    const h = Math.sin((x + shift) * 0.008) * 26 * ampScale + Math.cos((x + shift) * 0.015) * 14 * ampScale;
    ctx.lineTo(x, baseY + h);
  }
  ctx.lineTo(viewW, groundY);
  ctx.closePath();
  ctx.fill();
}

function drawPalmWithLights(x, gy, isNight) {
  ctx.fillStyle = isNight ? '#1E083D' : '#3B1D6E';
  ctx.fillRect(x - 5, gy - 104, 10, 104);

  if (isNight) {
    ctx.fillStyle = '#FFD166';
    for (let ly = gy - 14; ly > gy - 92; ly -= 14) {
      ctx.beginPath();
      ctx.arc(x - 3 + (ly % 28 === 0 ? 6 : 0), ly, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = isNight ? '#1E083D' : '#3B1D6E';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  const topY = gy - 104;
  const fronds = [[-30, 12], [-22, -12], [30, 12], [22, -12], [0, -20]];
  for (const [dx, dy] of fronds) {
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.quadraticCurveTo(x + dx * 0.6, topY + dy - 8, x + dx, topY + dy);
    ctx.stroke();
  }
}

// ============================================================================
// DIBUJO DE MARIEL (Morena, cabello recogido, outfit negro, tenis)
// ============================================================================
function drawMariel() {
  const { x, y, w, h } = player;
  const legSwing = player.grounded && state === 'playing' ? Math.sin(frameCount * 0.36) * 6 : 0;

  ctx.save();

  // Sombra neón bajo los pies
  const heightRatio = Math.max(0.35, 1 - (groundY - (y + h)) / 150);
  ctx.fillStyle = 'rgba(232, 59, 255, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x + w / 2, groundY + 4, 18 * heightRatio, 5 * heightRatio, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pantalón negro
  ctx.fillStyle = '#101015';
  ctx.fillRect(x + 10, y + 40, 8, 19 + legSwing * 0.4);
  ctx.fillRect(x + 22, y + 40, 8, 19 - legSwing * 0.4);

  // Tenis blancos con suela neón
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x + 9, y + 57 + legSwing * 0.4, 12, 6);
  ctx.fillRect(x + 21, y + 57 - legSwing * 0.4, 12, 6);
  ctx.fillStyle = '#F72585';
  ctx.fillRect(x + 9, y + 61 + legSwing * 0.4, 12, 2.5);
  ctx.fillRect(x + 21, y + 61 - legSwing * 0.4, 12, 2.5);

  // Blusa negra manga larga
  ctx.fillStyle = '#181820';
  roundRect(ctx, x + 8, y + 21, 24, 23, 6);
  ctx.fill();

  // Brazo
  ctx.fillStyle = '#181820';
  ctx.fillRect(x + 25, y + 24 - legSwing * 0.3, 6, 14);
  ctx.fillStyle = '#9C6644';
  ctx.beginPath();
  ctx.arc(x + 28, y + 39 - legSwing * 0.3, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Cuello y moño
  ctx.fillStyle = '#9C6644';
  ctx.fillRect(x + 17, y + 17, 6, 6);
  ctx.fillStyle = '#1A1412';
  ctx.beginPath();
  ctx.arc(x + 8, y + 10, 6.5, 0, Math.PI * 2);
  ctx.fill();

  // Cabeza (morena)
  ctx.fillStyle = '#A46D4A';
  ctx.beginPath();
  ctx.arc(x + 20, y + 11, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1A1412';
  ctx.beginPath();
  ctx.arc(x + 19, y + 8, 11, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();

  // Ojo y sonrisa
  ctx.fillStyle = '#181424';
  ctx.beginPath();
  ctx.arc(x + 25, y + 10.5, 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(x + 23.5, y + 13.5, 3.2, 0.1 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Audífonos neón cian/rosa
  ctx.strokeStyle = '#22D3EE';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(x + 19, y + 10, 12, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.fillStyle = '#F72585';
  ctx.beginPath();
  ctx.arc(x + 14, y + 11, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBurger(b) {
  const bob = Math.sin(frameCount * 0.12 + b.x * 0.04) * 5;
  const cx = b.x + b.size / 2;
  const cy = b.y + b.size / 2 + bob;

  ctx.save();
  ctx.shadowColor = '#FFD166';
  ctx.shadowBlur = 18;

  ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
  ctx.beginPath();
  ctx.arc(cx, cy, 21, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#F4A261';
  ctx.beginPath();
  ctx.arc(cx, cy - 2, 13, Math.PI, 0);
  ctx.fill();

  ctx.fillStyle = '#10B981';
  ctx.fillRect(cx - 13, cy - 2, 26, 3);
  ctx.fillStyle = '#FFD166';
  ctx.fillRect(cx - 12, cy + 1, 24, 3);
  ctx.fillStyle = '#6F3E28';
  ctx.fillRect(cx - 13, cy + 4, 26, 4.5);

  ctx.fillStyle = '#F4A261';
  roundRect(ctx, cx - 13, cy + 8.5, 26, 5, 2.5);
  ctx.fill();
  ctx.restore();
}

function drawObstacle(o) {
  if (o.type === 'sauce') {
    drawFlyingSauce(o);
  } else {
    drawEvilFries(o);
  }
}

// Papafritas malvadas en el suelo (con cejas enojadas y papas doradas)
function drawEvilFries(o) {
  const { x, y, w, h } = o;
  ctx.save();
  ctx.shadowColor = '#F72585';
  ctx.shadowBlur = 14;

  // Papitas doradas saliendo arriba
  ctx.fillStyle = '#FFD166';
  const fryOffsets = [3, 9, 15, 21, 25];
  fryOffsets.forEach((fx, idx) => {
    const fh = idx % 2 === 0 ? 15 : 12;
    roundRect(ctx, x + fx, y + (12 - fh), 4.5, fh + 4, 2);
    ctx.fill();
  });

  // Cajita roja/rosa malvada
  ctx.fillStyle = '#E11D48';
  ctx.beginPath();
  ctx.moveTo(x, y + 12);
  ctx.lineTo(x + w, y + 12);
  ctx.lineTo(x + w - 4, y + h);
  ctx.lineTo(x + 4, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;

  // Ojos malvados
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x + 10, y + 23, 3.2, 0, Math.PI * 2);
  ctx.arc(x + w - 10, y + 23, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#181424';
  ctx.beginPath();
  ctx.arc(x + 9.5, y + 23, 1.5, 0, Math.PI * 2);
  ctx.arc(x + w - 10.5, y + 23, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Cejas enojadas
  ctx.strokeStyle = '#181424';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 18);
  ctx.lineTo(x + 13, y + 21);
  ctx.moveTo(x + w - 6, y + 18);
  ctx.lineTo(x + w - 13, y + 21);
  ctx.stroke();

  // Sonrisa traviesa
  ctx.strokeStyle = '#FFD166';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 31);
  ctx.lineTo(x + 14, y + 29);
  ctx.lineTo(x + 18, y + 31);
  ctx.lineTo(x + 22, y + 29);
  ctx.stroke();

  ctx.restore();
}

// Salsas voladoras (modo ave con alas animadas)
function drawFlyingSauce(o) {
  const flap = Math.sin(frameCount * 0.32 + o.phase) * 9;
  const cx = o.x + o.w / 2;
  const cy = o.y + o.h / 2;
  const isKetchup = o.sauceKind === 'ketchup';

  ctx.save();
  ctx.shadowColor = isKetchup ? '#EF4444' : '#FACC15';
  ctx.shadowBlur = 14;

  // Alas de ave (izquierda y derecha)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy);
  ctx.quadraticCurveTo(cx - 22, cy - 14 + flap, cx - 26, cy - 2 + flap);
  ctx.quadraticCurveTo(cx - 16, cy + 5, cx - 6, cy + 4);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + 6, cy);
  ctx.quadraticCurveTo(cx + 22, cy - 14 - flap, cx + 26, cy - 2 - flap);
  ctx.quadraticCurveTo(cx + 16, cy + 5, cx + 6, cy + 4);
  ctx.fill();

  // Cuerpo del frasco / sachet de salsa
  ctx.fillStyle = isKetchup ? '#EF4444' : '#FACC15';
  roundRect(ctx, o.x + 6, o.y + 6, o.w - 12, o.h - 8, 7);
  ctx.fill();

  // Boquilla / pico
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(cx - 4, o.y + 6);
  ctx.lineTo(cx + 4, o.y + 6);
  ctx.lineTo(cx, o.y);
  ctx.closePath();
  ctx.fill();

  // Ojos enojados de la salsa
  ctx.fillStyle = '#181424';
  ctx.beginPath();
  ctx.arc(cx - 4, cy + 1, 1.8, 0, Math.PI * 2);
  ctx.arc(cx + 4, cy + 1, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#181424';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 3);
  ctx.lineTo(cx - 2, cy - 1);
  ctx.moveTo(cx + 7, cy - 3);
  ctx.lineTo(cx + 2, cy - 1);
  ctx.stroke();

  ctx.restore();
}

function drawFloatingFeedback() {
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 1.2;
    ft.alpha -= 0.022;

    if (ft.alpha <= 0) {
      floatingTexts.splice(i, 1);
      continue;
    }

    ctx.save();
    ctx.globalAlpha = ft.alpha;
    ctx.font = '900 22px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#22D3EE';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#67E8F9';
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

function drawParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.alpha -= 0.03;
    if (p.alpha <= 0) {
      particles.splice(i, 1);
      continue;
    }
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function spawnSparkles(x, y) {
  const cols = ['#22D3EE', '#FFD166', '#F72585', '#FFFFFF'];
  for (let i = 0; i < 12; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 6,
      vy: (Math.random() - 0.5) * 6,
      r: 2 + Math.random() * 2.5,
      alpha: 1,
      color: cols[i % cols.length],
    });
  }
}

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

// ============================================================================
// LÓGICA DEL JUEGO
// ============================================================================
function jump() {
  if (state !== 'playing') return;
  if (player.grounded) {
    player.vy = player.jumpForce;
    player.grounded = false;
  }
}

function resetGame(autoStart = true) {
  score = 0;
  speed = Math.max(5.2, Math.min(7.2, viewW * 0.008));
  frameCount = 0;
  obstacles = [];
  burgers = [];
  floatingTexts = [];
  particles = [];
  spawnObstacleTimer = 60;
  spawnBurgerTimer = 35;
  player.y = groundY - player.h;
  player.vy = 0;
  player.grounded = true;
  scoreCountEl.textContent = '0';

  if (autoStart) {
    state = 'playing';
    overlay.classList.add('hidden');
  } else {
    state = 'idle';
    overlay.classList.remove('hidden');
  }
}

function showGameOver(hitType = 'fries') {
  state = 'gameover';
  overlayEyebrow.textContent = '¡Casi lo logras!';
  overlayTitle.textContent =
    hitType === 'sauce'
      ? '¡Te alcanzó una salsa voladora!'
      : '¡Te atraparon las papas malvadas!';
  overlayDesc.textContent = `Atrapaste ${score} de ${TARGET_BURGERS} hamburguesas. ¡Dale otra vez!`;
  btnStart.textContent = 'Reintentar';
  overlay.classList.remove('hidden');
}

function unlockInvitation(withConfetti = true) {
  state = 'won';
  if (rafId) cancelAnimationFrame(rafId);
  gameSection.classList.add('hidden');
  rotateBanner.classList.add('hidden');
  inviteSection.classList.remove('hidden');
  if (withConfetti) launchConfetti();
}

function updateGame() {
  frameCount++;

  if (state === 'playing') {
    player.vy += player.gravity;
    player.y += player.vy;

    if (player.y >= groundY - player.h) {
      player.y = groundY - player.h;
      player.vy = 0;
      player.grounded = true;
    }

    spawnObstacleTimer--;
    if (spawnObstacleTimer <= 0) {
      const isSauce = Math.random() > 0.62;
      if (isSauce) {
        const flyHigh = Math.random() > 0.5;
        const baseY = flyHigh ? groundY - 106 : groundY - 62;
        obstacles.push({
          type: 'sauce',
          sauceKind: Math.random() > 0.5 ? 'ketchup' : 'mustard',
          x: viewW + 30,
          y: baseY,
          baseY,
          w: 34,
          h: 34,
          phase: Math.random() * Math.PI * 2,
          speedMult: 1.15,
        });
      } else {
        obstacles.push({
          type: 'fries',
          x: viewW + 30,
          y: groundY - 40,
          w: 32,
          h: 40,
          speedMult: 1,
        });
      }
      spawnObstacleTimer = 72 + Math.floor(Math.random() * 50);
    }

    spawnBurgerTimer--;
    if (spawnBurgerTimer <= 0) {
      const high = Math.random() > 0.42;
      burgers.push({
        x: viewW + 30,
        y: high ? groundY - 116 : groundY - 52,
        size: 32,
      });
      spawnBurgerTimer = 55 + Math.floor(Math.random() * 45);
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= speed * (o.speedMult || 1);
      if (o.type === 'sauce') {
        o.y = o.baseY + Math.sin(frameCount * 0.09 + o.phase) * 7;
      }

      if (
        player.x + 10 < o.x + o.w - 4 &&
        player.x + player.w - 10 > o.x + 4 &&
        player.y + 12 < o.y + o.h - 2 &&
        player.y + player.h - 4 > o.y + 6
      ) {
        showGameOver(o.type);
        break;
      }

      if (o.x + o.w < -50) obstacles.splice(i, 1);
    }

    for (let i = burgers.length - 1; i >= 0; i--) {
      const b = burgers[i];
      b.x -= speed;

      if (
        player.x < b.x + b.size &&
        player.x + player.w > b.x &&
        player.y < b.y + b.size &&
        player.y + player.h > b.y
      ) {
        burgers.splice(i, 1);
        const word = PRAISE_WORDS[Math.min(score, PRAISE_WORDS.length - 1)];
        floatingTexts.push({ x: b.x + 16, y: b.y, text: word, alpha: 1 });
        spawnSparkles(b.x + 16, b.y + 16);

        score++;
        scoreCountEl.textContent = String(score);
        speed += 0.3;

        if (score >= TARGET_BURGERS) {
          unlockInvitation(true);
          return;
        }
        continue;
      }

      if (b.x + b.size < -40) burgers.splice(i, 1);
    }
  }

  drawBackground();
  burgers.forEach(drawBurger);
  obstacles.forEach(drawObstacle);
  drawMariel();
  drawParticles();
  drawFloatingFeedback();

  rafId = requestAnimationFrame(updateGame);
}

rafId = requestAnimationFrame(updateGame);

// ============================================================================
// CONTROLES
// ============================================================================
btnStart.addEventListener('click', () => {
  showLoading('CARGANDO PISTA...', 450, () => resetGame(true));
});
btnRestart.addEventListener('click', () => {
  showLoading('REINICIANDO...', 400, () => resetGame(true));
});
btnSkip.addEventListener('click', () => {
  showLoading('ABRIENDO INVITACIÓN...', 450, () => unlockInvitation(false));
});
btnSkipOverlay.addEventListener('click', () => {
  showLoading('ABRIENDO INVITACIÓN...', 450, () => unlockInvitation(false));
});

btnReplay.addEventListener('click', () => {
  showLoading('CARGANDO JUEGO...', 450, () => {
    inviteSection.classList.add('hidden');
    gameSection.classList.remove('hidden');
    resizeCanvas();
    resetGame(true);
    rafId = requestAnimationFrame(updateGame);
  });
});

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  jump();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    if (!gameSection.classList.contains('hidden') && state === 'playing') {
      e.preventDefault();
      jump();
    }
  }
});

// ============================================================================
// CONFETI
// ============================================================================
function launchConfetti() {
  const cCanvas = document.getElementById('confetti-canvas');
  const cCtx = cCanvas.getContext('2d');
  cCanvas.width = window.innerWidth;
  cCanvas.height = window.innerHeight;

  const colors = ['#F72585', '#22D3EE', '#E83BFF', '#FFD166', '#FFFFFF'];
  const pieces = Array.from({ length: 100 }, () => ({
    x: Math.random() * cCanvas.width,
    y: -20 - Math.random() * 140,
    w: 7 + Math.random() * 6,
    h: 5 + Math.random() * 5,
    vy: 2.8 + Math.random() * 3.6,
    vx: (Math.random() - 0.5) * 3.2,
    rot: Math.random() * Math.PI * 2,
    vRot: (Math.random() - 0.5) * 0.2,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  let ticks = 0;
  function step() {
    ticks++;
    cCtx.clearRect(0, 0, cCanvas.width, cCanvas.height);

    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vRot;
      cCtx.save();
      cCtx.translate(p.x, p.y);
      cCtx.rotate(p.rot);
      cCtx.fillStyle = p.color;
      cCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      cCtx.restore();
    }

    if (ticks < 165) {
      requestAnimationFrame(step);
    } else {
      cCtx.clearRect(0, 0, cCanvas.width, cCanvas.height);
    }
  }
  requestAnimationFrame(step);
}

// ============================================================================
// FORMULARIO RSVP POR CORREO (FormData + Timeout de 7s + Respaldo mailto)
// ============================================================================
rsvpForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const nombre = document.getElementById('guest-name').value.trim();
  const asistencia = rsvpForm.querySelector('input[name="asistencia"]:checked').value;
  const mensaje = document.getElementById('guest-note').value.trim();

  if (!nombre) return;

  btnSubmitRsvp.disabled = true;
  btnSubmitRsvp.textContent = 'Enviando...';
  rsvpStatus.textContent = '';
  rsvpFallback.classList.add('hidden');

  const formData = new FormData();
  formData.append('_subject', `${RSVP_CONFIG.asunto} — ${nombre}`);
  formData.append('_captcha', 'false');
  formData.append('_template', 'table');
  formData.append('Nombre', nombre);
  formData.append('Asistencia', asistencia);
  formData.append('Mensaje', mensaje || 'Sin mensaje adicional');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 16000);

  try {
    const response = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(RSVP_CONFIG.emailDestino)}`, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: formData,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);
    const result = await response.json().catch(() => ({}));

    if (!response.ok || result.success === 'false') {
      throw new Error(result.message || 'Error en el envío');
    }

    rsvpStatus.className = 'rsvp-status ok';
    rsvpStatus.textContent = `¡Gracias, ${nombre}! Tu confirmación fue enviada.`;
    rsvpForm.reset();
  } catch (err) {
    clearTimeout(timeoutId);

    // Si fue bloqueo CORS/red (no timeout), reintenta envío directo vía form oculto
    if (err.name !== 'AbortError') {
      try {
        submitViaHiddenIframe(nombre, asistencia, mensaje);
        rsvpStatus.className = 'rsvp-status ok';
        rsvpStatus.textContent = `¡Gracias, ${nombre}! Tu confirmación fue enviada.`;
        rsvpForm.reset();
        return;
      } catch (_) {
        // continúa al respaldo mailto
      }
    }

    const mailBody = `Hola! Soy ${nombre}.\nAsistencia: ${asistencia}\nMensaje: ${mensaje || 'Ninguno'}`;
    rsvpMailtoLink.href = `mailto:${RSVP_CONFIG.emailDestino}?subject=${encodeURIComponent(
      `${RSVP_CONFIG.asunto} — ${nombre}`
    )}&body=${encodeURIComponent(mailBody)}`;

    rsvpStatus.className = 'rsvp-status warn';
    rsvpStatus.textContent =
      err.name === 'AbortError'
        ? 'El servidor tardó mucho. Puedes enviarlo directo con un toque abajo:'
        : 'No se pudo enviar automáticamente. Usa el botón de abajo:';
    rsvpFallback.classList.remove('hidden');
  } finally {
    btnSubmitRsvp.disabled = false;
    btnSubmitRsvp.textContent = 'Enviar confirmación';
  }
});

function submitViaHiddenIframe(nombre, asistencia, mensaje) {
  let iframe = document.getElementById('rsvp-hidden-iframe');
  if (!iframe) {
    iframe = document.createElement('iframe');
    iframe.id = 'rsvp-hidden-iframe';
    iframe.name = 'rsvp-hidden-iframe';
    iframe.style.display = 'none';
    document.body.appendChild(iframe);
  }

  const tempForm = document.createElement('form');
  tempForm.method = 'POST';
  tempForm.action = `https://formsubmit.co/${encodeURIComponent(RSVP_CONFIG.emailDestino)}`;
  tempForm.target = 'rsvp-hidden-iframe';
  tempForm.style.display = 'none';

  const fields = {
    _subject: `${RSVP_CONFIG.asunto} — ${nombre}`,
    _captcha: 'false',
    _template: 'table',
    Nombre: nombre,
    Asistencia: asistencia,
    Mensaje: mensaje || 'Sin mensaje adicional',
  };

  for (const [key, val] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = val;
    tempForm.appendChild(input);
  }

  document.body.appendChild(tempForm);
  tempForm.submit();
  setTimeout(() => tempForm.remove(), 2000);
}
