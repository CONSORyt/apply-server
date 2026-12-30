import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  labelledBy?: string;
  drawer?: boolean;
}

export function Modal({
  open,
  onClose,
  children,
  className,
  labelledBy,
  drawer = false,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
      document.body.classList.add('modal-open');
    } else if (dialog.open) {
      dialog.close();
    }

    return () => {
      document.body.classList.remove('modal-open');
    };
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close();
      document.body.classList.remove('modal-open');
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={cn('gc-dialog', drawer && 'gc-drawer', className)}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
      aria-labelledby={labelledBy}
    >
      {children}
    </dialog>
  );
}
