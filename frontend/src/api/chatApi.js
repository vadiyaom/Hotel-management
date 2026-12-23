import client from './client.js';

export const chatApi = {
  async sendMessage({ message, session_token }) {
    const payload = { message };
    if (session_token) payload.session_token = session_token;
    const { data } = await client.post('/chat/message', payload);
    return data;
  },
  async getSessionHistory(sessionToken) {
    const { data } = await client.get(`/chat/sessions/${sessionToken}/history`);
    return data;
  },
  async getSessions() {
    const { data } = await client.get('/chat/sessions');
    return data;
  },
  async getSessionMessages(sessionId) {
    const { data } = await client.get(`/chat/sessions/${sessionId}/messages`);
    return data;
  },
  async deleteSession(sessionId) {
    const { data } = await client.delete(`/chat/sessions/${sessionId}`);
    return data;
  },
};

export default chatApi;
