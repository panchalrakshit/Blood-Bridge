import { render, screen, fireEvent } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Badge, EmptyState, Modal } from './ui';

describe('shared UI components', () => {
  it('Badge renders humanised status', () => {
    render(<Badge value="CRITICAL" />);
    expect(screen.getByText('Critical')).toBeInTheDocument();
  });
  it('EmptyState shows title and hint', () => {
    render(<EmptyState title="Nothing here" hint="Try later" />);
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.getByText('Try later')).toBeInTheDocument();
  });
  it('Modal closes via its close button', () => {
    const onClose = vi.fn();
    render(<Modal open onClose={onClose} title="Test modal"><p>Body</p></Modal>);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
