import React, { useEffect } from 'react';
import { Dashboard } from './pages/Dashboard';
import { SharedInvoiceView } from './pages/SharedInvoiceView';
import { useWalletStore } from './store/walletStore';
import './styles/global.css';

const App: React.FC = () => {
  const { refreshAddress } = useWalletStore();
  const sharedInvoiceMatch =
    typeof window !== 'undefined'
      ? window.location.pathname.match(/^\/invoice\/([^/]+)\/?$/)
      : null;
  const sharedInvoiceId = sharedInvoiceMatch?.[1] ?? null;

  useEffect(() => {
    if (sharedInvoiceId) return;
    refreshAddress();
  }, [refreshAddress, sharedInvoiceId]);

  if (sharedInvoiceId) {
    return <SharedInvoiceView invoiceIdParam={sharedInvoiceId} />;
  }

  return <Dashboard />;
};

export default App;
