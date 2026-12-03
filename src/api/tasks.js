import apiClient from './client.js';

const unwrap = (res) => res.data.data;
const id = encodeURIComponent;

export const getTasks = (params = {}) => apiClient.get('/tasks', { params }).then(unwrap);
export const getTask = (taskId) => apiClient.get(`/tasks/${id(taskId)}`).then(unwrap);
export const getTaskSummary = () => apiClient.get('/tasks/summary').then(unwrap);
export const getAssignees = () => apiClient.get('/tasks/assignees').then(unwrap);

// body.repeat (optional) makes a repeat rule and returns { rule, created } instead of a task.
export const createTask = (body) => apiClient.post('/tasks', body).then(unwrap);
// body.scope: 'this' | 'future' (future also updates the repeat's template)
export const updateTask = (taskId, body) => apiClient.put(`/tasks/${id(taskId)}`, body).then(unwrap);
export const deleteTask = (taskId) => apiClient.delete(`/tasks/${id(taskId)}`).then(unwrap);

export const completeTask = (taskId, body = {}) => apiClient.post(`/tasks/${id(taskId)}/complete`, body).then(unwrap);
export const uncompleteTask = (taskId) => apiClient.post(`/tasks/${id(taskId)}/uncomplete`).then(unwrap);
export const reviewTask = (taskId) => apiClient.post(`/tasks/${id(taskId)}/review`).then(unwrap);
export const unreviewTask = (taskId) => apiClient.post(`/tasks/${id(taskId)}/unreview`).then(unwrap);
export const dismissTask = (taskId) => apiClient.post(`/tasks/${id(taskId)}/dismiss`).then(unwrap);

// Reference photos (up to 5). Upload each file first (returns { imageKey }), then send the keys in order as
// imageKeys with createTask / updateTask ([] removes all). The <img> URL is stable per task + index; v busts the cache.
export const uploadTaskPhoto = (file) => {
  const form = new FormData();
  form.append('file', file);
  return apiClient.post('/tasks/photo', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then(unwrap);
};
export const taskPhotoUrl = (task, size = 'thumb', index = 0) => {
  // An upcoming row has no task yet: its photo comes from the repeat rule.
  const path = task.virtual ? `/tasks/rules/${id(task.ruleId)}/photo` : `/tasks/${id(task.id)}/photo`;
  return `${apiClient.defaults.baseURL}${path}?i=${index}&size=${size}&v=${task.imageKeys?.[index]?.slice(-8) || ''}`;
};

export const getRules = () => apiClient.get('/tasks/rules').then(unwrap);
export const pauseRule = (ruleId) => apiClient.post(`/tasks/rules/${id(ruleId)}/pause`).then(unwrap);
export const resumeRule = (ruleId) => apiClient.post(`/tasks/rules/${id(ruleId)}/resume`).then(unwrap);
export const endRule = (ruleId) => apiClient.post(`/tasks/rules/${id(ruleId)}/end`).then(unwrap);

// Calendar: occurrences of active repeats not created yet, for from..to (YYYY-MM-DD, up to 62 days).
export const getUpcoming = (from, to) => apiClient.get('/tasks/upcoming', { params: { from, to } }).then(unwrap);

// List view: the next not-yet-created occurrence of each repeat that has no open task.
export const getNextUpcoming = () => apiClient.get('/tasks/next-upcoming').then(unwrap);
