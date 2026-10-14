# Product Requirements Document (PRD)
## HoME Management System (Hostel Asset & Maintenance Management)
**Target Institution:** IIT Tirupati  
**Component:** Backend REST API Service  
**Version:** 1.0.0  

---

## 1. Executive Summary & Objective

The **HoME Management System** is a centralized backend application designed for IIT Tirupati to manage hostel assets, room inventories, student checkout inspections, photographic evidence of room conditions, and maintenance workflows.

The primary objective is to replace manual room handover paper logs with an accurate, secure, and auditable digital process. The backend serves authorized hostel personnel (Administrators, Wardens, and Security Staff) and exposes clean RESTful APIs designed for consumption by a future mobile application (for on-the-ground staff) and web dashboard (for administrators).

---

## 2. Target Scale & Sizing

The system is architected for the following expected scale:
- **Hostels:** 8 hostels initially (expandable to more).
- **Rooms:** 2,000+ rooms across the campus.
- **Assets:** 10,000+ room asset records.
- **Concurrent Inspections:** Peaks during end-of-semester checkout periods.

---

## 3. User Roles & Permissions Matrix

The system defines three distinct operational roles. Authentication is handled via Firebase Authentication, while roles and hostel permissions are maintained in MongoDB.

| Action / Capability | HOSTEL_ADMIN | WARDEN | SECURITY |
| :--- | :---: | :---: | :---: |
| Create, update, deactivate hostels | Yes | No | No |
| Add, update, deactivate rooms | Yes | No | No |
| Manage room asset inventories | Yes | No | No |
| Conduct room checkout inspections | Yes (All hostels) | Yes (Assigned hostels only) | Yes (Assigned hostels only) |
| Upload inspection photos | Yes (All hostels) | Yes (Assigned hostels only) | Yes (Assigned hostels only) |
| Retrieve/stream inspection photos | Yes (All hostels) | Yes (Assigned hostels only) | Yes (Assigned hostels only) |
| Report maintenance issues manually | Yes | Yes (Assigned hostels only) | Yes (Assigned hostels only) |
| Update maintenance status (Approve/Reject/Complete) | Yes | No | No |
| View basic reports (Inventory & Maintenance) | Yes | No | No |
| Manage authorized users & assign hostels | Yes | No | No |

---

## 4. Functional Requirements

### 4.1 Hostel & Room Management
- **Hostels:**
  - Create, list, retrieve, and update hostel details (`name`, `hostelId`, `isActive`).
  - Soft deactivation for hostels with historical records (preserve integrity).
- **Rooms:**
  - Add rooms to a specific hostel.
  - List and retrieve rooms by hostel.
  - Update room details (`roomNumber`, `assignedStudentIds`, `isActive`).
  - Strict referential integrity: Every room belongs to exactly one existing hostel.
  - Compound uniqueness on `(hostelId, roomNumber)` to prevent duplicate rooms.
  - Soft deactivation for rooms with historical inspection or maintenance records.

### 4.2 Asset Inventory Management
- **Model Design:** One asset record represents an asset type and its quantity within a room (e.g., 2 Fans, 1 Light, 2 Cots, 2 Tables, 2 Chairs, 2 Cupboards).
- **Attributes:** `hostelId`, `roomId`, `name`, `quantity` (positive integer), `condition` (`UNKNOWN`, `WORKING`, `NOT_WORKING`, `GOOD`, `DAMAGED`), `isActive`.
- **Validation:** Room must exist and belong to the specified hostel. Quantities must be positive integers.
- **Operations:** Create, list room assets, update quantity/condition, soft-deactivate.

### 4.3 Checkout Inspection Workflow
- **Inspection Lifecycle:**
  - Performed by authorized staff (Wardens/Security) assigned to the room's hostel.
  - Mandatory Checklist: Must include **every active asset** in the room exactly once.
  - Duplicate asset IDs or assets from other rooms are rejected with `400 Bad Request`.
  - Captures snapshot of asset name and observed condition (`UNKNOWN`, `WORKING`, `NOT_WORKING`, `GOOD`, `DAMAGED`).
