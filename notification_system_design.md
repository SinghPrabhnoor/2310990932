# Stage 1

## Notification System Design

### 1. REST API Design

The notification platform follows a RESTful architecture to manage and deliver real-time updates regarding Placements, Events, and Results to students.

#### A. Fetch Notifications
Retrieve a list of notifications for the authenticated student.

- **Endpoint**: `GET /api/v1/notifications`
- **Headers**:
  - `Authorization`: `Bearer <token>` (Pre-authorized as per requirements)
  - `Content-Type`: `application/json`
- **Query Parameters**:
  - `status`: `read` | `unread` (optional)
  - `type`: `Placement` | `Event` | `Result` (optional)
  - `limit`: `number` (default: 20)
- **Response (200 OK)**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid-1",
      "title": "New Placement Opportunity",
      "message": "Google is visiting the campus for Software Engineering roles.",
      "type": "Placement",
      "isRead": false,
      "createdAt": "2024-05-05T10:00:00Z"
    },
    {
      "id": "uuid-2",
      "title": "Hackathon 2024",
      "message": "Register now for the annual tech fest.",
      "type": "Event",
      "isRead": true,
      "createdAt": "2024-05-04T15:30:00Z"
    }
  ],
  "pagination": {
    "total": 45,
    "page": 1,
    "limit": 20
  }
}
```

#### B. Mark Notification as Read
Update the status of a specific notification.

- **Endpoint**: `PATCH /api/v1/notifications/:id/read`
- **Headers**:
  - `Authorization`: `Bearer <token>`
- **Response (200 OK)**:
```json
{
  "success": true,
  "message": "Notification marked as read"
}
```

#### C. Get Notification Count
Get count of unread notifications for the badge.

- **Endpoint**: `GET /api/v1/notifications/unread-count`
- **Response (200 OK)**:
```json
{
  "success": true,
  "unreadCount": 5
}
```

### 2. Real-time Notifications Mechanism

To ensure real-time updates for Placements, Events, and Results, we will implement **WebSockets (using Socket.io)**.

- **Why WebSockets?**: Unlike polling, WebSockets provide a persistent full-duplex connection, allowing the server to push notifications to students instantly the moment they are generated.
- **Flow**:
  1. **Connection**: Student's client connects to the WebSocket server upon login.
  2. **Room Subscription**: Students are joined to a "room" based on their `studentID` and another "room" for campus-wide broadcasts.
  3. **Event Trigger**: When a new placement/event/result is posted in the backend, the server emits a `new_notification` event.
  4. **Client Reception**: The frontend listens for `new_notification` and updates the UI/shows a toast message without a page refresh.

### 3. JSON Schemas

#### Notification Object Schema
```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "properties": {
    "id": { "type": "string", "format": "uuid" },
    "studentId": { "type": "integer" },
    "title": { "type": "string" },
    "message": { "type": "string" },
    "notificationType": { 
      "type": "string", 
      "enum": ["Placement", "Event", "Result"] 
    },
    "isRead": { "type": "boolean" },
    "createdAt": { "type": "string", "format": "date-time" }
  },
  "required": ["id", "title", "message", "notificationType", "isRead", "createdAt"]
}

---

# Stage 2

## Database Design and Scalability

### 1. Suggested Persistent Storage
I suggest using **PostgreSQL** (Relational Database).

- **Reasoning**:
  - **Data Integrity**: Notifications are strictly tied to students. Relational databases ensure referential integrity through foreign keys.
  - **Query Flexibility**: As seen in requirements (Stage 3), we need to filter by multiple columns (`studentID`, `isRead`, `notificationType`) and sort by time. SQL's powerful indexing and query optimizer are ideal here.
  - **ACID Compliance**: Ensures that marking a notification as "read" is atomic and reliable.

### 2. Database Schema (SQL)

