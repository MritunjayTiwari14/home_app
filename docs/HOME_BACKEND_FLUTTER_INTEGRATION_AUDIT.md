# HoME Management System: Backend & Flutter UI Integration Audit Report

**Prepared For:** IIT Tirupati Coding Club & Hostel Administration  
**Project:** HoME Management System (Hostel Asset & Maintenance Management)  
**Author:** Senior Full-Stack Software Engineer, Flutter Architect & Integration Auditor  
**Date:** October 28, 2026  
**Status:** Complete Technical Integration Audit & Actionable Implementation Roadmap  

---

## 1. Executive Summary

An exhaustive technical integration audit was conducted between the local backend REST API service (located at `backend/`) and the Flutter mobile reference repository (`GreatTejas/HoME-App`).

### Overall Compatibility Assessment
The current compatibility between the local backend and the Flutter reference repository is **Incompatible without Architectural Adaptation**.

The root cause of this divergence is historical: the Flutter reference repository was originally scaffolded alongside an experimental, prototype MySQL/Sequelize backend (retained in `HoME-App/server/`). That prototype assumed auto-incrementing integer IDs, client-side direct uploads to Cloudinary via presigned signatures, freeform JSON checklist objects (`{'Ceiling fan': 'Good'}`), physical canvas signatures from students and security, and flat roles (`admin`, `home office`, `warden`, `security`, `secratery`).

Conversely, the current workspace backend is an enterprise-grade, clean Node.js ES-module application designed strictly around MongoDB (Mongoose 9.x), Firebase Authentication (Admin SDK 14.x), Express 5.x, and server-proxied Cloudinary media streams. It enforces rigorous institutional business logic:
- Referential asset inventories (`Asset.js`) with discrete quantities and strict condition enums (`UNKNOWN`, `WORKING`, `NOT_WORKING`, `GOOD`, `DAMAGED`).
- Atomic checkout inspections requiring a 1:1 match with active room assets.
- Automated generation of `MaintenanceRequest` documents when damages are observed.
- Scoped multi-tenant authorization (`HOSTEL_ADMIN`, `WARDEN`, `SECURITY`) restricting staff to assigned hostels.

### Primary Blockers to Immediate Integration
1. **Zero Real Network / Firebase Integration in Flutter:** The UI reference repository contains neither an HTTP client (`http` or `dio`) nor Firebase client packages (`firebase_core`, `firebase_auth`). Every screen in `HoME-App` operates entirely on hardcoded mock strings, `Future.delayed()` timers, and local `StatefulWidget` states.
2. **Missing Backend Current User Profile Endpoint (`GET /api/users/me`):** In `backend/src/routes/users.js`, all user routes are protected by `router.use(authenticate, requireRole('HOSTEL_ADMIN'))`. When a `WARDEN` or `SECURITY` user authenticates via Firebase, there is no unprivileged endpoint for them to fetch their MongoDB user profile (`role`, `assignedHostelIds`, `displayName`).
3. **Data Model & Checklist Incompatibility:** The UI inspection form presents 3 hardcoded string items with 3 conditions (`Good`, `Fair`, `Damaged`), whereas the backend mandates a complete list of 24-character hexadecimal MongoDB `assetId` references matching all active room assets, evaluated against backend enums (`UNKNOWN`, `WORKING`, `NOT_WORKING`, `GOOD`, `DAMAGED`).
4. **Media Architecture Mismatch:** The UI captures both photos and walkthrough videos (`image_picker` camera/video), and previously anticipated direct Cloudinary signature posts. The backend exclusively accepts up to 5 image files (`image/jpeg`, `image/png`, `image/webp`) under multipart field name `photos` piped through `POST /api/inspections/:inspectionId/photos`. Walkthrough videos are rejected with HTTP 400.
5. **Significant UI Feature Surface Deficit:** The Flutter app currently implements only 4 screens (Login, Room List, Room Detail, and Inspection Form). It has 0 screens for Hostel selection, Room Asset inventories, Maintenance requests, Status transitions, Administrative Reports, or User management.

### Feasibility & Strategic Recommendation
While the Flutter reference repository cannot be connected to the backend as-is, **the presentation styling, color tokens (`#173D32`), card designs, custom signature modal, and routing skeleton (`go_router`) are well-crafted and reusable**. 

A complete rewrite from scratch is **not** necessary. Instead, the project should retain the existing UI aesthetic while introducing a robust domain architecture (Riverpod or Provider, Dio/Http networking, Firebase Auth, and canonical Dart data models) and implementing a single missing backend endpoint (`GET /api/users/me`).

---

## 2. Inspected Sources

### Local Backend Codebase
- **Workspace Location:** `c:\Users\shrey\Music\home_app`
- **Backend Subdirectory:** `c:\Users\shrey\Music\home_app\backend`
- **Version Control:** Git repository (`https://github.com/MritunjayTiwari14/home_app.git`), branch `main`, working tree clean.
- **Key Files Inspected:**
  - `backend/package.json`
  - `backend/src/server.js`
  - `backend/src/app.js`
  - `backend/src/config/mongodb.js`, `firebase.js`, `cloudinary.js`
  - `backend/src/middleware/authenticate.js`, `authorize.js`, `upload.js`, `errorHandler.js`
  - `backend/src/models/User.js`, `Hostel.js`, `Room.js`, `Asset.js`, `Inspection.js`, `MaintenanceRequest.js`
  - `backend/src/routes/hostels.js`, `rooms.js`, `assets.js`, `inspections.js`, `maintenance.js`, `reports.js`, `users.js`
  - `backend/src/utils/inspection.js`, `validation.js`
  - `backend/scripts/bootstrap-admin.js`
  - `backend/tests/unit/*.test.js` & `backend/tests/integration/*.test.js`

### Remote Flutter UI Reference Repository
- **Repository URL:** `https://github.com/GreatTejas/HoME-App`
- **Inspection Clone Location:** `C:\Users\shrey\.gemini\antigravity\brain\686e7822-f590-4c85-a42f-80d3bf47147c\scratch\HoME-App`
- **Inspected Commit SHA:** `c2e185838f04bdbe37c84e30c91122c1de988d8e`
- **Branch:** `main` (Author: GreatTejas, Date: Wed Jul 29 10:10:22 2026 +0530)
- **Key Files Inspected:**
  - `pubspec.yaml` & `pubspec.lock`
  - `analysis_options.yaml`
  - `lib/main.dart`
  - `lib/core/router/app_router.dart`
  - `lib/features/auth/presentation/login_screen.dart`
  - `lib/features/hostel/presentation/room_list_screen.dart`
  - `lib/features/hostel/presentation/room_detail_screen.dart`
  - `lib/features/inspection/presentation/inspection_form_screen.dart`
  - `android/app/build.gradle.kts`, `android/app/src/main/AndroidManifest.xml`
  - `test/widget_test.dart`, `test/tester_token.html`
  - `server/` (Legacy MySQL / Sequelize backend prototype embedded in reference repo)

---

## 3. Actual Backend Architecture

