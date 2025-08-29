# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Essential Commands

### Development
- `npm run dev` - Start backend server in development mode (with nodemon)
- `npm start` - Start backend server in production mode
- `cd frontend && npm run dev` - Start frontend development server (Vite)

### Build and Test
- `npm run build` - Build frontend for production
- `npm run build:frontend` - Build frontend only
- `npm test` - Run Jest tests
- `npm run lint` - Run ESLint on backend code
- `npm run format` - Format code with Prettier
- `cd frontend && npm run lint` - Run ESLint on frontend code

### Installation
- `npm run install:all` - Install both backend and frontend dependencies
- `npm install` - Install backend dependencies only
- `cd frontend && npm install` - Install frontend dependencies only

### Infrastructure
- `npm run docker:up` - Start Docker containers
- `npm run docker:down` - Stop Docker containers
- `npm run logs` - View Docker logs

## Architecture Overview

This is a full-stack Square POS data synchronization platform that syncs data from Square API to Supabase for business intelligence. **Successfully tested with live data sync.**

### Backend (Node.js/Express)
- **Entry Point**: `server.js` - Main Express server with Socket.IO
- **Core Services**:
  - `src/services/sync-manager.js` - Orchestrates data synchronization jobs
  - `src/services/square-api.js` - Square API integration with SDK v43 compatibility
  - `src/services/database.js` - Supabase database operations with BigInt handling
  - `src/services/websocket.js` - Real-time updates to frontend
  - `src/services/oauth.js` - OAuth token management
  - `src/services/token-storage.js` - Secure token storage

### Frontend (React/Vite)
- **Entry Point**: `frontend/src/main.jsx`
- **Main App**: `frontend/src/App.jsx`
- **Key Components**:
  - `Dashboard.jsx` - Main dashboard with sync controls
  - `SyncControls.jsx` - Sync operation controls
  - `SyncProgress.jsx` - Real-time sync progress
  - `ConnectionStatus.jsx` - Connection status indicators
  - `DataStats.jsx` - Data statistics display
  - `OAuth.jsx` - OAuth authentication flow

### Data Flow
1. **Square API** → `square-api.js` → Data transformation (`transformers.js`) with BigInt conversion
2. **Transformed Data** → `database.js` → **Supabase Tables** (orders, line_items, order_taxes, order_discounts, fulfillments)
3. **Real-time Updates** → `websocket.js` → **Frontend Dashboard**

### Key Technologies
- **Backend**: Express.js, Socket.IO, Bull (queue), Winston (logging), Joi (validation)
- **Frontend**: React, Vite, Tailwind CSS, Socket.IO client, Chart.js
- **Database**: Supabase (PostgreSQL)
- **External APIs**: Square API SDK v43
- **Infrastructure**: Docker, Redis (for Bull queue)

## Development Workflow

### Environment Setup
1. Copy `.env.example` to `.env` and configure:
   - Square API credentials (`SQUARE_ACCESS_TOKEN`, `SQUARE_LOCATION_ID`)
   - Supabase configuration (`SUPABASE_URL`, `SUPABASE_ANON_KEY`)
   - Server configuration (`PORT`, `NODE_ENV`)

2. Start Supabase: `supabase start`

3. Install dependencies: `npm run install:all`

### Running the Application
1. **Backend**: `npm run dev` (runs on port 3001)
2. **Frontend**: `cd frontend && npm run dev` (runs on port 5173)
3. **Access**: Frontend at http://localhost:5173, Backend at http://localhost:3001

### Key API Endpoints
- `GET /api/v1/health` - Health check
- `POST /api/v1/test/square` - Test Square API connection
- `POST /api/v1/test/database` - Test database connection
- `POST /api/v1/sync/start` - Start data synchronization
- `GET /api/v1/sync/status` - Get sync status
- `GET /api/v1/stats` - Get database statistics

### Database Schema
The application manages these main tables in Supabase:
- `orders` - Square order data (✅ Working)
- `line_items` - Order line items (⚠️ Known Issue: May not sync completely)
- `order_taxes` - Tax information (✅ Working)
- `order_discounts` - Discount information (✅ Working)
- `fulfillments` - Fulfillment details (✅ Working)

