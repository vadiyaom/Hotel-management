import client from './client.js';

export const paymentsApi = {
  async createOrder({ booking_id, coupon_code }) {
    const payload = { booking_id };
    if (coupon_code) payload.coupon_code = coupon_code;
    const { data } = await client.post('/payments/create-order', payload);
    return data;
  },
  async verifyPayment(payload) {
    const { data } = await client.post('/payments/verify', payload);
    return data;
  },
  async mockSimulate(payload) {
    const { data } = await client.post('/payments/mock-simulate', payload);
    return data;
  },
  async recordOfflinePayment(payload) {
    const { data } = await client.post('/payments/offline', payload);
    return data;
  },
};

export default paymentsApi;
