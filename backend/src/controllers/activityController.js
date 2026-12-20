const activityService = require('../services/activityService');
const { sendSuccess, asyncHandler } = require('../utils/response');

const listActivity = asyncHandler(async (req, res) => {
  const rawLimit = Number(req.query.limit);
  const rawOffset = Number(req.query.offset);

  const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 50;
  const offset = Number.isInteger(rawOffset) && rawOffset >= 0 ? rawOffset : 0;

  const result = await activityService.listProjectActivity(req.projectId, { limit, offset });
  return sendSuccess(res, result);
});

module.exports = { listActivity };
