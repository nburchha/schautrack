import WithSettings from './WithSettings';
import AISettings from './AISettings';

/** AI estimates: provider, model and personal key. */
export default function AIPage() {
  return <WithSettings>{(data, refresh) => <AISettings user={data.user} onSave={refresh} />}</WithSettings>;
}
