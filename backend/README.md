# HoME Management System - Backend API

The **HoME (Hostel asset and Maintenance Management)** system is a Node.js / Express backend service built for **IIT Tirupati** to manage hostel buildings, room allocations, inventory assets, student checkout inspections, photographic evidence via Cloudinary, maintenance ticketing, and institutional inventory reporting.

---

## 1. Prerequisites

Before running the backend, make sure the following dependencies are installed on your machine:
- **Node.js:** v18.x, v20.x, or v22+ LTS (ES Modules enabled).
- **npm:** v9+ or v10+.
- **MongoDB:** A running local MongoDB instance (v5.0+ or v6.0+) OR a free MongoDB Atlas cluster connection string.
- **Firebase Project:** A Firebase project with Firebase Authentication enabled.
- **Cloudinary Account:** A free Cloudinary account for photo storage.

---

## 2. Environment Configuration

Copy the example environment file into `.env`:

```bash
cp .env.example .env
```

### Environment Variables Breakdown

| Variable | Description | Example Value |
| :--- | :--- | :--- |
| `PORT` | Local port for Express API | `3000` |
| `NODE_ENV` | Runtime environment (`development`, `production`, `test`) | `development` |
| `CORS_ORIGIN` | Allowed CORS origins (comma-separated or `*`) | `http://localhost:5173,http://localhost:3000` |
| `MONGODB_URI` | MongoDB connection URI (local or Atlas) | `mongodb://localhost:27017/home_management` |
| `FIREBASE_PROJECT_ID` | Your Firebase Project ID | `home-management-iitt` |
| `GOOGLE_APPLICATION_CREDENTIALS` | Relative or absolute path to Firebase service account JSON | `./config/serviceAccountKey.json` |
| `INITIAL_ADMIN_UID` | Firebase UID of the designated initial administrator | `fB8v3...your_uid` |
| `CLOUDINARY_CLOUD_NAME` | Cloud Name from Cloudinary Dashboard | `my-cloud-name` |
| `CLOUDINARY_API_KEY` | API Key from Cloudinary Dashboard | `123456789012345` |
| `CLOUDINARY_API_SECRET` | API Secret from Cloudinary Dashboard | `aBcDeFgHiJkLmNoPqRsTuVwXyZ` |
| `CLOUDINARY_FOLDER` | Root folder prefix for Cloudinary uploads | `home-management` |

---

## 3. Database & Service Setup Guides

### 3.1 MongoDB Setup (Local or Atlas)
- **Local MongoDB:** Start your local MongoDB server:
  ```bash
  mongod --dbpath /path/to/data/db
  ```
  Set `MONGODB_URI=mongodb://localhost:27017/home_management`.
