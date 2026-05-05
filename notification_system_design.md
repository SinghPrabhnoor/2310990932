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
ORDER BY createdAt ASC;
```

- **Accuracy**: The query is logically accurate for its intended purpose.
- **Why it is slow**:
  - **Sequential Scan**: If no index exists on `studentID`, the database must scan all 5,000,000 rows.
  - **Sorting Overhead**: Even if `studentID` is indexed, the database must still filter for `isRead = false` and then perform an `ORDER BY createdAt`. Sorting large result sets in memory (or disk if they exceed `work_mem`) is expensive.
  - **Lack of Composite Index**: The query filters on two columns and sorts on a third. A single-column index on `studentID` isn't enough for peak performance.

### 2. Computation Cost
- **Without Index**: **O(N)** time complexity (where N = 5,000,000). The database reads every block from disk.
- **With Single Index (`studentID`)**: **O(K log K)** where K is the number of notifications for student 1042. The `log K` comes from the sorting operation.
- **With Composite Index**: **O(log N)**. A composite index on `(studentID, isRead, createdAt)` allows the database to find the exact range of unread notifications already in the correct order.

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


```
