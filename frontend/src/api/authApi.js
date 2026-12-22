import client from './client.js';

export const authApi = {
  async login(credentials) {
    const { data } = await client.post('/auth/login', credentials);
    return data;
  },
  async register(payload) {
    const { data } = await client.post('/auth/register', payload);
    return data;
  },
  async getMe() {
    const { data } = await client.get('/auth/me');
    return data;
  },
  async updateProfile(payload) {
    const { data } = await client.patch('/guests/me', payload);
    return data;
  },
  async getUsers(params = {}) {
    const { data } = await client.get('/users', { params });
    return data;
  },
  async updateUser(id, payload) {
    const { data } = await client.patch(`/users/${id}`, payload);
    return data;
  },
};

export default authApi;
