import client from './client.js';

export const couponsApi = {
  async getActiveOffers() {
    const { data } = await client.get('/coupons/active');
    return data;
  },
  async validateCoupon({ code, subtotal, nights }) {
    const { data } = await client.post('/coupons/validate', {
      code: code.trim().toUpperCase(),
      subtotal,
      nights,
    });
    return data;
  },
  async getAllCoupons(params = {}) {
    const { data } = await client.get('/coupons', { params });
    return data;
  },
  async createCoupon(payload) {
    const { data } = await client.post('/coupons', payload);
    return data;
  },
  async updateCoupon(id, payload) {
    const { data } = await client.patch(`/coupons/${id}`, payload);
    return data;
  },
  async toggleCoupon(id, isActive) {
    const { data } = await client.patch(`/coupons/${id}`, { is_active: isActive });
    return data;
  },
  async deleteCoupon(id) {
    const { data } = await client.delete(`/coupons/${id}`);
    return data;
  },
};

export default couponsApi;
