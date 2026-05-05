const axios = require('axios');
const fs = require('fs');
const path = require('path');

const DEPOT_API = 'http://20.207.122.201/evaluation-service/depots';
const VEHICLES_API = 'http://20.207.122.201/evaluation-service/vehicles';

/**
 * Solves the 0/1 Knapsack problem using Dynamic Programming.
 * Returns the maximum impact and the list of task IDs selected.
 */
function solveKnapsack(capacity, tasks) {
    const n = tasks.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(capacity + 1).fill(0));

    for (let i = 1; i <= n; i++) {
        const { Duration, Impact } = tasks[i - 1];
        for (let w = 0; w <= capacity; w++) {
            if (Duration <= w) {
                dp[i][w] = Math.max(Impact + dp[i - 1][w - Duration], dp[i - 1][w]);
            } else {
                dp[i][w] = dp[i - 1][w];
            }
        }
    }

    const selectedTasks = [];
    let w = capacity;
    for (let i = n; i > 0 && w > 0; i--) {
        if (dp[i][w] !== dp[i - 1][w]) {
            selectedTasks.push(tasks[i - 1]);
            w -= tasks[i - 1].Duration;
        }
    }

    return { maxImpact: dp[n][capacity], selectedTasks };
}

const MOCK_DEPOTS = [
    { ID: 1, MechanicHours: 60 },
    { ID: 2, MechanicHours: 135 },
    { ID: 3, MechanicHours: 188 }
];

const MOCK_VEHICLES = [
    { TaskID: "264e638f-1c7a-4d67-9f9c-53f3d1766d37", Duration: 1, Impact: 5 },
    { TaskID: "73ce9dca-1536-4a7a-9f1e-c67083afad61", Duration: 6, Impact: 2 },
    { TaskID: "4b6e22ee-b4ed-45a4-a6af-5294b0d69f37", Duration: 1, Impact: 3 },
    { TaskID: "d6372f32-852b-46a9-8e8c-e730fecc3c22", Duration: 5, Impact: 5 },
    { TaskID: "ec40b581-bdfc-43e0-a047-871fdafe8167", Duration: 7, Impact: 3 },
    { TaskID: "72a91abc-4ed7-492c-9e99-348e7437953b", Duration: 5, Impact: 9 },
    { TaskID: "8a7ff5b1-335c-4a2f-96d8-09c4a362e781", Duration: 6, Impact: 10 },
    { TaskID: "52635341-7c5f-475a-9839-4676f8fe5fd4", Duration: 1, Impact: 5 },
    { TaskID: "9e08defa-7bb5-4a83-9e29-417165922894", Duration: 6, Impact: 9 },
    { TaskID: "18c655b2-380d-4295-8905-863f0de32c8f", Duration: 2, Impact: 9 },
    { TaskID: "0bf780cb-1099-4f61-99bf-dec95a7063b6", Duration: 3, Impact: 10 },
    { TaskID: "871ddcf5-0bba-4233-bf12-c776c496e314", Duration: 7, Impact: 10 }
];

async function runScheduler() {
    let depots, vehicles;
    try {
        console.log('Attempting to fetch data from APIs...');
        const [depotRes, vehicleRes] = await Promise.all([
            axios.get(DEPOT_API),
            axios.get(VEHICLES_API)
        ]);
        depots = depotRes.data.depots;
        vehicles = vehicleRes.data.vehicles;
        console.log('Successfully fetched live data.');
    } catch (error) {
        console.warn(`\n[WARNING] API failed (${error.message}). Falling back to mock data...`);
        depots = MOCK_DEPOTS;
        vehicles = MOCK_VEHICLES;
    }

    const results = depots.map(depot => {
        const { maxImpact, selectedTasks } = solveKnapsack(depot.MechanicHours, vehicles);
        return {
            depotId: depot.ID,
            availableHours: depot.MechanicHours,
            totalImpact: maxImpact,
            taskCount: selectedTasks.length,
            tasks: selectedTasks.map(t => ({ id: t.TaskID, duration: t.Duration, impact: t.Impact }))
        };
    });

    console.log('\n--- Maintenance Schedule Optimization Results ---');
    results.forEach(res => {
        console.log(`\nDepot ID: ${res.depotId}`);
        console.log(`Available Hours: ${res.availableHours}h`);
        console.log(`Maximized Impact Score: ${res.totalImpact}`);
        console.log(`Tasks Scheduled: ${res.taskCount}`);
        console.log(`Selected Task IDs: ${res.tasks.map(t => t.id.substring(0, 8)).join(', ')}...`);
    });

    fs.writeFileSync(path.join(__dirname, 'output.json'), JSON.stringify(results, null, 2));
    console.log('\nResults saved to vehicle_scheduling/output.json');
}

if (require.main === module) {
    runScheduler();
}
