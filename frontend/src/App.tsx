import React, { useEffect } from 'react';
import { Dashboard } from './pages/Dashboard';
import { useWalletStore } from './store/walletStore';
import './styles/global.css';

const App: React.FC = () => {
  const { refreshAddress } = useWalletStore();

  // On mount, check if wallet is already connected
  useEffect(() => {
    refreshAddress();
  }, [refreshAddress]);

  return <Dashboard />;
};

export default App;
