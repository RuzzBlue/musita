import { useApp } from '../context/AppContext';

const TABS = [
  { id: 'preview' as const, label: 'Preview' },
  { id: 'import-export' as const, label: 'Import / Export' },
  { id: 'generation' as const, label: 'Generation' },
];

export function TabBar() {
  const { activeTab, setActiveTab } = useApp();

  return (
    <nav className="flex border-b border-stone-700/50">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => setActiveTab(tab.id)}
          className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
            activeTab === tab.id
              ? 'text-amber-400 border-b-2 border-amber-400 bg-stone-800/50'
              : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/30'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
