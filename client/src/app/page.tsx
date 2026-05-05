'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Container,
  Typography,
  Box,
  Card,
  CardContent,
  Grid,
  Chip,
  Tabs,
  Tab,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress,
  IconButton,
  Badge,
  AppBar,
  Toolbar,
  Paper,
  Pagination
} from '@mui/material';
import {
  Notifications as NotificationsIcon,
  Work as WorkIcon,
  School as SchoolIcon,
  Event as EventIcon,
  FiberNew as NewIcon,
  Visibility as VisibilityIcon
} from '@mui/icons-material';
import { getNotifications } from '@/services/api';
import { formatDistanceToNow } from 'date-fns';

interface Notification {
  ID: string;
  Type: string;
  Message: string;
  Timestamp: string;
}

export default function NotificationDashboard() {
  const [tab, setTab] = useState(0); // 0: All, 1: Priority
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [viewedIds, setViewedIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(5);

  useEffect(() => {
    // Load viewed status from localStorage
    const saved = localStorage.getItem('viewed_notifications');
    if (saved) {
      setViewedIds(new Set(JSON.parse(saved)));
    }
    fetchData();
  }, [tab, filter, page, limit]);

  const fetchData = async () => {
    setLoading(true);
    const params: any = {
      limit: tab === 1 ? 5 : limit, // Priority inbox top 5
      page: tab === 1 ? 1 : page,
    };
    if (filter !== 'All') {
      params.notification_type = filter;
    }

    try {
      const data = await getNotifications(params);
      setNotifications(data.notifications);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const markAsViewed = (id: string) => {
    const newViewed = new Set(viewedIds);
    newViewed.add(id);
    setViewedIds(newViewed);
    localStorage.setItem('viewed_notifications', JSON.stringify(Array.from(newViewed)));
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'Placement': return <WorkIcon sx={{ color: '#1976d2' }} />;
      case 'Result': return <SchoolIcon sx={{ color: '#2e7d32' }} />;
      case 'Event': return <EventIcon sx={{ color: '#ed6c02' }} />;
      default: return <NotificationsIcon />;
    }
  };

  return (
    <Box sx={{ flexGrow: 1, minHeight: '100vh', bgcolor: '#f0f2f5' }}>
      <AppBar position="static" sx={{ bgcolor: '#fff', color: '#333', boxShadow: 1 }}>
        <Toolbar>
          <NotificationsIcon sx={{ mr: 2, color: '#1976d2' }} />
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 'bold' }}>
            Campus Notification Center
          </Typography>
          <Badge badgeContent={notifications.filter(n => !viewedIds.has(n.ID)).length} color="error">
            <NotificationsIcon color="action" />
          </Badge>
        </Toolbar>
      </AppBar>

      <Container maxWidth="md" sx={{ mt: 4, pb: 4 }}>
        <Paper sx={{ mb: 3, borderRadius: 2 }}>
          <Tabs 
            value={tab} 
            onChange={(_, val) => { setTab(val); setPage(1); }} 
            centered
            indicatorColor="primary"
            textColor="primary"
          >
            <Tab label="All Notifications" />
            <Tab label="Priority Inbox" />
          </Tabs>
        </Paper>

        <Box sx={{ mb: 3, display: 'flex', gap: 2, alignItems: 'center' }}>
          <FormControl size="small" sx={{ minWidth: 150 }}>
            <InputLabel>Type Filter</InputLabel>
            <Select
              value={filter}
              label="Type Filter"
              onChange={(e) => { setFilter(e.target.value); setPage(1); }}
            >
              <MenuItem value="All">All Types</MenuItem>
              <MenuItem value="Placement">Placement</MenuItem>
              <MenuItem value="Result">Result</MenuItem>
              <MenuItem value="Event">Event</MenuItem>
            </Select>
          </FormControl>
          
          <Typography variant="body2" color="text.secondary">
            Showing {tab === 0 ? 'recent' : 'top priority'} notifications
          </Typography>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 10 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Grid container spacing={2}>
            {notifications.length === 0 && (
              <Grid item xs={12}>
                <Typography align="center" color="text.secondary" sx={{ mt: 5 }}>
                  No notifications found.
                </Typography>
              </Grid>
            )}
            {notifications.map((n) => (
              <Grid item xs={12} key={n.ID}>
                <Card 
                  onClick={() => markAsViewed(n.ID)}
                  sx={{ 
                    borderRadius: 3,
                    borderLeft: viewedIds.has(n.ID) ? '4px solid #bdbdbd' : '4px solid #1976d2',
                    transition: 'transform 0.2s',
                    '&:hover': {
                      transform: 'scale(1.01)',
                      cursor: 'pointer'
                    },
                    bgcolor: viewedIds.has(n.ID) ? '#fff' : '#e3f2fd'
                  }}
                >
                  <CardContent sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
                    <Box sx={{ mt: 0.5 }}>
                      {getTypeIcon(n.Type)}
                    </Box>
                    <Box sx={{ flexGrow: 1 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 'bold', color: '#555' }}>
                          {n.Type}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatDistanceToNow(new Date(n.Timestamp), { addSuffix: true })}
                        </Typography>
                      </Box>
                      <Typography variant="body1" sx={{ fontWeight: viewedIds.has(n.ID) ? 'normal' : 'bold' }}>
                        {n.Message}
                      </Typography>
                    </Box>
                    {!viewedIds.has(n.ID) && (
                      <Chip 
                        icon={<NewIcon />} 
                        label="New" 
                        color="primary" 
                        size="small" 
                        sx={{ fontWeight: 'bold' }}
                      />
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}

        {tab === 0 && !loading && notifications.length > 0 && (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
            <Pagination 
              count={2} // Mocked total pages
              page={page} 
              onChange={(_, val) => setPage(val)} 
              color="primary" 
            />
          </Box>
        )}
      </Container>
    </Box>
  );
}