```sql
-- Students Table
CREATE TABLE students (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Notification Type Enum
CREATE TYPE notification_type AS ENUM ('Placement', 'Event', 'Result');

-- Notifications Table
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type notification_type NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Recommended Indexes
CREATE INDEX idx_notifications_student_unread ON notifications(student_id) WHERE is_read = FALSE;
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);
```

### 3. Challenges with High Data Volume
As the volume increases to millions of rows (as mentioned in Stage 3):
- **Slow Read Performance**: Sequential scans become expensive. Filtering for unread notifications for a specific student takes longer.
- **Index Overhead**: While indexes speed up reads, too many indexes can slow down the `INSERT` operations for new notifications.
- **Storage & Backup**: Large tables make backups and maintenance (like `VACUUM` in Postgres) slower.

**Solutions**:
- **Partial Indexing**: Index only `unread` notifications (as shown above) since "read" notifications are rarely queried.
- **Table Partitioning**: Partition the `notifications` table by `created_at` (e.g., monthly). This keeps active data in smaller, faster chunks.
- **Data Archiving**: Move notifications older than 6 months to a secondary "cold" storage or an archive table.
- **Caching**: Use Redis to store the `unread_count` for each student to avoid hitting the DB for every page load.

### 4. Database Queries

#### A. Fetch all notifications for a student
```sql
SELECT * FROM notifications 
WHERE student_id = 1042 
ORDER BY created_at DESC 
LIMIT 20;
```

#### B. Mark a notification as read
```sql
UPDATE notifications 
SET is_read = TRUE 
WHERE id = 'uuid-string' AND student_id = 1042;
```

#### C. Get unread count
```sql
SELECT COUNT(*) 
FROM notifications 
WHERE student_id = 1042 AND is_read = FALSE;
```

---

# Stage 3

## Query Optimization and Analysis

### 1. Query Accuracy and Performance
**Query**:
```sql
SELECT * FROM notifications 
WHERE studentID = 1042 AND isRead = false
ORDER BY createdAt DESC;
```

- **Accuracy**: The query is logically accurate for its intended purpose.
- **Why it is slow**:
  - **Sequential Scan**: If no index exists on `studentID`, the database must scan all 5,000,000 rows.
  - **Sorting Overhead**: Even if `studentID` is indexed, the database must still filter for `isRead = false` and then perform an `ORDER BY createdAt`. Sorting large result sets in memory (or disk if they exceed `work_mem`) is expensive.
  - **Lack of Composite Index**: The query filters on two columns and sorts on a third. A single-column index on `studentID` isn't enough for peak performance.

### 2. Computation Cost
- **Without Index**: **O(N)** time complexity (where N = 5,000,000). The database reads every block from disk.
- **With Single Index (`studentID`)**: **O(K log K)** where K is the number of notifications for student 1042. The `log K` comes from the sorting operation.
- **With Composite Index**: **O(log N)**. A composite index on `(studentID, isRead, createdAt DESC)` allows the database to find the exact range of unread notifications already in the correct order.

### 3. Advice: "Index every column"
**Effectiveness**: **Not effective / Bad Advice**.

- **Why?**:
  - **Write Overhead**: Every `INSERT`, `UPDATE`, or `DELETE` becomes slower because the database must update every single index.
  - **Disk Space**: Indexes consume significant storage. Indexing 5 million rows on every column could double or triple the database size.
  - **Inefficiency**: Databases rarely use multiple single-column indexes for one query. They prefer **Composite Indexes** tailored to specific query patterns.
  - **Sub-optimal for Enums**: Indexing low-cardinality columns (like a boolean `isRead`) on its own is often ignored by the query optimizer.

### 4. Query: Students with Placement Notifications (Last 7 Days)

```sql
SELECT DISTINCT s.id, s.name, s.email
FROM students s
JOIN notifications n ON s.id = n.student_id
WHERE n.type = 'Placement' 
  AND n.created_at >= CURRENT_DATE - INTERVAL '7 days';
```

