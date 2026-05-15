import React, { useEffect } from 'react';
import { Dashboard } from './pages/Dashboard';
import { ToastViewport } from './components/Toast';
import { ToastProvider } from './hooks/useToast';
import { useWalletStore } from './store/walletStore';
import './styles/global.css';

const App: React.FC = () => {
  const { refreshAddress } = useWalletStore();

  // On mount, check if wallet is already connected
  useEffect(() => {
    refreshAddress();
  }, [refreshAddress]);

  return (
    <ToastProvider>
      <Dashboard />
      <ToastViewport />
    </ToastProvider>
  );
};

export default App;