- **Server-Side Result Calculation:**
  - `FAIL` if ANY checklist item is `DAMAGED` or `NOT_WORKING`.
  - `PASS` otherwise.
  - Neither the result nor the reporting user's UID may be overridden by the client.
- **Inventory Synchronization:**
  - Current asset conditions in the room are automatically updated to match the checkout inspection observations.
- **Automated Maintenance Trigger:**
  - Any item flagged as `DAMAGED` or `NOT_WORKING` triggers an automatic `MaintenanceRequest` in `PENDING` status.
  - Duplication prevention: Guarantees no duplicate maintenance request is spawned for the same asset within the same inspection.
- **Transaction Atomicity:**
  - Inspection creation, asset condition updates, and maintenance request creation are wrapped in a MongoDB transaction when supported by a replica set.

### 4.4 Photograph Management via Cloudinary
- **Storage Strategy:** Image files are never stored in MongoDB or local disk; files are streamed directly to Cloudinary using Multer memory storage.
- **Supported Formats:** JPEG, PNG, WebP.
- **File Limits:** Maximum 7 MB per image; maximum 5 images per upload request.
- **Secure ID Generation:** Server generates random UUID-based public IDs (`home-management/inspections/:id/:uuid`). Client filenames are ignored.
- **Private Access Control:**
  - Assets are uploaded with authenticated/private delivery.
  - Access is mediated through backend endpoint `GET /api/inspections/:inspectionId/photos/:photoId`.
  - Endpoint verifies user role and assigned hostel permissions before streaming the image buffer or generating short-lived signed URLs.

### 4.5 Damage & Maintenance Management
- **Maintenance Records:**
  - Tracks `hostelId`, `roomId`, `assetId`, optional `inspectionId`, `description`, `status`, and `reportedByUid`.
  - Statuses: `PENDING`, `APPROVED`, `REJECTED`, `COMPLETED`.
- **State Transitions:**
  - `PENDING` -> `APPROVED` or `REJECTED`
  - `APPROVED` -> `COMPLETED` or `REJECTED`
  - `REJECTED` / `COMPLETED` -> Terminal states
  - Status updates are restricted to `HOSTEL_ADMIN`.
- **Manual Reporting:**
  - Wardens and security staff can manually report asset problems for their assigned hostels.

### 4.6 Reporting Endpoints (Admin Only)
- **Room-wise Asset Status (`GET /api/reports/rooms/:roomId/assets`):** Complete room details, student occupants, asset list, quantities, and current condition.
- **Hostel-wise Inventory Summary (`GET /api/reports/hostels/:hostelId/inventory`):** Aggregation of total rooms, total asset records, total physical items (`sum(quantity)`), and condition counts breakdown.
- **Damage and Maintenance Report (`GET /api/reports/maintenance`):** List of maintenance requests with optional filtering by `hostelId` and `status`.

### 4.7 Authorized User Registry & Bootstrapping
- **Identity Provider:** Firebase Authentication manages credentials and issuing of JWT ID tokens.
- **Application Profile:** MongoDB stores user profile (`firebaseUid`, `displayName`, `email`, `role`, `assignedHostelIds`, `isActive`).
- **Registration Verification:** Admin can register users only after verifying the UID exists in Firebase Admin SDK.
- **Admin Bootstrap Script:** Standalone non-HTTP CLI script (`scripts/bootstrap-admin.js`) to provision the initial `HOSTEL_ADMIN` profile.

---

## 5. Non-Functional Requirements

- **Security:**
  - Verification of Firebase ID tokens on all protected routes.
  - HTTP Security headers via Helmet.
  - CORS restricted to configured frontend origins.
  - Request body limits to prevent Denial of Service.
- **Data Integrity:**
  - Mongoose validation, positive integer checks, enum guards.
  - Soft deactivations to preserve historical audits.
- **Performance:**
  - Compound indexes on frequently filtered fields (`hostelId`, `roomId`, `isActive`, `status`).
  - Pagination on all listing endpoints.
- **Observability:**
  - Centralized error handler returning consistent JSON responses without leaking stack traces or sensitive environment variables.
