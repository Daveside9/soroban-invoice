import React from 'react';

export const InvoiceCardSkeleton: React.FC = () => (
  <article className="invoice-card invoice-card--skeleton" aria-hidden="true">
    <div className="invoice-card__header">
      <div className="invoice-card__title-row">
        <span className="skeleton-line skeleton-line--title" />
        <span className="skeleton-line skeleton-line--badge" />
      </div>
      <span className="skeleton-line skeleton-line--description" />
    </div>

    <div className="invoice-card__stats">
      {[...Array(4)].map((_, index) => (
        <div key={index} className="stat-item">
          <span className="skeleton-line skeleton-line--label" />
          <span className="skeleton-line skeleton-line--value" />
        </div>
      ))}
    </div>

    <div className="progress-bar progress-bar--skeleton" />
    <span className="skeleton-line skeleton-line--progress-label" />

    <div className="invoice-card__parties">
      {[...Array(2)].map((_, index) => (
        <div key={index} className="party">
          <span className="skeleton-line skeleton-line--label" />
          <span className="skeleton-line skeleton-line--address" />
        </div>
      ))}
    </div>

    <div className="invoice-card__actions">
      <span className="skeleton-line skeleton-line--button" />
      <span className="skeleton-line skeleton-line--button" />
    </div>
  </article>
);
