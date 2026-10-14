# Project Architecture: HoME Management System

```
  +--------------------------------------------------------------+
  |              HoME Backend Service (Express.js)               |
  |                                                              |
  |  +--------------------+             +---------------------+  |
  |  |  Firebase Auth     |             |  Cloudinary         |  |
  |  |  Admin SDK         |             |  SDK                |  |
  |  |  (Identity & JWT)  |             |  (Private Media)    |  |
  |  +---------^----------+             +----------^----------+  |
  |            |                                   |             |
  |  +---------+----------+             +----------+----------+  |
  |  | Authentication     |             | Streaming Upload    |  |
  |  | Middleware         |             | & Retrieval         |  |
  |  +---------+----------+             +----------+----------+  |
  |            |                                   |             |
  |  +---------v-----------------------------------v----------+  |
  |  |               Express Routing & Controllers            |  |
  |  |     (Hostels, Rooms, Assets, Inspections, Reports)     |  |
  |  +-----------------------------+--------------------------+  |
  |                                |                             |
  |                     +----------v----------+                  |
  |                     |  Mongoose Models    |                  |
  |                     |  & Data Integrity   |                  |
  |                     +----------+----------+                  |
  +--------------------------------|-----------------------------+
                                   |
                                   v
                        +---------------------+
                        |   MongoDB Database  |
                        |   (Atlas / Local)   |
                        +---------------------+
```

---

## 1. Architectural Overview & Component Responsibilities

The system is organized into modular tiers following clean Node.js ES Module conventions:

### 1.1 Entry Point & Application Configuration
- `src/server.js`: Connects to MongoDB, verifies critical configuration, and binds the Express server to the designated port.
- `src/app.js`: Configures security middleware (`helmet`, `cors`), parses incoming payloads (`express.json()`), mounts API routes under `/api`, and applies centralized error handling.
- `src/config/`:
  - `mongodb.js`: Manages Mongoose connection lifecycle, handles reconnection events, and provides session utilities for transactions.
  - `firebase.js`: Initializes Firebase Admin SDK using Application Default Credentials or service account JSON.
  - `cloudinary.js`: Configures Cloudinary SDK using API credentials for streaming uploads and signed resource generation.

### 1.2 Middleware Layer
- `middleware/authenticate.js`: Intercepts `Authorization: Bearer <token>`, verifies the JWT with Firebase Admin SDK, extracts `uid`, queries MongoDB for an active user record, and attaches `req.user`.
- `middleware/authorize.js`: Enforces role-based access control (`HOSTEL_ADMIN`, `WARDEN`, `SECURITY`) and verifies hostel assignment permissions (`assignedHostelIds`) against target database resources.
- `middleware/upload.js`: Configures Multer with `memoryStorage()`, enforcing a 7MB limit, max 5 files, and strict MIME type checks (`image/jpeg`, `image/png`, `image/webp`).
- `middleware/errorHandler.js`: Centralized error-handling middleware that maps syntax errors, Mongoose Cast/Validation errors, Multer errors, and custom API errors into uniform JSON responses.

### 1.3 Data Access Layer (Mongoose Models)
- `models/User.js`: Application profiles mapping Firebase UIDs to roles and assigned hostels.
- `models/Hostel.js`: Hostel records with deactivation flags.
- `models/Room.js`: Rooms tied to hostels with compound uniqueness on `(hostelId, roomNumber)`.
- `models/Asset.js`: Room-level inventory items tracking quantities and conditions.
- `models/Inspection.js`: Immutable checkout records, validated checklist snapshots, computed results (`PASS`/`FAIL`), and Cloudinary photo metadata.
- `models/MaintenanceRequest.js`: Maintenance tickets spawned automatically by inspections or logged manually.

### 1.4 Business Logic & Utilities
- `utils/inspection.js`: Pure functions for checkout checklist completeness verification, asset snapshot generation, and server-side PASS/FAIL calculation.
- `utils/validation.js`: Reusable validation helpers (MongoDB ObjectId verification, positive integer checks, enum bounds).

---

## 2. Authentication & Authorization Flow

```
Client (App / Dashboard)
       |
       | 1. HTTP Request with Header: "Authorization: Bearer <firebase-id-token>"
       v
authenticate Middleware
       |
       | 2. firebaseAdmin.auth().verifyIdToken(token)
       |    --> Validates signature, expiration, and issuer
       |
       | 3. User.findOne({ firebaseUid: decoded.uid, isActive: true })
       |    --> Retrieves role & assignedHostelIds from MongoDB
       |
       | 4. Attaches req.user = { _id, firebaseUid, role, assignedHostelIds, ... }
       v
authorize Middleware
       |
       | 5. Checks if req.user.role meets route requirements
       | 6. Checks if target resource belongs to req.user.assignedHostelIds
       v
Route Handler (Controller)
```

### Decoupling Identity and Authorization
- Firebase Authentication is strictly an identity provider (authenticates who the user is).
- MongoDB is the single source of truth for authorization (what the user is permitted to do).
- Neither client headers nor request bodies are trusted to claim roles or hostel assignments.

---

## 3. Transaction-Safe Checkout Inspection Flow

```
1. Client submits: POST /api/inspections with { hostelId, roomId, checklist: [...] }
2. Server verifies room exists and user is assigned to room's hostel.
3. Server queries all active assets for roomId in MongoDB.
4. Server asserts checklist matches room assets 1:1 (rejects duplicates & extraneous assets).
5. Server computes result:
   - If any condition is DAMAGED or NOT_WORKING -> FAIL
   - Otherwise -> PASS
6. Atomic Execution (MongoDB Transaction):
   a. Create and save Inspection document with asset snapshot.
   b. Bulk update Asset documents to observed conditions.
   c. If DAMAGED or NOT_WORKING, spawn MaintenanceRequest documents in PENDING status.
7. Return 201 Created with created inspection and maintenance records.
```

---

## 4. Secure Media Architecture (Cloudinary)

Inspection photographs often contain sensitive room views or student property. The system enforces strict access control:
1. **Direct In-Memory Streaming:** Photos uploaded via `multipart/form-data` are buffered in memory and piped directly to Cloudinary using `cloudinary.v2.uploader.upload_stream`. No files are written to disk.
2. **Deterministic Folder & Public ID:** Public IDs are generated server-side using cryptographically secure UUIDs (`home-management/inspections/<inspectionId>/<uuid>`).
3. **Authenticated Delivery:** Uploaded assets are marked as private/authenticated.
4. **Proxied Streaming Retrieval:** Clients retrieve photos via `GET /api/inspections/:inspectionId/photos/:photoId`. The backend authorizes the user against the parent hostel before streaming the image buffer or issuing a short-lived signed URL.
