# Master Architecture Plan: Square Business Intelligence Ecosystem

## 🎯 Vision
Build a comprehensive business intelligence system centered around Square POS data, with multiple specialized tools feeding into a central Supabase database. All tools feature GUI interfaces for ease of use.

## 🏗️ System Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      Supabase Database (Central Data Hub)                     │
├─────────────────────────────────────────────────────────────────────────────┤
│  Core Tables:                                                                 │
│  • orders, line_items, fulfillments     (Square sync data)                  │
│  • items, categories, taxes, discounts   (Catalog data)                     │
│  • scanned_invoices, invoice_line_items (OCR scanner data)                  │
│  • audit_log                            (Cross-tool tracking)               │
└─────────────────────────▲────────────────▲────────────────▲───────────────┘
                          │                │                │
        ┌─────────────────┴───┐  ┌────────┴────────┐  ┌───┴─────────────────┐
        │ Tool #1:            │  │ Tool #2:         │  │ Tool #3:            │
        │ Square Sync Pro     │  │ Invoice Scanner  │  │ Analytics Dashboard │
        └─────────────────────┘  └─────────────────┘  └─────────────────────┘
```

## 📦 Tool #1: Square Data Sync Pro (Current Project)

### Purpose
Continuous synchronization of Square POS data to Supabase for business intelligence.

### Current Status
- ✅ Basic order sync working
- ✅ Real-time WebSocket updates
- ✅ GUI dashboard for monitoring
- ⚠️ Line items sync needs fixing
- ❌ Webhook support not implemented
- ❌ Catalog sync not implemented

### Required Enhancements

#### Phase 1: Fix & Enhance Current Sync (Priority: HIGH)
- [ ] Fix line items sync issue
- [ ] Add comprehensive error logging
- [ ] Implement retry mechanism for failed syncs
- [ ] Add sync history tracking

#### Phase 2: Webhook Integration (Priority: HIGH)
```javascript
// New endpoints needed:
POST /api/v1/webhooks/square
- Verify webhook signature
- Process real-time events
- Queue for processing

// Event types to handle:
- order.created
- order.updated
- payment.created
- catalog.updated
```

#### Phase 3: Catalog Sync (Priority: HIGH)
```javascript
// New sync types:
- Items (with variations, modifiers)
- Categories (hierarchical)
- Discounts (all types)
- Taxes (rates and rules)
- Modifier lists
- Custom attributes
```

#### Phase 4: Continuous Operation Mode
- [ ] Implement scheduled incremental syncs
- [ ] Add health monitoring
- [ ] Auto-recovery from failures
- [ ] Performance optimization for large datasets

### Database Schema Additions
```sql
-- Catalog tables
CREATE TABLE items (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  category_id TEXT,
  sku TEXT,
  barcode TEXT,
  price_amount INTEGER,
  visibility TEXT,
  available_online BOOLEAN,
  available_for_pickup BOOLEAN,
  created_at TIMESTAMP,
  updated_at TIMESTAMP,
  source TEXT DEFAULT 'square',
  sync_session_id TEXT
);

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  parent_id TEXT REFERENCES categories(id),
  path_to_root TEXT[], -- Array of parent IDs
  created_at TIMESTAMP,
  updated_at TIMESTAMP
);

