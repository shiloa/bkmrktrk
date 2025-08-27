# URL Tracker - Testing Guide

## 🧪 How to Test That It Works

### **Step 1: Installation Verification (2 minutes)**

1. **Install the Script**
   - Copy [`url-tracker.user.js`](./url-tracker.user.js) content
   - Open Tampermonkey Dashboard → Create new script
   - Paste and save (Ctrl+S)

2. **Check Installation**
   - Visit any website (e.g., google.com)
   - Open Developer Console (F12 → Console tab)
   - Look for: `[URL Tracker] URL Tracker v2.0 initialized`
   - Should also see: `[URL Tracker] Tracking enabled`
   - Should see storage access instructions in console

### **Step 2: Basic URL Capture Test (5 minutes)**

1. **Open Control Panel**
   - Press `Ctrl+Shift+U` on any website
   - Verify panel appears with "Status: Active"
   - Note initial "URLs Tracked: 0" and "Total Visits: 0"

2. **Test URL Capture**
   - Visit 3-5 different websites:
     - `https://google.com`
     - `https://github.com`
     - `https://stackoverflow.com`
     - `https://youtube.com`
   - Press `Ctrl+Shift+U` again
   - Verify "URLs Tracked" and "Total Visits" numbers increase

3. **Check Console Logs**
   - Open Developer Console (F12)
   - Look for green `[URL Tracker] URL tracked: domain.com/path` messages

### **Step 3: Query Parameter Test (3 minutes)**

Test that different query parameters create separate entries:

1. **Visit Google Search Variations**
   - `https://google.com/search?q=javascript`
   - `https://google.com/search?q=react`
   - `https://google.com/search?q=javascript&source=hp`

2. **Check Data Storage**
   - Press `Ctrl+Shift+U` (control panel)
   - Note "URLs Tracked" should increase by 3 (each query = separate URL)
   - OR check console: `[URL Tracker] URL tracked: google.com/search?q=...`

### **Step 4: Data Export Test (2 minutes)**

1. **Export Your Data**
   - Open control panel (`Ctrl+Shift+U`)
   - Click "Export Data" button
   - A JSON file should download

2. **Verify Data Structure**
   - Open the downloaded JSON file
   - Look for hierarchy like:
   ```json
   {
     "data": {
       "com": {
         "google": {
           "www.google.com": {
             "/search": {
               "?q=javascript": {
                 "visits": [{"timestamp": "...", "title": "..."}]
               }
             }
           }
         }
       }
     }
   }
   ```

### **Step 5: Report Viewing Test (5 minutes)**

1. **View Report**
   - Open control panel (`Ctrl+Shift+U`)
   - Click "📊 View Report" button
   - Report should open in new tab

2. **Check Report Content**
   - Should see formatted hierarchical report
   - Should show all your visited URLs
   - Should see visit counts and timestamps
   - Should see structure like:
   ```
   📊 .com (X URLs, Y visits)
   ├── google.com
   │   ├── google.com/search?q=javascript
   │   │   └── 🕐 2025-08-27 10:30:15 (1 visit)
   ```

3. **Test Copy Feature**
   - Click "📋 Copy to Clipboard" button in report
   - Should get confirmation alert
   - Paste somewhere to verify it worked

### **Step 6: HTML Report Test (5 minutes)**

1. **Generate HTML Report**
   - Open control panel (`Ctrl+Shift+U`)
   - Click "🌐 HTML Report" button
   - File should download as `url-tracker-history-YYYY-MM-DD.html`

2. **Open HTML Report**
   - Double-click the downloaded HTML file
   - Should open in your default browser
   - Should show Chrome-style history interface

3. **Test HTML Report Features**
   - **Search Function**: Type in search box to filter URLs
   - **Collapsible Sections**: Click on ".com", ".org" headers to expand/collapse
   - **Clickable Links**: Click on any URL to visit the site
   - **Visit Counts**: Verify visit count badges are displayed
   - **Timestamps**: Check that visit times are shown
   - **Favicons**: Website icons should appear next to URLs
   - **Responsive Design**: Resize browser window to test mobile view

