import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error) {
    console.error('CRM ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              ဒေတာချိတ်ဆက်မှု အမှားအယွင်း ဖြစ်ပေါ်နေသည်
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              ခဏစောင့်ပြီး ပြန်လည်စတင်ပါ။ Offline သိမ်းဆည်းထားသော ဒေတာများ ပျောက်ဆုံးမည်မဟုတ်ပါ။
            </p>
            <div className="text-xs font-mono text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg p-3 break-words max-h-32 overflow-auto">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-slate-900 dark:bg-emerald-700 text-white text-sm font-medium rounded-xl hover:bg-slate-800 dark:hover:bg-emerald-600 transition-colors cursor-pointer"
            >
              ပြန်လည်ဖွင့်ရန် / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