### 3.1 Technology Stack & Runtime
- **Runtime:** Node.js (ES Modules, `"type": "module"`)
- **Web Framework:** Express.js `^5.3.0`
- **Database:** MongoDB via Mongoose `^9.11.4`
- **Authentication & Identity:** Firebase Authentication (Admin SDK `^14.5.0`)
- **Media Storage:** Cloudinary `^2.11.0` via Multer `^2.5.0` (in-memory buffering)
- **Security:** Helmet `^8.3.0`, CORS `^2.8.6`
- **Test Runner:** Native Node.js Test Runner (`node --test`) with Supertest `^7.3.1`

### 3.2 Implemented Endpoints & Role Authorization

All protected routes mandate `Authorization: Bearer <firebase-id-token>`.

| Route Path | Method | Middleware & Role Access | Request Payload / Params | Response Format | Status |
|---|---|---|---|---|---|
| `/api/health` | `GET` | Public | None | `{ status, timestamp, uptime, service }` | Implemented & Verified |
| `/api/hostels` | `GET` | `authenticate`<br>All Roles (`HOSTEL_ADMIN`: all; Staff: assigned) | Query: `page`, `limit`, `isActive` | `{ success: true, data: { hostels: [...], pagination: {...} } }` | Implemented & Verified |
| `/api/hostels` | `POST` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | JSON: `{ name, hostelId?, isActive? }` | `{ success: true, data: { hostel } }` (HTTP 201) | Implemented & Verified |
| `/api/hostels/:hostelId` | `GET` | `authenticate`, `userHasHostelAccess` | Path: `hostelId` | `{ success: true, data: { hostel } }` | Implemented & Verified |
| `/api/hostels/:hostelId` | `PATCH` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Path: `hostelId`<br>JSON: `{ name?, hostelId?, isActive? }` | `{ success: true, data: { hostel } }` | Implemented & Verified |
| `/api/hostels/:hostelId/rooms` | `GET` | `authenticate`, `userHasHostelAccess` | Path: `hostelId`<br>Query: `page`, `limit`, `isActive` | `{ success: true, data: { rooms: [...], pagination: {...} } }` | Implemented & Verified |
| `/api/hostels/:hostelId/rooms` | `POST` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Path: `hostelId`<br>JSON: `{ roomNumber, assignedStudentIds?, isActive? }` | `{ success: true, data: { room } }` (HTTP 201) | Implemented & Verified |
| `/api/rooms/:roomId` | `GET` | `authenticate`, `userHasHostelAccess` | Path: `roomId` | `{ success: true, data: { room } }` | Implemented & Verified |
| `/api/rooms/:roomId` | `PATCH` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Path: `roomId`<br>JSON: `{ roomNumber?, assignedStudentIds?, isActive? }` | `{ success: true, data: { room } }` | Implemented & Verified |
| `/api/rooms/:roomId/assets` | `GET` | `authenticate`, `userHasHostelAccess` | Path: `roomId`<br>Query: `page`, `limit`, `isActive` | `{ success: true, data: { assets: [...], pagination: {...} } }` | Implemented & Verified |
| `/api/rooms/:roomId/assets` | `POST` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Path: `roomId`<br>JSON: `{ name, quantity, condition?, isActive? }` | `{ success: true, data: { asset } }` (HTTP 201) | Implemented & Verified |
| `/api/assets/:assetId` | `GET` | `authenticate`, `userHasHostelAccess` | Path: `assetId` | `{ success: true, data: { asset } }` | Implemented & Verified |
| `/api/assets/:assetId` | `PATCH` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Path: `assetId`<br>JSON: `{ name?, quantity?, condition?, isActive? }` | `{ success: true, data: { asset } }` | Implemented & Verified |
| `/api/inspections` | `POST` | `authenticate`, `requireRole('HOSTEL_ADMIN', 'WARDEN', 'SECURITY')` | JSON: `{ hostelId, roomId, inspectionType?, checklist: [{ assetId, observedCondition, note? }] }` | `{ success: true, data: { inspection, maintenanceRequestsCreated: [...] } }` (HTTP 201) | Implemented & Verified |
| `/api/inspections` | `GET` | `authenticate`<br>Staff restricted to assigned hostels | Query: `hostelId?`, `roomId?`, `result?`, `page`, `limit` | `{ success: true, data: { inspections: [...], pagination: {...} } }` | Implemented & Verified |
| `/api/inspections/:inspectionId` | `GET` | `authenticate`, `userHasHostelAccess` | Path: `inspectionId` | `{ success: true, data: { inspection } }` | Implemented & Verified |
| `/api/inspections/:inspectionId/photos` | `POST` | `authenticate`, `userHasHostelAccess` | Path: `inspectionId`<br>Multipart field: `photos` (max 5 images, ≤7MB each) | `{ success: true, data: { uploadedCount, photos: [...] } }` (HTTP 201) | Implemented & Verified |
| `/api/inspections/:inspectionId/photos/:photoId` | `GET` | `authenticate`, `userHasHostelAccess` | Path: `inspectionId`, `photoId`<br>Query: `format=json` or `redirect=true` or default stream | Binary image stream OR JSON `{ photoId, format, mimeType, size, signedUrl }` | Implemented & Verified |
| `/api/maintenance-requests` | `POST` | `authenticate`, `requireRole('HOSTEL_ADMIN', 'WARDEN', 'SECURITY')` | JSON: `{ hostelId, roomId, assetId, description }` | `{ success: true, data: { maintenanceRequest } }` (HTTP 201) | Implemented & Verified |
| `/api/maintenance-requests` | `GET` | `authenticate`<br>Staff restricted to assigned hostels | Query: `hostelId?`, `roomId?`, `assetId?`, `status?`, `page`, `limit` | `{ success: true, data: { maintenanceRequests: [...], pagination: {...} } }` | Implemented & Verified |
| `/api/maintenance-requests/:requestId` | `GET` | `authenticate`, `userHasHostelAccess` | Path: `requestId` | `{ success: true, data: { maintenanceRequest } }` | Implemented & Verified |
| `/api/maintenance-requests/:requestId` | `PATCH` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Path: `requestId`<br>JSON: `{ status?, description? }` | `{ success: true, data: { maintenanceRequest } }` | Implemented & Verified |
| `/api/reports/rooms/:roomId/assets` | `GET` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Path: `roomId` | `{ success: true, data: { room, summary: { totalAssetRecords, totalPhysicalQuantity, conditionBreakdown }, assets } }` | Implemented & Verified |
| `/api/reports/hostels/:hostelId/inventory` | `GET` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Path: `hostelId` | `{ success: true, data: { hostel, inventorySummary: { totalRooms, activeRooms, totalAssetRecords, totalPhysicalAssetQuantity, conditionCounts } } }` | Implemented & Verified |
| `/api/reports/maintenance` | `GET` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Query: `hostelId?`, `status?`, `page`, `limit` | `{ success: true, data: { summary: { totalRequests, byStatus }, maintenanceRequests, pagination } }` | Implemented & Verified |
| `/api/users` | `GET` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Query: `role?`, `isActive?`, `page`, `limit` | `{ success: true, data: { users: [...], pagination } }` | Implemented & Verified |
| `/api/users` | `POST` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | JSON: `{ firebaseUid, displayName?, email?, phoneNumber?, role, assignedHostelIds? }` | `{ success: true, data: { user } }` (HTTP 201) | Implemented & Verified |
| `/api/users/:uid` | `PATCH` | `authenticate`, `requireRole('HOSTEL_ADMIN')` | Path: `uid` (`firebaseUid` or `_id`)<br>JSON: `{ role?, assignedHostelIds?, isActive?, displayName?, phoneNumber?, email? }` | `{ success: true, data: { user } }` | Implemented & Verified |

