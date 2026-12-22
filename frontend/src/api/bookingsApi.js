import client from './client.js';

export const bookingsApi = {
  async createBooking(payload) {
    const { data } = await client.post('/bookings', payload);
    return data;
  },
  async getBookings(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined),
    );
    const { data } = await client.get('/bookings', { params: cleaned });
    return data;
  },
  async getBookingById(id) {
    const { data } = await client.get(`/bookings/${id}`);
    return data;
  },
  async cancelBooking(id) {
    const { data } = await client.post(`/bookings/${id}/cancel`);
    return data;
  },
  async checkIn(id) {
    const { data } = await client.post(`/bookings/${id}/check-in`);
    return data;
  },
  async checkOut(id, payload = {}) {
    const { data } = await client.post(`/bookings/${id}/check-out`, payload);
    return data;
  },
};

export default bookingsApi;
