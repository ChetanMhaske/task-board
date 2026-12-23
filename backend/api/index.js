const { validateEnv } = require('../src/config/env');
const { createApp } = require('../src/app');

validateEnv();

const app = createApp();

module.exports = app;