### 3.3 Database Models (MongoDB / Mongoose)
1. **`User` (`backend/src/models/User.js`):**
   - Fields: `firebaseUid` (unique string, indexed), `displayName` (string), `email` (string), `phoneNumber` (string), `role` (`'HOSTEL_ADMIN' | 'WARDEN' | 'SECURITY'`), `assignedHostelIds` (`[ObjectId -> Hostel]`), `isActive` (boolean, default true). Timestamps: `createdAt`, `updatedAt`.
2. **`Hostel` (`backend/src/models/Hostel.js`):**
   - Fields: `name` (string, required, indexed), `hostelId` (string, optional campus code), `isActive` (boolean, default true). Timestamps: `createdAt`, `updatedAt`.
3. **`Room` (`backend/src/models/Room.js`):**
   - Fields: `hostelId` (`ObjectId -> Hostel`, required), `roomNumber` (string, required), `assignedStudentIds` (`[String]`), `isActive` (boolean). Compound unique index: `{ hostelId: 1, roomNumber: 1 }`.
4. **`Asset` (`backend/src/models/Asset.js`):**
   - Fields: `hostelId` (`ObjectId -> Hostel`), `roomId` (`ObjectId -> Room`), `name` (lowercase string, e.g. `'fan'`, `'cot'`), `quantity` (positive integer), `condition` (`'UNKNOWN' | 'WORKING' | 'NOT_WORKING' | 'GOOD' | 'DAMAGED'`), `isActive` (boolean).
5. **`Inspection` (`backend/src/models/Inspection.js`):**
   - Fields: `hostelId` (`ObjectId -> Hostel`), `roomId` (`ObjectId -> Room`), `inspectionType` (`'CHECK_OUT'`), `performedByUid` (string), `checklist` (`[{ assetId: ObjectId, assetName: String, observedCondition: String, note: String }]`), `result` (`'PASS' | 'FAIL'`), `photos` (`[{ photoId, inspectionId, publicId, format, mimeType, size, uploadedByUid, uploadedAt, secureUrl }]`), `inspectedAt` (Date).
6. **`MaintenanceRequest` (`backend/src/models/MaintenanceRequest.js`):**
   - Fields: `hostelId` (`ObjectId -> Hostel`), `roomId` (`ObjectId -> Room`), `assetId` (`ObjectId -> Asset`), `inspectionId` (`ObjectId -> Inspection`, optional), `description` (string), `status` (`'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED'`), `reportedByUid` (string). Valid transitions: `PENDING -> APPROVED | REJECTED`, `APPROVED -> COMPLETED | REJECTED`.

### 3.4 Verification & Test Health
Running the automated test suite (`npm test --prefix backend`) executed **48 tests across 21 test suites in 3.18 seconds with 100% pass rate and 0 failures**.

---

## 4. Existing Flutter Architecture

### 4.1 Dependency Analysis (`pubspec.yaml`)
```yaml
environment:
  sdk: ^3.9.2

dependencies:
  flutter:
    sdk: flutter
  cupertino_icons: ^1.0.8
  go_router: ^17.2.3
  image_picker: ^1.2.2

dev_dependencies:
  flutter_test:
    sdk: flutter
  flutter_lints: ^5.0.0
```
- **Networking:** None. No `http`, `dio`, or client library.
- **Authentication:** None. No `firebase_core`, `firebase_auth`, or Google Sign-In.
- **State Management:** None. No `flutter_riverpod`, `provider`, or `bloc`. State is managed strictly via local `setState()`.
- **Media / Signatures:** `image_picker` is present. No canvas signature package is used; signatures are captured via a custom `CustomPainter` implemented directly in Flutter.

### 4.2 Application Structure & Routing (`lib/`)
The reference codebase is organized into basic feature folders:
```
lib/
├── core/
│   └── router/
│       └── app_router.dart
├── features/
│   ├── auth/
│   │   └── presentation/
│   │       └── login_screen.dart
│   ├── hostel/
│   │   └── presentation/
│   │       ├── room_list_screen.dart
│   │       └── room_detail_screen.dart
│   └── inspection/
│       └── presentation/
│           └── inspection_form_screen.dart
└── main.dart
```

### 4.3 Screen-by-Screen UI Inventory

| Screen or feature | Existing implementation | Data required | Current data source | Completion status | Backend dependency |
|---|---|---|---|---|---|
| **Login Screen** (`login_screen.dart`) | UI form with `Hostel ID` textfield (prefilled 'Abheri') and `Password` textfield. Submits via 650ms timer to `/hostels/:id/rooms`. | User credentials / Firebase ID token | Local state (`TextEditingController`); zero authentication | UI-only placeholder | Missing Firebase Auth client; backend requires `Authorization: Bearer <token>` |
| **Hostel Selection** | Non-existent. Directly hardcoded in login textfield. | List of permitted hostels for user | None | Missing | `GET /api/hostels` |
| **Room Register / Listing** (`room_list_screen.dart`) | List with search bar displaying room cards and chevron. Tapping routes to `/hostels/:hostelId/rooms/:roomNumber`. | Room list for hostel | Hardcoded string list `['101', '102', '103', ..., '206']` | Implemented with mock data | `GET /api/hostels/:hostelId/rooms` |
| **Room Details** (`room_detail_screen.dart`) | Header showing Room number, "Last inspection complete" green pill, "Inspection history" card list, and FAB "Add inspection". | Room occupants, status, historical inspections, inventory | Hardcoded tuple records `[('Check-in inspection', '12 Jul 2026', ...), ...]` | Implemented with mock data | `GET /api/rooms/:roomId`, `GET /api/rooms/:roomId/assets`, `GET /api/inspections?roomId=:roomId` |
| **Inspection Form** (`inspection_form_screen.dart`) | Dynamic student textfields, hardcoded condition dropdowns, photo/video buttons, comments, custom signature bottom-sheet cards, submit button. | Active room assets, room ID, hostel ID | Hardcoded map `{'Ceiling fan': 'Good', 'Light fixtures': 'Good', 'Study table': 'Good'}` | Partially implemented | `GET /api/rooms/:roomId/assets`, `POST /api/inspections`, `POST /api/inspections/:id/photos` |
| **Photo / Media Picker** (`inspection_form_screen.dart`) | Camera photo picker and camera video picker via `image_picker`. Previews images in a `Wrap`. | Local image/video files | Camera via `ImagePicker.pickImage` and `ImagePicker.pickVideo` | Partially implemented | `POST /api/inspections/:id/photos` (Images only; videos rejected) |
| **Inspection Photo Viewer** | Non-existent. No gallery or photo retrieval widget. | Inspection photo metadata, signed URL or stream | None | Missing | `GET /api/inspections/:id/photos/:photoId` |
| **Maintenance Request List** | Non-existent. | Maintenance tickets list with status pills | None | Missing | `GET /api/maintenance-requests` |
| **Maintenance Report Issue** | Non-existent as an independent screen. | Room, asset, issue description | None | Missing | `POST /api/maintenance-requests` |
| **Maintenance Status Update** | Non-existent. | Target request ID, status transition | None | Missing | `PATCH /api/maintenance-requests/:requestId` |
| **Admin Reports Dashboard** | Non-existent. | Inventory summaries, room assets, maintenance summaries | None | Missing | `GET /api/reports/hostels/:id/inventory`, `GET /api/reports/maintenance` |
| **User Management** | Non-existent. | Authorized staff list, Firebase UIDs, roles, assigned hostels | None | Missing | `GET /api/users`, `POST /api/users`, `PATCH /api/users/:uid` |

