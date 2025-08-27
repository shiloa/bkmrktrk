# Updated Data Structure Design - Including Query Parameters

## Core Principle
Each unique URL (including query parameters) is treated as a distinct entry, but organized hierarchically under the same domain structure.

## Data Structure with Query Parameter Support

```javascript
{
  "urlTracker": {
    "data": {
      "com": {
        "google": {
          "www.google.com": {
            "/search": {
              "?q=javascript+tutorial": {
                "fullUrl": "https://www.google.com/search?q=javascript+tutorial",
                "visits": [
                  {
                    "timestamp": "2025-08-27T09:15:23.000Z",
                    "title": "Google Search: javascript tutorial"
                  },
                  {
                    "timestamp": "2025-08-27T14:30:45.000Z", 
                    "title": "Google Search: javascript tutorial"
                  }
                ]
              },
              "?q=react+hooks&source=hp": {
                "fullUrl": "https://www.google.com/search?q=react+hooks&source=hp",
                "visits": [
                  {
                    "timestamp": "2025-08-27T11:20:18.000Z",
                    "title": "Google Search: react hooks"
                  }
                ]
              },
              "": {
                "fullUrl": "https://www.google.com/search",
                "visits": [
                  {
                    "timestamp": "2025-08-27T16:45:12.000Z",
                    "title": "Google Search"
                  }
                ]
              }
            },
            "/": {
              "": {
                "fullUrl": "https://www.google.com/",
                "visits": [
                  {
                    "timestamp": "2025-08-27T08:30:15.000Z",
                    "title": "Google"
                  }
                ]
              }
            }
          }
        },
        "youtube": {
          "www.youtube.com": {
            "/watch": {
              "?v=dQw4w9WgXcQ": {
                "fullUrl": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "visits": [
                  {
                    "timestamp": "2025-08-27T12:30:15.000Z",
                    "title": "Rick Astley - Never Gonna Give You Up"
                  }
                ]
              },
              "?v=abc123&t=120s": {
                "fullUrl": "https://www.youtube.com/watch?v=abc123&t=120s",
                "visits": [
                  {
                    "timestamp": "2025-08-27T15:45:33.000Z",
                    "title": "JavaScript Tutorial - Advanced Concepts"
                  }
                ]
              }
            },
            "/results": {
              "?search_query=javascript+tutorial": {
                "fullUrl": "https://www.youtube.com/results?search_query=javascript+tutorial",
                "visits": [
                  {
                    "timestamp": "2025-08-27T10:15:44.000Z",
                    "title": "Search Results - YouTube"
                  }
                ]
              }
            }
          }
        }
      },
      "org": {
        "stackoverflow": {
          "stackoverflow.com": {
            "/questions/12345": {
              "": {
                "fullUrl": "https://stackoverflow.com/questions/12345",
                "visits": [
                  {
                    "timestamp": "2025-08-27T13:20:22.000Z",
                    "title": "How to handle async/await in JavaScript?"
                  }
                ]
              }
            },
            "/search": {
              "?q=react+hooks": {
                "fullUrl": "https://stackoverflow.com/search?q=react+hooks",
                "visits": [
                  {
                    "timestamp": "2025-08-27T14:35:18.000Z",
                    "title": "Search Results for 'react hooks'"
                  }
                ]
              },
              "?q=javascript+promises&tab=newest": {
                "fullUrl": "https://stackoverflow.com/search?q=javascript+promises&tab=newest",
                "visits": [
                  {
                    "timestamp": "2025-08-27T16:10:55.000Z",
                    "title": "Newest 'javascript promises' Questions"
                  }
                ]
              }
            }
          }
        }
      }
    }
  }
}
```

## URL Processing Logic

```javascript
function processUrl(url) {
  try {
    const urlObj = new URL(url);
    
    // Extract components
    const protocol = urlObj.protocol; // https:
    const hostname = urlObj.hostname; // www.google.com
    const pathname = urlObj.pathname; // /search
    const search = urlObj.search; // ?q=javascript+tutorial
    const hash = urlObj.hash; // #section1 (if present)
    
    // Parse domain hierarchy
    const domainParts = hostname.split('.');
    const tld = domainParts[domainParts.length - 1]; // com
    const domain = domainParts[domainParts.length - 2]; // google
    const subdomain = domainParts.slice(0, -2).join('.') || 'www'; // www
    
    // Clean and normalize
    const cleanPath = pathname || '/';
    const queryString = search || '';
    const fullUrl = `${protocol}//${hostname}${cleanPath}${queryString}`;
    
    return {
      tld,
      domain, 
      subdomain,
      hostname,
      path: cleanPath,
      query: queryString,
      fullUrl: fullUrl,
      title: document.title || hostname
    };
  } catch (error) {
    console.error('URL processing error:', error);
    return null;
  }
}
```

## Updated Output Format Examples

### Example with Query Parameters

```
===============================================
  URL TRACKER - DAILY REPORT
