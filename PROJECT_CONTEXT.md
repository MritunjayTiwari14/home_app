# Project Context: HoME Management System
**Hostel Asset and Maintenance Management System (HoME)**  
**Institution:** Indian Institute of Technology Tirupati (IIT Tirupati)  
**Stakeholder Group:** College Coding Club & IIT Tirupati Hostel Administration  

---

## 1. Domain Background & Problem Statement

IIT Tirupati accommodates undergraduate, postgraduate, and doctoral students across multiple hostels on its campus. Every academic semester involves student onboarding, room changes, vacation checkouts, and final degree completions.

Historically, room allocations, inventory handovers, and checkout inspections were documented using physical paper registers and uncoordinated messaging channels. This manual workflow led to several chronic operational challenges:
1. **Asset Discrepancies:** Difficulty verifying whether room assets (ceiling fans, tube lights, study cots, study tables, chairs, cupboards) were missing or damaged during a student's tenure versus pre-existing damage.
2. **Delayed Maintenance Cycles:** Asset damages noted during checkout were often reported weeks later, delaying repairs until new students had already moved in.
3. **Lack of Photographic Evidence:** Verbal disputes arose regarding alleged damages without authenticated, timestamped photographic records.
4. **Scattered Accountability:** Security personnel, resident wardens, and administrative officers lacked a single source of truth for hostel inventory conditions.

The **HoME (Hostel asset and Maintenance Management)** system was conceived by the college coding club to solve these operational bottlenecks by providing a unified, secure backend service.

---

## 2. Institutional Entities & Operational Scale

### 2.1 Scale
- **Hostels:** 8 residential blocks initially (with expansion capability).
- **Rooms:** Over 2,000 student living quarters.
- **Assets:** Over 10,000 discrete asset records tracked across rooms.

### 2.2 Operational Personas
1. **Hostel Administrators (`HOSTEL_ADMIN`):**
   - High-level estate officers and chief wardens.
   - Responsible for institutional data: creating hostels, creating room allocations, setting standard room asset templates, managing user permissions, reviewing campus-wide inventory reports, and authorizing maintenance workflows.
2. **Hostel Wardens (`WARDEN`):**
   - Faculty or staff members assigned to specific hostel blocks.
   - Authorized to perform room checkout inspections, view historical room audits, review maintenance requests, and manually log damages for their assigned hostels.
3. **Security Staff (`SECURITY`):**
   - Ground security personnel executing physical inspections during checkout hours.
   - Inspect rooms against the verified digital checklist, capture photo evidence of damages, and submit authoritative inspection records for their assigned hostels.

---

## 3. Guiding Architectural Principles for College Club Project

1. **Simplicity over Overengineering:** Avoid microservices, event streams, distributed queues, or complex caching layers. A modular, monolithic Express.js architecture is easily maintainable by incoming student developers.
2. **Separation of Identity & Authorization:** Leverage Firebase Authentication for secure identity management, while retaining fine-grained domain authorization (roles, assigned hostels) inside the local MongoDB database.
3. **Decoupled Media Storage:** Never bloat MongoDB or local server storage with binary image payloads. Utilize Cloudinary with private/authenticated delivery mechanisms and strict server-side access controls.
4. **Historical Preservability (Audit Trail):** Never permanently delete hostels, rooms, or assets that have historical inspections or maintenance logs. Enforce soft deactivation (`isActive: false`) and immutable inspection checklists.
5. **Robust Developer Experience:** ES Modules (`import`/`export`), clean environment variables via `dotenv`, native Node.js test runner (`node --test`), and clear documentation.
