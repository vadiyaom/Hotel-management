import client from './client.js';

export const housekeepingApi = {
  async getTasks(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined),
    );
    const { data } = await client.get('/housekeeping/tasks', { params: cleaned });
    return data;
  },
  async createTask(payload) {
    const { data } = await client.post('/housekeeping/tasks', payload);
    return data;
  },
  async updateTask(id, payload) {
    const { data } = await client.patch(`/housekeeping/tasks/${id}`, payload);
    return data;
  },
};

export default housekeepingApi;
