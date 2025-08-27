# URL Tracker Tampermonkey Script - System Architecture

## Overview
A Tampermonkey userscript that captures all visited URLs, stores them locally with timestamps, and automatically uploads daily reports to a pastebin service.

## Core Components

### 1. URL Capture System
- **Event Listener**: Monitor `window.addEventListener('beforeunload')` and `window.addEventListener('popstate')`
- **URL Detection**: Capture `window.location.href` changes
- **Real-time Monitoring**: Use `MutationObserver` for SPA navigation detection
- **Filtering**: Exclude internal/system URLs and duplicates within same session

### 2. Data Structure Design

```javascript
// Main storage structure in localStorage
{
  "urlTracker": {
    "data": {
      "com": {
        "example": {
          "www.example.com": {
            "path": "/",
            "visits": [
              {
                "timestamp": "2025-08-27T07:00:00.000Z",
                "fullUrl": "https://www.example.com/"
              }
            ]
          }
        }
      }
    },
    "config": {
      "pastebinService": "pastebin.com",
      "apiKey": "",
      "lastUpload": "2025-08-27T07:00:00.000Z",
      "uploadInterval": 86400000, // 24 hours in milliseconds
      "enabled": true
    },
    "stats": {
      "totalUrls": 0,
      "totalVisits": 0,
      "lastCleanup": "2025-08-27T07:00:00.000Z"
    }
  }
}
```

### 3. TLD Hierarchy System
- **Domain Parser**: Extract TLD, domain, and subdomain
- **Hierarchical Storage**: Organize by reversed domain parts (com → example → www)
- **Path Tracking**: Store full paths separately from domain hierarchy
- **Deduplication**: Same URL multiple visits = single entry with multiple timestamps

### 4. Storage Management
- **localStorage Interface**: Simple key-value storage
- **Size Monitoring**: Track storage usage (5MB limit)
- **Data Compression**: JSON compression for efficiency
- **Cleanup System**: Remove old data beyond retention period

### 5. Daily Upload System
- **Timer Management**: 24-hour interval using `setInterval`
- **Data Export**: Format data for pastebin upload
- **API Integration**: Support multiple pastebin services
- **Upload Status**: Track success/failure and retry logic

### 6. Pastebin Integration
- **Primary**: Pastebin.com API
- **Backup**: Hastebin.com, Dpaste.org
- **Format**: Structured text output with hierarchy
- **Error Handling**: Fallback to alternative services

## Technical Specifications

### Tampermonkey Headers
```javascript
// ==UserScript==
// @name         URL Tracker & Daily Reporter
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Track visited URLs and send daily reports
// @author       You
// @match        *://*/*
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_xmlhttpRequest
// @run-at       document-start
// ==/UserScript==
```

### Performance Considerations
- **Throttling**: Limit URL capture frequency (max 1 per second)
- **Batch Processing**: Group operations for efficiency
- **Memory Management**: Clear old data periodically
- **Background Processing**: Non-blocking operations

### Security & Privacy
- **Local Storage**: All data stored locally in browser
- **No Tracking**: No external analytics or tracking
- **User Control**: Easy enable/disable functionality
- **Data Encryption**: Optional local encryption for sensitive data

## Data Flow Architecture

```mermaid
graph TD
    A[Browser Navigation] --> B[URL Capture]
    B --> C{URL Filter}
    C -->|Valid| D[Extract TLD/Domain]
    C -->|Invalid| E[Discard]
    D --> F[Check Existing Entry]
    F -->|Exists| G[Add Timestamp]
    F -->|New| H[Create New Entry]
    G --> I[Update localStorage]
    H --> I
    I --> J{24h Timer Check}
    J -->|Time Up| K[Format Data]
    J -->|Continue| L[Wait]
    K --> M[Upload to Pastebin]
    M --> N[Reset Timer]
    N --> L
```

## Output Format Example

```
Daily URL Report - 2025-08-27
================================

.com
├── example
│   └── www.example.com
│       ├── / (visited 3 times)
│       │   ├── 2025-08-27 09:15:23
│       │   ├── 2025-08-27 14:30:45
│       │   └── 2025-08-27 18:22:11
│       └── /about (visited 1 time)
│           └── 2025-08-27 10:45:12

.org
├── github
│   └── github.org
│       └── /user/repo (visited 2 times)
│           ├── 2025-08-27 11:20:30
│           └── 2025-08-27 16:15:45

Total URLs: 3
Total Visits: 6
```

## Implementation Phases

1. **Phase 1**: Basic URL capture and storage
2. **Phase 2**: TLD hierarchy and deduplication
3. **Phase 3**: Daily timer and basic export
4. **Phase 4**: Pastebin integration
5. **Phase 5**: UI controls and configuration
6. **Phase 6**: Error handling and optimization

## Browser Compatibility
- **Primary**: Chrome/Chromium with Tampermonkey
- **Secondary**: Firefox with Greasemonkey/Tampermonkey
- **Requirements**: ES6+ support, localStorage API