---

## 5. Feature Similarity Matrix

| Capability | Backend implementation | Flutter UI implementation | Compatibility | Required action |
|---|---|---|---|---|
| **User Sign-in** | Firebase ID token verification in `authenticate.js` | Textfield for "Hostel ID" and "Password" in `login_screen.dart` with mock delay | Incompatible | Replace mock login with Firebase Authentication (Email/Password or IIT Tirupati Google SSO). Obtain Firebase ID token. |
| **User Profile & Role Resolution** | MongoDB `User` profile query (`firebaseUid -> role, assignedHostelIds`) | Assumes current hostel is whatever text was entered in login textfield | Incompatible | Backend must expose `GET /api/users/me`. Flutter must query `/api/users/me` after Firebase login to load role and permissions into global state. |
| **Hostel Listing & Selection** | `GET /api/hostels` returns permitted hostels with pagination | Hardcoded single string `'Abheri'` on login screen | Incompatible | Add Hostel selection screen / drawer in Flutter calling `GET /api/hostels`. |
| **Room Listing** | `GET /api/hostels/:hostelId/rooms` returns MongoDB rooms with `roomNumber`, `_id`, `assignedStudentIds` | Displays 12 hardcoded numbers; searches strings locally | Partially compatible | Adapt `RoomListScreen` to bind to `GET /api/hostels/:hostelId/rooms`, passing MongoDB `_id` to detail screen. |
| **Room Asset Inventory** | `GET /api/rooms/:roomId/assets` returns array of asset records (`quantity`, `condition`, `name`, `_id`) | Not present in UI. Room detail only shows mock history logs. | Missing in UI | Add Asset Inventory card section to `RoomDetailScreen` calling `GET /api/rooms/:roomId/assets`. |
| **Inspection Checklist** | Mandates non-empty array of `{ assetId, observedCondition, note }` covering 100% of room assets. Enum: `UNKNOWN`, `WORKING`, `NOT_WORKING`, `GOOD`, `DAMAGED`. | Hardcoded 3 string items (`'Ceiling fan'`, `'Light fixtures'`, `'Study table'`) with dropdown options `Good`, `Fair`, `Damaged`. | Incompatible | Fetch room's active assets dynamically. Map condition values to backend enum (`GOOD`, `WORKING`, `DAMAGED`, `NOT_WORKING`, `UNKNOWN`). Remove `'Fair'`. |
| **Inspection Signatures** | Not stored or required in Mongoose schema `Inspection.js` (legacy artifact from MySQL prototype). | Requires student and security canvas signatures before allowing form save. | Incompatible | Product decision required: Either keep canvas signatures locally as an optional UI confirmation step or update backend schema to store SVG/PNG signature attachments. Recommended: make signatures optional client-side confirmation until backend supports them. |
| **Walkthrough Video** | Backend Multer explicitly rejects non-image MIME types with 400 Bad Request. | Has "Add video" button (`_picker.pickVideo`) and renders video thumbnail. | Incompatible | Remove video recording from checkout inspection UI (or disable button), as backend only supports JPEG, PNG, and WebP images. |
| **Inspection Photo Upload** | `POST /api/inspections/:id/photos` expects multipart form-data with field `photos` (max 5, ≤7MB each). | Local file paths collected in `_photos` list; no upload logic. | Partially compatible | Implement multipart HTTP client upload sending `_photos` to `/api/inspections/:id/photos` immediately following inspection creation. |
| **Automatic Maintenance Trigger** | Backend automatically spawns `MaintenanceRequest` on checkout submit if any asset is `DAMAGED` or `NOT_WORKING`. | UI has no awareness of maintenance requests. | Compatible | Display server-returned `maintenanceRequestsCreated` count in checkout completion dialog. |
| **Maintenance Request Tracking** | Full CRUD endpoints under `/api/maintenance-requests` with strict state machine (`PENDING -> APPROVED -> COMPLETED`). | Completely absent from Flutter UI. | Missing in UI | Build Maintenance feature module in Flutter (List screen, detail screen, and Admin status change buttons). |
| **Administrative Reports** | 3 aggregation endpoints under `/api/reports` (Hostel inventory, Room assets, Maintenance summary). | Completely absent from Flutter UI. | Missing in UI | Build Reports module with summary cards and condition distributions for `HOSTEL_ADMIN`. |
| **User Role Administration** | Endpoints under `/api/users` to register Firebase UIDs, assign roles and hostels. | Completely absent from Flutter UI. | Missing in UI | Build User Management module for `HOSTEL_ADMIN`. |

---

## 6. Data Model Comparison

