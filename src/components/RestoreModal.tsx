import React, { useState, useRef } from 'react';
import { useAppContext, isDemoMaterial, isDemoRecipe, isDemoOrder } from '../store';
import { 
  RotateCcw, 
  Upload, 
  Database, 
  Check, 
  AlertCircle, 
  FileJson, 
  Sparkles, 
  Clock, 
  X, 
  RefreshCw,
  Layers,
  ShoppingBag,
  Scissors,
  Cloud
} from 'lucide-react';
import { Material, Recipe, Order } from '../types';

interface ParsedBackupData {
  materials: Material[];
  recipes: Recipe[];
  orders: Order[];
  customCategories?: string[];
  exportDate?: string;
}

export function RestoreModal() {
  const { 
    isRestoreModalOpen, 
    closeRestoreModal, 
    importData, 
    restoreDefaults, 
    restoreSnapshot,
    hasSnapshot,
    snapshotTime,
    forceSync,
    isLoadingCloud,
    gasUrl,
    loadAllFromFirebase,
    isSyncingFirebase
  } = useAppContext();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedBackupData | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'file' | 'snapshot' | 'defaults'>('file');

  if (!isRestoreModalOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setParseError(null);
    setStatusMessage(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const json = JSON.parse(text);

        if (!json || typeof json !== 'object') {
          throw new Error('Invalid JSON file format.');
        }

        const materials = (Array.isArray(json.materials) ? json.materials : []).filter((m: any) => !isDemoMaterial(m));
        const recipes = (Array.isArray(json.recipes) ? json.recipes : []).filter((r: any) => !isDemoRecipe(r));
        const orders = (Array.isArray(json.orders) ? json.orders : []).filter((o: any) => !isDemoOrder(o));
        const customCategories = Array.isArray(json.customCategories) ? json.customCategories : [];

        if (materials.length === 0 && recipes.length === 0 && orders.length === 0) {
          throw new Error('This backup file appears to be empty or missing data fields.');
        }

        setParsedData({
          materials,
          recipes,
          orders,
          customCategories,
          exportDate: json.exportDate || json.date
        });
      } catch (err: any) {
        setParseError(err.message || 'Failed to read or parse JSON file.');
        setParsedData(null);
      }
    };
    reader.onerror = () => {
      setParseError('Failed to read file from disk.');
      setParsedData(null);
    };
    reader.readAsText(file);
  };

  const handleConfirmFileRestore = () => {
    if (!parsedData) return;

    try {
      importData(parsedData);
      setStatusMessage({
        type: 'success',
        text: `Successfully restored ${parsedData.materials.length} materials, ${parsedData.recipes.length} recipes, and ${parsedData.orders.length} orders!`
      });
      setTimeout(() => {
        closeRestoreModal();
        setSelectedFile(null);
        setParsedData(null);
        setStatusMessage(null);
      }, 2000);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: 'Failed to restore data: ' + err.message
      });
    }
  };

  const handleRestoreSnapshot = () => {
    const success = restoreSnapshot();
    if (success) {
      setStatusMessage({
        type: 'success',
        text: 'Successfully restored from automatic backup snapshot!'
      });
      setTimeout(() => {
        closeRestoreModal();
        setStatusMessage(null);
      }, 1800);
    } else {
      setStatusMessage({
        type: 'error',
        text: 'No saved automatic snapshot found.'
      });
    }
  };

  const handleRestoreDefaults = () => {
    if (window.confirm('Are you sure you want to load the starter sample dataset?')) {
      restoreDefaults();
      setStatusMessage({
        type: 'success',
        text: 'Starter sample dataset loaded successfully!'
      });
      setTimeout(() => {
        closeRestoreModal();
        setStatusMessage(null);
      }, 1800);
    }
  };

  const handlePullCloud = async () => {
    try {
      await forceSync();
      setStatusMessage({
        type: 'success',
        text: 'Data refreshed and synced from Google Sheets!'
      });
      setTimeout(() => {
        closeRestoreModal();
        setStatusMessage(null);
      }, 1800);
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: 'Cloud sync failed: ' + (err.message || 'Check your Apps Script URL')
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs animate-fadeIn overflow-y-auto">
      <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh] my-auto">
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-stone-200 flex items-center justify-between bg-stone-50/70">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-100/80 text-amber-800 rounded-xl">
              <RotateCcw size={20} className="stroke-[2.2]" />
            </div>
            <div>
              <h3 className="text-xl font-serif font-bold text-stone-900">Restore Backup Data</h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Recover your materials inventory, product recipes, and orders
              </p>
            </div>
          </div>
          <button
            onClick={closeRestoreModal}
            className="text-stone-400 hover:text-stone-700 p-2 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
            title="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-6 pt-3 border-b border-stone-100 flex gap-2 bg-stone-50/40">
          <button
            onClick={() => setActiveTab('file')}
            className={`px-3 py-2 text-xs font-semibold rounded-t-lg transition-colors cursor-pointer border-b-2 ${
              activeTab === 'file'
                ? 'border-stone-900 text-stone-900 bg-white'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            Upload Backup File (.json)
          </button>
          <button
            onClick={() => setActiveTab('snapshot')}
            className={`px-3 py-2 text-xs font-semibold rounded-t-lg transition-colors cursor-pointer border-b-2 ${
              activeTab === 'snapshot'
                ? 'border-stone-900 text-stone-900 bg-white'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            Auto-Snapshot
          </button>
          <button
            onClick={() => setActiveTab('defaults')}
            className={`px-3 py-2 text-xs font-semibold rounded-t-lg transition-colors cursor-pointer border-b-2 ${
              activeTab === 'defaults'
                ? 'border-stone-900 text-stone-900 bg-white'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            More Options
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {/* Status Message */}
          {statusMessage && (
            <div className={`p-4 rounded-xl border flex items-center gap-3 text-sm font-medium ${
              statusMessage.type === 'success' 
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              {statusMessage.type === 'success' ? (
                <Check size={18} className="text-emerald-600 flex-shrink-0" />
              ) : (
                <AlertCircle size={18} className="text-rose-600 flex-shrink-0" />
              )}
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* TAB 1: File Upload */}
          {activeTab === 'file' && (
            <div className="space-y-4">
              <input
                type="file"
                accept=".json"
                ref={fileInputRef}
                onChange={handleFileChange}
                className="hidden"
              />

              {!parsedData ? (
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-stone-300 hover:border-stone-400 bg-stone-50/50 hover:bg-stone-50 p-8 rounded-xl text-center cursor-pointer transition-all duration-200 group"
                >
                  <div className="w-12 h-12 bg-stone-100 group-hover:bg-amber-50 group-hover:text-amber-700 text-stone-600 rounded-full flex items-center justify-center mx-auto mb-3 transition-colors">
                    <Upload size={22} />
                  </div>
                  <p className="text-sm font-semibold text-stone-800">
                    Click to select a JSON backup file
                  </p>
                  <p className="text-xs text-stone-500 mt-1">
                    Select any file exported with "Save Backup" (e.g. hook-and-chain-backup-*.json)
                  </p>
                </div>
              ) : (
                <div className="bg-stone-50 border border-stone-200 rounded-xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <FileJson size={20} className="text-amber-600" />
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{selectedFile?.name}</p>
                        {parsedData.exportDate && (
                          <p className="text-[11px] text-stone-500">Exported: {new Date(parsedData.exportDate).toLocaleString()}</p>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedFile(null);
                        setParsedData(null);
                      }}
                      className="text-xs text-stone-500 hover:text-stone-800 underline cursor-pointer"
                    >
                      Change File
                    </button>
                  </div>

                  {/* Summary Counts */}
                  <div className="grid grid-cols-3 gap-3 pt-2">
                    <div className="bg-white p-3 rounded-lg border border-stone-200/80 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-stone-500 text-xs mb-1">
                        <Scissors size={13} />
                        <span>Materials</span>
                      </div>
                      <p className="text-lg font-bold text-stone-900">{parsedData.materials.length}</p>
                    </div>

                    <div className="bg-white p-3 rounded-lg border border-stone-200/80 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-stone-500 text-xs mb-1">
                        <Layers size={13} />
                        <span>Recipes</span>
                      </div>
                      <p className="text-lg font-bold text-stone-900">{parsedData.recipes.length}</p>
                    </div>

                    <div className="bg-white p-3 rounded-lg border border-stone-200/80 text-center">
                      <div className="flex items-center justify-center gap-1.5 text-stone-500 text-xs mb-1">
                        <ShoppingBag size={13} />
                        <span>Orders</span>
                      </div>
                      <p className="text-lg font-bold text-stone-900">{parsedData.orders.length}</p>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={handleConfirmFileRestore}
                      className="w-full flex items-center justify-center gap-2 bg-stone-900 hover:bg-stone-800 text-white font-medium py-2.5 px-4 rounded-xl shadow-sm transition-all cursor-pointer"
                    >
                      <RotateCcw size={16} />
                      <span>Restore This Backup Now</span>
                    </button>
                  </div>
                </div>
              )}

              {parseError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-700">
                  <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Auto Snapshot */}
          {activeTab === 'snapshot' && (
            <div className="space-y-4">
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-5">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg mt-0.5">
                    <Clock size={18} />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-stone-900">Automatic Local Snapshot</h4>
                    <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                      The application continuously preserves an automatic safeguard snapshot in your local browser storage.
                    </p>
                    {snapshotTime && (
                      <p className="text-xs font-mono text-stone-500 mt-2 bg-white px-2.5 py-1 rounded border border-stone-200 inline-block">
                        Last Snapshot: {snapshotTime}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-5">
                  <button
                    onClick={handleRestoreSnapshot}
                    disabled={!hasSnapshot}
                    className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-medium transition-all ${
                      hasSnapshot
                        ? 'bg-stone-900 hover:bg-stone-800 text-white cursor-pointer shadow-sm'
                        : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                    }`}
                  >
                    <RotateCcw size={16} />
                    <span>Restore From Auto-Snapshot</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: Defaults & Cloud */}
          {activeTab === 'defaults' && (
            <div className="space-y-4">
              <div className="bg-amber-50/60 border border-amber-200 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-stone-900 flex items-center gap-1.5">
                    <Cloud size={15} className="text-amber-700" />
                    Firebase Firestore Cloud Restore
                  </h4>
                  <p className="text-xs text-stone-600 mt-0.5">
                    Fetch and restore all materials, recipes, orders, VIP subscribers, and settings from Firebase.
                  </p>
                </div>
                <button
                  onClick={async () => {
                    const res = await loadAllFromFirebase();
                    if (res && res.success) {
                      setStatusMessage({ type: 'success', text: res.message });
                      setTimeout(() => {
                        closeRestoreModal();
                        setStatusMessage(null);
                      }, 2000);
                    } else {
                      setStatusMessage({ type: 'error', text: res.message || 'Firebase restore failed' });
                    }
                  }}
                  disabled={isSyncingFirebase}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer shadow-xs disabled:bg-amber-300"
                >
                  <RefreshCw size={13} className={isSyncingFirebase ? 'animate-spin' : ''} />
                  <span>{isSyncingFirebase ? 'Restoring...' : 'Restore from Firebase'}</span>
                </button>
              </div>

              {gasUrl && (
                <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-stone-900 flex items-center gap-1.5">
                      <Database size={15} className="text-stone-700" />
                      Google Sheets Cloud Pull
                    </h4>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Fetch and restore all active records directly from your Google Sheet.
                    </p>
                  </div>
                  <button
                    onClick={handlePullCloud}
                    disabled={isLoadingCloud}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-stone-100 text-stone-800 border border-stone-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <RefreshCw size={13} className={isLoadingCloud ? 'animate-spin' : ''} />
                    <span>{isLoadingCloud ? 'Syncing...' : 'Sync Cloud'}</span>
                  </button>
                </div>
              )}

              <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-stone-900 flex items-center gap-1.5">
                    <Sparkles size={15} className="text-stone-700" />
                    Clear Cache &amp; Re-Sync
                  </h4>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Clear local browser cache and pull your genuine inventory fresh from Google Sheets.
                  </p>
                </div>
                <button
                  onClick={() => {
                    restoreDefaults();
                    if (gasUrl) forceSync();
                    setStatusMessage({ type: 'success', text: 'Cache cleared and cloud re-sync triggered.' });
                    setTimeout(() => setStatusMessage(null), 2500);
                  }}
                  className="px-3 py-2 bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  Clear &amp; Sync
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex items-center justify-between">
          <span className="text-[11px] text-stone-500">
            All restorations are validated and automatically saved.
          </span>
          <button
            onClick={closeRestoreModal}
            className="px-4 py-2 text-xs font-medium text-stone-600 hover:text-stone-900 hover:bg-stone-200/60 rounded-lg transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
