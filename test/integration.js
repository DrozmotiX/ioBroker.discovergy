const path = require("path");
const { tests } = require("@iobroker/testing");

// Run integration tests - See https://github.com/ioBroker/testing for a detailed explanation and further options
// Without credentials the adapter stops itself with exit code 11 (ADAPTER_REQUESTED_TERMINATION)
tests.integration(path.join(__dirname, ".."), {
    allowedExitCodes: [11],
});