| Entity or field | Flutter representation | Backend representation | Mismatch | Recommended mapping |
|---|---|---|---|---|
| **User Identity** | None (Plain local controller string) | `firebaseUid: String` (Firebase Auth UID) | Complete mismatch | Authenticate with Firebase Auth; store `UserRecord.uid` and fetch MongoDB User profile. |
| **User Roles** | None (Implicitly acts as staff) | `role: String` enum (`'HOSTEL_ADMIN'`, `'WARDEN'`, `'SECURITY'`) | Role logic missing in UI | Create Dart enum `UserRole { hostelAdmin, warden, security }` with JSON deserializer matching uppercase string values. |
| **Hostel Identifier** | String name (e.g. `'Abheri'`) passed in path | `_id: ObjectId` (MongoDB ID) + `name: String` + `hostelId: String` | UI confuses hostel name/code with database primary key | In Dart `Hostel` model, maintain `id` (`String` representation of `_id`), `name`, and optional `code`. Routes must use `_id`. |
| **Room Identifier** | String room number (e.g. `'101'`) passed in path | `_id: ObjectId` (MongoDB ID) + `roomNumber: String` | UI passes human room number in route parameter rather than DB ID | Dart `Room` model must include `id` (`_id`), `hostelId`, `roomNumber`, and `assignedStudentIds`. Route should navigate using `room.id`. |
| **Asset Definition** | Hardcoded string map key (`'Ceiling fan'`) | `Asset` document with `_id`, `roomId`, `name`, `quantity`, `condition` | UI has no asset instance concept or quantities | Create Dart `Asset` model with `id`, `name`, `quantity`, `condition`. |
| **Checklist Item** | `MapEntry<String, String>` (`'Ceiling fan': 'Good'`) | `{ assetId: ObjectId, assetName: String, observedCondition: Enum, note: String }` | Structural mismatch: Missing asset ID, note, and valid condition enum | In Dart, model `ChecklistItemSubmission(assetId, observedCondition, note)`. |
| **Checklist Conditions** | `['Good', 'Fair', 'Damaged']` | `['UNKNOWN', 'WORKING', 'NOT_WORKING', 'GOOD', 'DAMAGED']` | Semantic mismatch: `'Fair'` does not exist in backend; `'WORKING'` and `'NOT_WORKING'` missing from UI | UI dropdown should offer: `Good` (`GOOD`), `Working` (`WORKING`), `Not Working` (`NOT_WORKING`), `Damaged` (`DAMAGED`). |
| **Inspection Result** | None (implicitly assumed saved) | `result: 'PASS' \| 'FAIL'` (computed server-side) | UI does not show or compute result | Dart `Inspection` model receives server-computed `result` and displays pass/fail banner to user. |
| **Signatures** | `List<Offset?>` (Canvas points) | Not stored in MongoDB | Schema omission | Keep signatures client-side for now; optionally serialize to PNG data URI in `note` or submit future PR for signature support. |
| **Inspection Photo** | Local `File` | Subdocument `{ photoId, publicId, format, mimeType, size, secureUrl, uploadedAt }` | Local file vs Cloudinary metadata | Post local files via multipart; parse returned subdocuments into Dart `InspectionPhoto` model. |
| **Maintenance Request** | None | Full Mongoose document with `_id`, `hostelId`, `roomId`, `assetId`, `status`, `description` | Model missing in UI | Create Dart `MaintenanceRequest` model with `MaintenanceStatus` enum (`pending`, `approved`, `rejected`, `completed`). |

---

## 7. API Contract Compatibility Matrix

| Flutter operation | UI service or method | HTTP request expected by UI | Actual backend endpoint | Compatibility issue | Required action |
|---|---|---|---|---|---|
| **Authenticate Staff** | None (`_handleLogin` in `login_screen.dart`) | None (mock timer) | `POST https://identitytoolkit.googleapis.com/...` (Firebase Auth) | UI has no Firebase integration | Call `FirebaseAuth.instance.signInWithEmailAndPassword` or `signInWithCredential`. |
| **Get My Profile** | None | None | **Missing in backend!** (All `/api/users` routes require `HOSTEL_ADMIN`) | Blocked for Warden & Security staff | **Add `GET /api/users/me` to backend `users.js`** returning `req.user`. |
| **List Permitted Hostels** | None | None | `GET /api/hostels` | Screen missing | Create `HostelService.getHostels()` sending `Bearer <token>`. |
| **List Rooms in Hostel** | None (`RoomListScreen` mock) | None (mock string list) | `GET /api/hostels/:hostelId/rooms` | UI expects room numbers, backend requires hostel `_id` | Create `RoomService.getRooms(hostelId)` parsing `data.rooms`. |
| **Get Room Details** | None (`RoomDetailScreen` mock) | None (mock tuples) | `GET /api/rooms/:roomId` | UI expects room number in path | Call `GET /api/rooms/:roomId` using MongoDB ObjectId. |
| **Get Room Assets** | None | None | `GET /api/rooms/:roomId/assets` | UI does not fetch assets | Call `GET /api/rooms/:roomId/assets` before showing checklist. |
| **Submit Inspection** | None (`_submit` in `inspection_form_screen.dart`) | None (mock timer) | `POST /api/inspections` | Complete payload mismatch | Post JSON: `{ hostelId, roomId, checklist: [...] }` with exact asset IDs. |
| **Upload Photos** | None | Anticipated direct Cloudinary signed upload | `POST /api/inspections/:id/photos` | UI has no HTTP upload | Post `multipart/form-data` with field `photos` (max 5 images). |
| **View Photo** | None | Direct Cloudinary URL | `GET /api/inspections/:id/photos/:photoId?format=json` | UI does not retrieve photos | Call photo endpoint with `format=json` to obtain short-lived signed URL for `Image.network`. |
| **List Maintenance** | None | None | `GET /api/maintenance-requests` | Feature missing in UI | Create `MaintenanceService.getRequests()` with filters. |
| **Update Maintenance** | None | None | `PATCH /api/maintenance-requests/:requestId` | Feature missing in UI | Create `MaintenanceService.updateStatus(requestId, status)`. |
| **View Reports** | None | None | `GET /api/reports/...` | Feature missing in UI | Create `ReportService` for Admin dashboard. |

---

## 8. Authentication and Authorization Audit

### Current Backend Flow
```
Client Request -> 'Authorization: Bearer <token>'
   │
   ▼
middleware/authenticate.js
   │ 1. verifyToken(token) via Firebase Admin SDK
   │ 2. User.findOne({ firebaseUid: decoded.uid, isActive: true }) in MongoDB
   │ 3. Attaches req.user (Mongo doc) & req.firebaseUser (decoded JWT)
   ▼
middleware/authorize.js
   │ 1. requireRole(...allowedRoles): Verifies req.user.role
   │ 2. userHasHostelAccess(req.user, hostelId):
   │    - HOSTEL_ADMIN -> Allowed for all hostels
   │    - WARDEN / SECURITY -> Must be in req.user.assignedHostelIds
   ▼
Route Controller
```

### Flutter Flow & Gaps
1. **Sign-In:** The Flutter UI has no Firebase authentication. It currently presents a simple form asking for "Hostel ID" and "Password", waits 650ms, and navigates.
2. **Token Management:** The Flutter application has no token cache, no refresh listener (`idTokenChanges`), and attaches no HTTP headers.
3. **Role Awareness:** Because there is no user profile loaded from MongoDB, the UI cannot conditionally render administrative options, cannot filter rooms by assigned hostels, and cannot restrict status actions.
4. **Critical Backend Blocker:** In `backend/src/routes/users.js`:
   ```javascript
   // backend/src/routes/users.js line 18
   router.use(authenticate, requireRole('HOSTEL_ADMIN'));
   ```
   Because `requireRole('HOSTEL_ADMIN')` is mounted at router root, a non-admin user (`WARDEN` or `SECURITY`) who signs into Firebase and attempts to call `/api/users` receives `403 FORBIDDEN`. There is currently **no endpoint** through which a Warden or Security guard can retrieve their own profile (`role`, `assignedHostelIds`, `displayName`).

### Recommended Authentication Architecture
1. **Backend Addition:** Add `GET /api/users/me` before the `requireRole('HOSTEL_ADMIN')` guard in `backend/src/routes/users.js`:
   ```javascript
   router.get('/me', (req, res) => {
     res.json({ success: true, data: { user: req.user } });
   });
   ```
2. **Flutter Integration:**
   - Integrate `firebase_core` and `firebase_auth`.
   - Provide email/password login screen (or IIT Tirupati Google sign-in).
   - Use an `AuthInterceptor` in Dio / Http that automatically injects `Authorization: Bearer <idToken>`.
   - On successful sign-in, call `GET /api/users/me` and store the user profile in an `AuthProvider` / `AuthNotifier`.

