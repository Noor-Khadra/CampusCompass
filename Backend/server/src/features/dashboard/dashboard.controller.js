
async function getDashboard(req, res, db) {
    try {
        // Count active campus resources
        const [resources] = await db.query(`
            SELECT COUNT(*) AS total
            FROM resources
            WHERE is_active = TRUE
        `);

        // Count reports from the last 120 minutes
        const [reports] = await db.query(`
            SELECT COUNT(*) AS total
            FROM reports r
            JOIN resources rs
                ON r.resource_id = rs.resource_id
            WHERE rs.is_active = TRUE
              AND r.is_hidden = FALSE
              AND r.created_at >=
                  UTC_TIMESTAMP() - INTERVAL 120 MINUTE
        `);

        // Count distinct resources with recent reports
        const [recent] = await db.query(`
            SELECT COUNT(DISTINCT r.resource_id) AS total
            FROM reports r
            JOIN resources rs
                ON r.resource_id = rs.resource_id
            WHERE rs.is_active = TRUE
              AND r.is_hidden = FALSE
              AND r.created_at >=
                  UTC_TIMESTAMP() - INTERVAL 120 MINUTE
        `);

        res.json({
            activeResources: resources[0].total,
            activeReports: reports[0].total,
            recentlyReportedResources: recent[0].total
        });

    } catch (error) {
        console.error("Dashboard error:", error);

        res.status(500).json({
            error: "Failed to load dashboard statistics"
        });
    }
}

module.exports = { getDashboard };