-- Add indexes for performance
CREATE INDEX idx_items_category ON items(category_id);
CREATE INDEX idx_items_sku ON items(sku);
CREATE INDEX idx_items_barcode ON items(barcode);
```

## 🔍 Tool #2: Invoice Scanner OCR System

### Purpose
Scan physical invoices, perform OCR, match against catalog data, and store in database.

### Key Features
- [ ] Web interface for uploading invoice images
- [ ] OCR processing (Google Vision API / Tesseract)
- [ ] Intelligent catalog matching using fuzzy search
- [ ] User review interface for verification
- [ ] Batch processing capabilities

### Technical Architecture
```
invoice-scanner-ocr/
├── package.json
├── CLAUDE.md
├── server.js
├── src/
│   ├── services/
│   │   ├── ocr-service.js         # OCR processing
│   │   ├── catalog-matcher.js     # Match items to catalog
│   │   ├── database.js            # Supabase connection
│   │   └── image-processor.js     # Image optimization
│   ├── routes/
│   │   ├── upload.js              # Handle file uploads
│   │   ├── scan.js                # OCR endpoints
│   │   └── review.js              # Review interface API
│   └── workers/
│       └── ocr-queue.js           # Background OCR processing
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Scanner.jsx        # Upload interface
│   │   │   ├── Reviewer.jsx       # Review & verify
│   │   │   └── Dashboard.jsx      # Processing status
│   │   └── App.jsx
│   └── package.json
└── docker-compose.yml
```

### Database Tables
```sql
CREATE TABLE scanned_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_name TEXT,
  vendor_id TEXT,
  invoice_number TEXT,
  invoice_date DATE,
  total_amount DECIMAL(10,2),
  scan_image_url TEXT,
  ocr_raw_text TEXT,
  ocr_confidence DECIMAL(3,2),
  processed_data JSONB,
  status TEXT CHECK (status IN ('pending', 'processing', 'review', 'completed', 'error')),
  scanned_at TIMESTAMP DEFAULT NOW(),
  reviewed_at TIMESTAMP,
  reviewed_by TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE invoice_line_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES scanned_invoices(id) ON DELETE CASCADE,
  line_number INTEGER,
  item_id TEXT REFERENCES items(id),
  raw_text TEXT,
  parsed_description TEXT,
  quantity DECIMAL(10,3),
  unit_price DECIMAL(10,2),
  total_price DECIMAL(10,2),
  matched_confidence DECIMAL(3,2),
  match_method TEXT, -- 'barcode', 'sku', 'name_fuzzy', 'manual'
  user_verified BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_invoices_status ON scanned_invoices(status);
CREATE INDEX idx_invoices_vendor ON scanned_invoices(vendor_id);
CREATE INDEX idx_line_items_invoice ON invoice_line_items(invoice_id);
```

### Integration Points
1. **Catalog Lookup**: Read-only access to items, categories from Square sync
2. **Real-time Updates**: Subscribe to catalog changes via Supabase realtime
3. **Vendor Matching**: Link vendors to Square customers when possible

## 📊 Tool #3: Analytics Dashboard

### Purpose
Unified business intelligence dashboard combining data from all sources.

### Key Features
- [ ] Real-time sales monitoring
- [ ] Inventory tracking across Square and invoices
- [ ] Profit margin analysis
- [ ] Vendor performance metrics
- [ ] Category performance
- [ ] Custom report builder

### Database Views
```sql
-- Unified inventory view
CREATE VIEW inventory_summary AS
SELECT 
  i.id,
  i.name,
  i.sku,
  COALESCE(sq.quantity_sold, 0) as square_sold,
  COALESCE(inv.quantity_purchased, 0) as invoice_purchased,
  COALESCE(inv.quantity_purchased, 0) - COALESCE(sq.quantity_sold, 0) as estimated_on_hand
FROM items i
LEFT JOIN (
  SELECT item_id, SUM(quantity) as quantity_sold
  FROM line_items
  GROUP BY item_id
) sq ON i.id = sq.item_id
LEFT JOIN (
  SELECT item_id, SUM(quantity) as quantity_purchased
  FROM invoice_line_items
  WHERE user_verified = true
  GROUP BY item_id
) inv ON i.id = inv.item_id;

-- Sales performance view
CREATE VIEW sales_performance AS
SELECT 
  DATE_TRUNC('day', created_at) as date,
  COUNT(DISTINCT id) as order_count,
  SUM(total_amount) as total_sales,
  AVG(total_amount) as average_order_value
FROM orders
GROUP BY DATE_TRUNC('day', created_at);
```

## 🔐 Security & Access Control

### Database Security
```sql
-- Row Level Security policies
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE scanned_invoices ENABLE ROW LEVEL SECURITY;