---

## 9. Photo Upload and Retrieval Audit

### Inspection Photography Architecture

```
Flutter Client (image_picker)
   │
   │ 1. User picks/captures up to 5 photos (JPEG/PNG/WebP, <= 7MB)
   │ 2. POST /api/inspections/:inspectionId/photos
   │    Headers: 'Authorization: Bearer <token>', 'Content-Type: multipart/form-data'
   │    Body: Multipart field 'photos' (files)
   ▼
Express Route (inspections.js) -> middleware/upload.js (Multer)
   │
   │ 3. In-memory buffer validation (MIME check, 7MB limit, max 5 files)
   ▼
Cloudinary Service (config/cloudinary.js)
   │
   │ 4. Streams buffer to Cloudinary: folder 'home-management/inspections/:id'
   │    Access mode: 'authenticated' (private)
   │ 5. Saves metadata subdocuments to inspection.photos in MongoDB
   ▼
Flutter Client Photo Retrieval
   │
   │ Option A: GET /api/inspections/:id/photos/:photoId?format=json
   │           Returns 5-minute signed URL -> Flutter renders Image.network(signedUrl)
   │ Option B: Direct stream through backend proxy (default GET)
```

### Incompatibilities & Security Vulnerabilities Identified
1. **Walkthrough Videos:** The UI has a button `_addVideo` that records video (`_picker.pickVideo`). Multer `uploadPhotos` checks `ALLOWED_PHOTO_MIMETYPES = ['image/jpeg', 'image/png', 'image/webp']` and immediately throws `AppError("Unsupported file type... Only JPEG, PNG, and WebP images are permitted.", 400)`. Videos must be disabled in the UI.
2. **Public vs Authenticated Cloudinary Assets:** The legacy UI code assumed direct public Cloudinary URLs (`secureUrl`). In the new backend, all uploaded photos are stored as `type: 'authenticated'`. Direct HTTP requests to `secureUrl` without signature will return HTTP 401/403 from Cloudinary CDN.
3. **Recommended Retrieval Path:** The Flutter application must call:
   `GET /api/inspections/:inspectionId/photos/:photoId?format=json`
   This returns:
   ```json
   {
     "success": true,
     "data": {
       "photoId": "uuid-here",
       "format": "jpg",
       "signedUrl": "https://api.cloudinary.com/v1_1/.../download?...",
       "expiresInSeconds": 300
     }
   }
   ```
   The Flutter app can then render the image using `Image.network(signedUrl)` or `CachedNetworkImage(imageUrl: signedUrl)` securely with zero credential leakage.

---

## 10. End-to-End Workflow Analysis

### Workflow 1: Login and Application Access
- **Intended Flow:** User signs in with credentials -> Firebase ID token -> Backend `authenticate.js` -> MongoDB User profile -> Role-based UI.
- **Current Status:** **Not functional (Mock only in UI).**
- **Blockers:** Flutter app lacks Firebase SDK; backend lacks `GET /api/users/me` endpoint for non-admins.

### Workflow 2: Hostel and Room Browsing
- **Intended Flow:** Authenticated staff views assigned hostels -> selects hostel -> views rooms -> views room inventory and student occupants.
- **Current Status:** **Not functional (Mock only in UI).**
- **Blockers:** Flutter UI hardcodes hostel 'Abheri' and room numbers '101'–'206'; does not connect to `GET /api/hostels` or `GET /api/hostels/:hostelId/rooms`.

### Workflow 3: Checkout Inspection
- **Intended Flow:** Select room -> fetch active assets -> fill checklist for each asset -> submit inspection -> backend validates 100% asset coverage, updates conditions, and creates maintenance requests.
- **Current Status:** **Incompatible (Mock form with wrong fields).**
- **Blockers:** UI uses 3 hardcoded item strings with invalid condition `'Fair'`; does not send asset IDs; submits mock timer instead of HTTP POST.

### Workflow 4: Photo Upload and Retrieval
- **Intended Flow:** Capture photo -> multipart upload to `/api/inspections/:id/photos` -> stream to Cloudinary -> retrieve signed URL -> display in Flutter.
- **Current Status:** **Partially implemented on client (picker only), no network upload.**
- **Blockers:** No multipart HTTP upload logic; UI includes unsupported video capture.

### Workflow 5: Maintenance
- **Intended Flow:** View automatic inspection-spawned maintenance requests or report manual damage -> update status (Admin only) -> reflect changes in room inventory.
- **Current Status:** **Missing in UI (Fully functional in backend).**
- **Blockers:** No screens or models exist in the Flutter application.

### Workflow 6: Reports and Administration
- **Intended Flow:** Admin views hostel inventory aggregation, room asset report, and maintenance breakdown; manages staff accounts.
- **Current Status:** **Missing in UI (Fully functional in backend).**
- **Blockers:** No administrative screens exist in Flutter.

---

## 11. Critical Technical Decisions

### Decision 1: Backend Current User Profile Endpoint (`GET /api/users/me`)
- **Question:** How will non-admin staff (`WARDEN`, `SECURITY`) retrieve their assigned hostels and role after Firebase authentication?
- **Current Situation:** `/api/users` routes are blocked by `requireRole('HOSTEL_ADMIN')`. Non-admins receive `403 FORBIDDEN`.
- **Options:**
  1. Add `GET /api/users/me` open to any authenticated user.
  2. Embed roles and assigned hostel IDs inside Firebase Custom Claims.
- **Recommended Choice:** **Option 1 (Add `GET /api/users/me`).** Aligns with the architectural principle that MongoDB is the single source of truth for authorization, avoiding Firebase token synchronization delays.
- **Must be resolved before UI development?** Yes (Blocker for Phase B).

### Decision 2: Mobile Networking & State Management Architecture
- **Question:** Which networking and state management libraries should be standardized for the Flutter application?
- **Current Situation:** The reference repo contains zero state management libraries and zero networking packages.
- **Options:**
  1. `dio` + `flutter_riverpod`
  2. `http` + `provider`
  3. `http` + `setState`
- **Recommended Choice:** **Option 1 (`dio` + `flutter_riverpod`).** Dio provides built-in interceptors for Firebase JWT injection, automatic retry, and clean multipart form-data handling. Riverpod provides testable, compile-safe dependency injection without `BuildContext` coupling.
- **Must be resolved before UI development?** Yes (Blocker for Phase A).

### Decision 3: API Base URL & Environment Configuration
- **Question:** How should API URLs be configured across Android emulators, physical testing devices, iOS simulators, and Web?
- **Current Situation:** No environment configuration exists.
- **Options:**
  1. Hardcoded IP string in Dart files.
  2. `--dart-define` environment configuration with platform-aware fallback (`10.0.2.2` for Android emulator, `localhost` for iOS/Web, LAN IP for physical device).
- **Recommended Choice:** **Option 2 (`--dart-define` with `AppConfig`).**
- **Must be resolved before UI development?** Yes (Blocker for Phase A).

