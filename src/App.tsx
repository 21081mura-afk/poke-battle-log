import { useState } from 'react';
import { RecordScreen } from './screens/Record';
import { HistoryScreen } from './screens/History';
import { AnalysisScreen } from './screens/Analysis';
import { TeamsScreen } from './screens/Teams';

const TABS = [
  { k: 'record', label: '記録' },
  { k: 'history', label: '履歴' },
  { k: 'analysis', label: '分析' },
  { k: 'teams', label: '構築' },
] as const;
type Tab = (typeof TABS)[number]['k'];

export default function App() {
  const [tab, setTab] = useState<Tab>('record');
  return (
    <div className="app">
      <main>
        {tab === 'record' && <RecordScreen />}
        {tab === 'history' && <HistoryScreen />}
        {tab === 'analysis' && <AnalysisScreen />}
        {tab === 'teams' && <TeamsScreen />}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.k} className={tab === t.k ? 'on' : ''} onClick={() => setTab(t.k)}>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
