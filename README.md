# URL Tracker - Tampermonkey Script

A comprehensive browser URL tracking solution that captures every URL you visit, organizes them hierarchically, and stores them locally in your browser for easy access.

> 🧪 **Want to test it works?** See [`TESTING.md`](./TESTING.md) for step-by-step verification guide.
> 
> 📊 **Need to access your data?** See [`STORAGE-ACCESS.md`](./STORAGE-ACCESS.md) for complete browser storage guide.

## ✨ Features

- **🔍 Automatic URL Tracking**: Captures every URL you visit including SPA navigation
- **📊 Hierarchical Organization**: Organizes by TLD → Domain → Hostname → Path structure
- **🔒 Query Parameter Preservation**: Each unique URL+query combination tracked separately
- **🛡️ Privacy Protection**: Automatically filters sensitive parameters (passwords, tokens)
- **💾 Local Storage**: All data stored securely in your browser - no external services
- **📈 Rich Reporting**: Multiple report formats (detailed, compact, statistics, HTML)
- **🌐 Chrome-style HTML Report**: Beautiful standalone browsing history with search & export
- **🎛️ Control Panel**: Easy-to-use interface with Ctrl+Shift+U hotkey
- **💾 Export/Import**: Full data backup and restore capabilities
- **🔄 Automatic Cleanup**: Intelligent storage management

## 🚀 Quick Start

### Installation
1. **Install Tampermonkey** browser extension
2. **Copy** the [`url-tracker.user.js`](./url-tracker.user.js) script content
3. **Create new script** in Tampermonkey Dashboard
4. **Paste and save** (Ctrl+S)

### Basic Usage
1. **Browse normally** - URLs are automatically tracked
2. **Press Ctrl+Shift+U** to open control panel
3. **Click "📊 View Report"** to see your browsing data
4. **Click "🌐 HTML Report"** to download Chrome-style history viewer
5. **Click "💾 Export Data"** to download JSON backup

## 📊 Accessing Your Data

### Quick Access
- **Control Panel**: Press `Ctrl+Shift+U` anywhere
- **View Report**: Opens formatted report in new tab
- **HTML Report**: Downloads Chrome-style browsing history viewer
- **Export Data**: Downloads JSON file with all your data
- **Copy Report**: Copies formatted report to clipboard

## 🌐 Chrome-Style HTML Report

The HTML Report feature generates a beautiful, standalone browsing history viewer similar to Chrome's history page:

### ✨ HTML Report Features
- **🔍 Real-time Search**: Filter your browsing history instantly
- **📁 Collapsible TLD Sections**: Organize by domain extensions (.com, .org, etc.)
- **📊 Tabular View**: Clean table format with timestamps and visit counts
- **🖼️ Website Favicons**: Visual icons for each site
- **🔗 Clickable Links**: Direct access to visited URLs
- **📥 Export Function**: Download your data as JSON from within the report
- **📱 Mobile Responsive**: Works perfectly on all devices
- **🎨 Chrome-inspired Design**: Familiar and intuitive interface

### 📋 How to Use HTML Report
1. **Generate**: Click "🌐 HTML Report" in control panel
2. **Download**: File saves as `url-tracker-history-YYYY-MM-DD.html`
3. **Open**: Double-click the downloaded HTML file
4. **Search**: Type in the search box to filter URLs instantly
5. **Navigate**: Click domain headers to expand/collapse sections
6. **Export**: Use built-in export button for JSON data

### 🎯 HTML Report Benefits
- **Offline Viewing**: No internet connection required
- **Shareable**: Send the HTML file to others (be mindful of privacy)
- **Archive**: Perfect for long-term browsing history preservation
- **Analysis**: Easy visual analysis of browsing patterns
- **Backup**: Self-contained backup with full functionality

### Browser Storage Access
Your data is stored locally using Tampermonkey's storage system:

```javascript
// In browser console on any page:
urlTracker.storage.exportData()          // Get all data
urlTracker.storage.getStats()            // Get statistics
urlTracker.reportGenerator.generateReport('detailed')  // Generate report

// If urlTracker is undefined, use this fallback:
JSON.parse(GM_getValue('urlTracker', '{}'))  // Direct storage access
```

See [`STORAGE-ACCESS.md`](./STORAGE-ACCESS.md) for complete access methods.

## 🏗️ Data Structure

URLs are organized hierarchically preserving query parameters as distinct entries:

```
📊 .com (5 URLs, 12 visits)
├── google.com (3 URLs, 8 visits)
│   ├── google.com/search?q=javascript
│   │   └── 🕐 2025-08-27 10:30:15 (3 visits)
│   ├── google.com/search?q=react
│   │   └── 🕐 2025-08-27 10:25:10 (2 visits)
│   └── google.com/
│       └── 🕐 2025-08-27 10:20:05 (3 visits)
```

### Key Design Principles
- **Each unique URL+query combination** is tracked separately
- **Multiple visits** to the same URL are preserved with timestamps
- **Hierarchical organization** enables easy analysis
- **Sensitive parameters** are automatically filtered for privacy

## 🔒 Privacy & Security

### What's Tracked
- ✅ URLs you visit (with cleaned parameters)
- ✅ Page titles and timestamps
- ✅ Visit counts and patterns

### What's Protected
- ❌ Passwords, tokens, and authentication data
- ❌ Personal information in URL parameters
- ❌ Page content or form data
- ❌ No external transmission - all data stays local

### Automatic Filtering
Sensitive parameters are automatically removed:
- `password`, `token`, `auth`, `session`
- `email`, `user`, `credit_card`, `ssn`
- And many more security-related parameters

## 🎛️ Control Panel Features

Access with `Ctrl+Shift+U`:

- **📊 View Report**: Open formatted browsing report in new tab
- **🌐 HTML Report**: Download Chrome-style history viewer (standalone HTML)
- **💾 Export Data**: Download complete data as JSON
- **📋 Copy Report**: Copy formatted report to clipboard
- **🗑️ Clear Data**: Remove all tracking data (with confirmation)
- **📈 Live Statistics**: URLs tracked, visits, storage size
- **🔄 Auto-refresh**: Real-time updates as you browse

## 📁 Project Files

- **[`url-tracker.user.js`](./url-tracker.user.js)** - Main Tampermonkey script
- **[`TESTING.md`](./TESTING.md)** - Step-by-step testing guide
- **[`STORAGE-ACCESS.md`](./STORAGE-ACCESS.md)** - Complete data access guide
- **[`architecture.md`](./architecture.md)** - Technical system design
- **[`data-structure-updated.md`](./data-structure-updated.md)** - Data organization details
- **[`sample-output.md`](./sample-output.md)** - Example report formats

## 🛠️ Advanced Usage

### Console Commands
```javascript
// Get statistics
urlTracker.storage.getStats()

// Generate different report formats
urlTracker.reportGenerator.generateReport('detailed')  // Full hierarchy
urlTracker.reportGenerator.generateReport('compact')   // Simple list
urlTracker.reportGenerator.generateReport('stats')     // Domain statistics
urlTracker.reportGenerator.generateHTMLReport()        // Chrome-style HTML report

// Data management
urlTracker.storage.exportData()    // Export all data
urlTracker.storage.clearData()     // Clear all data
```

### Data Export/Import
```javascript
// Export to file
const data = urlTracker.storage.exportData();
// (Use control panel "Export Data" button for easier download)

// Import from backup
urlTracker.storage.importData(backupData);
```

## 🔧 Troubleshooting

### Common Issues

**Control panel won't open (Ctrl+Shift+U)**
- Try pressing keys in different order
- Check console for "URL Tracker initialized" message
- Verify script is enabled in Tampermonkey

**No URLs being tracked**
- Check browser console for error messages
- Verify script permissions in Tampermonkey
- Try refreshing page and visiting new sites

**Export not working**
- Check browser download permissions
- Use "Copy Report" as alternative
- Try console method: `urlTracker.storage.exportData()`

See [`TESTING.md`](./TESTING.md) for comprehensive testing procedures.

## 📋 Requirements

- **Browser**: Chrome, Firefox, Edge, Safari (with Tampermonkey support)
- **Extension**: Tampermonkey (free browser extension)
- **Storage**: ~5MB browser storage (automatic cleanup included)
- **Permissions**: No special permissions required

## 🎯 Use Cases

- **Personal Analytics**: Understand your browsing patterns
- **Research Tracking**: Keep track of visited resources
- **Digital Audit**: Monitor your online activity
- **Productivity Analysis**: See where you spend time online
- **Data Export**: Backup your browsing history

## 🚀 Getting Started

1. **Install**: Follow installation steps above
2. **Test**: Use [`TESTING.md`](./TESTING.md) to verify functionality
3. **Access**: Learn data access methods in [`STORAGE-ACCESS.md`](./STORAGE-ACCESS.md)
4. **Browse**: Start browsing - everything is tracked automatically!

---

**Your browsing data stays completely private in your browser! 🔒**