*Note: `DISTINCT` is used because a student might have received multiple placement notifications in the last 7 days.*

---

# Stage 4

## Performance Optimization for High Traffic

### 1. Suggested Solutions
To prevent the database from getting overwhelmed by frequent notification fetches on every page load, I suggest the following strategies:

#### A. Caching Layer (Redis)
Store the most recent notifications and unread counts for each student in an in-memory cache like **Redis**.
- **Implementation**: When a student loads the page, the app checks Redis first. If the data is missing (cache miss), it fetches from the DB and populates Redis.
- **Tradeoffs**:
  - *Pros*: Extremely fast response times (<1ms); significantly reduces DB load.
  * *Cons*: Requires cache invalidation logic (must update Redis whenever a new notification is added or one is marked as read).

#### B. WebSockets / Push Strategy
Instead of fetching data on every page load, use a **Push-based approach** (Socket.io or SSE) as designed in Stage 1.
- **Implementation**: The client only fetches once on the initial load. Subsequent updates are pushed by the server only when they happen.
- **Tradeoffs**:
  - *Pros*: Eliminates unnecessary "check for updates" DB queries.
  * *Cons*: Maintaining 50,000 concurrent WebSocket connections requires significant server memory and a load balancer with sticky sessions.

#### C. Database Read Replicas
Deploy **Read Replicas** for the PostgreSQL database.
- **Implementation**: Route all `GET /notifications` requests to a read-only replica, while `INSERT` and `UPDATE` operations go to the primary instance.
- **Tradeoffs**:
  - *Pros*: Scales horizontal read capacity; primary DB stays responsive for writes.
  * *Cons*: Cost of extra DB instances; small possibility of "replication lag" (student might not see a new notification for a few milliseconds).

---

# Stage 5

## Reliability and Bulk Processing

### 1. Shortcomings of the Initial Implementation
The provided pseudocode has several critical flaws:
- **Synchronous Execution**: Running 50,000 operations in a single loop will cause the request to time out.
- **Single Point of Failure**: If the `send_email` API fails (as it did for 200 students), the entire process stops or leaves the system in an inconsistent state.
- **External Dependency Blocking**: If the Email API is slow, it slows down the DB inserts and the Socket.io pushes.
- **No Retry Mechanism**: There is no way to resume or retry only the failed emails.

### 2. Reliable Redesign Strategy
I would redesign this using an **Asynchronous Message Queue** (e.g., BullMQ with Redis or RabbitMQ).

#### Key Principles:
1. **Decoupling**: The HR action should only create a "Bulk Job" record in the DB and return success immediately.
2. **Worker Pattern**: Background workers pick up the job and process students in small batches.
3. **Atomic DB Save**: Save the notification to the DB first. The email should be a secondary, non-blocking task.
4. **Idempotency**: Check if an email was already sent before sending to prevent duplicates.

### 3. Revised Pseudocode

```javascript
// HR Controller
function handle_notify_all_request(student_ids, message) {
    // 1. Create a "Campaign" record in DB to track progress
    const campaignId = save_campaign_to_db(message, student_ids.length);
    
    // 2. Add a single "Bulk Task" to the Queue
    notificationQueue.add('process-bulk', { campaignId, student_ids, message });
    
    return { success: true, message: "Notification process started in background" };
}

// Background Worker
worker.process('process-bulk', async (job) => {
    const { campaignId, student_ids, message } = job.data;
    
    // Process in batches of 100 to avoid memory issues
    for (let i = 0; i < student_ids.length; i += 100) {
        const batch = student_ids.slice(i, i + 100);
        
        await Promise.all(batch.map(async (student_id) => {
            try {
                // 1. Save to DB (Primary source of truth)
                await save_to_db(student_id, message);
                
                // 2. Push to App (Real-time update)
                push_to_app(student_id, message);
                
                // 3. Queue a separate individual email task
                // This ensures if email fails, it doesn't affect DB/App
                emailQueue.add('send-single-email', 
                    { student_id, message, campaignId }, 
                    { attempts: 3, backoff: 5000 } // Automatic retries
                );
            } catch (err) {
                log_error(`Failed to process student ${student_id}`, err);
            }
        }));
        
        update_campaign_progress(campaignId, i + batch.length);
    }
});
```

