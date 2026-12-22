import client from './client.js';

export const analyticsApi = {
  async getOverview() {
    const { data } = await client.get('/analytics/overview');
    return data;
  },
  async getTrends(params = {}) {
    const { data } = await client.get('/analytics/trends', { params });
    return data;
  },
};

export default analyticsApi;
