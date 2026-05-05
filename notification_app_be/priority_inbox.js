const axios = require('axios');
const { logger } = require('./middleware/logger');

const API_URL = 'http://20.207.122.201/evaluation-service/notifications';

const WEIGHTS = {
    'Placement': 3,
    'Result': 2,
    'Event': 1
};

/**
 * Calculates a priority score based on type weight and timestamp recency.
 * @param {Object} notification 
 * @returns {Number}
 */
function calculatePriority(notification) {
    const weight = WEIGHTS[notification.Type] || 0;
    const timestamp = new Date(notification.Timestamp).getTime();
    
    // We combine weight and timestamp. 
    // Weight is the primary factor, then timestamp.
    // Score = (Weight * Large Constant) + Timestamp
    return (weight * 1000000000000) + timestamp;
}

async function fetchPriorityNotifications(limit = 10) {
    try {
        logger.info(`Fetching notifications from ${API_URL}`);
        
        // Note: As per instructions, API is protected but pre-authorized 
        // in this evaluation context.
        const response = await axios.get(API_URL);
        const notifications = response.data.notifications;

        if (!notifications || !Array.isArray(notifications)) {
            throw new Error('Invalid notification data received from API');
        }

        // Sort by priority (weight first, then recency)
        const sortedNotifications = notifications.sort((a, b) => {
            const priorityA = calculatePriority(a);
            const priorityB = calculatePriority(b);
            return priorityB - priorityA; // Descending order
        });

        // Get top N
        const topNotifications = sortedNotifications.slice(0, limit);

        console.log(`\n--- Top ${limit} Priority Notifications ---`);
        topNotifications.forEach((n, index) => {
            console.log(`${index + 1}. [${n.Type}] - ${n.Message} (${n.Timestamp})`);
        });

        return topNotifications;
    } catch (error) {
        logger.error('Error fetching priority notifications:', error.message);
        console.error('Failed to fetch notifications. Ensure the API endpoint is accessible.');
        return [];
    }
}

// Execute the script
if (require.main === module) {
    fetchPriorityNotifications(10);
}

module.exports = { fetchPriorityNotifications, calculatePriority };
