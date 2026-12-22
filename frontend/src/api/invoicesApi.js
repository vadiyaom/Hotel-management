import client from './client.js';

export const invoicesApi = {
  async getInvoices(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined),
    );
    const { data } = await client.get('/invoices', { params: cleaned });
    return data;
  },
  async getInvoiceById(id) {
    const { data } = await client.get(`/invoices/${id}`);
    return data;
  },
  async downloadInvoicePdf(id, invoiceNumber) {
    const response = await client.get(`/invoices/${id}/pdf`, {
      responseType: 'blob',
    });
    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);

    let filename = invoiceNumber ? `invoice-${invoiceNumber}.pdf` : `invoice-${id}.pdf`;
    const disposition = response.headers?.['content-disposition'];
    if (disposition) {
      const match = disposition.match(/filename="?([^";]+)"?/i);
      if (match?.[1]) filename = match[1];
    }

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    return filename;
  },
};

export default invoicesApi;
