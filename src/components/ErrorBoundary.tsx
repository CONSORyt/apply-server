import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Golden Craft] Unhandled UI error', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-ink px-6">
          <div className="max-w-md text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-red-500/20 bg-red-500/10 text-red-400">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-5 text-xl font-bold text-white">Что-то пошло не так</h1>
            <p className="mt-3 text-sm leading-relaxed text-neutral-400">
              Интерфейс столкнулся с непредвиденной ошибкой. Обновите страницу — данные заявок
              при этом не пострадают.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn btn-primary btn-md mt-6"
            >
              <RotateCw className="h-4 w-4" />
              Обновить страницу
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
