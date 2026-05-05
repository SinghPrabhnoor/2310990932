const express = require('express');
const { loggingMiddleware, logger } = require('./middleware/logger');

const app = express();
const PORT = process.env.PORT || 3000;

// Use the mandatory logging middleware
app.use(loggingMiddleware);

app.use(express.json());

// Mock Notifications Data
const notifications = [
  { id: 1, title: 'Google Interview', message: 'Your interview is at 2 PM', type: 'Placement', isRead: false },
  { id: 2, title: 'New Event: Tech Talk', message: 'Join us at the auditorium', type: 'Event', isRead: true }
];

// Stage 1 Endpoints
app.get('/api/v1/notifications', (req, res) => {
  logger.info('Fetching notifications');
  res.status(200).json({
    success: true,
    data: notifications
  });
});

app.get('/api/v1/notifications/unread-count', (req, res) => {
  const count = notifications.filter(n => !n.isRead).length;
  res.status(200).json({
    success: true,
    unreadCount: count
  });
});

app.patch('/api/v1/notifications/:id/read', (req, res) => {
  const id = parseInt(req.params.id);
  const notification = notifications.find(n => n.id === id);
  
  if (notification) {
    notification.isRead = true;
    res.status(200).json({ success: true, message: 'Notification marked as read' });
  } else {
    logger.error(`Notification with ID ${id} not found`);
    res.status(404).json({ success: false, message: 'Notification not found' });
  }
});

app.listen(PORT, () => {
  // Note: Internal logging is allowed via logger, but direct console.log is avoided in middleware
  logger.info(`Server running on port ${PORT}`);
});