### 4. Should DB Save and Email happen together?
**No.** They should be decoupled.
- **Why?**: The DB save is internal and fast. The Email API is external, unreliable, and slow.
- **Solution**: Save to the DB first so the student can see the notification in-app immediately. Then, trigger the email asynchronously. This ensures that a failure in the Email API doesn't "roll back" or block the student from getting the notification through other channels.

---

# Stage 6

## Priority Inbox Implementation

### 1. Approach: Weighted Scoring Algorithm
To implement a Priority Inbox that sorts notifications based on both **Type Importance** and **Recency**, I use a weighted scoring model.

#### Weights:
- **Placement**: 3 (High)
- **Result**: 2 (Medium)
- **Event**: 1 (Low)

#### Scoring Formula:
The score is calculated to ensure that even a slightly older high-weight notification ranks higher than a newer low-weight notification, while still allowing recency to act as the secondary sort key.
```
Score = (TypeWeight * Constant) + Timestamp(Unix Seconds)
```
Using a large constant for the weight ensures it takes precedence over the timestamp.

### 2. Efficiency: Maintaining the Top 10
As new notifications stream in, recalculating and re-sorting the entire list of thousands of notifications is inefficient.

#### Proposed Solution: Min-Heap (Priority Queue)
I suggest using a **Min-Heap of size 10** to maintain the top 10 notifications efficiently.

- **How it works**:
  1. Initialize a Min-Heap with the first 10 notifications.
  2. For every new notification:
     - Calculate its `Priority Score`.
     - Compare it with the root of the Min-Heap (the current 10th highest priority).
     - If `New Score > Root Score`:
       - Remove the root and insert the new notification.
       - The heap automatically re-balances in **O(log N)** time.
     - Else: Discard the new notification (it's not in the top 10).
- **Complexity**:
  - **Insertion**: O(log 10) ≈ Constant time.
  - **Space**: O(10) ≈ Constant space.
- **Benefit**: This allows the system to process a high-velocity stream of notifications while keeping the "Top 10" updated in near real-time without expensive full-table sorts.

### 3. Implementation Code
The implementation can be found in the `priority_inbox.js` file. It uses `axios` to fetch from the provided Notification API and applies the scoring algorithm to determine the top 10.

---

# Stage 7

## Frontend Implementation (React/Next.js)

### 1. Technology Stack
- **Framework**: Next.js 14+ (App Router) with TypeScript.
- **UI Library**: **Material UI (MUI)** used exclusively for all components and layout.
- **State Management**: React Hooks (`useState`, `useEffect`) for filters and pagination.
- **Persistence**: `localStorage` to persist "viewed" status across sessions.

### 2. Key Features
- **Responsive Dashboard**: A clean, centralized hub for all campus updates.
- **Dynamic Filtering**: Real-time filtering using the expanded API query parameters (`notification_type`).
- **Priority View**: A dedicated "Priority Inbox" tab that fetches and displays the top 'n' most important updates using the scoring algorithm.
- **Visual Cues**:
  - **Unread**: High-contrast blue border, light blue background, and a "New" chip.
  - **Read**: Subtle grey border and white background.
  - **Badge**: A global notification count in the App Bar.

### 3. Design Principles
- **UX-First**: Minimized clutter by using Card-based layouts and intuitive iconography (Work for Placements, School for Results).
- **Error Handling**: Implemented loading states (CircularProgress) and "No results" fallbacks.
- **Mobile First**: Built with MUI's responsive Grid system to ensure seamless viewing on phones and tablets.



