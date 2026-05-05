# Campus Notification Platform - Evaluation

This repository contains the complete implementation for the 7-stage assessment.

## 🚀 How to Run the Project

### 1. Frontend (Stage 7 - React/Next.js)
The frontend is built with Next.js and Material UI.
1. Navigate to the `client` directory:
   ```bash
   cd client
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Open your browser and go to: **[http://localhost:3000](http://localhost:3000)**

### 2. Priority Inbox Script (Stage 6)
To test the standalone priority sorting logic:
1. From the root directory, run:
   ```bash
   node priority_inbox.js
   ```
   *Note: This script attempts to fetch from the provided test IP. If the IP is unreachable, it will log an error but you can see the logic in the file.*

### 3. Backend Server & Logging (Pre-test Setup)
To run the mock backend server with the mandatory logging middleware:
1. From the root directory, run:
   ```bash
   node server.js
   ```
2. Any requests made to this server will be logged in:
   - `logs/access.log`
   - `logs/error.log`

---

## 📂 Deliverables Structure
- `notification_system_design.md`: Full technical documentation for Stages 1 through 7.
- `client/`: Next.js frontend application with Material UI.
- `middleware/logger.js`: Winston-based logging middleware (no console logging).
- `priority_inbox.js`: Scoring algorithm for Stage 6.
- `server.js`: Basic Express server demonstrating Stage 1 APIs.
- `logs/`: Directory for log files.

## ✅ Completed Stages
- [x] **Stage 1**: REST API Design & Contracts
- [x] **Stage 2**: DB Schema & Scalability Analysis
- [x] **Stage 3**: Query Optimization & Indexing
- [x] **Stage 4**: High-Traffic Performance (Redis/Push)
- [x] **Stage 5**: Bulk Processing Reliability (Queue Pattern)
- [x] **Stage 6**: Priority Scoring & Efficiency (Heaps)
- [x] **Stage 7**: Responsive Next.js/MUI Frontend
