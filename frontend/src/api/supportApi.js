import client from './client.js';

export const supportApi = {
  async submitTicket(payload) {
    const { data } = await client.post('/support/tickets', payload);
    return data;
  },
  async getMyTickets() {
    const { data } = await client.get('/support/tickets/me');
    return data;
  },
  async getAllTickets(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined),
    );
    const { data } = await client.get('/support/tickets', { params: cleaned });
    return data;
  },
  async replyToTicket(id, reply) {
    const { data } = await client.post(`/support/tickets/${id}/reply`, { reply });
    return data;
  },
  async updateTicketStatus(id, status) {
    const { data } = await client.patch(`/support/tickets/${id}`, { status });
    return data;
  },
};

export default supportApi;