### Logging
- Application logs are stored in `logs/` directory
- Uses Winston for structured logging
- Logs are rotated daily
- Real-time logs visible in development mode

### Error Handling
- Comprehensive error handling with retry mechanisms
- Structured error responses
- WebSocket error notifications to frontend
- Detailed error logging

### Testing
- Jest for backend testing
- ESLint for code quality
- Test files should be placed alongside source files or in `__tests__` directories

## Square SDK v43 Compatibility

### Important Implementation Notes
- **BigInt Handling**: Square SDK v43 returns monetary amounts as BigInt. All transformers use `deepConvertBigInt()` and `bigIntToNumber()` functions
- **Field Mapping**: Square API returns camelCase fields, database uses snake_case. Transformers handle conversion
- **Token Management**: Uses `token` parameter in Square client initialization (not `accessToken`)
- **API Methods**: Uses `client.locations.list()` and `client.orders.search()` methods

### Known Issues & Solutions
- **Line Items Missing**: Current sync may not capture all line items properly
  - Check `transformLineItem()` function in `src/models/transformers.js`
  - Verify `order.lineItems` array processing in `src/services/database.js`
  - Ensure proper field mapping from Square's camelCase to database snake_case

### Data Processing Flow
1. **Square API Response** → Raw data with BigInt values and camelCase fields
2. **Deep Conversion** → `deepConvertBigInt()` converts all BigInt to Number
3. **Field Mapping** → Transform camelCase to snake_case for database
4. **Deduplication** → Remove duplicate UIDs to prevent conflicts
5. **Database Insert** → Upsert with proper conflict resolution

## Common Development Tasks

### Debugging Sync Issues
1. **Check Logs**: Look in `logs/` directory for detailed error messages
2. **Database Verification**: Use Supabase Studio to check actual data inserted
3. **Field Mapping**: Verify transformer functions handle Square's camelCase fields
4. **BigInt Conversion**: Ensure all monetary values are converted properly

### Adding New Sync Data Types
1. Add transformation logic in `src/models/transformers.js` with BigInt handling
2. Update sync manager in `src/services/sync-manager.js`
3. Add database operations in `src/services/database.js` with deduplication
4. Update frontend components to display new data

### Modifying API Endpoints
1. Update routes in `src/routes/` directory
2. Add middleware in `src/middleware/` if needed
3. Update frontend API calls in `frontend/src/services/api.js`

### Frontend Component Changes
1. Components are in `frontend/src/components/`
2. Use existing hooks in `frontend/src/hooks/`
3. Follow Tailwind CSS patterns used throughout
4. Real-time updates use Socket.IO client

## Security Considerations
- API keys and secrets stored in environment variables
- Rate limiting enabled on all endpoints
- Input validation using Joi
- CORS configured for specific origins
- Helmet.js for security headers
- No sensitive data in logs

## Performance Notes
- Data synchronization uses batching to handle large datasets
- WebSocket connections for real-time updates
- Database operations are optimized for bulk inserts with deduplication
- Frontend uses React Query for efficient data fetching
- Logging uses daily rotation to manage disk space
- BigInt to Number conversion is applied recursively for performance

## Testing & Validation

### Sync Testing Process
1. **Start Sync**: Use dashboard to initiate sync with small date range (1-2 days)
2. **Monitor Logs**: Check backend logs for errors and processing details
3. **Verify Data**: Check Supabase Studio for inserted records in all tables
4. **Validate Counts**: Ensure counts match between different data types

### Current Status
- ✅ **Orders**: Successfully syncing with complete data
- ⚠️ **Line Items**: May have incomplete sync - requires investigation
- ✅ **Taxes**: Working correctly
- ✅ **Discounts**: Working correctly
- ✅ **Fulfillments**: Working correctly

### Troubleshooting Line Items Issue
If line items are missing after sync:
1. Check logs for line item processing errors
2. Verify `order.lineItems` array exists in Square API response
3. Ensure `transformLineItem()` function handles all required fields
4. Check database for foreign key constraints or field type mismatches