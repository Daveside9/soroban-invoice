import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useWalletStore } from '../store/walletStore';
import {
  getPlatformStats,
  getContractConfig,
  formatAmount,
} from '../services/contract';
import type { PlatformStats } from '../types';
import { WalletButton } from '../components/WalletButton';
import { FreelancerView } from './FreelancerView';
import { ClientView } from './ClientView';

type Tab = 'freelancer' | 'client';

export const Dashboard: React.FC = () => {
  const { address, isConnected } = useWalletStore();
  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('freelancer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement>(null);

  const config = getContractConfig();

  const loadStats = useCallback(async () => {
    if (!config.contractId) return;
    setStatsLoading(true);
    try {
      const s = await getPlatformStats(config);
      setStats(s);
    } catch (err) {
      console.error('Failed to load stats:', err);
    } finally {
      setStatsLoading(false);
    }
  }, [config.contractId]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      if (
        headerMenuRef.current &&
        !headerMenuRef.current.contains(event.target as Node)
      ) {
        setMobileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const selectTab = (tab: Tab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const tabButtons = (
    <>
      <button
        role="tab"
        className={`tab-btn ${activeTab === 'freelancer' ? 'tab-btn--active' : ''}`}
        onClick={() => selectTab('freelancer')}
        aria-selected={activeTab === 'freelancer'}
        aria-controls="freelancer-panel"
        id="freelancer-tab"
      >
        🧑‍💻 As Freelancer
      </button>
      <button
        role="tab"
        className={`tab-btn ${activeTab === 'client' ? 'tab-btn--active' : ''}`}
        onClick={() => selectTab('client')}
        aria-selected={activeTab === 'client'}
        aria-controls="client-panel"
        id="client-tab"
      >
        🏢 As Client
      </button>
    </>
  );

  const mobileTabButtons = (
    <>
      <button
        role="tab"
        className={`tab-btn ${activeTab === 'freelancer' ? 'tab-btn--active' : ''}`}
        onClick={() => selectTab('freelancer')}
        aria-selected={activeTab === 'freelancer'}
        aria-controls="freelancer-panel"
        id="mobile-freelancer-tab"
      >
        🧑‍💻 As Freelancer
      </button>
      <button
        role="tab"
        className={`tab-btn ${activeTab === 'client' ? 'tab-btn--active' : ''}`}
        onClick={() => selectTab('client')}
        aria-selected={activeTab === 'client'}
        aria-controls="client-panel"
        id="mobile-client-tab"
      >
        🏢 As Client
      </button>
    </>
  );

  return (
    <div className="dashboard">
      {/* Header */}
      <header className="dashboard__header">
        <div className="dashboard__brand">
          <span className="brand-icon" aria-hidden="true">⚡</span>
          <h1 className="brand-title">Soroban Invoice</h1>
          <span className="brand-tagline">Decentralized Billing on Stellar</span>
        </div>
        <div className="dashboard__header-actions" ref={headerMenuRef}>
          <div className="dashboard__desktop-wallet">
            <WalletButton />
          </div>
          <button
            type="button"
            className="dashboard__menu-toggle"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-controls="dashboard-mobile-menu"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span aria-hidden="true">{mobileMenuOpen ? '×' : '☰'}</span>
          </button>
          {mobileMenuOpen && (
            <nav
              id="dashboard-mobile-menu"
              className="dashboard__mobile-menu"
              aria-label="Mobile navigation"
            >
              {isConnected && (
                <div
                  className="dashboard__mobile-tabs"
                  role="tablist"
                  aria-label="Invoice views"
                >
                  {mobileTabButtons}
                </div>
              )}
              <div className="dashboard__mobile-wallet">
                <WalletButton />
              </div>
            </nav>
          )}
        </div>
      </header>

      {/* Platform stats */}
      <section className="stats-section" aria-label="Platform statistics">
        <h2 className="section-title">Platform Stats</h2>
        {statsLoading ? (
          <div className="stats-grid stats-grid--loading">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="stat-card stat-card--skeleton" aria-hidden="true" />
            ))}
          </div>
        ) : stats ? (
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-card__value">{stats.totalInvoices.toString()}</span>
              <span className="stat-card__label">Total Invoices</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__value">{formatAmount(stats.totalFunded)}</span>
              <span className="stat-card__label">Total Funded (USDC)</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__value">{formatAmount(stats.totalReleased)}</span>
              <span className="stat-card__label">Total Released (USDC)</span>
            </div>
            <div className="stat-card">
              <span className="stat-card__value">{stats.activeInvoices}</span>
              <span className="stat-card__label">Active Invoices</span>
            </div>
            <div className="stat-card stat-card--success">
              <span className="stat-card__value">{stats.completedInvoices}</span>
              <span className="stat-card__label">Completed</span>
            </div>
            <div className="stat-card stat-card--danger">
              <span className="stat-card__value">{stats.disputedInvoices}</span>
              <span className="stat-card__label">Disputed</span>
            </div>
          </div>
        ) : (
          <p className="stats-empty">
            {config.contractId
              ? 'Could not load stats. Is the contract deployed?'
              : 'Set VITE_CONTRACT_ID in your .env to connect.'}
          </p>
        )}
      </section>

      {/* Main content */}
      {!isConnected ? (
        <section className="connect-prompt">
          <div className="connect-prompt__card">
            <span className="connect-prompt__icon" aria-hidden="true">🔗</span>
            <h2>Connect your wallet to get started</h2>
            <p>
              Use Freighter to connect your Stellar wallet and manage invoices
              as a freelancer or client.
            </p>
            <WalletButton />
          </div>
        </section>
      ) : (
        <section className="dashboard__content">
          {/* Tabs */}
          <div className="dashboard__tabs" role="tablist" aria-label="Invoice views">
            {tabButtons}
          </div>

          {/* Tab panels */}
          <div
            id="freelancer-panel"
            role="tabpanel"
            aria-labelledby="freelancer-tab"
            hidden={activeTab !== 'freelancer'}
          >
            {activeTab === 'freelancer' && (
              <FreelancerView
                walletAddress={address!}
                config={config}
                onRefresh={loadStats}
              />
            )}
          </div>
          <div
            id="client-panel"
            role="tabpanel"
            aria-labelledby="client-tab"
            hidden={activeTab !== 'client'}
          >
            {activeTab === 'client' && (
              <ClientView
                walletAddress={address!}
                config={config}
                onRefresh={loadStats}
              />
            )}
          </div>
        </section>
      )}

      <footer className="dashboard__footer">
        <p>
          Built on{' '}
          <a
            href="https://stellar.org"
            target="_blank"
            rel="noopener noreferrer"
          >
            Stellar
          </a>{' '}
          ·{' '}
          <a
            href="https://github.com/your-org/soroban-invoice"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </a>{' '}
          · MIT License
        </p>
      </footer>
    </div>
  );
};
