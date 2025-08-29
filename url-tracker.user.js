// ==UserScript==
// @name         URL Tracker
// @namespace    http://tampermonkey.net/
// @version      2.1.1
// @description  Track all visited URLs with Chrome-style HTML history viewer - Firefox compatibility fix
// @author       You
// @match        *://*/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_notification
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // ============================================
    // CONFIGURATION & CONSTANTS
    // ============================================
    
    const CONFIG = {
        STORAGE_KEY: 'urlTracker',
        VERSION: '2.1.1',
        MAX_STORAGE_SIZE: 4 * 1024 * 1024, // 4MB limit (localStorage is ~5MB)
        THROTTLE_DELAY: 1000, // Minimum 1 second between URL captures
        DEV_CONSOLE_LOGGING: false, // Set to true to enable dev console logging (default: off)
        
        // Sensitive parameters to filter out
        SENSITIVE_PARAMS: [
            'password', 'pwd', 'pass', 'passwd',
            'token', 'auth', 'key', 'secret', 'api_key',
            'session', 'sid', 'csrf', 'csrf_token',
            'email', 'user', 'username', 'login',
            'credit_card', 'cc', 'cvv', 'ssn'
        ]
    };

    // ============================================
    // UTILITY FUNCTIONS
    // ============================================

    /**
     * Development console logging utility
     * Only logs to console when DEV_CONSOLE_LOGGING is enabled
     */
    function devLog(...args) {
        if (CONFIG.DEV_CONSOLE_LOGGING) {
            console.log(...args);
        }
    }

    /**
     * Extract TLD from domain
     */
    function extractTLD(domain) {
        const parts = domain.split('.');
        return parts[parts.length - 1];
    }

    /**
     * Extract base domain (e.g., google.com from www.google.com)
     */
    function extractBaseDomain(hostname) {
        const parts = hostname.split('.');
        if (parts.length >= 2) {
            return parts.slice(-2).join('.');
        }
        return hostname;
    }

    /**
     * Clean sensitive parameters from URL
     */
    function cleanSensitiveParams(url) {
        try {
            const urlObj = new URL(url);
            CONFIG.SENSITIVE_PARAMS.forEach(param => {
                if (urlObj.searchParams.has(param)) {
                    urlObj.searchParams.set(param, '[FILTERED]');
                }
            });
            return urlObj.toString();
        } catch (e) {
            return url;
        }
    }

    /**
     * Get current timestamp
     */
    function getCurrentTimestamp() {
        return new Date().toISOString();
    }

    /**
     * Safe JSON parse with fallback
     */
    function safeJSONParse(str, fallback = {}) {
        try {
            if (!str || str.trim() === '') {
                console.warn('[URL Tracker] Empty string provided to JSON parse, using fallback');
                return fallback;
            }
            
            const parsed = JSON.parse(str);
            
            // Handle null, undefined, or non-object results
            if (parsed === null || parsed === undefined || typeof parsed !== 'object') {
                console.warn('[URL Tracker] Parsed result is not a valid object, using fallback');
                return fallback;
            }
            
            return parsed;
        } catch (e) {
            console.warn('[URL Tracker] JSON parse error:', e);
            return fallback;
        }
    }

    /**
     * Calculate storage size
     */
    function calculateStorageSize(data) {
        return new Blob([JSON.stringify(data)]).size;
    }

    /**
     * Format bytes to human readable
     */
    function formatBytes(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    // ============================================
    // DATA MANAGEMENT
    // ============================================

    class URLStorage {
        constructor() {
            this.storageKey = CONFIG.STORAGE_KEY;
            this.lastUrl = null;
            this.lastCapture = 0;
        }

        /**
         * Load data from storage
         */
        loadData() {
            try {
                devLog(`[URL Tracker] Loading data from key: ${this.storageKey}`);
                const stored = GM_getValue(this.storageKey, '{}');
                devLog(`[URL Tracker] Raw stored data: ${stored.substring(0, 200)}...`);
                
                const fallbackData = { data: {}, meta: { created: getCurrentTimestamp(), version: CONFIG.VERSION } };
                let parsed = safeJSONParse(stored, fallbackData);
                
                // Ensure data structure is properly initialized
                if (!parsed || typeof parsed !== 'object') {
                    console.warn('[URL Tracker] Invalid data structure, using fallback');
                    parsed = fallbackData;
                }
                if (!parsed.data || typeof parsed.data !== 'object') {
                    console.warn('[URL Tracker] Missing data property, initializing');
                    parsed.data = {};
                }
                if (!parsed.meta || typeof parsed.meta !== 'object') {
                    console.warn('[URL Tracker] Missing meta property, initializing');
                    parsed.meta = { created: getCurrentTimestamp(), version: CONFIG.VERSION };
                }
                
                devLog(`[URL Tracker] Parsed data structure:`, Object.keys(parsed));
                devLog(`[URL Tracker] Data object keys:`, Object.keys(parsed.data || {}));
                
                return parsed;
            } catch (error) {
                console.error('[URL Tracker] Load data failed:', error);
                return { data: {}, meta: { created: getCurrentTimestamp(), version: CONFIG.VERSION } };
            }
        }

        /**
         * Save data to storage
         */
        saveData(data) {
            try {
                devLog('[URL Tracker] Attempting to save data...');
                devLog('[URL Tracker] Data to save:', {
                    dataKeys: Object.keys(data.data || {}),
                    metaKeys: Object.keys(data.meta || {}),
                    dataSize: JSON.stringify(data).length
                });
                
                const dataSize = calculateStorageSize(data);
                if (dataSize > CONFIG.MAX_STORAGE_SIZE) {
                    console.warn('[URL Tracker] Storage size limit exceeded, cleaning old data');
                    this.cleanOldData(data);
                }
                
                const jsonData = JSON.stringify(data);
                devLog(`[URL Tracker] JSON data length: ${jsonData.length}`);
                
                GM_setValue(this.storageKey, jsonData);
                devLog('[URL Tracker] GM_setValue completed');
                
                // Verify save worked
                const verification = GM_getValue(this.storageKey, '{}');
                devLog(`[URL Tracker] Verification read length: ${verification.length}`);
                
                if (verification === jsonData) {
                    devLog('[URL Tracker] Data saved and verified successfully');
                    return true;
                } else {
                    console.error('[URL Tracker] Save verification failed - data mismatch');
                    return false;
                }
            } catch (error) {
                console.error('[URL Tracker] Save failed:', error);
                console.error('[URL Tracker] Error stack:', error.stack);
                return false;
            }
        }

        /**
         * Add URL to storage
         */
        addURL(url, title = '') {
            // Throttling check
            const now = Date.now();
            if (url === this.lastUrl && (now - this.lastCapture) < CONFIG.THROTTLE_DELAY) {
                devLog(`[URL Tracker] Throttled: ${url} (${now - this.lastCapture}ms ago)`);
                return false;
            }

            try {
                devLog(`[URL Tracker] Processing URL: ${url}`);
                
                const cleanUrl = cleanSensitiveParams(url);
                devLog(`[URL Tracker] Cleaned URL: ${cleanUrl}`);
                
                const urlObj = new URL(cleanUrl);
                const data = this.loadData();

                // Verify data structure is properly initialized
                if (!data || !data.data) {
                    console.error('[URL Tracker] Data structure is invalid:', data);
                    throw new Error('Data structure not properly initialized');
                }

                // Extract URL components
                const tld = extractTLD(urlObj.hostname);
                const baseDomain = extractBaseDomain(urlObj.hostname);
                const fullPath = urlObj.pathname + urlObj.search;

                devLog(`[URL Tracker] URL components - TLD: ${tld}, Domain: ${baseDomain}, Path: ${fullPath}`);

                // Validate extracted components
                if (!tld || !baseDomain) {
                    console.error('[URL Tracker] Invalid URL components:', { tld, baseDomain, hostname: urlObj.hostname });
                    throw new Error('Failed to extract valid URL components');
                }

                // Build hierarchy: TLD -> baseDomain -> hostname -> path
                if (!data.data[tld]) {
                    data.data[tld] = {};
                    devLog(`[URL Tracker] Created new TLD: ${tld}`);
                }
                if (!data.data[tld][baseDomain]) {
                    data.data[tld][baseDomain] = {};
                    devLog(`[URL Tracker] Created new domain: ${baseDomain}`);
                }
                if (!data.data[tld][baseDomain][urlObj.hostname]) {
                    data.data[tld][baseDomain][urlObj.hostname] = {};
                    devLog(`[URL Tracker] Created new hostname: ${urlObj.hostname}`);
                }
                if (!data.data[tld][baseDomain][urlObj.hostname][fullPath]) {
                    data.data[tld][baseDomain][urlObj.hostname][fullPath] = { visits: [] };
                    devLog(`[URL Tracker] Created new path: ${fullPath}`);
                }

                // Add visit
                const visit = {
                    timestamp: getCurrentTimestamp(),
                    title: title || document.title || 'No Title'
                };

                data.data[tld][baseDomain][urlObj.hostname][fullPath].visits.push(visit);
                devLog(`[URL Tracker] Added visit: ${visit.timestamp}`);

                // Update metadata
                data.meta.lastUpdated = getCurrentTimestamp();
                data.meta.version = CONFIG.VERSION;

                const saveResult = this.saveData(data);
                if (saveResult) {
                    this.lastUrl = url;
                    this.lastCapture = now;
                    devLog(`[URL Tracker] URL tracked successfully: ${baseDomain}${fullPath}`);
                    return true;
                } else {
                    console.error('[URL Tracker] Failed to save data');
                    return false;
                }
            } catch (error) {
                console.error('[URL Tracker] URL capture failed:', error);
                console.error('[URL Tracker] Error details:', error.stack);
                return false;
            }
        }

        /**
         * Get statistics
         */
        getStats() {
            const data = this.loadData();
            let urlCount = 0;
            let visitCount = 0;

            function countInObject(obj) {
                for (const key in obj) {
                    if (obj[key].visits) {
                        urlCount++;
                        visitCount += obj[key].visits.length;
                    } else if (typeof obj[key] === 'object') {
                        countInObject(obj[key]);
                    }
                }
            }

            countInObject(data.data);
            
            return {
                urlCount,
                visitCount,
                dataSize: calculateStorageSize(data),
                lastUpdated: data.meta?.lastUpdated || 'Never'
            };
        }

        /**
         * Clean old data to free space
         */
        cleanOldData(data) {
            const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
            
            function cleanVisits(obj) {
                for (const key in obj) {
                    if (obj[key].visits) {
                        obj[key].visits = obj[key].visits.filter(visit => visit.timestamp > oneWeekAgo);
                        if (obj[key].visits.length === 0) {
                            delete obj[key];
                        }
                    } else if (typeof obj[key] === 'object') {
                        cleanVisits(obj[key]);
                        if (Object.keys(obj[key]).length === 0) {
                            delete obj[key];
                        }
                    }
                }
            }

            cleanVisits(data.data);
            devLog('[URL Tracker] Cleaned old data (older than 1 week)');
        }

        /**
         * Export all data
         */
        exportData() {
            return this.loadData();
        }

        /**
         * Import data
         */
        importData(importedData) {
            try {
                this.saveData(importedData);
                return true;
            } catch (error) {
                console.error('[URL Tracker] Import failed:', error);
                return false;
            }
        }

        /**
         * Clear all data
         */
        clearData() {
            GM_deleteValue(this.storageKey);
            devLog('[URL Tracker] All data cleared');
        }
    }

    // ============================================
    // REPORT GENERATION
    // ============================================

    class ReportGenerator {
        constructor(storage) {
            this.storage = storage;
        }

        /**
         * Generate formatted report
         */
        generateReport(format = 'detailed') {
            const data = this.storage.loadData();
            const stats = this.storage.getStats();

            let report = `📊 URL Tracker Report\n`;
            report += `Generated: ${getCurrentTimestamp()}\n`;
            report += `Total URLs: ${stats.urlCount} | Total Visits: ${stats.visitCount}\n`;
            report += `Data Size: ${formatBytes(stats.dataSize)}\n\n`;

            if (format === 'detailed') {
                report += this.generateDetailedReport(data.data);
            } else if (format === 'compact') {
                report += this.generateCompactReport(data.data);
            } else if (format === 'stats') {
                report += this.generateStatsReport(data.data);
            }

            return report;
        }

        /**
         * Generate detailed hierarchical report
         */
        generateDetailedReport(data) {
            let report = '';

            for (const tld in data) {
                const tldStats = this.getTLDStats(data[tld]);
                report += `📊 .${tld} (${tldStats.urls} URLs, ${tldStats.visits} visits)\n`;

                for (const baseDomain in data[tld]) {
                    const domainStats = this.getDomainStats(data[tld][baseDomain]);
                    report += `├── ${baseDomain} (${domainStats.urls} URLs, ${domainStats.visits} visits)\n`;

                    for (const hostname in data[tld][baseDomain]) {
                        for (const path in data[tld][baseDomain][hostname]) {
                            const pathData = data[tld][baseDomain][hostname][path];
                            const visitCount = pathData.visits.length;
                            const lastVisit = pathData.visits[pathData.visits.length - 1];

                            report += `│   ├── ${hostname}${path}\n`;
                            report += `│   │   └── 🕐 ${lastVisit.timestamp} (${visitCount} ${visitCount === 1 ? 'visit' : 'visits'})\n`;

                            if (visitCount > 1) {
                                pathData.visits.slice(0, -1).forEach(visit => {
                                    report += `│   │       └── 🕐 ${visit.timestamp}\n`;
                                });
                            }
                        }
                    }
                }
                report += '\n';
            }

            return report;
        }

        /**
         * Generate compact report
         */
        generateCompactReport(data) {
            let report = '';
            const allUrls = [];

            function collectUrls(obj, currentPath = '') {
                for (const key in obj) {
                    if (obj[key].visits) {
                        const visits = obj[key].visits.length;
                        const lastVisit = obj[key].visits[obj[key].visits.length - 1].timestamp;
                        allUrls.push({
                            url: currentPath + key,
                            visits,
                            lastVisit
                        });
                    } else if (typeof obj[key] === 'object') {
                        collectUrls(obj[key], currentPath + key + (key.includes('.') ? '' : '/'));
                    }
                }
            }

            collectUrls(data);
            allUrls.sort((a, b) => new Date(b.lastVisit) - new Date(a.lastVisit));

            allUrls.forEach(item => {
                report += `${item.url} (${item.visits} visits) - ${item.lastVisit}\n`;
            });

            return report;
        }

        /**
         * Generate statistics report
         */
        generateStatsReport(data) {
            let report = '';
            const tldStats = {};

            for (const tld in data) {
                const stats = this.getTLDStats(data[tld]);
                tldStats[tld] = stats;
            }

            const sortedTlds = Object.entries(tldStats).sort((a, b) => b[1].visits - a[1].visits);

            report += '📈 Top Level Domains by Visits:\n';
            sortedTlds.forEach(([tld, stats]) => {
                report += `  .${tld}: ${stats.visits} visits (${stats.urls} URLs)\n`;
            });

            return report;
        }

        /**
         * Generate Chrome-style HTML history report
         */
        generateHTMLReport() {
            const data = this.storage.loadData();
            const stats = this.storage.getStats();
            const allEntries = this.getAllEntries(data.data);
            
            const currentDate = new Date().toLocaleDateString();
            const currentDateTime = new Date().toLocaleString();
            const formatBytes = (bytes) => {
                if (bytes === 0) return '0 Bytes';
                const k = 1024;
                const sizes = ['Bytes', 'KB', 'MB', 'GB'];
                const i = Math.floor(Math.log(bytes) / Math.log(k));
                return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
            };
            
            let html = '<!DOCTYPE html>\n<html lang="en">\n<head>\n';
            html += '    <meta charset="UTF-8">\n';
            html += '    <meta name="viewport" content="width=device-width, initial-scale=1.0">\n';
            html += '    <title>URL Tracker History - ' + currentDate + '</title>\n';
            html += '    <style>\n';
            html += '        * { margin: 0; padding: 0; box-sizing: border-box; }\n';
            html += '        body { font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif; background: #f8f9fa; color: #202124; line-height: 1.6; }\n';
            html += '        .header { background: #fff; border-bottom: 1px solid #dadce0; padding: 16px 24px; position: sticky; top: 0; z-index: 100; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }\n';
            html += '        .header h1 { font-size: 24px; font-weight: 400; color: #1a73e8; margin-bottom: 8px; }\n';
            html += '        .stats { display: flex; gap: 24px; font-size: 14px; color: #5f6368; }\n';
            html += '        .search-container { margin: 16px 24px; position: relative; }\n';
            html += '        .search-box { width: 100%; max-width: 500px; padding: 12px 40px 12px 16px; border: 1px solid #dadce0; border-radius: 24px; font-size: 16px; background: #fff; outline: none; transition: all 0.2s; }\n';
            html += '        .search-box:focus { border-color: #1a73e8; box-shadow: 0 1px 6px rgba(26,115,232,0.3); }\n';
            html += '        .search-icon { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); color: #5f6368; font-size: 18px; }\n';
            html += '        .controls { margin: 16px 24px; display: flex; gap: 12px; align-items: center; }\n';
            html += '        .btn { padding: 8px 16px; background: #1a73e8; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 14px; transition: background 0.2s; }\n';
            html += '        .btn:hover { background: #1557b0; }\n';
            html += '        .btn-secondary { background: #fff; color: #1a73e8; border: 1px solid #dadce0; }\n';
            html += '        .btn-secondary:hover { background: #f8f9fa; }\n';
            html += '        .content { padding: 0 24px 24px; }\n';
            html += '        .tld-section { background: #fff; border-radius: 8px; margin-bottom: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); overflow: hidden; }\n';
            html += '        .tld-header { background: #f8f9fa; padding: 16px 24px; border-bottom: 1px solid #dadce0; cursor: pointer; display: flex; align-items: center; justify-content: space-between; transition: background 0.2s; }\n';
            html += '        .tld-header:hover { background: #f1f3f4; }\n';
            html += '        .tld-title { font-size: 18px; font-weight: 500; color: #202124; }\n';
            html += '        .tld-stats { font-size: 14px; color: #5f6368; }\n';
            html += '        .expand-icon { font-size: 18px; color: #5f6368; transition: transform 0.2s; }\n';
            html += '        .tld-section.collapsed .expand-icon { transform: rotate(-90deg); }\n';
            html += '        .tld-content { display: block; }\n';
            html += '        .tld-section.collapsed .tld-content { display: none; }\n';
            html += '        .history-table { width: 100%; border-collapse: collapse; }\n';
            html += '        .history-table th { background: #f8f9fa; padding: 12px; text-align: left; font-weight: 500; color: #5f6368; border-bottom: 1px solid #dadce0; font-size: 14px; }\n';
            html += '        .history-table td { padding: 12px; border-bottom: 1px solid #f1f3f4; font-size: 14px; }\n';
            html += '        .history-table tr:hover { background: #f8f9fa; }\n';
            html += '        .site-info { display: flex; align-items: center; gap: 12px; }\n';
            html += '        .favicon { width: 16px; height: 16px; border-radius: 2px; flex-shrink: 0; }\n';
            html += '        .site-title { color: #1a73e8; text-decoration: none; font-weight: 500; display: block; margin-bottom: 2px; }\n';
            html += '        .site-title:hover { text-decoration: underline; }\n';
            html += '        .site-url { color: #5f6368; font-size: 12px; word-break: break-all; }\n';
            html += '        .timestamp { color: #5f6368; white-space: nowrap; }\n';
            html += '        .visit-count { background: #e8f0fe; color: #1a73e8; padding: 2px 8px; border-radius: 12px; font-size: 12px; font-weight: 500; }\n';
            html += '        .no-results { text-align: center; padding: 40px; color: #5f6368; font-size: 16px; }\n';
            html += '        .hidden { display: none !important; }\n';
            html += '        @media (max-width: 768px) {\n';
            html += '            .header, .search-container, .controls, .content { padding-left: 16px; padding-right: 16px; }\n';
            html += '            .stats { flex-wrap: wrap; gap: 12px; }\n';
            html += '            .history-table { font-size: 12px; }\n';
            html += '            .history-table th, .history-table td { padding: 8px; }\n';
            html += '        }\n';
            html += '    </style>\n</head>\n<body>\n';
            
            html += '    <div class="header">\n';
            html += '        <h1>🔍 Browsing History</h1>\n';
            html += '        <div class="stats">\n';
            html += '            <span><strong>' + stats.urlCount + '</strong> unique URLs</span>\n';
            html += '            <span><strong>' + stats.visitCount + '</strong> total visits</span>\n';
            html += '            <span><strong>' + formatBytes(stats.dataSize) + '</strong> data size</span>\n';
            html += '            <span>Generated: <strong>' + currentDateTime + '</strong></span>\n';
            html += '        </div>\n';
            html += '    </div>\n';
            
            html += '    <div class="search-container">\n';
            html += '        <input type="text" class="search-box" placeholder="Search your history..." id="searchInput">\n';
            html += '        <div class="search-icon">🔍</div>\n';
            html += '    </div>\n';
            
            html += '    <div class="controls">\n';
            html += '        <button class="btn" onclick="expandAll()">Expand All</button>\n';
            html += '        <button class="btn btn-secondary" onclick="collapseAll()">Collapse All</button>\n';
            html += '        <button class="btn btn-secondary" onclick="exportData()">Export Data</button>\n';
            html += '        <span style="margin-left: auto; color: #5f6368; font-size: 14px;">\n';
            html += '            Click on domain headers to expand/collapse\n';
            html += '        </span>\n';
            html += '    </div>\n';
            
            html += '    <div class="content" id="content">\n';
            html += this.generateHTMLSections(data.data, allEntries);
            html += '    </div>\n';
            
            html += '    <div class="no-results hidden" id="noResults">\n';
            html += '        <div>No results found</div>\n';
            html += '        <div style="font-size: 14px; margin-top: 8px;">Try a different search term</div>\n';
            html += '    </div>\n';
            
            html += this.generateHTMLScript(allEntries);
            html += '</body>\n</html>';
            
            return html;
        }

        /**
         * Generate the JavaScript for the HTML report
         */
        generateHTMLScript(allEntries) {
            let script = '\n    <script>\n';
            script += '        const searchInput = document.getElementById("searchInput");\n';
            script += '        const content = document.getElementById("content");\n';
            script += '        const noResults = document.getElementById("noResults");\n';
            script += '        let allData = ' + JSON.stringify(allEntries) + ';\n';
            script += '\n';
            script += '        searchInput.addEventListener("input", function() {\n';
            script += '            const query = this.value.toLowerCase().trim();\n';
            script += '            if (!query) {\n';
            script += '                showAllSections();\n';
            script += '                return;\n';
            script += '            }\n';
            script += '            const filteredData = allData.filter(entry => \n';
            script += '                entry.url.toLowerCase().includes(query) ||\n';
            script += '                entry.title.toLowerCase().includes(query) ||\n';
            script += '                entry.domain.toLowerCase().includes(query)\n';
            script += '            );\n';
            script += '            if (filteredData.length === 0) {\n';
            script += '                content.classList.add("hidden");\n';
            script += '                noResults.classList.remove("hidden");\n';
            script += '            } else {\n';
            script += '                content.classList.remove("hidden");\n';
            script += '                noResults.classList.add("hidden");\n';
            script += '                renderFilteredResults(filteredData);\n';
            script += '            }\n';
            script += '        });\n';
            script += '\n';
            script += '        function showAllSections() {\n';
            script += '            content.classList.remove("hidden");\n';
            script += '            noResults.classList.add("hidden");\n';
            script += '            document.querySelectorAll(".tld-section").forEach(section => {\n';
            script += '                section.style.display = "block";\n';
            script += '            });\n';
            script += '            document.querySelectorAll(".history-table tbody tr").forEach(row => {\n';
            script += '                row.style.display = "";\n';
            script += '            });\n';
            script += '        }\n';
            script += '\n';
            script += '        function renderFilteredResults(filteredData) {\n';
            script += '            const groupedData = {};\n';
            script += '            filteredData.forEach(entry => {\n';
            script += '                const tld = entry.tld;\n';
            script += '                if (!groupedData[tld]) groupedData[tld] = [];\n';
            script += '                groupedData[tld].push(entry);\n';
            script += '            });\n';
            script += '            document.querySelectorAll(".tld-section").forEach(section => {\n';
            script += '                section.style.display = "none";\n';
            script += '            });\n';
            script += '            Object.keys(groupedData).forEach(tld => {\n';
            script += '                const section = document.querySelector("[data-tld=\\"" + tld + "\\"]");\n';
            script += '                if (section) {\n';
            script += '                    section.style.display = "block";\n';
            script += '                    section.classList.remove("collapsed");\n';
            script += '                    const tbody = section.querySelector("tbody");\n';
            script += '                    const rows = tbody.querySelectorAll("tr");\n';
            script += '                    rows.forEach(row => {\n';
            script += '                        const url = row.querySelector(".site-url").textContent;\n';
            script += '                        const title = row.querySelector(".site-title").textContent;\n';
            script += '                        const shouldShow = groupedData[tld].some(entry => \n';
            script += '                            entry.url === url || entry.title === title\n';
            script += '                        );\n';
            script += '                        row.style.display = shouldShow ? "" : "none";\n';
            script += '                    });\n';
            script += '                }\n';
            script += '            });\n';
            script += '        }\n';
            script += '\n';
            script += '        function toggleSection(tld) {\n';
            script += '            const section = document.querySelector("[data-tld=\\"" + tld + "\\"]");\n';
            script += '            section.classList.toggle("collapsed");\n';
            script += '        }\n';
            script += '\n';
            script += '        function expandAll() {\n';
            script += '            document.querySelectorAll(".tld-section").forEach(section => {\n';
            script += '                section.classList.remove("collapsed");\n';
            script += '            });\n';
            script += '        }\n';
            script += '\n';
            script += '        function collapseAll() {\n';
            script += '            document.querySelectorAll(".tld-section").forEach(section => {\n';
            script += '                section.classList.add("collapsed");\n';
            script += '            });\n';
            script += '        }\n';
            script += '\n';
            script += '        function exportData() {\n';
            script += '            const dataStr = JSON.stringify(allData, null, 2);\n';
            script += '            const dataBlob = new Blob([dataStr], {type: "application/json"});\n';
            script += '            const url = URL.createObjectURL(dataBlob);\n';
            script += '            const link = document.createElement("a");\n';
            script += '            link.href = url;\n';
            script += '            link.download = "url-tracker-data-" + new Date().toISOString().split("T")[0] + ".json";\n';
            script += '            link.click();\n';
            script += '            URL.revokeObjectURL(url);\n';
            script += '        }\n';
            script += '\n';
            script += '        document.addEventListener("DOMContentLoaded", function() {\n';
            script += '            document.querySelectorAll(".tld-header").forEach(header => {\n';
            script += '                header.addEventListener("click", function() {\n';
            script += '                    const tld = this.parentElement.getAttribute("data-tld");\n';
            script += '                    toggleSection(tld);\n';
            script += '                });\n';
            script += '            });\n';
            script += '        });\n';
            script += '    </script>\n';
            
            return script;
        }

        /**
         * Get all entries in a flat array for searching
         */
        getAllEntries(data) {
            const entries = [];
            
            function collectEntries(obj, tld = '', domain = '', hostname = '') {
                for (const key in obj) {
                    if (obj[key].visits) {
                        // This is a URL entry
                        obj[key].visits.forEach(visit => {
                            entries.push({
                                tld: tld,
                                domain: domain,
                                hostname: hostname,
                                path: key,
                                url: hostname + key,
                                title: visit.title,
                                timestamp: visit.timestamp,
                                visitCount: obj[key].visits.length
                            });
                        });
                    } else if (typeof obj[key] === 'object') {
                        // Navigate deeper
                        if (!tld) {
                            collectEntries(obj[key], key, domain, hostname);
                        } else if (!domain) {
                            collectEntries(obj[key], tld, key, hostname);
                        } else if (!hostname) {
                            collectEntries(obj[key], tld, domain, key);
                        } else {
                            collectEntries(obj[key], tld, domain, hostname);
                        }
                    }
                }
            }
            
            collectEntries(data);
            
            // Sort by timestamp (newest first)
            entries.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            
            return entries;
        }

        /**
         * Generate HTML sections for TLDs
         */
        generateHTMLSections(data, allEntries) {
            let html = '';
            
            // Group entries by TLD
            const tldGroups = {};
            allEntries.forEach(entry => {
                if (!tldGroups[entry.tld]) {
                    tldGroups[entry.tld] = [];
                }
                tldGroups[entry.tld].push(entry);
            });
            
            // Sort TLDs by visit count
            const sortedTlds = Object.entries(tldGroups).sort((a, b) => b[1].length - a[1].length);
            
            sortedTlds.forEach(([tld, entries]) => {
                const uniqueUrls = [...new Set(entries.map(e => e.url))].length;
                const totalVisits = entries.length;
                
                html += '        <div class="tld-section" data-tld="' + tld + '">\n';
                html += '            <div class="tld-header">\n';
                html += '                <div>\n';
                html += '                    <div class="tld-title">.' + tld + '</div>\n';
                html += '                    <div class="tld-stats">' + uniqueUrls + ' URLs, ' + totalVisits + ' visits</div>\n';
                html += '                </div>\n';
                html += '                <div class="expand-icon">▼</div>\n';
                html += '            </div>\n';
                html += '            <div class="tld-content">\n';
                html += '                <table class="history-table">\n';
                html += '                    <thead>\n';
                html += '                        <tr>\n';
                html += '                            <th style="width: 50%">Site</th>\n';
                html += '                            <th style="width: 25%">Visit Time</th>\n';
                html += '                            <th style="width: 15%">Visits</th>\n';
                html += '                            <th style="width: 10%">Actions</th>\n';
                html += '                        </tr>\n';
                html += '                    </thead>\n';
                html += '                    <tbody>\n';
                
                // Group by URL to show visit counts
                const urlGroups = {};
                entries.forEach(entry => {
                    if (!urlGroups[entry.url]) {
                        urlGroups[entry.url] = [];
                    }
                    urlGroups[entry.url].push(entry);
                });
                
                // Sort by most recent visit
                const sortedUrls = Object.entries(urlGroups).sort((a, b) =>
                    new Date(b[1][0].timestamp) - new Date(a[1][0].timestamp)
                );
                
                sortedUrls.forEach(([url, urlEntries]) => {
                    const mostRecent = urlEntries[0];
                    const visitCount = urlEntries.length;
                    const fullUrl = url.startsWith('http') ? url : 'https://' + url;
                    const domain = mostRecent.hostname;
                    const faviconUrl = 'https://www.google.com/s2/favicons?domain=' + domain + '&sz=16';
                    const fallbackIcon = 'data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22><circle cx=%2212%22 cy=%2212%22 r=%2210%22 fill=%22%23ddd%22/></svg>';
                    
                    html += '                        <tr>\n';
                    html += '                            <td>\n';
                    html += '                                <div class="site-info">\n';
                    html += '                                    <img class="favicon" src="' + faviconUrl + '" alt="" onerror="this.src=\'' + fallbackIcon + '\'">\n';
                    html += '                                    <div>\n';
                    html += '                                        <a href="' + fullUrl + '" class="site-title" target="_blank">' + this.escapeHtml(mostRecent.title) + '</a>\n';
                    html += '                                        <div class="site-url">' + this.escapeHtml(url) + '</div>\n';
                    html += '                                    </div>\n';
                    html += '                                </div>\n';
                    html += '                            </td>\n';
                    html += '                            <td class="timestamp">' + new Date(mostRecent.timestamp).toLocaleString() + '</td>\n';
                    html += '                            <td><span class="visit-count">' + visitCount + '</span></td>\n';
                    html += '                            <td>\n';
                    html += '                                <a href="' + fullUrl + '" target="_blank" style="color: #1a73e8; text-decoration: none;">🔗</a>\n';
                    html += '                            </td>\n';
                    html += '                        </tr>\n';
                });
                
                html += '                    </tbody>\n';
                html += '                </table>\n';
                html += '            </div>\n';
                html += '        </div>\n';
            });
            
            return html;
        }

        /**
         * Escape HTML characters for safe output
         */
        escapeHtml(text) {
            if (!text) return '';
            const div = document.createElement('div');
            div.textContent = text;
            return div.innerHTML;
        }

        /**
         * Get TLD statistics
         */
        getTLDStats(tldData) {
            let urls = 0;
            let visits = 0;

            function count(obj) {
                for (const key in obj) {
                    if (obj[key].visits) {
                        urls++;
                        visits += obj[key].visits.length;
                    } else if (typeof obj[key] === 'object') {
                        count(obj[key]);
                    }
                }
            }

            count(tldData);
            return { urls, visits };
        }

        /**
         * Get domain statistics
         */
        getDomainStats(domainData) {
            let urls = 0;
            let visits = 0;

            function count(obj) {
                for (const key in obj) {
                    if (obj[key].visits) {
                        urls++;
                        visits += obj[key].visits.length;
                    } else if (typeof obj[key] === 'object') {
                        count(obj[key]);
                    }
                }
            }

            count(domainData);
            return { urls, visits };
        }
    }

    // ============================================
    // USER INTERFACE
    // ============================================

    class ControlPanel {
        constructor(storage, reportGenerator) {
            this.storage = storage;
            this.reportGenerator = reportGenerator;
            this.panel = null;
            this.isVisible = false;
        }

        /**
         * Create control panel
         */
        createPanel() {
            const panel = document.createElement('div');
            panel.id = 'url-tracker-panel';
            panel.style.cssText = `
                position: fixed;
                top: 20px;
                right: 20px;
                width: 350px;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                border: none;
                border-radius: 15px;
                box-shadow: 0 20px 40px rgba(0,0,0,0.3);
                z-index: 999999;
                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                color: white;
                backdrop-filter: blur(10px);
                display: none;
            `;

            panel.innerHTML = this.getPanelHTML();
            document.body.appendChild(panel);
            this.panel = panel;
            this.attachEventListeners();
        }

        /**
         * Get panel HTML
         */
        getPanelHTML() {
            const stats = this.storage.getStats();
            
            return `
                <div style="padding: 20px;">
                    <div style="display: flex; align-items: center; margin-bottom: 15px;">
                        <h3 style="margin: 0; font-size: 18px; font-weight: 600;">🔍 URL Tracker</h3>
                        <button id="close-panel" style="margin-left: auto; background: rgba(255,255,255,0.2); border: none; color: white; width: 25px; height: 25px; border-radius: 50%; cursor: pointer; font-size: 16px;">×</button>
                    </div>
                    
                    <div style="background: rgba(255,255,255,0.1); padding: 15px; border-radius: 10px; margin-bottom: 15px;">
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; font-size: 14px;">
                            <div><strong>URLs Tracked:</strong> ${stats.urlCount}</div>
                            <div><strong>Total Visits:</strong> ${stats.visitCount}</div>
                            <div><strong>Storage:</strong> ${formatBytes(stats.dataSize)}</div>
                            <div><strong>Status:</strong> <span style="color: #4CAF50;">● Active</span></div>
                        </div>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px;">
                        <button id="view-report" style="background: rgba(255,255,255,0.2); border: none; color: white; padding: 10px; border-radius: 8px; cursor: pointer; font-size: 13px; transition: all 0.3s;">
                            📊 View Report
                        </button>
                        <button id="export-data" style="background: rgba(255,255,255,0.2); border: none; color: white; padding: 10px; border-radius: 8px; cursor: pointer; font-size: 13px; transition: all 0.3s;">
                            💾 Export Data
                        </button>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 15px;">
                        <button id="html-report" style="background: rgba(76, 175, 80, 0.3); border: none; color: white; padding: 10px; border-radius: 8px; cursor: pointer; font-size: 13px; transition: all 0.3s;">
                            🌐 HTML Report
                        </button>
                        <button id="copy-report" style="background: rgba(255,255,255,0.2); border: none; color: white; padding: 10px; border-radius: 8px; cursor: pointer; font-size: 13px; transition: all 0.3s;">
                            📋 Copy Report
                        </button>
                    </div>

                    <div style="display: grid; grid-template-columns: 1fr; gap: 10px; margin-bottom: 15px;">
                        <button id="clear-data" style="background: rgba(255,100,100,0.3); border: none; color: white; padding: 10px; border-radius: 8px; cursor: pointer; font-size: 13px; transition: all 0.3s;">
                            🗑️ Clear Data
                        </button>
                    </div>

                    <div style="font-size: 12px; opacity: 0.8; text-align: center; margin-top: 15px;">
                        Press Ctrl+Shift+U to toggle panel<br>
                        Last updated: ${stats.lastUpdated !== 'Never' ? new Date(stats.lastUpdated).toLocaleString() : 'Never'}
                    </div>
                </div>
            `;
        }

        /**
         * Attach event listeners
         */
        attachEventListeners() {
            // Close panel
            this.panel.querySelector('#close-panel').addEventListener('click', () => this.hide());

            // View report
            this.panel.querySelector('#view-report').addEventListener('click', () => this.viewReport());

            // Export data
            this.panel.querySelector('#export-data').addEventListener('click', () => this.exportData());

            // HTML report
            this.panel.querySelector('#html-report').addEventListener('click', () => this.generateHTMLReport());

            // Copy report
            this.panel.querySelector('#copy-report').addEventListener('click', () => this.copyReport());

            // Clear data
            this.panel.querySelector('#clear-data').addEventListener('click', () => this.clearData());

            // Add hover effects
            this.panel.querySelectorAll('button').forEach(button => {
                button.addEventListener('mouseenter', () => {
                    button.style.background = 'rgba(255,255,255,0.3)';
                    button.style.transform = 'translateY(-1px)';
                });
                button.addEventListener('mouseleave', () => {
                    if (button.id === 'clear-data') {
                        button.style.background = 'rgba(255,100,100,0.3)';
                    } else {
                        button.style.background = 'rgba(255,255,255,0.2)';
                    }
                    button.style.transform = 'translateY(0)';
                });
            });
        }

        /**
         * View report in new window
         */
        viewReport() {
            const report = this.reportGenerator.generateReport('detailed');
            const reportWindow = window.open('', '_blank');
            reportWindow.document.write(`
                <html>
                    <head>
                        <title>URL Tracker Report</title>
                        <style>
                            body { font-family: 'Courier New', monospace; padding: 20px; background: #f5f5f5; }
                            pre { background: white; padding: 20px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
                        </style>
                    </head>
                    <body>
                        <h1>🔍 URL Tracker Report</h1>
                        <pre>${report}</pre>
                        <button onclick="navigator.clipboard.writeText(document.querySelector('pre').textContent); alert('Report copied to clipboard!');" 
                                style="padding: 10px 20px; background: #667eea; color: white; border: none; border-radius: 5px; cursor: pointer; margin-top: 20px;">
                            📋 Copy to Clipboard
                        </button>
                    </body>
                </html>
            `);
        }

        /**
         * Export data as JSON file
         */
        exportData() {
            const data = this.storage.exportData();
            const dataStr = JSON.stringify(data, null, 2);
            const dataBlob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(dataBlob);
            
            const link = document.createElement('a');
            link.href = url;
            link.download = `url-tracker-${new Date().toISOString().split('T')[0]}.json`;
            link.click();
            
            URL.revokeObjectURL(url);
            this.showNotification('Data exported successfully!', 'success');
        }

        /**
         * Generate and download HTML history report
         */
        generateHTMLReport() {
            try {
                const htmlReport = this.reportGenerator.generateHTMLReport();
                const dataBlob = new Blob([htmlReport], { type: 'text/html' });
                const url = URL.createObjectURL(dataBlob);
                
                const link = document.createElement('a');
                link.href = url;
                link.download = `url-tracker-history-${new Date().toISOString().split('T')[0]}.html`;
                link.click();
                
                URL.revokeObjectURL(url);
                this.showNotification('HTML report downloaded successfully!', 'success');
            } catch (error) {
                console.error('[URL Tracker] HTML report generation failed:', error);
                this.showNotification('HTML report generation failed. See console for details.', 'error');
            }
        }

        /**
         * Copy report to clipboard
         */
        async copyReport() {
            try {
                const report = this.reportGenerator.generateReport('detailed');
                await navigator.clipboard.writeText(report);
                this.showNotification('Report copied to clipboard!', 'success');
            } catch (error) {
                console.error('[URL Tracker] Copy failed:', error);
                this.showNotification('Copy failed. See console for details.', 'error');
            }
        }

        /**
         * Clear all data with confirmation
         */
        clearData() {
            if (confirm('Are you sure you want to clear all tracking data? This cannot be undone.')) {
                this.storage.clearData();
                this.updatePanelContent();
                this.showNotification('All data cleared!', 'success');
            }
        }

        /**
         * Show notification
         */
        showNotification(message, type = 'info') {
            GM_notification({
                title: 'URL Tracker',
                text: message,
                timeout: 3000
            });
        }

        /**
         * Update panel content
         */
        updatePanelContent() {
            if (this.panel) {
                this.panel.innerHTML = this.getPanelHTML();
                this.attachEventListeners();
            }
        }

        /**
         * Show panel
         */
        show() {
            if (!this.panel) this.createPanel();
            this.updatePanelContent();
            this.panel.style.display = 'block';
            this.isVisible = true;
        }

        /**
         * Hide panel
         */
        hide() {
            if (this.panel) {
                this.panel.style.display = 'none';
                this.isVisible = false;
            }
        }

        /**
         * Toggle panel visibility
         */
        toggle() {
            if (this.isVisible) {
                this.hide();
            } else {
                this.show();
            }
        }
    }

    // ============================================
    // MAIN APPLICATION
    // ============================================

    class URLTracker {
        constructor() {
            this.storage = new URLStorage();
            this.reportGenerator = new ReportGenerator(this.storage);
            this.controlPanel = new ControlPanel(this.storage, this.reportGenerator);
            this.isEnabled = true;
        }

        /**
         * Initialize the tracker
         */
        init() {
            devLog(`[URL Tracker] URL Tracker v${CONFIG.VERSION} initialized`);
            devLog(`[URL Tracker] Current URL: ${window.location.href}`);
            
            // Set up URL tracking first
            this.setupURLTracking();
            
            // Track initial page load with delay to ensure DOM is ready
            setTimeout(() => {
                devLog('[URL Tracker] Initial URL tracking...');
                this.trackCurrentURL();
            }, 500);
            
            // Set up keyboard shortcuts
            this.setupKeyboardShortcuts();
            
            // Set up browser storage access instructions
            this.logStorageInstructions();
            
            devLog('[URL Tracker] Tracking enabled');
            
            // Test storage immediately
            const testStats = this.storage.getStats();
            devLog('[URL Tracker] Current stats:', testStats);
        }

        /**
         * Track current URL
         */
        trackCurrentURL() {
            try {
                if (!this.isEnabled) {
                    devLog('[URL Tracker] Tracking disabled, skipping');
                    return false;
                }
                
                if (!window.location.href) {
                    devLog('[URL Tracker] No URL available, skipping');
                    return false;
                }
                
                devLog(`[URL Tracker] Attempting to track: ${window.location.href}`);
                const result = this.storage.addURL(window.location.href, document.title);
                
                if (result) {
                    devLog(`[URL Tracker] Successfully tracked: ${window.location.href}`);
                    
                    // Log updated stats
                    const stats = this.storage.getStats();
                    devLog(`[URL Tracker] Updated stats - URLs: ${stats.urlCount}, Visits: ${stats.visitCount}`);
                    
                    // Update control panel if it's visible
                    if (this.controlPanel && this.controlPanel.isVisible) {
                        devLog('[URL Tracker] Updating control panel with new stats');
                        this.controlPanel.updatePanelContent();
                    }
                } else {
                    devLog(`[URL Tracker] Tracking skipped (throttled or duplicate): ${window.location.href}`);
                }
                
                return result;
            } catch (error) {
                console.error('[URL Tracker] Error in trackCurrentURL:', error);
                return false;
            }
        }

        /**
         * Set up URL tracking for SPA navigation and tab focus
         */
        setupURLTracking() {
            // Track when tab becomes visible/focused
            document.addEventListener('visibilitychange', () => {
                if (!document.hidden) {
                    devLog('[URL Tracker] Tab focused, tracking current URL');
                    setTimeout(() => this.trackCurrentURL(), 100);
                }
            });

            // Track window focus events
            window.addEventListener('focus', () => {
                devLog('[URL Tracker] Window focused, tracking current URL');
                setTimeout(() => this.trackCurrentURL(), 100);
            });

            // Track popstate events (back/forward buttons)
            window.addEventListener('popstate', () => {
                devLog('[URL Tracker] Popstate event detected');
                setTimeout(() => this.trackCurrentURL(), 100);
            });

            // Track pushState and replaceState
            const originalPushState = history.pushState;
            const originalReplaceState = history.replaceState;
            const self = this;

            history.pushState = function() {
                originalPushState.apply(history, arguments);
                devLog('[URL Tracker] PushState event detected');
                setTimeout(() => self.trackCurrentURL(), 100);
            };

            history.replaceState = function() {
                originalReplaceState.apply(history, arguments);
                devLog('[URL Tracker] ReplaceState event detected');
                setTimeout(() => self.trackCurrentURL(), 100);
            };

            // Track hash changes
            window.addEventListener('hashchange', () => {
                devLog('[URL Tracker] Hash change detected');
                setTimeout(() => this.trackCurrentURL(), 100);
            });

            // Track DOMContentLoaded for late script loading
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', () => {
                    devLog('[URL Tracker] DOM loaded, tracking current URL');
                    setTimeout(() => this.trackCurrentURL(), 100);
                });
            }

            // Track page load events
            window.addEventListener('load', () => {
                devLog('[URL Tracker] Page load event, tracking current URL');
                setTimeout(() => this.trackCurrentURL(), 100);
            });
        }

        /**
         * Set up keyboard shortcuts
         */
        setupKeyboardShortcuts() {
            document.addEventListener('keydown', (event) => {
                // Ctrl+Shift+U to toggle control panel
                if (event.ctrlKey && event.shiftKey && event.code === 'KeyU') {
                    event.preventDefault();
                    this.controlPanel.toggle();
                }
            });
        }

        /**
         * Log storage access instructions
         */
        logStorageInstructions() {
            const stats = this.storage.getStats();
            devLog(`
🔍 URL TRACKER - BROWSER STORAGE ACCESS GUIDE

Your browsing data is stored locally in your browser. Here's how to access it:

📊 QUICK ACCESS:
• Press Ctrl+Shift+U to open the control panel
• Click "View Report" for a formatted view
• Click "Export Data" to download as JSON
• Click "Copy Report" to copy to clipboard

💾 MANUAL BROWSER STORAGE ACCESS:
1. Open Developer Tools (F12)
2. Go to Application tab (Chrome) or Storage tab (Firefox)
3. Navigate to Local Storage → tampermonkey-storage
4. Look for key: "${CONFIG.STORAGE_KEY}"

🛠️ CONSOLE ACCESS:
• urlTracker.storage.getStats() - Get statistics
• urlTracker.storage.exportData() - Get all data
• urlTracker.trackCurrentURL() - Manual track current page
• JSON.parse(GM_getValue('${CONFIG.STORAGE_KEY}', '{}')) - Direct access

📈 CURRENT STATS:
URLs Tracked: ${stats.urlCount}
Total Visits: ${stats.visitCount}
Storage Size: ${formatBytes(stats.dataSize)}
Last Updated: ${stats.lastUpdated}

🔧 TROUBLESHOOTING & TESTING:
• testTrackerStorage() - Test if GM storage functions work
• trackURL() - Force track current page and show before/after
• getTrackerStats() - Quick stats check
• urlTracker.forceTrackCurrentURL() - Detailed tracking test
            `);
        }

        /**
         * Manual URL tracking trigger (for testing)
         */
        forceTrackCurrentURL() {
            devLog('[URL Tracker] Force tracking current URL...');
            const oldStats = this.storage.getStats();
            const result = this.trackCurrentURL();
            const newStats = this.storage.getStats();
            
            devLog('[URL Tracker] Before:', oldStats);
            devLog('[URL Tracker] After:', newStats);
            devLog('[URL Tracker] Result:', result ? 'SUCCESS' : 'FAILED/THROTTLED');
            
            return result;
        }

        /**
         * Test GM storage functions
         */
        testStorage() {
            devLog('[URL Tracker] Testing GM storage functions...');
            
            try {
                // Test basic GM functions
                const testKey = 'urlTrackerTest';
                const testData = { test: 'data', timestamp: Date.now() };
                
                devLog('[URL Tracker] Testing GM_setValue...');
                GM_setValue(testKey, JSON.stringify(testData));
                
                devLog('[URL Tracker] Testing GM_getValue...');
                const retrieved = GM_getValue(testKey, '{}');
                const parsed = JSON.parse(retrieved);
                
                devLog('[URL Tracker] Test data saved:', testData);
                devLog('[URL Tracker] Test data retrieved:', parsed);
                
                if (JSON.stringify(testData) === JSON.stringify(parsed)) {
                    devLog('[URL Tracker] ✅ GM storage functions working correctly');
                } else {
                    console.error('[URL Tracker] ❌ GM storage functions not working properly');
                }
                
                // Clean up test
                GM_deleteValue(testKey);
                
                // Test actual tracker storage
                devLog('[URL Tracker] Testing actual tracker storage...');
                const currentData = this.storage.loadData();
                devLog('[URL Tracker] Current tracker data:', currentData);
                
                return true;
            } catch (error) {
                console.error('[URL Tracker] Storage test failed:', error);
                return false;
            }
        }
    }

    // ============================================
    // INITIALIZATION
    // ============================================

    // Wait for DOM to be ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTracker);
    } else {
        initTracker();
    }

    function initTracker() {
        try {
            // Create global instance for console access
            window.urlTracker = new URLTracker();
            window.urlTracker.init();
            
            // Also make it available globally without window prefix
            if (typeof unsafeWindow !== 'undefined') {
                unsafeWindow.urlTracker = window.urlTracker;
            }
            
            // Add shortcut functions for easier console access
            window.trackURL = () => window.urlTracker.forceTrackCurrentURL();
            window.getTrackerStats = () => window.urlTracker.storage.getStats();
            window.testTrackerStorage = () => window.urlTracker.testStorage();
            
            devLog('[URL Tracker] Global variable "urlTracker" is now available');
            devLog('[URL Tracker] Quick commands:');
            devLog('[URL Tracker] • urlTracker.storage.getStats() - Get statistics');
            devLog('[URL Tracker] • trackURL() - Force track current page');
            devLog('[URL Tracker] • getTrackerStats() - Quick stats check');
            devLog('[URL Tracker] • testTrackerStorage() - Test storage functions');
        } catch (error) {
            console.error('[URL Tracker] Initialization failed:', error);
        }
    }

})();
