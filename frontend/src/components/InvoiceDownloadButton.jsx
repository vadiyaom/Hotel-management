import { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import invoicesApi from '../api/invoicesApi.js';
import { getErrorMessage } from '../api/client.js';

export default function InvoiceDownloadButton({
  invoiceId,
  invoiceNumber,
  label = 'Download PDF',
  variant = 'secondary',
  size = 'sm',
  className = '',
}) {
  const [downloading, setDownloading] = useState(false);

  if (!invoiceId) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const filename = await invoicesApi.downloadInvoicePdf(invoiceId, invoiceNumber);
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to download PDF invoice.'));
    } finally {
      setDownloading(false);
    }
  };

  const baseClass = variant === 'primary' ? 'btn-primary' : 'btn-secondary';
  const sizeClass = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-sm';

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={downloading}
      className={`${baseClass} ${sizeClass} ${className}`}
    >
      {downloading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Download className="h-3.5 w-3.5" />
      )}
      {downloading ? 'Preparing PDF...' : label}
    </button>
  );
}
