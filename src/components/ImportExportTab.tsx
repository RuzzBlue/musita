import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  createDefaultSeed,
  downloadSeedFile,
  parseSeedJson,
  serializeSeed,
} from '../lib/seed';

export function ImportExportTab() {
  const { seed, setSeed } = useApp();
  const [seedJson, setSeedJson] = useState(serializeSeed(seed));
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSeedJson(serializeSeed(seed));
  }, [seed]);

  const handleApply = () => {
    try {
      const parsed = parseSeedJson(seedJson);
      setSeed(parsed);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid seed JSON');
    }
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const content = ev.target?.result as string;
        const parsed = parseSeedJson(content);
        setSeed(parsed);
        setSeedJson(serializeSeed(parsed));
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to import');
      }
    };
    reader.readAsText(file);
  };

  const handleExport = () => {
    try {
      const parsed = parseSeedJson(seedJson);
      downloadSeedFile(parsed);
    } catch {
      downloadSeedFile(seed);
    }
  };

  const handleNewSeed = () => {
    const newSeed = createDefaultSeed('New Seed');
    setSeed(newSeed);
    setSeedJson(serializeSeed(newSeed));
    setError(null);
  };

  const handleReset = () => {
    setSeedJson(serializeSeed(seed));
    setError(null);
  };

  return (
    <div className="flex flex-col gap-5 p-4">
      <div className="rounded-xl bg-stone-800/40 border border-stone-700/60 p-4 space-y-3">
        <h3 className="text-sm font-semibold text-stone-200">Current Seed</h3>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-stone-500">Name</span>
            <p className="text-stone-300 font-medium">{seed.name}</p>
          </div>
          <div>
            <span className="text-stone-500">ID</span>
            <p className="text-stone-400 font-mono truncate">{seed.id}</p>
          </div>
          <div className="col-span-2">
            <span className="text-stone-500">Master Seed</span>
            <p className="text-amber-400/80 font-mono text-[11px] break-all">{seed.masterSeed}</p>
          </div>
          <div className="col-span-2">
            <span className="text-stone-500">Algorithm Salt</span>
            <p className="text-stone-400 font-mono text-[11px] break-all">{seed.algorithmSalt}</p>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-xs text-stone-500 uppercase tracking-wider">
          Seed Data (editable JSON)
        </label>
        <textarea
          value={seedJson}
          onChange={(e) => setSeedJson(e.target.value)}
          rows={12}
          className="w-full px-4 py-3 rounded-xl bg-stone-900/60 border border-stone-700 text-stone-300 font-mono text-xs resize-none focus:outline-none focus:border-amber-500/50"
          spellCheck={false}
        />
        {error && (
          <p className="text-xs text-red-400">{error}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleApply}
          className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold transition"
        >
          Apply Changes
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="px-4 py-2 rounded-lg bg-stone-800 border border-stone-700 text-stone-300 text-sm hover:border-stone-600 transition"
        >
          Reset to Current
        </button>
        <button
          type="button"
          onClick={handleNewSeed}
          className="px-4 py-2 rounded-lg bg-stone-800 border border-stone-700 text-stone-300 text-sm hover:border-stone-600 transition"
        >
          New Seed
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="px-4 py-2 rounded-lg bg-stone-800 border border-stone-700 text-stone-300 text-sm hover:border-stone-600 transition"
        >
          Import File
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={handleImport}
        />
        <button
          type="button"
          onClick={handleExport}
          className="px-4 py-2 rounded-lg bg-stone-800 border border-stone-700 text-stone-300 text-sm hover:border-stone-600 transition"
        >
          Export File
        </button>
      </div>

      <p className="text-xs text-stone-600 leading-relaxed">
        The seed file contains the master seed, algorithm salt, and generation settings.
        Importing the same file and typing the same text will always produce identical runes.
        Modifying the master seed or algorithm salt will change all outputs.
      </p>
    </div>
  );
}
