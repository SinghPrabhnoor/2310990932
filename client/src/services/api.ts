const MOCK_NOTIFICATIONS = [
  { ID: '1', Type: 'Placement', Message: 'CSX Corporation is hiring for SWE roles', Timestamp: '2026-04-22 17:51:18' },
  { ID: '2', Type: 'Result', Message: 'Mid-sem results are out now', Timestamp: '2026-04-22 17:51:30' },
  { ID: '3', Type: 'Event', Message: 'Farewell ceremony on Friday', Timestamp: '2026-04-22 17:51:06' },
  { ID: '4', Type: 'Placement', Message: 'Advanced Micro Devices Inc. hiring', Timestamp: '2026-04-22 17:49:42' },
  { ID: '5', Type: 'Result', Message: 'Project review results published', Timestamp: '2026-04-22 17:50:42' },
  { ID: '6', Type: 'Event', Message: 'Tech-fest 2026 registration open', Timestamp: '2026-04-22 17:50:06' },
  { ID: '7', Type: 'Result', Message: 'External marks uploaded', Timestamp: '2026-04-22 17:50:30' },
  { ID: '8', Type: 'Placement', Message: 'Microsoft hiring for internships', Timestamp: '2026-04-22 17:48:18' },
  { ID: '9', Type: 'Result', Message: 'Re-evaluation results live', Timestamp: '2026-04-22 17:47:30' },
  { ID: '10', Type: 'Event', Message: 'Coding contest in Lab 4', Timestamp: '2026-04-22 17:46:06' },
];

export const getNotifications = async (params = {}) => {
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 500));
  
  let filtered = [...MOCK_NOTIFICATIONS];
  
  if (params.notification_type) {
    filtered = filtered.filter(n => n.Type === params.notification_type);
  }
  
  // Basic priority sorting for demo
  const weights = { Placement: 3, Result: 2, Event: 1 };
  filtered.sort((a, b) => {
    const wA = weights[a.Type] || 0;
    const wB = weights[b.Type] || 0;
    if (wA !== wB) return wB - wA;
    return new Date(b.Timestamp).getTime() - new Date(a.Timestamp).getTime();
  });

  const limit = parseInt(params.limit) || 10;
  const page = parseInt(params.page) || 1;
  const start = (page - 1) * limit;
  
  return {
    notifications: filtered.slice(start, start + limit),
    total: filtered.length
  };
};
