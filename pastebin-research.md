# Pastebin API Research for URL Tracker

## Overview
Research for selecting the best pastebin service for daily URL tracking data uploads from Tampermonkey script.

## Top Pastebin Services for Automated Uploads

### 1. Pastebin.com (Primary Choice)
**Pros:**
- Well-established API with comprehensive documentation
- Free tier available with API key
- Supports various expiration times (never, 10min, 1hr, 1day, 1week, 2weeks, 1month)
- Good rate limiting (reasonable for daily uploads)
- Syntax highlighting support

**Cons:**
- Requires API key (free registration needed)
- Public pastes by default (unless paid account)

**API Details:**
- Endpoint: `https://pastebin.com/api/api_post.php`
- Method: POST
- Required params: `api_dev_key`, `api_option=paste`, `api_paste_code`
- Optional params: `api_paste_name`, `api_paste_expire_date`, `api_paste_private`

**Implementation:**
```javascript
const pastebinUpload = async (content, title) => {
  const formData = new FormData();
  formData.append('api_dev_key', API_KEY);
  formData.append('api_option', 'paste');
  formData.append('api_paste_code', content);
  formData.append('api_paste_name', title);
  formData.append('api_paste_expire_date', '1W'); // 1 week
  formData.append('api_paste_private', '1'); // Unlisted
  
  const response = await fetch('https://pastebin.com/api/api_post.php', {
    method: 'POST',
    body: formData
  });
  return response.text(); // Returns paste URL
};
```

### 2. Hastebin.com (Backup Option)
**Pros:**
- No API key required
- Simple POST request
- Fast and lightweight
- Anti-crawler protection
- Open source (can self-host)

**Cons:**
- 30-day automatic expiration
- Less reliable than paid services
- No guaranteed uptime

**API Details:**
- Endpoint: `https://hastebin.com/documents`
- Method: POST
- Content-Type: `text/plain`
- Returns: JSON with key for accessing paste

**Implementation:**
```javascript
const hastebinUpload = async (content) => {
  const response = await fetch('https://hastebin.com/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: content
  });
  const data = await response.json();
  return `https://hastebin.com/${data.key}`;
};
```

### 3. PrivateBin (Security-Focused Alternative)
**Pros:**
- End-to-end encryption
- Self-destruct options
- No registration required
- Open source
- GDPR compliant

**Cons:**
- More complex API integration
- May require custom instance setup
- Encrypted links are longer and complex

**Public Instances:**
- `https://privatebin.net/`
- `https://paste.fedoraproject.org/`
- `https://0bin.net/`

### 4. Dpaste.org (Simple Alternative)
**Pros:**
- Simple API
- No registration required
- Django-based (reliable)
- Good uptime

**Cons:**
- Limited customization
- Basic features only

**API Example:**
```javascript
const dpasteUpload = async (content, title) => {
  const formData = new FormData();
  formData.append('content', content);
  formData.append('title', title);
  formData.append('syntax', 'text');
  formData.append('expiry_days', '7');
  
  const response = await fetch('https://dpaste.org/api/', {
    method: 'POST',
    body: formData
  });
  return response.headers.get('location');
};
```

## Fallback Strategy

### Primary → Secondary → Tertiary
1. **Pastebin.com** (with API key) - Most reliable
2. **Hastebin.com** - No API key needed
3. **Dpaste.org** - Simple fallback
4. **PrivateBin** - Security-focused

### Error Handling Flow
```javascript
const uploadToAnyPastebin = async (content, title) => {
  const services = [
    () => pastebinUpload(content, title),
    () => hastebinUpload(content),
    () => dpasteUpload(content, title),
    () => privatebinUpload(content)
  ];
  
  for (const service of services) {
    try {
      const url = await service();
      if (url) return { success: true, url, service: service.name };
    } catch (error) {
      console.warn(`Service failed:`, error);
      continue;
    }
  }
  
  return { success: false, error: 'All pastebin services failed' };
};
```

## Recommended Configuration

### For Daily URL Reports
- **Primary**: Pastebin.com with unlisted pastes (api_paste_private=1)
- **Expiration**: 1 week (enough time to review)
- **Format**: Plain text with hierarchical structure
- **Fallback**: Hastebin.com for reliability
- **Retry Logic**: 3 attempts with exponential backoff

### API Rate Limits
- **Pastebin.com**: 25 pastes per 24h (free), more with paid
- **Hastebin.com**: No official limits (reasonable use)
- **Dpaste.org**: No official limits
- **PrivateBin**: Depends on instance

### Security Considerations
- Store API keys in localStorage with encryption
- Use unlisted/private pastes when possible
- Implement paste URL sharing via notifications
- Add option to manually copy URLs
- Consider data sanitization before upload

## Implementation Priority
1. Start with Hastebin.com (no API key needed)
2. Add Pastebin.com as primary option (requires user setup)
3. Implement fallback chain for reliability
4. Add PrivateBin for security-conscious users

## Data Format Example
```
Daily URL Report - 2025-08-27
Generated: 2025-08-27 10:00:00 UTC
Total URLs: 15 | Total Visits: 45

.com
├── github.com
│   ├── /user/repo (3 visits)
│   │   ├── 2025-08-27 09:15:23
│   │   ├── 2025-08-27 14:30:45
│   │   └── 2025-08-27 18:22:11
│   └── /explore (1 visit)
│       └── 2025-08-27 16:45:12

.org
├── stackoverflow.com
│   └── /questions/123456 (2 visits)
│       ├── 2025-08-27 11:20:30
│       └── 2025-08-27 15:35:22
```

This research provides a solid foundation for implementing reliable daily URL report uploads with multiple fallback options.