import { AppProvider, useApp } from './context/AppContext';
import { TabBar } from './components/TabBar';
import { PreviewTab } from './components/PreviewTab';
import { ImportExportTab } from './components/ImportExportTab';
import { GenerationTab } from './components/GenerationTab';
import { APP_VERSION } from './types';

function AppContent() {
  const { activeTab } = useApp();

  return (
    <div className="min-h-screen bg-stone-950 text-stone-100 flex flex-col">
      <header className="px-4 pt-6 pb-2 text-center border-b border-stone-800">
        <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-amber-400 to-amber-600 bg-clip-text text-transparent">
          Musita
        </h1>
        <p className="text-xs text-stone-500 mt-1">Rune & Symbol Generator v{APP_VERSION}</p>
      </header>

      <TabBar />

      <main className="flex-1 overflow-y-auto">
        {activeTab === 'preview' && <PreviewTab />}
        {activeTab === 'import-export' && <ImportExportTab />}
        {activeTab === 'generation' && <GenerationTab />}
      </main>
    </div>
  );
}

function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;
