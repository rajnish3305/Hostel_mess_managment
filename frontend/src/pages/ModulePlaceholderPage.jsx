import { Link } from 'react-router-dom';
import { ArrowLeft, Construction } from 'lucide-react';

export default function ModulePlaceholderPage({ title }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-brand-600">
        <Construction className="h-6 w-6" />
      </div>
      <h2 className="text-xl font-bold text-slate-900">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
        The backend API for this module is live and verified. Its full interactive UI is queued for Stage 9.
      </p>
      <Link
        to="/dashboard"
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Dashboard
      </Link>
    </div>
  );
}
