
const assert = require("node:assert/strict");

const {
    getDashboard
} = require("./dashboard.controller");

// Fake database results for testing
const sampleCounts = [6, 5, 3];
let queryCount = 0;

const fakeDb = {
    async query(sql) {
        const total = sampleCounts[queryCount++];
        return [[{ total }]];
    }
};

// Fake Express response
let result;

const res = {
    json(data) {
        result = data;
        return this;
    },
    status(code) {
        this.statusCode = code;
        return this;
    }
};

// Run the test
async function testDashboard() {
    await getDashboard({}, res, fakeDb);

    assert.deepEqual(result, {
        activeResources: 6,
        activeReports: 5,
        recentlyReportedResources: 3
    });

    assert.equal(queryCount, 3);

    console.log("Dashboard test passed!");
    console.log(result);
}

testDashboard().catch(console.error);
