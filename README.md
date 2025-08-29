# 🚀 Square Data Sync Pro

A professional, full-stack Node.js application for synchronizing Square POS data with Supabase for advanced business intelligence and analytics.

## ✨ Features

- **Real-time Sync Dashboard** with WebSocket updates
- **Comprehensive Data Pipeline** (Orders, Line Items, Taxes, Discounts, Fulfillments)
- **Robust Error Handling** with retry mechanisms and detailed logging
- **Professional UI** built with React and Tailwind CSS
- **Production Ready** with environment management
- **Extensible Architecture** - easily add other platforms (Shopify, WooCommerce)
- **Business Intelligence Ready** - optimized database schema for analytics

## 🏗️ Architecture

```
Backend (Node.js + Express)     Frontend (React + Vite)     Database (Supabase)
├── Square API Integration      ├── Real-time Dashboard     ├── Orders Table
├── WebSocket Server           ├── Sync Controls           ├── Line Items Table  
├── Data Transformation        ├── Progress Tracking       ├── Taxes Table
└── Professional Logging       └── Export Features         └── Discounts Table
```

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ and npm 8+
- **Supabase** (local instance running)
- **Square Developer Account** with production API access

### 1. Install Dependencies

```bash
# Navigate to the project directory
cd square-data-sync-pro

# Install backend dependencies
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..
```

### 2. Environment Setup

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your credentials
# Use your favorite editor (nano, vim, code, etc.)
nano .env
```

**Required Environment Variables:**
```env
# Square API (YOUR PRODUCTION CREDENTIALS)
SQUARE_ACCESS_TOKEN=your_production_access_token_here
SQUARE_ENVIRONMENT=production
SQUARE_LOCATION_ID=your_location_id

# Supabase (YOUR LOCAL INSTANCE)
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_ANON_KEY=your_supabase_anon_key_here

# Server Configuration
NODE_ENV=development
PORT=3001
```

### 3. Start Your Local Supabase

```bash
# Make sure Supabase is running
supabase start

# Note the anon key and URL from the output
# Copy these into your .env file
```

### 4. Start the Application

```bash
# Terminal 1: Start backend server
npm run dev

# Terminal 2: Start frontend development server
cd frontend
npm run dev
```

### 5. Open the Dashboard

- **Frontend Dashboard**: http://localhost:5173
- **Backend API**: http://localhost:3001
- **API Health Check**: http://localhost:3001/api/v1/health

## 📊 Usage

### 1. **Test Connections**
- Open http://localhost:5173
- Verify Square and Database connections show green ✅
- Check system status in header

### 2. **Start Data Sync**
- **Test Sync**: Start with 1 day to verify everything works
- **Recent Sync**: Load last 30 days (5-10 minutes)
- **Full Historical**: Load all data since 2022 (30-60 minutes)

### 3. **Monitor Progress**
- Real-time progress tracking
- Live statistics updates
- Detailed logging in terminal

### 4. **Analyze Data**
- Data is immediately available in your Supabase database
- Use built-in statistics dashboard
- Export data to CSV via the dashboard
- Connect to BI tools (Tableau, Power BI, etc.)

## 🔧 API Endpoints

### System
- `GET /api/v1/health` - System health check
- `GET /api/v1/info` - System information

### Connections
- `POST /api/v1/test/square` - Test Square API
- `POST /api/v1/test/database` - Test database connection

### Sync Management
- `POST /api/v1/sync/start` - Start full synchronization
- `POST /api/v1/sync/stop` - Stop current sync
- `GET /api/v1/sync/status` - Get sync status

### Data & Analytics
- `GET /api/v1/stats` - Database statistics
- `GET /api/v1/export/orders?format=csv` - Export data

## 📁 Project Structure

```
square-data-sync-pro/
├── README.md                    # This file
├── package.json                 # Backend dependencies
├── server.js                    # Main Express server
├── .env.example                 # Environment template
├── src/
│   ├── services/               # Core business logic
│   │   ├── square-api.js       # Square API integration
│   │   ├── database.js         # Supabase operations
│   │   ├── sync-manager.js     # Sync orchestration
│   │   └── websocket.js        # Real-time updates
│   ├── routes/                 # API endpoints
│   ├── models/                 # Data transformers
│   ├── utils/                  # Utilities (logging, retry)
│   └── middleware/             # Express middleware
├── frontend/                   # React application
│   ├── package.json           # Frontend dependencies
│   ├── src/
│   │   ├── components/        # React components
│   │   ├── services/          # API clients
│   │   ├── hooks/             # Custom hooks
│   │   └── styles/            # Tailwind CSS
└── logs/                      # Application logs
```

## 🛠️ Development

### Backend Development
```bash
# Start backend in development mode
npm run dev

