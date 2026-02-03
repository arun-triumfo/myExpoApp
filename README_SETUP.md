# React Native Grocery App Setup

## Overview
This React Native app integrates with the Laravel Grocery API for authentication and product management.

## Features
- ✅ User authentication (Login/Logout)
- ✅ Blinkit-style grocery home page
- ✅ Category browsing
- ✅ Product listing with images
- ✅ Featured products section
- ✅ Pull-to-refresh functionality

## Setup Instructions

### 1. Install Dependencies
```bash
cd myExpoApp
npm install
```

### 2. Configure API URL
Update the API base URL in `services/api.ts`:
```typescript
const API_BASE_URL = 'http://127.0.0.1:8000/api/v1';
```

For Android emulator, use:
```typescript
const API_BASE_URL = 'http://10.0.2.2:8000/api/v1';
```

For iOS simulator, use:
```typescript
const API_BASE_URL = 'http://localhost:8000/api/v1';
```

For physical device, use your computer's IP:
```typescript
const API_BASE_URL = 'http://192.168.1.XXX:8000/api/v1';
```

### 3. Start Laravel API Server
```bash
cd ../grocery-api
php artisan serve
```

### 4. Start React Native App
```bash
cd myExpoApp
npm start
# Then press 'a' for Android or 'i' for iOS
```

## Authentication Flow

1. **Login Screen** (`/login`)
   - Email and password validation
   - API integration with Laravel Sanctum
   - Token storage using AsyncStorage
   - Redirects to home on success

2. **Home Screen** (`/(tabs)`)
   - Protected route (requires authentication)
   - Shows user greeting
   - Displays categories, featured products, and all products
   - Logout functionality

## API Endpoints Used

- `POST /api/v1/login` - User login
- `POST /api/v1/logout` - User logout
- `GET /api/v1/categories` - Get categories
- `GET /api/v1/products` - Get products
- `GET /api/v1/products?featured=1` - Get featured products

## File Structure

```
myExpoApp/
├── app/
│   ├── _layout.tsx          # Root layout with auth provider
│   ├── login.tsx            # Login screen
│   └── (tabs)/
│       └── index.tsx        # Home screen (grocery listing)
├── contexts/
│   └── AuthContext.tsx      # Authentication context
├── services/
│   └── api.ts              # API service with axios
└── package.json
```

## Testing

### Test User Credentials
You can use the admin user created by the seeder:
- Email: `admin@example.com`
- Password: `admin123`

Or create a new customer account via the register endpoint.

## Troubleshooting

### CORS Issues
Make sure CORS is configured in Laravel (`config/cors.php`) to allow requests from your React Native app.

### Network Errors
- Check if Laravel server is running on port 8000
- Verify API URL matches your environment
- Check firewall settings for physical devices

### Authentication Issues
- Clear AsyncStorage: `AsyncStorage.clear()`
- Check token expiration
- Verify Sanctum configuration in Laravel

## Next Steps

- [ ] Add product detail page
- [ ] Implement cart functionality
- [ ] Add search functionality
- [ ] Implement checkout flow
- [ ] Add order history
- [ ] Add user profile management