- **MongoDB Atlas:** Create a free M0 cluster on [cloud.mongodb.com](https://cloud.mongodb.com). Under Database Access, create a user. Under Network Access, allow your IP. Copy the connection string:
  ```
  mongodb+srv://<username>:<password>@cluster0.mongodb.net/home_management?retryWrites=true&w=majority
  ```

> [!NOTE]
> **MongoDB Replica Sets & Transactions:**  
> Checkout inspections, inventory condition updates, and maintenance request creation are executed atomically within a MongoDB transaction.
> - **MongoDB Atlas** clusters are replica sets by default and fully support transactions.
> - On standalone local MongoDB instances (which do not support replica sets), the system automatically detects the deployment mode and executes the operations sequentially without aborting.

### 3.2 Firebase Authentication & Admin SDK
1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a project (e.g. `home-management-iitt`).
2. Navigate to **Build > Authentication** and enable the **Email/Password** or **Google** sign-in provider.
3. Create an initial user account in the Firebase Console (Users tab > "Add user"), or obtain a user UID.
4. Navigate to **Project Settings > Service accounts** tab.
5. Click **"Generate new private key"** and download the JSON file.
6. Save the file locally (e.g., as `backend/config/serviceAccountKey.json`) and configure:
   ```env
   GOOGLE_APPLICATION_CREDENTIALS=./config/serviceAccountKey.json
   FIREBASE_PROJECT_ID=home-management-iitt
   ```
   *(Note: `serviceAccountKey*.json` is already excluded in `.gitignore` to protect your secrets).*

### 3.3 Cloudinary Setup
1. Sign up for a free account at [cloudinary.com](https://cloudinary.com).
2. On your Cloudinary Dashboard, copy:
   - **Cloud name**
   - **API Key**
   - **API Secret**
3. Add these credentials to your `.env` file.
4. Photos are stored securely using Cloudinary's `type: 'authenticated'` mode and server-generated UUID public IDs.

---

## 4. Bootstrapping the Initial Administrator

Before an administrator can log in, their Firebase UID must be provisioned in the MongoDB user registry.

Run the secure CLI bootstrap script:

```bash
# Method 1: Passing the UID directly as a command-line argument
node scripts/bootstrap-admin.js <FIREBASE_UID>

# Method 2: Defining INITIAL_ADMIN_UID in .env and running via npm
npm run bootstrap:admin
```

The script will:
1. Connect to Firebase Authentication and verify that `<FIREBASE_UID>` exists.
2. Connect to MongoDB.
3. Create or upgrade the profile with the `HOSTEL_ADMIN` role and `isActive: true`.
4. Close all database connections cleanly.

---

## 5. Running the Application

Install dependencies:
```bash
npm install
```

Start the server:
```bash
# Production start
npm start

# Development mode with file watching
npm run dev
```

Server starts at: `http://localhost:3000`  
Health check endpoint: `GET http://localhost:3000/api/health`

---

## 6. Running Tests

The test suite runs using the built-in Node.js test runner (`node:test`) and `supertest`. External credentials (Firebase, Cloudinary, live MongoDB) are mocked out using test doubles so the suite executes fast and offline:

```bash
npm test
```

### Test Coverage Highlights
- Token extraction, malformed headers, missing tokens (401).
- Unregistered users and deactivated accounts (403).
- Role-based restrictions (`HOSTEL_ADMIN` vs `WARDEN` vs `SECURITY`).
- Hostel-level scoping (wardens restricted to `assignedHostelIds`).
- Positive integer validations, enum guards, pagination parsing.
- Checkout checklist validation (completeness, duplicates, foreign assets).
- Automatic server-side PASS/FAIL calculation and automatic maintenance ticket creation.
- Photo MIME-type validation, 7MB limit, max 5 images limit.
- Photo access authorization and streaming.

---

## 7. How to Obtain a Firebase ID Token for API Testing

To make authenticated API calls via cURL, Postman, or mobile apps:

### Option A: Using the Firebase Client SDK (Web / Node snippet)
```javascript
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";

const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const userCredential = await signInWithEmailAndPassword(auth, "admin@iittp.ac.in", "Password123");
const idToken = await userCredential.user.getIdToken();
console.log("Bearer Token:\n", idToken);
```

### Option B: Using the Firebase REST Auth API
```bash
curl -X POST "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=YOUR_FIREBASE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@iittp.ac.in","password":"YourPassword","returnSecureToken":true}'
```
The response contains `idToken`. Include it in all protected requests as:
```
Authorization: Bearer <idToken>
```

---

## 8. Role Permissions & API Reference

### 8.1 Roles
- **`HOSTEL_ADMIN`**: Global estate management. Full access to create/update hostels, rooms, room asset inventories, user registries, approve/reject maintenance tickets, and view institutional reports.
- **`WARDEN`**: Assigned to specific hostels (`assignedHostelIds`). Can conduct checkout inspections, view inspection history, upload damage photos, and manually report maintenance issues for assigned hostels.
- **`SECURITY`**: Ground staff conducting physical checkouts. Same operational permissions as Warden for assigned hostels.

---

### 8.2 Endpoint Summary

| Method | Endpoint | Allowed Roles | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | System uptime & health status |
| `GET` | `/api/hostels` | All Roles | List hostels (Admins see all; Staff see assigned) |
| `POST` | `/api/hostels` | `HOSTEL_ADMIN` | Create a new hostel block |
| `GET` | `/api/hostels/:hostelId` | Assigned / Admin | Retrieve hostel details |
| `PATCH`| `/api/hostels/:hostelId` | `HOSTEL_ADMIN` | Update hostel or soft-deactivate |
| `GET` | `/api/hostels/:hostelId/rooms` | Assigned / Admin | List rooms belonging to hostel |
| `POST` | `/api/hostels/:hostelId/rooms` | `HOSTEL_ADMIN` | Add room to hostel (enforces unique roomNumber) |
| `GET` | `/api/rooms/:roomId` | Assigned / Admin | Retrieve room details |
| `PATCH`| `/api/rooms/:roomId` | `HOSTEL_ADMIN` | Update room number, occupants, or active flag |
| `GET` | `/api/rooms/:roomId/assets` | Assigned / Admin | List inventory assets configured in room |
| `POST` | `/api/rooms/:roomId/assets` | `HOSTEL_ADMIN` | Add asset type & quantity to room |
| `GET` | `/api/assets/:assetId` | Assigned / Admin | Retrieve asset details |
| `PATCH`| `/api/assets/:assetId` | `HOSTEL_ADMIN` | Update asset quantity, condition, or status |
| `POST` | `/api/inspections` | All Roles (Assigned) | Submit room checkout inspection |
| `GET` | `/api/inspections` | All Roles (Assigned) | List inspections (supports hostel/room filters) |
| `GET` | `/api/inspections/:id` | Assigned / Admin | Retrieve inspection details |
| `POST` | `/api/inspections/:id/photos` | Assigned / Admin | Upload up to 5 photos (JPEG, PNG, WebP <= 7MB) |
| `GET` | `/api/inspections/:id/photos/:photoId` | Assigned / Admin | Securely stream photo or get signed download URL |
| `POST` | `/api/maintenance-requests` | All Roles (Assigned) | Manually report an asset problem |
| `GET` | `/api/maintenance-requests` | All Roles (Assigned) | List maintenance requests |
| `GET` | `/api/maintenance-requests/:id` | Assigned / Admin | Retrieve single maintenance ticket |
| `PATCH`| `/api/maintenance-requests/:id` | `HOSTEL_ADMIN` | Update ticket status (`APPROVED`/`REJECTED`/`COMPLETED`) |
| `GET` | `/api/reports/rooms/:roomId/assets` | `HOSTEL_ADMIN` | Room asset breakdown report |
| `GET` | `/api/reports/hostels/:hostelId/inventory` | `HOSTEL_ADMIN` | Hostel-wide physical item aggregation report |
| `GET` | `/api/reports/maintenance` | `HOSTEL_ADMIN` | Maintenance request status report |
| `GET` | `/api/users` | `HOSTEL_ADMIN` | List authorized staff user profiles |
| `POST` | `/api/users` | `HOSTEL_ADMIN` | Register verified Firebase UID in system |
| `PATCH`| `/api/users/:uid` | `HOSTEL_ADMIN` | Assign role, active flag, or assigned hostels |

---

## 9. Example API Requests and Responses

### 9.1 Conducting a Checkout Inspection
**`POST /api/inspections`**
```json
{
  "hostelId": "60d5ec49c123456789abc001",
  "roomId": "60d5ec49c123456789abc002",
  "inspectionType": "CHECK_OUT",
  "checklist": [
    {
      "assetId": "60d5ec49c123456789abc010",
      "observedCondition": "WORKING",
      "note": "Smooth operation"
    },
    {
      "assetId": "60d5ec49c123456789abc011",
      "observedCondition": "DAMAGED",
      "note": "Tube light fixture cracked"
    }
  ]
}
```
**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "inspection": {
      "_id": "60d5ec49c123456789abc999",
      "hostelId": "60d5ec49c123456789abc001",
      "roomId": "60d5ec49c123456789abc002",
      "inspectionType": "CHECK_OUT",
      "performedByUid": "warden-firebase-uid",
      "checklist": [
        {
          "assetId": "60d5ec49c123456789abc010",
          "assetName": "ceiling fan",
          "observedCondition": "WORKING",
          "note": "Smooth operation"
        },
        {
          "assetId": "60d5ec49c123456789abc011",
          "assetName": "tube light",
          "observedCondition": "DAMAGED",
          "note": "Tube light fixture cracked"
        }
      ],
      "result": "FAIL",
      "photos": [],
      "inspectedAt": "2026-10-24T08:00:00.000Z"
    },
    "maintenanceRequestsCreated": [
      {
        "_id": "60d5ec49c123456789abc777",
        "hostelId": "60d5ec49c123456789abc001",
        "roomId": "60d5ec49c123456789abc002",
        "assetId": "60d5ec49c123456789abc011",
        "inspectionId": "60d5ec49c123456789abc999",
        "description": "Checkout inspection: flagged as DAMAGED - Tube light fixture cracked",
        "status": "PENDING",
        "reportedByUid": "warden-firebase-uid"
      }
    ]
  }
}
```

---

### 9.2 Uploading Inspection Photographs
**`POST /api/inspections/:inspectionId/photos`**  
Content-Type: `multipart/form-data`  
Form field: `photos` (1 to 5 image files)

**Response (201 Created):**
```json
{
  "success": true,
  "data": {
    "uploadedCount": 1,
    "photos": [
      {
        "photoId": "e5b8d28c-9c3f-4e08-9df5-64adfe1e8d1a",
        "inspectionId": "60d5ec49c123456789abc999",
        "publicId": "home-management/inspections/60d5ec49c123456789abc999/e5b8d28c-9c3f-4e08-9df5-64adfe1e8d1a",
        "format": "jpg",
        "mimeType": "image/jpeg",
        "size": 245102,
        "uploadedByUid": "warden-firebase-uid",
        "uploadedAt": "2026-10-24T08:05:00.000Z"
      }
    ]
  }
}
```

---

### 9.3 Secure Photo Retrieval
- **Direct Stream (Default):**
  `GET /api/inspections/:inspectionId/photos/:photoId`  
  Streams raw image binary with `Content-Type: image/jpeg` directly to authorized clients.
- **Short-Lived Signed URL:**
  `GET /api/inspections/:inspectionId/photos/:photoId?format=json`  
  Returns:
  ```json
  {
    "success": true,
    "data": {
      "photoId": "e5b8d28c-9c3f-4e08-9df5-64adfe1e8d1a",
      "format": "jpg",
      "mimeType": "image/jpeg",
      "size": 245102,
      "signedUrl": "https://api.cloudinary.com/v1_1/demo/image/authenticated/s--hash--/home-management/...",
      "expiresInSeconds": 300
    }
  }
  ```

---

### 9.4 Hostel Inventory Summary Report
**`GET /api/reports/hostels/:hostelId/inventory`**  
**Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "hostel": {
      "_id": "60d5ec49c123456789abc001",
      "name": "Brahmaputra Hostel",
      "hostelId": "BH-1",
      "isActive": true
    },
    "inventorySummary": {
      "totalRooms": 250,
      "activeRooms": 248,
      "totalAssetRecords": 1500,
      "totalPhysicalAssetQuantity": 4200,
      "conditionCounts": {
        "GOOD": { "records": 800, "physicalQuantity": 2400 },
        "WORKING": { "records": 600, "physicalQuantity": 1600 },
        "NOT_WORKING": { "records": 50, "physicalQuantity": 110 },
        "DAMAGED": { "records": 50, "physicalQuantity": 90 },
        "UNKNOWN": { "records": 0, "physicalQuantity": 0 }
      }
    }
  }
}
```