# View logs
tail -f logs/combined.log
```

### Frontend Development
```bash
# Start frontend development server
cd frontend
npm run dev

# Build for production
npm run build
```

### Database Development
```bash
# Check Supabase status
supabase status

# View database in browser
# Open the Studio URL from supabase status
```

## 🚢 Production Deployment

### Environment Variables for Production
```env
NODE_ENV=production
SQUARE_ENVIRONMENT=production
# Use your actual production Square credentials
# Use cloud Supabase URL and keys
```

### Build and Start
```bash
# Build frontend
cd frontend && npm run build && cd ..

# Start in production mode
npm start
```

## 🔒 Security Best Practices

### Production Deployment
- Use environment variables for all secrets
- Enable HTTPS with SSL certificates  
- Configure firewall rules
- Regular security updates

### API Security
- Rate limiting enabled by default
- Input validation and sanitization
- Structured error handling

### Data Protection
- All credentials stored securely
- Audit logging for all operations
- No sensitive data in logs

## ⚡ Performance Tips

### For Large Datasets
- Start with recent data sync first
- Use historical sync for older data
- Monitor memory usage during sync
- Adjust batch sizes if needed

### Database Optimization
- Indexes are created automatically
- Regular VACUUM operations recommended
- Monitor query performance

## 🐛 Troubleshooting

### Common Issues

**"Connection failed" errors:**
- Check API keys are correct
- Verify Supabase is running (`supabase start`)
- Check network connectivity

**"Table does not exist" errors:**
- Verify your Supabase has the required tables
- Check table names in Supabase Studio
- Ensure proper permissions

**Sync fails or stops:**
- Check logs in `logs/` directory
- Verify Square API rate limits
- Check available disk space

### Getting Help
- Check log files in `logs/` directory
- Review API documentation at `/api/v1/health`
- Test individual components via dashboard

## 📈 Business Value

### Immediate Benefits
- **Complete Order History**: All transactions in queryable format
- **Real-time Analytics**: Live business intelligence dashboard
- **Data Export**: CSV/JSON export for external tools
- **Automated Sync**: Set-and-forget data pipeline

### Advanced Analytics Potential
- **Sales Trends**: Daily, weekly, monthly patterns
- **Product Performance**: Best/worst selling items
- **Customer Insights**: Purchase behavior analysis
- **Tax Reporting**: Detailed tax breakdowns
- **Inventory Optimization**: Data-driven inventory decisions

## 🎯 Next Steps

1. **Configure your environment** with real Square credentials
2. **Test with a small sync** (1-2 days) first
3. **Run full historical sync** to load all your data
4. **Start building analytics** on top of your data
5. **Consider extending** to other platforms (Shopify, etc.)

---

**Ready to transform your business data?** This is a production-ready, professional-grade solution that will give you complete control over your Square data! 🚀

## 📞 Support

For issues or questions:
- Check the logs in `logs/` directory
- Use the built-in health checks
- Review this documentation
- Test connections via the dashboard

---

*Last Updated: July 14, 2025*  
*Status: Production Ready*