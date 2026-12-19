const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
};

const PRIORITY_VALUES = ['low', 'medium', 'high'];
const STATUS_VALUES = Object.keys(STATUS_LABELS);
const ROLE_VALUES = ['owner', 'member'];

module.exports = {
  STATUS_LABELS,
  STATUS_VALUES,
  PRIORITY_VALUES,
  ROLE_VALUES,
};
