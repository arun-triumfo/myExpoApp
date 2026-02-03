# Troubleshooting Network Errors 🔧

## Current Issue: iOS Simulator Network Error

**Error:** `Network Error` when trying to connect to `http://localhost:8000/api/v1`

## Quick Fixes

### Fix 1: Use 127.0.0.1 instead of localhost
✅ **Already applied** - Changed iOS Simulator URL to use `127.0.0.1`

### Fix 2: Use Your Computer's IP Address (Most Reliable)

1. **Find your IP:**
   ```powershell
   ipconfig
   ```
   Look for "IPv4 Address" - example: `192.168.1.100`

2. **Update `config/api.ts`:**
   ```typescript
   const LOCAL_IP = '192.168.1.100'; // Your actual IP
   ```

3. **Change iOS Simulator to use physical device URL:**
   In `config/api.ts`, change:
   ```typescript
   if (Platform.OS === 'ios') {
     // Use your computer's IP instead of localhost
     return API_CONFIG.development.physical;
   }
   ```

### Fix 3: Verify Laravel Server is Running

Check if server is running:
```bash
netstat -ano | findstr :8000
```

Start server if not running:
```bash
cd grocery-api
php artisan serve --host=0.0.0.0 --port=8000
```

### Fix 4: Test API Connection

Test from command line:
```bash
curl http://127.0.0.1:8000/api/v1/categories
```

Or test from browser:
```
http://127.0.0.1:8000/api/v1/categories
```

### Fix 5: Restart Everything

1. Stop React Native app (Ctrl+C)
2. Stop Laravel server (Ctrl+C)
3. Start Laravel server:
   ```bash
   php artisan serve --host=0.0.0.0 --port=8000
   ```
4. Start React Native app:
   ```bash
   npm start
   ```
5. Reload app (press 'r' in terminal or shake device)

## Platform-Specific Solutions

### iOS Simulator
- ✅ Try `127.0.0.1` instead of `localhost` (already done)
- ✅ Or use your computer's IP address
- ✅ Make sure Laravel runs with `--host=0.0.0.0`

### Android Emulator
- ✅ Should work with `10.0.2.2:8000`
- ✅ Make sure Laravel runs with `--host=0.0.0.0`

### Physical Device
- ⚠️ Must use your computer's IP address
- ⚠️ Phone and computer must be on same WiFi
- ⚠️ Update `LOCAL_IP` in `config/api.ts`

## Still Not Working?

1. **Check console logs** - Look for "🚀 API Base URL" message
2. **Verify the URL** - Make sure it matches your setup
3. **Try different URL** - Switch between localhost, 127.0.0.1, or IP
4. **Check firewall** - Windows Firewall might be blocking
5. **Restart Metro bundler** - Clear cache: `npm start -- --reset-cache`

## Debug Commands

```bash
# Check if port 8000 is in use
netstat -ano | findstr :8000

# Test API endpoint
curl http://127.0.0.1:8000/api/v1/categories

# Test with your IP
curl http://YOUR_IP:8000/api/v1/categories

# Find your IP
ipconfig
```

---

**Most Common Solution:** Use your computer's IP address instead of localhost!
