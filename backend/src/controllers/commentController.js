const commentService = require('../services/commentService');
const { sendSuccess, asyncHandler } = require('../utils/response');
const { parsePositiveInt } = require('../middleware/validate');

const listComments = asyncHandler(async (req, res) => {
  const taskId = parsePositiveInt(req.params.taskId, 'task ID');
  const comments = await commentService.listComments(req.projectId, taskId);
  return sendSuccess(res, { comments });
});

const createComment = asyncHandler(async (req, res) => {
  const taskId = parsePositiveInt(req.params.taskId, 'task ID');
  const comment = await commentService.createComment(
    req.projectId,
    taskId,
    req.body.body,
    req.user
  );
  return sendSuccess(res, { comment }, 201, 'Comment added');
});

const updateComment = asyncHandler(async (req, res) => {
  const taskId = parsePositiveInt(req.params.taskId, 'task ID');
  const commentId = parsePositiveInt(req.params.commentId, 'comment ID');
  const comment = await commentService.updateComment(
    req.projectId,
    taskId,
    commentId,
    req.body.body,
    req.user
  );
  return sendSuccess(res, { comment }, 200, 'Comment updated');
});

const deleteComment = asyncHandler(async (req, res) => {
  const taskId = parsePositiveInt(req.params.taskId, 'task ID');
  const commentId = parsePositiveInt(req.params.commentId, 'comment ID');
  await commentService.deleteComment(req.projectId, taskId, commentId, req.user);
  return sendSuccess(res, { id: commentId }, 200, 'Comment deleted');
});

module.exports = {
  listComments,
  createComment,
  updateComment,
  deleteComment,
};