### Decision 4: Inspection Signatures Strategy
- **Question:** Should the custom canvas signature feature in `inspection_form_screen.dart` be kept, modified, or removed?
- **Current Situation:** UI requires both student and security signatures (`_SignatureSheet`), but the Mongoose `Inspection` schema does not have signature fields.
- **Options:**
  1. Modify backend `Inspection` schema to accept signature image uploads.
  2. Retain signature canvas in Flutter as a local visual sign-off confirmation without backend persistence.
  3. Remove the signature step completely.
- **Recommended Choice:** **Option 2 (Local visual confirmation for v1).** Preserves the interactive UI work from the Coding Club without requiring immediate breaking schema changes or complex binary signature serialization.
- **Must be resolved before UI development?** Yes (Product decision).

### Decision 5: Checklist Semantics & Asset Condition Mapping
- **Question:** How should the UI checklist represent room assets and conditions?
- **Current Situation:** UI presents 3 hardcoded items with `['Good', 'Fair', 'Damaged']`. Backend requires every active room asset and accepts `['GOOD', 'WORKING', 'NOT_WORKING', 'DAMAGED', 'UNKNOWN']`.
- **Options:**
  1. Display active assets dynamically with 4 clear condition chips/dropdown options (`GOOD`, `WORKING`, `NOT_WORKING`, `DAMAGED`).
  2. Change backend to accept generic items without IDs.
- **Recommended Choice:** **Option 1.** Retains backend referential integrity and automated maintenance triggers.
- **Must be resolved before UI development?** Yes (Blocker for Phase D).

### Decision 6: Media Scope (Disabling Video Capture)
- **Question:** What should be done with the "Add video" button in the inspection form?
- **Current Situation:** UI allows video recording; backend rejects all video MIME types with HTTP 400.
- **Options:**
  1. Remove / disable video capture in Flutter UI for v1.
  2. Add Cloudinary video upload support to backend.
- **Recommended Choice:** **Option 1 (Remove video capture).** Uploading 2-minute videos over hostel Wi-Fi to a server buffer poses severe memory and timeout risks for a college deployment. Images provide sufficient evidence.
- **Must be resolved before UI development?** Yes.

---

## 12. Required Changes

### Category 1: Flutter Changes
1. **Update `pubspec.yaml`:**
   - Add `dio: ^5.7.0`
   - Add `flutter_riverpod: ^2.6.1`
   - Add `firebase_core: ^3.8.1` and `firebase_auth: ^5.3.4`
   - Add `cached_network_image: ^3.4.1`
2. **Platform Permissions (`android/app/src/main/AndroidManifest.xml`):**
   - Add `<uses-permission android:name="android.permission.INTERNET"/>`
   - Add `<uses-permission android:name="android.permission.CAMERA"/>`
   - Configure `google-services.json` in `android/app/`.
3. **Core Network & Auth Layer:**
   - Implement `ApiClient` (Dio) with JWT `AuthInterceptor`.
   - Implement `AuthRepository` with Firebase Authentication methods.
   - Implement `AppConfig` resolving API base URL.
4. **Data Models (`lib/core/models/`):**
   - Create `UserModel`, `HostelModel`, `RoomModel`, `AssetModel`, `InspectionModel`, `MaintenanceRequestModel`.
5. **Screen Refactoring & Extensions:**
   - Refactor `LoginScreen` to use Firebase Auth.
   - Create `HostelSelectionScreen`.
   - Update `RoomListScreen` and `RoomDetailScreen` to bind to real REST endpoints.
   - Refactor `InspectionFormScreen` to load room assets dynamically and upload photos via multipart.
   - Create `MaintenanceListScreen` and `MaintenanceDetailScreen`.
   - Create Admin `ReportsScreen`.

### Category 2: Backend Changes
1. **Add `GET /api/users/me` Endpoint:**
   - File: `backend/src/routes/users.js`
   - Place before `router.use(requireRole('HOSTEL_ADMIN'))`.
   - Purpose: Returns `{ success: true, data: { user: req.user } }` so any authenticated staff member can discover their assigned role and hostels.

### Category 3: Shared Contract Decisions
1. **Identifiers:** All entity IDs exchanged over the REST API must be canonical 24-character hexadecimal MongoDB ObjectId strings.
2. **Asset Conditions Enum:** Agreed canonical set: `['GOOD', 'WORKING', 'NOT_WORKING', 'DAMAGED', 'UNKNOWN']`.
3. **Inspection Payload:**
   ```json
   {
     "hostelId": "660c1f2e4f1a2b3c4d5e6f7a",
     "roomId": "660c1f2e4f1a2b3c4d5e6f7b",
     "inspectionType": "CHECK_OUT",
     "checklist": [
       {
         "assetId": "660c1f2e4f1a2b3c4d5e6f7c",
         "observedCondition": "WORKING",
         "note": "Minor scratch on surface"
       }
     ]
   }
   ```
4. **Photo Upload Contract:**
   - Method: `POST`
   - Path: `/api/inspections/:inspectionId/photos`
   - Content-Type: `multipart/form-data`
   - Field: `photos` (array of up to 5 image files)

### Category 4: External Service Configuration
1. **Firebase Project:** Ensure Firebase Authentication (Email/Password or Google) is enabled on the designated Firebase project (`home-management-iitt` or equivalent).
2. **Android Google Services:** Place active `google-services.json` in `android/app/` and register `com.google.gms.google-services` in Gradle scripts.
3. **Cloudinary:** Verify Cloudinary credentials in `backend/.env` have upload privileges for authenticated assets.

---

## 13. Implementation Roadmap

### Phase A — Contract and Configuration Foundations
- **Dependencies:** `pubspec.yaml` update (`dio`, `flutter_riverpod`, `firebase_core`, `firebase_auth`).
- **Backend Fix:** Implement `GET /api/users/me` in `backend/src/routes/users.js`.
- **Infrastructure:** Create `AppConfig`, `ApiClient` with Dio interceptor, Android manifest internet permission, and Firebase initialization in `main.dart`.
- **Acceptance Criteria:** Flutter app initializes Firebase; calls `GET /api/health` and successfully parses status.

### Phase B — Authentication & Role-Based Access
- **Screens:** `LoginScreen`, `SplashScreen` (auth state listener).
- **Services:** `AuthNotifier`, `AuthRepository` calling Firebase sign-in followed by `GET /api/users/me`.
- **Routing:** Configure `GoRouter` redirect guards based on auth status and user role.
- **Acceptance Criteria:** Staff signs in with email/password; receives JWT; app loads MongoDB profile; redirects to Hostel Selection (Staff) or Dashboard (Admin).

### Phase C — Core Hostel, Room & Inventory Browsing
- **Screens:** `HostelListScreen`, `RoomListScreen`, `RoomDetailScreen`.
- **Services:** `HostelService`, `RoomService`, `AssetService`.
- **UI Updates:** Replace mock room lists with dynamic pagination from `GET /api/hostels/:id/rooms`; display real room asset inventory and assigned students.
- **Acceptance Criteria:** Staff can browse rooms in their assigned hostels and view live asset counts and conditions.

