# HoME Management System
**Hostel Asset and Maintenance Management System (HoME) for IIT Tirupati**

HoME is an integrated software platform engineered for IIT Tirupati to digitize hostel asset inventories, room checkout inspections, damage reporting, photograph records, and maintenance lifecycles.

---

## 📁 Repository Overview

```
home_app/
├── PRD.md                     # Product Requirements Document
├── PROJECT_ARCHITECTURE.md    # System Architecture, Data Flow & Security
├── PROJECT_CONTEXT.md         # College & Institutional Domain Context
├── package.json               # Root convenience runner
├── .gitignore                 # Top-level git ignore rules
└── backend/                   # Express.js REST API Service
    ├── src/
    │   ├── server.js          # Server entry point & startup
    │   ├── app.js             # Express application & routing
    │   ├── config/            # MongoDB, Firebase Admin, Cloudinary
    │   ├── middleware/        # Authenticate, Authorize, Upload, ErrorHandler
    │   ├── models/            # User, Hostel, Room, Asset, Inspection, MaintenanceRequest
    │   ├── routes/            # Hostels, Rooms, Assets, Inspections, Maintenance, Reports, Users
    │   └── utils/             # Inspection checklist processor & validation utilities
    ├── scripts/
    │   └── bootstrap-admin.js # Administrator provisioning CLI script
    ├── tests/                 # Lightweight unit & integration tests (Node.js test runner)
    ├── .env.example           # Environment template
    ├── package.json           # Backend dependencies and scripts
    └── README.md              # Complete backend setup & API documentation
```

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
# From workspace root
npm install --prefix backend
```

### 2. Configure Environment
```bash
# In backend/
cd backend
cp .env.example .env
# Edit .env with your MongoDB, Firebase, and Cloudinary keys
```

### 3. Run Automated Tests
```bash
# Can be run from root or backend/
npm test
```
All 48 unit and integration tests execute offline in ~2 seconds using Node's native test runner and test doubles.

### 4. Bootstrap Initial Admin
```bash
npm run bootstrap:admin -- <FIREBASE_UID>
```

### 5. Start the Server
```bash
npm start
# Server listens on http://localhost:3000
# Health check: http://localhost:3000/api/health
```

For full API documentation, permissions matrix, and curl examples, see [backend/README.md](file:///c:/Users/shrey/Music/home_app/backend/README.md).
