import client from './client.js';

export const roomsApi = {
  async getRoomTypes() {
    const { data } = await client.get('/rooms/types');
    return data;
  },
  async getRooms(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined),
    );
    const { data } = await client.get('/rooms', { params: cleaned });
    return data;
  },
  async getRoomById(id) {
    const { data } = await client.get(`/rooms/${id}`);
    return data;
  },
  async createRoom(payload) {
    const { data } = await client.post('/rooms', payload);
    return data;
  },
  async updateRoom(id, payload) {
    const { data } = await client.patch(`/rooms/${id}`, payload);
    return data;
  },
  async updateRoomStatus(id, status) {
    const { data } = await client.patch(`/rooms/${id}/status`, { status });
    return data;
  },
  async uploadRoomPhoto(roomId, file, onUploadProgress = null) {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await client.post(`/rooms/${roomId}/photo`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onUploadProgress
        ? (evt) => {
            if (evt.total) {
              onUploadProgress(Math.round((evt.loaded * 100) / evt.total));
            }
          }
        : undefined,
    });
    return data;
  },
  async deleteRoomPhoto(roomId) {
    const { data } = await client.delete(`/rooms/${roomId}/photo`);
    return data;
  },
  async deleteRoom(id) {
    const { data } = await client.delete(`/rooms/${id}`);
    return data;
  },
};

export default roomsApi;