4. **Test Built-in Export**
   - Click "Export Data" button within the HTML report
   - Should download JSON file with your data
   - Verify JSON file contains same data as main export

5. **Test Expand/Collapse Controls**
   - Click "Expand All" button → All sections should open
   - Click "Collapse All" button → All sections should close

### **Step 7: Advanced Features Test (3 minutes)**

1. **Test Multiple Visits**
   - Visit the same URL 3 times: `https://github.com`
   - Check that visits are grouped with multiple timestamps

2. **Test SPA Navigation**
   - Go to a single-page app (like GitHub)
   - Navigate between pages using internal links
   - Each page change should be captured

3. **Test Privacy Filtering**
   - Visit a URL with password parameter: `https://example.com/login?password=test123`
   - Export data and verify the password parameter was removed

### **Quick 3-Minute Test**

If you're in a hurry, just do this:

1. Install script → Visit 3 websites → Press `Ctrl+Shift+U`
2. Click "📊 View Report" → Verify report opens in new tab
3. Click "🌐 HTML Report" → Verify HTML file downloads and opens correctly
4. Click "💾 Export Data" → Verify JSON file downloads

## ✅ Expected Results

### **What You Should See:**

1. **Console Messages:**
   ```
   [URL Tracker] URL Tracker v2.0 initialized
   [URL Tracker] Tracking enabled
   [URL Tracker] URL tracked: google.com/
   [URL Tracker] Data saved successfully
   🔍 URL TRACKER - BROWSER STORAGE ACCESS GUIDE
   (Storage access instructions)
   ```

2. **Control Panel Stats:**
   - URLs Tracked: 5+ (increases as you browse)
   - Total Visits: 5+ (increases with each page)
   - Storage: X KB (shows data size)
   - Status: Active (green)

3. **Report Content:**
   - Hierarchical domain structure
   - All URLs with timestamps
   - Visit counts for repeated URLs
   - Clean formatting with emojis
   - Copy to clipboard functionality

### **Troubleshooting Common Issues:**

**❌ "URLs Tracked: 0" after browsing**
- Check Developer Console for error messages
- Verify script is enabled in Tampermonkey
- Try refreshing the page

**❌ Control panel won't open (Ctrl+Shift+U)**
- Try pressing keys in different order
- Check if other extensions are interfering
- Try on different websites

**❌ Export fails**
- Check browser download permissions
- Try using "📋 Copy Report" instead
- Use console method: `urlTracker.storage.exportData()`

**❌ Report won't open**
- Check popup blocker settings
- Try right-click → "Open in new tab"
- Use console access: `urlTracker.reportGenerator.generateReport('detailed')`

## 🔧 Debug Information

If something doesn't work, check the console for these messages:

- ✅ `URL Tracker v2.0 initialized` = Script loaded
- ✅ `Global variable "urlTracker" is now available` = Console access ready
- ✅ `URL tracked: domain.com` = Capturing works
- ✅ `Data saved successfully` = Storage works
- ✅ `🔍 URL TRACKER - BROWSER STORAGE ACCESS GUIDE` = Console help loaded
- ❌ `URL capture failed:` = Check error details
- ❌ `Save failed:` = Storage issue

**If `urlTracker` is undefined in console:**
```javascript
// Try this alternative method:
JSON.parse(GM_getValue('urlTracker', '{}'))
```

## 🚀 Performance Test

For heavy users, test with lots of URLs:

1. Browse 50+ different URLs
2. Check storage size in control panel
3. Verify export still works
4. Test that reports generate quickly

The script should handle hundreds of URLs efficiently with automatic cleanup.

---

## 📊 After Testing - Accessing Your Data

Once you've confirmed the tracker works, see [`STORAGE-ACCESS.md`](./STORAGE-ACCESS.md) for comprehensive guide on:
- Multiple ways to access your stored URLs
- Browser storage locations and methods
- Data export and backup procedures
- Console commands for advanced users

**This testing guide ensures your URL tracker is working perfectly!** 🎯