/* ═══════════════════════════════════════════════
   AURA — Scroll-Driven Image Sequence & Interactions
   ═══════════════════════════════════════════════ */

(function () {
    'use strict';

    // ── Configuration ──────────────────────────────
    const FRAME_COUNT = 301;
    const FRAME_DIR = 'Vid to image_frames';
    const FRAME_PREFIX = 'Vid to image_F';
    const FRAME_EXT = '.jpg';

    // ── DOM References ─────────────────────────────
    const canvas = document.getElementById('sequenceCanvas');
    const ctx = canvas.getContext('2d');
    const sequenceSection = document.getElementById('sequence');
    const preloader = document.getElementById('preloader');
    const preloaderBar = document.getElementById('preloaderBar');
    const preloaderPercent = document.getElementById('preloaderPercent');
    const scrollProgressFill = document.getElementById('scrollProgressFill');
    const navbar = document.getElementById('navbar');
    const overlays = document.querySelectorAll('.sequence-overlay');
    const featureCards = document.querySelectorAll('.feature-card');

    // ── State ──────────────────────────────────────
    const images = [];
    let currentFrame = 0;
    let loadedCount = 0;
    let isSequenceActive = false;
    let rafId = null;

    // ── Frame Path Helper ──────────────────────────
    function framePath(index) {
        const num = String(index + 1).padStart(4, '0');
        return `${FRAME_DIR}/${FRAME_PREFIX}${num}${FRAME_EXT}`;
    }

    // ── Canvas Resize ──────────────────────────────
    function resizeCanvas() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = window.innerWidth * dpr;
        canvas.height = window.innerHeight * dpr;
        canvas.style.width = window.innerWidth + 'px';
        canvas.style.height = window.innerHeight + 'px';
        ctx.scale(dpr, dpr);
        renderFrame(currentFrame);
    }

    // ── Render Frame on Canvas ─────────────────────
    function renderFrame(index) {
        const img = images[index];
        if (!img || !img.complete || img.naturalWidth === 0) return;

        const cw = canvas.width / (Math.min(window.devicePixelRatio || 1, 2));
        const ch = canvas.height / (Math.min(window.devicePixelRatio || 1, 2));

        // Cover-fit the image
        const imgRatio = img.naturalWidth / img.naturalHeight;
        const canvasRatio = cw / ch;

        let drawW, drawH, drawX, drawY;
        if (imgRatio > canvasRatio) {
            drawH = ch;
            drawW = ch * imgRatio;
            drawX = (cw - drawW) / 2;
            drawY = 0;
        } else {
            drawW = cw;
            drawH = cw / imgRatio;
            drawX = 0;
            drawY = (ch - drawH) / 2;
        }

        ctx.clearRect(0, 0, cw, ch);

        // Dark vignette background
        ctx.fillStyle = '#0a0a0a';
        ctx.fillRect(0, 0, cw, ch);

        ctx.drawImage(img, drawX, drawY, drawW, drawH);
    }

    // ── Preload All Frames ─────────────────────────
    function preloadImages() {
        return new Promise((resolve) => {
            for (let i = 0; i < FRAME_COUNT; i++) {
                const img = new Image();
                img.src = framePath(i);
                img.onload = img.onerror = () => {
                    loadedCount++;
                    const pct = Math.round((loadedCount / FRAME_COUNT) * 100);
                    preloaderBar.style.width = pct + '%';
                    preloaderPercent.textContent = pct + '%';

                    if (loadedCount === FRAME_COUNT) {
                        resolve();
                    }
                };
                images[i] = img;
            }
        });
    }

    // ── Scroll Handler ─────────────────────────────
    function onScroll() {
        const scrollTop = window.scrollY;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;

        // Global scroll progress
        const globalProgress = scrollTop / docHeight;
        scrollProgressFill.style.width = (globalProgress * 100) + '%';

        // Navbar scroll state
        if (scrollTop > 80) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }

        // ── Sequence Section Logic ──
        const seqRect = sequenceSection.getBoundingClientRect();
        const seqTop = sequenceSection.offsetTop;
        const seqHeight = sequenceSection.scrollHeight - window.innerHeight;
        const seqScroll = scrollTop - seqTop;
        const seqProgress = Math.max(0, Math.min(1, seqScroll / seqHeight));

        // Check if we're inside the sequence section
        isSequenceActive = seqRect.top <= 0 && seqRect.bottom >= window.innerHeight;

        if (isSequenceActive || (seqRect.top <= window.innerHeight && seqRect.bottom >= 0)) {
            // Map progress to frame index
            const frameIndex = Math.min(
                FRAME_COUNT - 1,
                Math.max(0, Math.floor(seqProgress * (FRAME_COUNT - 1)))
            );

            if (frameIndex !== currentFrame) {
                currentFrame = frameIndex;
                renderFrame(currentFrame);
            }

            // ── Text Overlay Visibility ──
            overlays.forEach((overlay) => {
                const start = parseFloat(overlay.dataset.start);
                const end = parseFloat(overlay.dataset.end);
                const fadeRange = 0.03;

                let opacity = 0;
                if (seqProgress >= start && seqProgress <= end) {
                    // Fade in at start
                    if (seqProgress < start + fadeRange) {
                        opacity = (seqProgress - start) / fadeRange;
                    }
                    // Fade out at end
                    else if (seqProgress > end - fadeRange) {
                        opacity = (end - seqProgress) / fadeRange;
                    }
                    // Full visibility in middle
                    else {
                        opacity = 1;
                    }
                }

                opacity = Math.max(0, Math.min(1, opacity));

                if (opacity > 0.01) {
                    overlay.classList.add('visible');
                    overlay.style.opacity = opacity;
                } else {
                    overlay.classList.remove('visible');
                    overlay.style.opacity = 0;
                }
            });
        } else {
            // Hide all overlays when outside sequence
            overlays.forEach((overlay) => {
                overlay.classList.remove('visible');
                overlay.style.opacity = 0;
            });
        }

        // ── Feature Cards Reveal ──
        featureCards.forEach((card, i) => {
            const rect = card.getBoundingClientRect();
            if (rect.top < window.innerHeight * 0.85) {
                setTimeout(() => {
                    card.classList.add('visible');
                }, i * 120);
            }
        });
    }

    // ── Throttled Scroll ───────────────────────────
    function throttledScroll() {
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
            onScroll();
            rafId = null;
        });
    }

    // ── Smooth anchor scrolling ────────────────────
    function initSmoothScroll() {
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', (e) => {
                e.preventDefault();
                const target = document.querySelector(anchor.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({ behavior: 'smooth' });
                }
            });
        });

        // Explore button scrolls to sequence
        const exploreBtn = document.getElementById('navExploreBtn');
        if (exploreBtn) {
            exploreBtn.addEventListener('click', () => {
                document.getElementById('sequence').scrollIntoView({ behavior: 'smooth' });
            });
        }
    }

    // ── Init ───────────────────────────────────────
    async function init() {
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);

        // Preload frames
        await preloadImages();

        // Render first frame
        renderFrame(0);

        // Hide preloader
        preloader.classList.add('hidden');

        // Lock scroll during preloader (already done by showing overlay)
        // Start listening to scroll
        window.addEventListener('scroll', throttledScroll, { passive: true });

        // Trigger initial state
        onScroll();

        // Init smooth scroll links
        initSmoothScroll();
    }

    // Start everything
    init();

})();
