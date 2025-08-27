# 📊 Browser Storage Access Guide

## How to Access Your URL Tracking Data

Your browsing data is stored locally in your browser using Tampermonkey's storage system. Here are multiple ways to access it:

---

## 🚀 Quick Access Methods

### **Method 1: Control Panel (Easiest)**
1. **Open Control Panel**: Press `Ctrl+Shift+U` on any website
2. **View Report**: Click "📊 View Report" - opens formatted report in new tab
3. **HTML Report**: Click "🌐 HTML Report" - downloads Chrome-style history viewer
4. **Export Data**: Click "💾 Export Data" - downloads JSON file
5. **Copy Report**: Click "📋 Copy Report" - copies to clipboard

### **Method 2: Browser Developer Tools**
1. **Open Developer Tools**: Press `F12`
2. **Go to Console Tab**
3. **Access data directly**:
   ```javascript
   // Get all your tracking data
   urlTracker.storage.exportData()
   
   // Get statistics
   urlTracker.storage.getStats()
   
   // Generate formatted report
   urlTracker.reportGenerator.generateReport('detailed')
   
   // Generate Chrome-style HTML report
   urlTracker.reportGenerator.generateHTMLReport()
   ```

**If `urlTracker` is undefined, try:**
```javascript
// Alternative access via Tampermonkey storage
JSON.parse(GM_getValue('urlTracker', '{}'))
```

---

## 🔧 Advanced Access Methods

### **Method 3: Tampermonkey Storage (Technical)**
1. **Open Developer Tools** (F12)
2. **Navigate to Application tab** (Chrome) or **Storage tab** (Firefox)
3. **Find Local Storage** → **tampermonkey-storage**
4. **Look for key**: `urlTracker`
5. **Copy the JSON value**

### **Method 4: Direct GM Storage Access**
```javascript
// In browser console on any page with the script running:
JSON.parse(GM_getValue('urlTracker', '{}'))
```

---

## 📋 Report Formats

You can generate reports in different formats:

### **Detailed Report** (Default)
```javascript
urlTracker.reportGenerator.generateReport('detailed')
```
Shows hierarchical structure with all URLs, timestamps, and visit counts.

### **Compact Report**
```javascript
urlTracker.reportGenerator.generateReport('compact')
```
Simple list of URLs sorted by most recent visit.

### **Statistics Report**
```javascript
urlTracker.reportGenerator.generateReport('stats')
```
Summary statistics by domain and TLD.

---

## 💾 Data Export & Backup

### **Export via Control Panel**
- Press `Ctrl+Shift+U` → Click "💾 Export Data"
- Downloads: `url-tracker-YYYY-MM-DD.json`

### **Export via Console**
```javascript
// Get data
const data = urlTracker.storage.exportData();

// Create downloadable file
const dataStr = JSON.stringify(data, null, 2);
const dataBlob = new Blob([dataStr], {type: 'application/json'});
const url = URL.createObjectURL(dataBlob);

// Create download link
const link = document.createElement('a');
link.href = url;
link.download = 'my-url-tracker-data.json';
link.click();
```

---

## 📊 Understanding the Data Structure

Your data is organized hierarchically:

```json
{
  "data": {
    "com": {                          // Top Level Domain
      "google": {                     // Base Domain
        "www.google.com": {           // Full Hostname
          "/search?q=javascript": {   // Path + Query (each unique)
            "visits": [
              {
                "timestamp": "2025-08-27T09:30:15.123Z",
                "title": "JavaScript Tutorial"
              }
            ]
          }
        }
      }
    }
  },
  "meta": {
    "created": "2025-08-27T09:00:00.000Z",
    "lastUpdated": "2025-08-27T09:30:15.123Z",
    "version": "2.0"
  }
}
```

### **Key Points:**
- **Each unique URL+query combination** is stored separately
- **Multiple visits** to the same URL are tracked with timestamps
- **Sensitive parameters** (passwords, tokens) are automatically filtered
- **Hierarchical organization** makes data analysis easier

---

## 🔍 Viewing Your Browsing Patterns

### **Most Visited Sites**
```javascript
const stats = urlTracker.storage.getStats();
console.log(`Total URLs: ${stats.urlCount}`);
console.log(`Total Visits: ${stats.visitCount}`);
console.log(`Storage Size: ${stats.dataSize} bytes`);
```

### **Recent Activity**
```javascript
// Get detailed report and look for recent timestamps
const report = urlTracker.reportGenerator.generateReport('compact');
console.log(report);
```

### **Domain Analysis**
```javascript
// Generate stats report to see your top domains
const statsReport = urlTracker.reportGenerator.generateReport('stats');
console.log(statsReport);
```

---

## 🛠️ Data Management

### **Clear All Data**
```javascript
// Via control panel: Ctrl+Shift+U → "🗑️ Clear Data"
// Or via console:
urlTracker.storage.clearData();
```

### **Import Data**
```javascript
// If you have a backup file:
const importedData = JSON.parse(/* your JSON data */);
urlTracker.storage.importData(importedData);
```

### **Check Storage Size**
```javascript
const stats = urlTracker.storage.getStats();
console.log(`Current storage: ${(stats.dataSize / 1024).toFixed(2)} KB`);
```

---

## 🔒 Privacy & Security

### **What's Stored:**
- ✅ URLs you visit (with filtered sensitive parameters)
- ✅ Page titles
- ✅ Visit timestamps
- ✅ Visit counts

### **What's NOT Stored:**
- ❌ Passwords or authentication tokens
- ❌ Personal information in URL parameters
- ❌ Content of pages you visit
- ❌ Form data or user inputs

### **Sensitive Parameter Filtering:**
The script automatically removes these parameters:
- `password`, `pwd`, `pass`, `passwd`
- `token`, `auth`, `key`, `secret`, `api_key`
- `session`, `sid`, `csrf`, `csrf_token`
- `email`, `user`, `username`, `login`
- `credit_card`, `cc`, `cvv`, `ssn`

---

## 🆘 Troubleshooting

### **Can't Access Control Panel**
- Try pressing `Ctrl+Shift+U` in different order
- Ensure script is running: check console for "URL Tracker initialized"
- Try on different websites

### **No Data Showing**
- Check if tracking is working: visit a few websites first
- Verify in console: `urlTracker.storage.getStats()`
- Make sure script has proper permissions

### **Storage Full**
- The script auto-cleans data older than 1 week when storage is full
- Manual cleanup: `urlTracker.storage.clearData()`
- Export data before cleaning: `Ctrl+Shift+U` → "💾 Export Data"

### **Export Not Working**
- Try different browser (some block downloads)
- Use console method instead
- Check browser's download settings

---

## 📱 Mobile Access

If using Tampermonkey on mobile:
1. **Control Panel**: `Ctrl+Shift+U` might not work
2. **Console Access**: Use browser dev tools if available
3. **Export**: Use console method for data export

---

**Your URL tracking data is completely private and stored only in your browser! 🔒**