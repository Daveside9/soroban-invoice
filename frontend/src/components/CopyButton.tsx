import React, { useEffect, useState } from 'react';

interface CopyButtonProps {
  value: string;
  label: string;
  className?: string;
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  value,
  label,
  className = '',
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;

    const timeoutId = window.setTimeout(() => {
      setCopied(false);
    }, 2000);

    return () => window.clearTimeout(timeoutId);
  }, [copied]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch (err) {
      console.error(`Failed to copy ${label}:`, err);
    }
  };

  return (
    <button
      type="button"
      className={`copy-button ${copied ? 'copy-button--copied' : ''} ${className}`.trim()}
      onClick={handleCopy}
      aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
      title={copied ? 'Copied!' : `Copy ${label}`}
    >
      {copied ? (
        <span className="copy-button__text">Copied!</span>
      ) : (
        <span className="copy-button__icon" aria-hidden="true" />
      )}
    </button>
  );
};