### Phase D — Checkout Inspection & Photo Workflow
- **Screens:** `InspectionFormScreen`, `PhotoPreviewModal`.
- **Services:** `InspectionService` (`createInspection`, `uploadPhotos`, `getInspectionPhotos`).
- **UI Updates:** Dynamically render one checklist card per active room asset; remove video picker; upload captured photos to `/api/inspections/:id/photos`.
- **Acceptance Criteria:** Complete checkout inspection submits to MongoDB; conditions update in inventory; maintenance requests auto-spawn; photos upload to Cloudinary.

### Phase E — Maintenance Management
- **Screens:** `MaintenanceListScreen`, `MaintenanceDetailScreen`, `ReportDamageModal`.
- **Services:** `MaintenanceService` (`getRequests`, `createRequest`, `updateStatus`).
- **UI Updates:** Status badges (`PENDING`, `APPROVED`, `COMPLETED`, `REJECTED`); Admin action buttons for valid status transitions.
- **Acceptance Criteria:** Staff can view and manually report damaged assets; Admins can approve and complete tickets.

### Phase F — Administrator Reports & User Registry
- **Screens:** `AdminDashboardScreen`, `HostelReportScreen`, `UserManagementScreen`.
- **Services:** `ReportService`, `UserService`.
- **Acceptance Criteria:** `HOSTEL_ADMIN` can view campus-wide inventory condition aggregations and provision new staff Firebase UIDs into MongoDB.

### Phase G — Testing, Error Handling & Final Polish
- **Scope:** Network retry logic, empty state illustrations, form validation, offline indicators, and Flutter integration tests (`integration_test/`).
- **Acceptance Criteria:** `flutter analyze` passes with 0 warnings/errors; end-to-end integration test passes on Android emulator.

---

## 14. Testing and Verification Results

### Backend Automated Test Verification
- **Command:** `npm test --prefix backend`
- **Runner:** Node.js native test runner (`node --test tests/**/*.test.js`)
- **Outcome:** **PASSED**
  - Total Tests: 48
  - Total Suites: 21
  - Pass: 48
  - Fail: 0
  - Duration: 3,178 ms
- **Scope Verified:**
  - Health endpoint and 404 handling
  - Firebase token verification and unauthorized header rejection
  - Role checks (`HOSTEL_ADMIN` vs `WARDEN` vs `SECURITY`)
  - Hostel assignment boundary checks
  - Atomic inspection checklist validation (100% asset coverage rule)
  - Automatic `MaintenanceRequest` spawning
  - Photo upload limits (MIME types, 5 files max) and authenticated photo streaming / signed URL generation
  - Report aggregations and user registration

### Flutter Reference UI Static Analysis
- **Command 1:** `flutter pub get` (executed in scratch clone) -> Succeeded.
- **Command 2:** `flutter analyze` (executed in scratch clone)
  - Outcome: **2 Issues Found (1 Warning, 1 Error)**
  - `warning - Unused import: 'package:flutter/material.dart' - lib\core\router\app_router.dart:1:8`
  - `error - The name 'MyApp' isn't a class - test\widget_test.dart:16:35`
- **Command 3:** `flutter test` (executed in scratch clone)
  - Outcome: **FAILED COMPILATION**
  - Reason: `test/widget_test.dart` attempts to instantiate default template class `MyApp`, whereas `lib/main.dart` defines `HomeApp`.

---

## 15. Open Questions and Assumptions

1. **Student Signatures Requirement:** Does IIT Tirupati hostel administration legally require physical digital signatures from students during checkout, or is the security staff member's authenticated login sufficient for auditability?
   - *Assumption:* Security staff authentication is legally authoritative for v1; signatures will remain a local UI confirmation step until a dedicated backend attachment endpoint is introduced.
2. **Student Occupant Synchronization:** Are student roll numbers assigned to rooms manually by administrators, or will they be imported from the IIT Tirupati Academic Management System (AMS)?
   - *Assumption:* Rooms maintain a string array `assignedStudentIds` managed via admin API.
3. **Authentication Method:** Will staff log in using IIT Tirupati Institute Google Accounts (`@iittp.ac.in`) or Email/Password credentials provisioned by administrators?
   - *Assumption:* Firebase Auth supports both; Email/Password is assumed as the primary testing baseline.

---

## 16. Ready-to-Implement Checklist

Before commencing implementation of the complete Flutter UI, ensure the following prerequisites are fulfilled:

- [ ] Add `GET /api/users/me` route to `backend/src/routes/users.js` and verify it with a unit test.
- [ ] Confirm active Firebase project ID and download client configuration (`google-services.json` for Android, `GoogleService-Info.plist` for iOS).
- [ ] Verify that at least one `HOSTEL_ADMIN` user profile is seeded in MongoDB via `npm run bootstrap:admin`.
- [ ] Verify Cloudinary API credentials in `backend/.env`.
- [ ] Align on checklist condition values: standardizing on `GOOD`, `WORKING`, `NOT_WORKING`, `DAMAGED`.
- [ ] Agree to omit video walkthroughs from v1 checkout inspections.

---

## 17. Decision Summary Table

| Decision | Current Situation | Recommended Choice | Priority | Must be resolved before UI implementation? |
|---|---|---|---|---|
| **Add Current User Profile Route** | All `/api/users` routes require `HOSTEL_ADMIN`, blocking Wardens/Security from retrieving their role and assigned hostels | Add `GET /api/users/me` to `backend/src/routes/users.js` | **P0 (Critical)** | **Yes** |
| **Flutter Networking Client** | No networking package in `pubspec.yaml` | Add `dio: ^5.7.0` with `AuthInterceptor` | **P0 (Critical)** | **Yes** |
| **Flutter State Management** | State managed only via local `setState` | Standardize on `flutter_riverpod: ^2.6.1` | **P0 (Critical)** | **Yes** |
| **Authentication Strategy** | Mock form with 650ms timer | Integrate `firebase_auth: ^5.3.4` with JWT header propagation | **P0 (Critical)** | **Yes** |
| **API Base URL Configuration** | None | `--dart-define` with platform-specific defaults (`10.0.2.2` / `localhost`) | **P1 (High)** | **Yes** |
| **Checklist Conditions Mapping** | UI has `['Good', 'Fair', 'Damaged']`; Backend has 5 enum values | Map UI choices to `GOOD`, `WORKING`, `NOT_WORKING`, `DAMAGED` | **P1 (High)** | **Yes** |
| **Inspection Photo Storage & Retrieval** | UI stores local file path; assumes public URL | Multipart upload to `/api/inspections/:id/photos`; retrieve signed URLs with `format=json` | **P1 (High)** | **Yes** |
| **Inspection Video Capture** | UI records video; backend rejects with HTTP 400 | Remove video recording button in Flutter UI | **P1 (High)** | **Yes** |
| **Inspection Signatures** | Canvas points captured in UI; not in Mongoose model | Keep as client-side visual confirmation in v1 | **P2 (Medium)** | No (Safe default recommended) |
| **Maintenance & Reports UI** | Completely absent from Flutter UI | Implement full screens in Phases E & F of roadmap | **P2 (Medium)** | No (Sequential phase) |

---
*Report compiled and verified against codebase commit SHA `c2e185838f04bdbe37c84e30c91122c1de988d8e` (HoME-App) and local HoME backend test suite (48 passing tests).*

