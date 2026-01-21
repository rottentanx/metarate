// ==UserScript==
// @name         MetaRate - Streaming Rating Overlay
// @namespace    http://tampermonkey.net/
// @version      3.1
// @description  Display IMDb, RT, and Metacritic ratings on streaming sites
// @author       You
// @match        https://www.netflix.com/*
// @match        https://play.max.com/*
// @match        https://www.max.com/*
// @match        https://www.primevideo.com/*
// @match        https://www.disneyplus.com/*
// @match        https://www.hulu.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      omdbapi.com
// ==/UserScript==

(function() {
    'use strict';

    // Configuration
    const CONFIG = {
        apiKey: GM_getValue('metarate_api_key', null),
        showMetacritic: GM_getValue('metarate_show_metacritic', true),
        hoverDelay: 500,
        maxConcurrentRequests: 3,
        cacheExpiry: 24 * 60 * 60 * 1000 // 24 hours
    };

    // State management
    const state = {
        ratingsCache: new Map(),
        processedElements: new WeakSet(),
        requestQueue: [],
        activeRequests: 0
    };

    // Badge styling
    const badgeStyles = `
        .metarate-badge {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 4px 10px;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 6px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            font-size: 13px;
            font-weight: 700;
            color: white;
            z-index: 9999;
            pointer-events: none;
            animation: fadeIn 0.2s ease-out;
            margin-left: 8px;
        }

        @keyframes fadeIn {
            from { opacity: 0; transform: scale(0.9); }
            to { opacity: 1; transform: scale(1); }
        }

        .metarate-badge-inline {
            display: inline-flex !important;
            vertical-align: middle;
        }

        .metarate-badge-block {
            display: block !important;
            margin-top: 8px;
            margin-left: 0 !important;
        }

        .metarate-rating-item {
            display: flex;
            align-items: center;
            gap: 4px;
        }

        .metarate-separator {
            width: 1px;
            height: 14px;
            background: rgba(255,255,255,0.4);
        }

        .metarate-loading {
            font-size: 11px;
            opacity: 0.8;
        }

        .metarate-error {
            background: linear-gradient(135deg, #ff6b6b 0%, #ee5a6f 100%);
            font-size: 11px;
        }

        .metarate-not-found {
            background: linear-gradient(135deg, #95a5a6 0%, #7f8c8d 100%);
            font-size: 11px;
        }

        /* API Key Setup Modal */
        .metarate-setup-modal {
            position: fixed;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            background: rgba(0, 0, 0, 0.8);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 999999;
            animation: fadeIn 0.2s ease-out;
        }

        .metarate-setup-content {
            background: white;
            border-radius: 12px;
            padding: 32px;
            max-width: 500px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.3);
        }

        .metarate-setup-content h2 {
            margin: 0 0 16px 0;
            color: #333;
            font-size: 24px;
        }

        .metarate-setup-content p {
            color: #666;
            margin-bottom: 16px;
            line-height: 1.5;
        }

        .metarate-setup-content input {
            width: 100%;
            padding: 12px;
            border: 2px solid #ddd;
            border-radius: 8px;
            font-size: 14px;
            margin-bottom: 16px;
            box-sizing: border-box;
        }

        .metarate-setup-content input:focus {
            outline: none;
            border-color: #667eea;
        }

        .metarate-setup-buttons {
            display: flex;
            gap: 12px;
        }

        .metarate-setup-content button {
            flex: 1;
            padding: 12px 24px;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: transform 0.1s;
        }

        .metarate-setup-content button:hover {
            transform: translateY(-1px);
        }

        .metarate-setup-content button:active {
            transform: translateY(0);
        }

        .metarate-btn-primary {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
        }

        .metarate-btn-secondary {
            background: #f0f0f0;
            color: #333;
        }

        .metarate-setup-content a {
            color: #667eea;
            text-decoration: none;
        }

        .metarate-setup-content a:hover {
            text-decoration: underline;
        }
    `;

    // Inject styles
    const styleSheet = document.createElement('style');
    styleSheet.textContent = badgeStyles;
    document.head.appendChild(styleSheet);

    // Show API key setup modal
    function showSetupModal() {
        return new Promise((resolve) => {
            const modal = document.createElement('div');
            modal.className = 'metarate-setup-modal';
            modal.innerHTML = `
                <div class="metarate-setup-content">
                    <h2>🎬 Welcome to MetaRate!</h2>
                    <p>To show movie ratings, MetaRate needs an OMDB API key.</p>
                    <p>Get your <strong>free</strong> API key at: <a href="http://www.omdbapi.com/apikey.aspx" target="_blank">omdbapi.com</a></p>
                    <p style="font-size: 12px; color: #999;">Free tier: 1,000 requests/day</p>
                    <input type="text" id="metarate-api-input" placeholder="Enter your API key here" />
                    <div class="metarate-setup-buttons">
                        <button class="metarate-btn-secondary" id="metarate-cancel">Cancel</button>
                        <button class="metarate-btn-primary" id="metarate-save">Save & Start</button>
                    </div>
                </div>
            `;

            document.body.appendChild(modal);

            const input = modal.querySelector('#metarate-api-input');
            const saveBtn = modal.querySelector('#metarate-save');
            const cancelBtn = modal.querySelector('#metarate-cancel');

            saveBtn.addEventListener('click', () => {
                const apiKey = input.value.trim();
                if (apiKey) {
                    GM_setValue('metarate_api_key', apiKey);
                    CONFIG.apiKey = apiKey;
                    modal.remove();
                    resolve(apiKey);
                } else {
                    input.style.borderColor = '#ff6b6b';
                    setTimeout(() => { input.style.borderColor = '#ddd'; }, 1000);
                }
            });

            cancelBtn.addEventListener('click', () => {
                modal.remove();
                resolve(null);
            });

            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') saveBtn.click();
            });

            setTimeout(() => input.focus(), 100);
        });
    }

    // Load cached ratings
    function loadCache() {
        try {
            const cached = GM_getValue('metarate_cache', '{}');
            const parsed = JSON.parse(cached);
            const now = Date.now();

            Object.entries(parsed).forEach(([title, data]) => {
                if (data && data.timestamp && (now - data.timestamp < CONFIG.cacheExpiry)) {
                    state.ratingsCache.set(title, data.ratings);
                }
            });
            console.log(`MetaRate: Loaded ${state.ratingsCache.size} cached ratings`);
        } catch (e) {
            console.error('MetaRate: Cache load error', e);
        }
    }

    // Save cache
    function saveCache() {
        try {
            const cacheObj = {};
            state.ratingsCache.forEach((ratings, title) => {
                cacheObj[title] = {
                    ratings,
                    timestamp: Date.now()
                };
            });
            GM_setValue('metarate_cache', JSON.stringify(cacheObj));
        } catch (e) {
            console.error('MetaRate: Cache save error', e);
        }
    }

    // Extract title from element
    function extractTitle(element) {
        try {
            // Try various selectors
            const selectors = [
                '.fallback-text',
                '.previewModal--player-titleTreatment-logo',
                '[class*="title"]',
                'h3',
                'h2',
                '.video-title',
                '[data-testid*="title"]'
            ];

            for (const selector of selectors) {
                const el = element.querySelector(selector);
                if (el?.textContent?.trim()) {
                    const cleaned = cleanTitle(el.textContent);
                    if (cleaned.length > 2) return cleaned;
                }
            }

            // Try aria-label
            const ariaLabel = element.getAttribute('aria-label');
            if (ariaLabel) {
                const cleaned = cleanTitle(ariaLabel);
                if (cleaned.length > 2) return cleaned;
            }

            // Try img alt
            const img = element.querySelector('img');
            if (img?.alt) {
                const cleaned = cleanTitle(img.alt);
                if (cleaned.length > 2) return cleaned;
            }

            return null;
        } catch (e) {
            console.warn('MetaRate: Title extraction error', e);
            return null;
        }
    }

    // Clean title
    function cleanTitle(title) {
        if (!title) return '';
        return title
            .replace(/\s*\(\d{4}\)/g, '')
            .replace(/\s*:\s*Season\s*\d+/gi, '')
            .replace(/\s*-\s*Season\s*\d+/gi, '')
            .replace(/\s*S\d+E\d+/gi, '')
            .replace(/\s*S\d+/gi, '')
            .replace(/Limited Series/gi, '')
            .replace(/Official Trailer/gi, '')
            .replace(/Watch Now/gi, '')
            .replace(/\|.*/g, '') // Remove everything after |
            .trim()
            .substring(0, 100); // Limit length
    }

    // Process request queue
    async function processQueue() {
        while (state.requestQueue.length > 0 && state.activeRequests < CONFIG.maxConcurrentRequests) {
            const { fn, resolve } = state.requestQueue.shift();
            state.activeRequests++;

            try {
                const result = await fn();
                resolve(result);
            } catch (e) {
                console.error('MetaRate: Queue processing error', e);
                resolve(null);
            } finally {
                state.activeRequests--;
                setTimeout(() => processQueue(), 100);
            }
        }
    }

    // Queue a request
    function queueRequest(fn) {
        return new Promise((resolve) => {
            state.requestQueue.push({ fn, resolve });
            processQueue();
        });
    }

    // Fetch ratings from OMDB
    async function fetchRatings(title) {
        // Check cache first
        if (state.ratingsCache.has(title)) {
            return state.ratingsCache.get(title);
        }

        return queueRequest(async () => {
            try {
                const url = `https://www.omdbapi.com/?apikey=${CONFIG.apiKey}&t=${encodeURIComponent(title)}`;
                
                return new Promise((resolve) => {
                    GM_xmlhttpRequest({
                        method: 'GET',
                        url: url,
                        timeout: 10000,
                        onload: (response) => {
                            try {
                                const data = JSON.parse(response.responseText);

                                if (data.Response === 'False') {
                                    // Try simplified title
                                    const simpleTitle = title.split(':')[0].split('-')[0].trim();
                                    if (simpleTitle !== title && simpleTitle.length > 2) {
                                        // Don't queue recursively, just return null
                                        console.log(`MetaRate: Not found - "${title}", could try "${simpleTitle}"`);
                                    }

                                    const notFound = { notFound: true };
                                    state.ratingsCache.set(title, notFound);
                                    saveCache();
                                    resolve(notFound);
                                    return;
                                }

                                const ratings = {
                                    imdb: data.imdbRating !== 'N/A' ? data.imdbRating : null,
                                    rt: data.Ratings?.find(r => r.Source === 'Rotten Tomatoes')?.Value || null,
                                    metacritic: data.Ratings?.find(r => r.Source === 'Metacritic')?.Value || null,
                                    year: data.Year || null,
                                    title: data.Title || title
                                };

                                state.ratingsCache.set(title, ratings);
                                saveCache();
                                resolve(ratings);
                            } catch (e) {
                                console.error('MetaRate: Parse error', e);
                                resolve({ error: 'Parse error' });
                            }
                        },
                        onerror: (error) => {
                            console.error('MetaRate: Network error for', title, error);
                            resolve({ error: 'Network error' });
                        },
                        ontimeout: () => {
                            console.error('MetaRate: Timeout for', title);
                            resolve({ error: 'Timeout' });
                        }
                    });
                });
            } catch (error) {
                console.error('MetaRate: Fetch error for', title, error);
                return { error: error.message };
            }
        });
    }

    // Create badge element
    function createBadge(ratings, inline = true) {
        const badge = document.createElement('span');
        badge.className = inline ? 'metarate-badge metarate-badge-inline' : 'metarate-badge metarate-badge-block';

        if (ratings.notFound) {
            badge.classList.add('metarate-not-found');
            badge.innerHTML = '<span>N/A</span>';
            badge.setAttribute('aria-label', 'No rating available');
            return badge;
        }

        if (ratings.error) {
            badge.classList.add('metarate-error');
            badge.innerHTML = '<span>⚠️ Error</span>';
            badge.setAttribute('aria-label', 'Error loading rating');
            return badge;
        }

        const parts = [];
        const ariaLabels = [];

        if (ratings.imdb && ratings.imdb !== 'N/A') {
            parts.push(`
                <span class="metarate-rating-item">
                    <span>⭐</span>
                    <span>${ratings.imdb}</span>
                </span>
            `);
            ariaLabels.push(`IMDb ${ratings.imdb}`);
        }

        if (ratings.rt) {
            parts.push(`
                <span class="metarate-rating-item">
                    <span>🍅</span>
                    <span>${ratings.rt}</span>
                </span>
            `);
            ariaLabels.push(`RT ${ratings.rt}`);
        }

        if (CONFIG.showMetacritic && ratings.metacritic) {
            parts.push(`
                <span class="metarate-rating-item">
                    <span>Ⓜ️</span>
                    <span>${ratings.metacritic}</span>
                </span>
            `);
            ariaLabels.push(`Metacritic ${ratings.metacritic}`);
        }

        if (parts.length === 0) {
            badge.classList.add('metarate-not-found');
            badge.innerHTML = '<span>No ratings</span>';
            badge.setAttribute('aria-label', 'No ratings available');
            return badge;
        }

        badge.innerHTML = parts.join('<span class="metarate-separator"></span>');
        badge.setAttribute('aria-label', `Ratings: ${ariaLabels.join(', ')}`);
        
        return badge;
    }

    // Add rating to element
    async function addRatingToElement(element, inline = true) {
        try {
            // Check if already has badge
            if (element.querySelector('.metarate-badge')) return;

            const title = extractTitle(element);
            if (!title || title.length < 2) {
                console.log('MetaRate: No valid title found');
                return;
            }

            console.log('MetaRate: Processing:', title);

            // Find best place to insert badge
            let targetElement = element.querySelector('.fallback-text, h3, h2, [class*="title"]');
            if (!targetElement) targetElement = element;

            // Add loading badge
            const loadingBadge = createBadge({ imdb: '...' }, inline);
            loadingBadge.classList.add('metarate-loading');

            if (inline && targetElement.parentNode) {
                targetElement.parentNode.insertBefore(loadingBadge, targetElement.nextSibling);
            } else if (targetElement.parentNode) {
                targetElement.parentNode.appendChild(loadingBadge);
            }

            // Fetch ratings
            const ratings = await fetchRatings(title);
            
            // Remove loading badge
            if (loadingBadge.parentNode) {
                loadingBadge.remove();
            }

            // Add actual rating badge
            if (ratings) {
                const badge = createBadge(ratings, inline);
                if (targetElement.parentNode) {
                    if (inline) {
                        targetElement.parentNode.insertBefore(badge, targetElement.nextSibling);
                    } else {
                        targetElement.parentNode.appendChild(badge);
                    }
                }
            }
        } catch (e) {
            console.error('MetaRate: Element processing error', e);
        }
    }

    // Netflix modal observer
    function handleNetflixModal() {
        const observer = new MutationObserver(() => {
            try {
                // Check for preview modal
                const modal = document.querySelector('.previewModal--container, .jawBoneContainer');
                if (modal && !state.processedElements.has(modal)) {
                    state.processedElements.add(modal);
                    
                    setTimeout(() => {
                        const titleElement = modal.querySelector('.previewModal--player-titleTreatment, .jawBoneTitle, .title-logo');
                        if (titleElement) {
                            addRatingToElement(titleElement, false);
                        }
                    }, 500);
                }
            } catch (e) {
                console.warn('MetaRate: Modal observer error', e);
            }
        });

        observer.observe(document.body, { childList: true, subtree: true });
    }

    // Observe title cards with hover
    function observeTitleCards() {
        const hoverTimeouts = new WeakMap();

        document.addEventListener('mouseover', (e) => {
            try {
                const card = e.target.closest(
                    '[class*="title-card"], ' +
                    '[class*="slider-item"], ' +
                    '[class*="TitleCard"], ' +
                    '.video-item, ' +
                    '[data-testid*="card"], ' +
                    '[class*="Card"]'
                );

                if (card && !state.processedElements.has(card)) {
                    // Clear any existing timeout
                    const existingTimeout = hoverTimeouts.get(card);
                    if (existingTimeout) {
                        clearTimeout(existingTimeout);
                    }

                    // Set new timeout
                    const timeout = setTimeout(() => {
                        state.processedElements.add(card);
                        addRatingToElement(card, true);
                    }, CONFIG.hoverDelay);

                    hoverTimeouts.set(card, timeout);
                }
            } catch (e) {
                console.warn('MetaRate: Hover handler error', e);
            }
        }, true); // Use capture phase
    }

    // Main initialization
    async function init() {
        console.log('MetaRate: Initializing v3.1...');

        // Load cache
        loadCache();

        // Check for API key
        if (!CONFIG.apiKey) {
            const apiKey = await showSetupModal();
            if (!apiKey) {
                console.log('MetaRate: Setup cancelled by user');
                return;
            }
        }

        console.log('MetaRate: Active on', window.location.hostname);

        // Platform-specific handlers
        if (window.location.hostname.includes('netflix.com')) {
            handleNetflixModal();
        }

        // Start observing
        observeTitleCards();

        // Save cache periodically
        setInterval(saveCache, 60000);
        
        console.log('MetaRate: Ready!');
    }

    // Start when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(init, 1000);
        });
    } else {
        setTimeout(init, 1500);
    }
})();