===============================================
Generated: 2025-08-27 10:00:00 UTC+3
Total Unique URLs: 15 (including query variations)
Total Visits: 43

📊 .com (12 URLs, 35 visits)
├── google.com (6 visits across 4 URLs)
│   ├── google.com/
│   │   └── 🕐 2025-08-27 08:30:15 (1 visit)
│   ├── google.com/search
│   │   └── 🕐 2025-08-27 16:45:12 (1 visit)
│   ├── google.com/search?q=javascript+tutorial
│   │   └── 🕐 2025-08-27 09:15:23, 14:30:45 (2 visits)
│   └── google.com/search?q=react+hooks&source=hp
│       └── 🕐 2025-08-27 11:20:18 (1 visit)
│
├── youtube.com (8 visits across 3 URLs)
│   ├── youtube.com/watch?v=dQw4w9WgXcQ
│   │   └── 🕐 2025-08-27 12:30:15 (1 visit)
│   ├── youtube.com/watch?v=abc123&t=120s
│   │   └── 🕐 2025-08-27 15:45:33 (1 visit)
│   └── youtube.com/results?search_query=javascript+tutorial
│       └── 🕐 2025-08-27 10:15:44, 13:25:18, 16:40:22, 18:55:33, 20:10:44, 21:25:18 (6 visits)
│
└── github.com (21 visits across 5 URLs)
    ├── github.com/microsoft/vscode
    │   └── 🕐 2025-08-27 09:15:23, 14:30:45, 18:22:11 (3 visits)
    ├── github.com/microsoft/vscode/issues
    │   └── 🕐 2025-08-27 10:40:33, 15:55:18 (2 visits)
    ├── github.com/microsoft/vscode/issues?q=is%3Aopen+label%3Abug
    │   └── 🕐 2025-08-27 11:25:44, 16:10:22 (2 visits)
    ├── github.com/facebook/react?tab=readme-ov-file
    │   └── 🕐 2025-08-27 12:50:15, 17:35:33 (2 visits)
    └── github.com/explore?q=javascript
        └── 🕐 2025-08-27 08:45:18, 13:30:44, 14:15:22, 15:20:55, 16:45:11, 17:50:33, 18:35:18, 19:40:44, 20:25:22, 21:10:55, 22:15:33, 23:20:18 (12 visits)

📊 .org (3 URLs, 8 visits)
└── stackoverflow.com (8 visits across 3 URLs)
    ├── stackoverflow.com/questions/12345
    │   └── 🕐 2025-08-27 13:20:22, 17:45:33 (2 visits)
    ├── stackoverflow.com/search?q=react+hooks
    │   └── 🕐 2025-08-27 14:35:18, 18:10:44 (2 visits)
    └── stackoverflow.com/search?q=javascript+promises&tab=newest
        └── 🕐 2025-08-27 16:10:55, 19:25:18, 20:40:33, 21:55:44 (4 visits)
```

## Query Parameter Handling Strategy

### 1. Preserve All Query Parameters
- Each unique query string creates a separate entry
- Maintains complete browsing context
- Tracks search terms, filters, pagination, etc.

### 2. Query Parameter Categories
```javascript
// Common query parameter patterns
const queryCategories = {
  search: ['q', 'query', 'search', 'keywords'],
  tracking: ['utm_source', 'utm_medium', 'utm_campaign', 'fbclid', 'gclid'],
  pagination: ['page', 'offset', 'limit', 'start'],
  filtering: ['filter', 'sort', 'category', 'tag'],
  video: ['v', 't', 'list', 'index'],
  social: ['ref', 'source', 'share']
};
```

### 3. Sensitive Parameter Filtering
```javascript
// Parameters to exclude from logging for privacy
const sensitiveParams = [
  'password', 'pwd', 'pass',
  'token', 'auth', 'key', 'secret',
  'session', 'sid', 'csrf',
  'email', 'user', 'username'
];

function sanitizeUrl(url) {
  const urlObj = new URL(url);
  const params = new URLSearchParams(urlObj.search);
  
  // Remove sensitive parameters
  sensitiveParams.forEach(param => {
    if (params.has(param)) {
      params.delete(param);
    }
  });
  
  urlObj.search = params.toString();
  return urlObj.toString();
}
```

### 4. Storage Optimization
- Group related URLs under same path structure
- Use query string as the distinguishing key
- Compress common query patterns for storage efficiency

### 5. Display Optimization
- Show base URL + query parameters clearly
- Highlight different query variations
- Group by base URL with query variants as sub-items

This updated design ensures that every unique URL with different query parameters is tracked as a distinct entry while maintaining the hierarchical organization for easy reading and analysis.