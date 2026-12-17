const express = require("express");
const postalCodes = require("./postalCodes.routes");

const router = express.Router();
router.use("/postal-codes", postalCodes);

module.exports = router;