-- Square sync can write to catalog tables
CREATE POLICY "square_sync_catalog_write" ON items
  FOR ALL USING (auth.jwt() ->> 'app_name' = 'square-sync');

-- Invoice scanner can only read catalog
CREATE POLICY "invoice_scanner_catalog_read" ON items
  FOR SELECT USING (auth.jwt() ->> 'app_name' = 'invoice-scanner');

-- Audit all changes
CREATE OR REPLACE FUNCTION audit_trigger()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_log (table_name, record_id, action, changed_by, old_values, new_values)
  VALUES (
    TG_TABLE_NAME,
    NEW.id,
    TG_OP,
    current_setting('app.name', true),
    to_jsonb(OLD),
    to_jsonb(NEW)
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

### API Security
- Each tool has its own API key
- Rate limiting per tool
- Webhook signature verification
- CORS configuration per tool

## 🚀 Deployment Strategy

### Infrastructure
```yaml
# docker-compose.yml (Production)
version: '3.8'

services:
  # Tool 1: Square Sync
  square-sync:
    image: square-sync-pro:latest
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${SUPABASE_URL}
      - SQUARE_WEBHOOK_SIGNATURE=${SQUARE_WEBHOOK_SIGNATURE}
    ports:
      - "3001:3001"
    restart: always
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3001/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  # Tool 2: Invoice Scanner
  invoice-scanner:
    image: invoice-scanner:latest
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${SUPABASE_URL}
      - GOOGLE_VISION_API_KEY=${GOOGLE_VISION_API_KEY}
    ports:
      - "3002:3002"
    restart: always

  # Tool 3: Analytics Dashboard
  analytics:
    image: analytics-dashboard:latest
    environment:
      - NODE_ENV=production
      - DATABASE_URL=${SUPABASE_URL}
    ports:
      - "3003:3003"
    restart: always

  # Reverse Proxy
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - square-sync
      - invoice-scanner
      - analytics
```

### Monitoring
- **Uptime**: UptimeRobot for each service
- **Logs**: Centralized logging with timestamps
- **Alerts**: Email/SMS for critical failures
- **Metrics**: Track sync performance, OCR accuracy

## 📅 Implementation Timeline

### Month 1: Foundation
- Week 1-2: Fix Square Sync line items issue, add catalog sync
- Week 3: Implement webhook support
- Week 4: Deploy enhanced Square Sync to production

### Month 2: Invoice Scanner
- Week 1: Build basic OCR service
- Week 2: Implement catalog matching
- Week 3: Create review interface
- Week 4: Testing and deployment

### Month 3: Analytics & Polish
- Week 1-2: Build analytics dashboard
- Week 3: Integration testing across all tools
- Week 4: Performance optimization

## 🔄 Continuous Improvements

### Regular Tasks
- [ ] Weekly database backups
- [ ] Monthly performance reviews
- [ ] Quarterly security audits
- [ ] Regular Square API updates

### Future Enhancements
- [ ] Machine learning for better OCR matching
- [ ].AI-powered inventory predictions
- [ ] Mobile apps for scanning
- [ ] Multi-location support
- [ ] Integration with accounting software

## 📝 Development Guidelines

### Code Standards
- All tools use Node.js/Express backend
- React frontends with consistent UI
- Shared component library
- Comprehensive error handling
- Detailed logging

### Testing Requirements
- Unit tests for critical functions
- Integration tests for database operations
- End-to-end tests for user workflows
- Load testing for production readiness

### Documentation
- Each tool has its own CLAUDE.md
- API documentation with examples
- User guides with screenshots
- Troubleshooting guides

## 🎯 Success Metrics

### Technical Metrics
- 99.9% uptime for all services
- < 2 second response time
- < 0.1% sync failure rate
- > 95% OCR accuracy

### Business Metrics
- Complete sales data capture
- Accurate inventory tracking
- Time saved on manual entry
- Improved decision making

---

**Last Updated**: [Current Date]
**Version**: 1.0
**Owner**: [Your Name]
**Status**: In Development