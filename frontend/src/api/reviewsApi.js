import client from './client.js';

export const reviewsApi = {
  async getHighlights() {
    const { data } = await client.get('/reviews/highlights');
    return data;
  },
  async getRoomReviews(roomId) {
    const { data } = await client.get(`/reviews/room/${roomId}`);
    return data;
  },
  async getMyReviews() {
    const { data } = await client.get('/reviews/me');
    return data;
  },
  async createReview(payload) {
    const { data } = await client.post('/reviews', payload);
    return data;
  },
  async updateReview(id, payload) {
    const { data } = await client.patch(`/reviews/${id}`, payload);
    return data;
  },
  async deleteReview(id) {
    const { data } = await client.delete(`/reviews/${id}`);
    return data;
  },
  async getAllReviews(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined),
    );
    const { data } = await client.get('/reviews', { params: cleaned });
    return data;
  },
  async moderateReview(id, payload) {
    const { data } = await client.patch(`/reviews/${id}/moderate`, payload);
    return data;
  },
  async replyToReview(id, reply) {
    const { data } = await client.post(`/reviews/${id}/reply`, { hotel_reply: reply });
    return data;
  },
};

export default reviewsApi;
