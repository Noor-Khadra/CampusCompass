
const express = require("express");

const {
    getDashboard
} = require("./dashboard.controller");

function createDashboardRouter(db) {
    const router = express.Router();

    router.get("/", (req, res) => {
        getDashboard(req, res, db);
    });

    return router;
}

module.exports = createDashboardRouter;
