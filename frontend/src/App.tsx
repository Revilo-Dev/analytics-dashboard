import { useState, useEffect } from 'react';
import { 
  fetchMods, 
  fetchModStats, 
  createMod, 
  createManualSnapshot,
  syncAllMods,
  syncSingleMod
} from './services/api';
import type { Mod, StatSnapshot } from './services/api';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid 
} from 'recharts';

function App() {
  // Main Data States
  const [mods, setMods] = useState<Mod[]>([]);
  const [selectedModId, setSelectedModId] = useState<string | null>(null);
  const [statsHistory, setStatsHistory] = useState<StatSnapshot[]>([]);

  // UI Status States
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingStats, setLoadingStats] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // New Mod Form States
  const [formName, setFormName] = useState('');
  const [formPlatform, setFormPlatform] = useState<'CURSEFORGE' | 'MODRINTH'>('MODRINTH');
  const [formPlatformId, setFormPlatformId] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [modError, setModError] = useState<string | null>(null);
  const [submittingMod, setSubmittingMod] = useState(false);

  // Manual Snapshot Form States
  const [snapDownloads, setSnapDownloads] = useState<string>('');
  const [snapFollowers, setSnapFollowers] = useState<string>('');
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [submittingSnapshot, setSubmittingSnapshot] = useState(false);

  // Syncing States
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingSingle, setSyncingSingle] = useState(false);

  // Trigger stats sync for all mods
  const handleSyncAll = async () => {
    try {
      setSyncingAll(true);
      setError(null);
      await syncAllMods();
      await loadMods();
      if (selectedModId) {
        await loadStatsHistory(selectedModId);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to sync all mods.');
    } finally {
      setSyncingAll(false);
    }
  };

  // Trigger stats sync for a single selected mod
  const handleSyncSingle = async () => {
    if (!selectedModId) return;
    try {
      setSyncingSingle(true);
      setError(null);
      await syncSingleMod(selectedModId);
      await loadMods();
      await loadStatsHistory(selectedModId);
    } catch (err: any) {
      setError(err.message || 'Failed to sync mod stats.');
    } finally {
      setSyncingSingle(false);
    }
  };

  // Load all tracked mods
  const loadMods = async (selectFirst: boolean = false) => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchMods();
      setMods(data);
      if (data.length > 0 && (selectFirst || !selectedModId)) {
        setSelectedModId(data[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load mods data.');
    } finally {
      setLoading(false);
    }
  };

  // Load stats history for active selection
  const loadStatsHistory = async (modId: string) => {
    try {
      setLoadingStats(true);
      setSnapshotError(null);
      const data = await fetchModStats(modId);
      setStatsHistory(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load historical stats.');
    } finally {
      setLoadingStats(false);
    }
  };

  // Fetch initial list on mount
  useEffect(() => {
    loadMods(true);
  }, []);

  // Fetch history stats whenever the selected mod changes
  useEffect(() => {
    if (selectedModId) {
      loadStatsHistory(selectedModId);
    }
  }, [selectedModId]);

  // Handle Track Mod submission
  const handleCreateMod = async (e: React.FormEvent) => {
    e.preventDefault();
    setModError(null);
    setSubmittingMod(true);

    if (!formName.trim() || !formPlatformId.trim()) {
      setModError('Mod Name and Platform Mod ID are required.');
      setSubmittingMod(false);
      return;
    }

    try {
      const newMod = await createMod({
        name: formName,
        platform: formPlatform,
        platformModId: formPlatformId,
        description: formDescription || undefined,
      });

      // Clear Form
      setFormName('');
      setFormPlatformId('');
      setFormDescription('');
      
      // Reload and select newly created mod
      await loadMods();
      setSelectedModId(newMod.id);
    } catch (err: any) {
      setModError(err.message || 'Failed to add mod.');
    } finally {
      setSubmittingMod(false);
    }
  };

  // Handle manual snapshot submission
  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSnapshotError(null);
    setSubmittingSnapshot(true);

    if (!selectedModId) {
      setSnapshotError('No active mod selected.');
      setSubmittingSnapshot(false);
      return;
    }

    const dls = parseInt(snapDownloads, 10);
    const fols = parseInt(snapFollowers, 10);

    if (isNaN(dls) || dls < 0 || isNaN(fols) || fols < 0) {
      setSnapshotError('Downloads and Followers must be non-negative integers.');
      setSubmittingSnapshot(false);
      return;
    }

    try {
      await createManualSnapshot({
        modId: selectedModId,
        downloads: dls,
        followers: fols,
      });

      setSnapDownloads('');
      setSnapFollowers('');

      // Reload mod list (to update latestSnapshot on cards) and history data
      await loadMods();
      await loadStatsHistory(selectedModId);
    } catch (err: any) {
      setSnapshotError(err.message || 'Failed to create snapshot.');
    } finally {
      setSubmittingSnapshot(false);
    }
  };

  // Utilities for formatting
  const formatNumber = (num: number) => num.toLocaleString();
  
  const formatCompact = (num: number) => {
    return new Intl.NumberFormat('en-US', { 
      notation: 'compact',
      maximumFractionDigits: 1 
    }).format(num);
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString(undefined, { 
      month: 'short', 
      day: 'numeric' 
    });
  };

  // Aggregations
  const totalDownloads = mods.reduce((acc, curr) => acc + (curr.latestSnapshot?.downloads || 0), 0);
  const totalFollowers = mods.reduce((acc, curr) => acc + (curr.latestSnapshot?.followers || 0), 0);
  const selectedMod = mods.find(m => m.id === selectedModId);

  // Calculate daily growth row rates for the table
  const calculateGrowthData = () => {
    return statsHistory.map((snap, index) => {
      let dailyGrowth = 0;
      if (index > 0) {
        const prevSnap = statsHistory[index - 1];
        dailyGrowth = snap.downloads - prevSnap.downloads;
      }
      return {
        ...snap,
        dailyGrowth,
      };
    });
  };

  // Render main screen loading spinner
  if (loading && mods.length === 0) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading Mod Analytics Dashboard...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {/* Header */}
      <header>
        <div className="header-title">
          <h1>Minecraft Mod Analytics <span>Local Client</span></h1>
          <p style={{ color: 'var(--text-secondary)', margin: '0.25rem 0 0 0' }}>
            Monitor and compare download histories from Modrinth and CurseForge
          </p>
        </div>
        <button className="secondary" onClick={() => loadMods(false)}>
          Refresh Data
        </button>
      </header>

      {/* Global Error Notice */}
      {error && (
        <div className="error-container">
          <div className="error-message">⚠️ Error: {error}</div>
          <button style={{ alignSelf: 'flex-start' }} onClick={() => loadMods(true)}>Try Again</button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="dashboard-summary">
        <div className="panel stat-card">
          <span className="label">Total Tracked Mods</span>
          <span className="value">{mods.length}</span>
          <span className="change positive">Active</span>
        </div>
        <div className="panel stat-card">
          <span className="label">Total Aggregated Downloads</span>
          <span className="value">{formatCompact(totalDownloads)}</span>
          <span className="change positive">
            {formatNumber(totalDownloads)} downloads
          </span>
        </div>
        <div className="panel stat-card">
          <span className="label">Total Aggregated Followers</span>
          <span className="value">{formatCompact(totalFollowers)}</span>
          <span className="change positive">
            {formatNumber(totalFollowers)} followers/stars
          </span>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="main-grid">
        
        {/* Left Column - Mods Selector list & Track Form */}
        <div className="left-column">
          
          {/* Mods Selection list */}
          <div className="panel">
            <h2 style={{ fontSize: '1.2rem', margin: '0 0 1.25rem 0' }}>Tracked Mods</h2>
            {mods.length === 0 ? (
              <div className="empty-state">
                <p>No mods tracked yet.</p>
                <p style={{ fontSize: '0.8rem' }}>Use the form below to add your first mod.</p>
              </div>
            ) : (
              <div className="mods-list-container">
                {mods.map((mod) => (
                  <div 
                    key={mod.id} 
                    className={`mod-item-card ${selectedModId === mod.id ? 'active' : ''}`}
                    onClick={() => setSelectedModId(mod.id)}
                  >
                    <div className="mod-item-info">
                      <span className="mod-item-name">{mod.name}</span>
                      <span className={`mod-item-platform ${mod.platform.toLowerCase()}`}>
                        {mod.platform}
                      </span>
                    </div>
                    <div>
                      <div className="mod-item-downloads">
                        {mod.latestSnapshot ? formatCompact(mod.latestSnapshot.downloads) : 'N/A'}
                      </div>
                      <span className="mod-item-subtext">downloads</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Mod Tracking Form */}
          <div className="panel">
            <h2 style={{ fontSize: '1.2rem', margin: '0 0 1.25rem 0' }}>Track a New Mod</h2>
            {modError && <div style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: '1rem' }}>⚠️ {modError}</div>}
            
            <form onSubmit={handleCreateMod}>
              <div className="form-group">
                <label>Mod Name</label>
                <input 
                  type="text" 
                  value={formName} 
                  onChange={(e) => setFormName(e.target.value)} 
                  placeholder="e.g. Sodium"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Platform</label>
                  <select 
                    value={formPlatform} 
                    onChange={(e) => setFormPlatform(e.target.value as any)}
                  >
                    <option value="MODRINTH">Modrinth</option>
                    <option value="CURSEFORGE">CurseForge</option>
                  </select>
                </div>
                
                <div className="form-group">
                  <label>Platform Mod ID</label>
                  <input 
                    type="text" 
                    value={formPlatformId} 
                    onChange={(e) => setFormPlatformId(e.target.value)} 
                    placeholder="e.g. AANobbMI"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Description (Optional)</label>
                <textarea 
                  value={formDescription} 
                  onChange={(e) => setFormDescription(e.target.value)} 
                  rows={2} 
                  placeholder="Brief summary of the mod..."
                />
              </div>

              <button type="submit" style={{ width: '100%' }} disabled={submittingMod}>
                {submittingMod ? 'Registering...' : 'Add Mod to Tracker'}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column - Selected Mod Charts & Detail data */}
        <div className="right-column">
          
          {selectedMod ? (
            <>
              {/* Mod Header Details */}
              <div className="panel flex-row-space">
                <div>
                  <h2 style={{ margin: '0 0 0.25rem 0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    {selectedMod.name}
                    <span className={`mod-item-platform ${selectedMod.platform.toLowerCase()}`} style={{ fontSize: '0.8rem' }}>
                      ({selectedMod.platform})
                    </span>
                  </h2>
                  <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.95rem' }}>
                    {selectedMod.description || 'No description provided.'}
                  </p>
                  <div style={{ display: 'flex', gap: '1.5rem', marginTop: '0.75rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    <span>Platform ID: <strong>{selectedMod.platformModId}</strong></span>
                    <span>Database ID: <strong>{selectedMod.id}</strong></span>
                  </div>
                </div>

                {/* Form to add a manual snapshot log */}
                <div style={{ borderLeft: '1px solid var(--panel-border)', paddingLeft: '1.5rem', width: '260px' }}>
                  <h3 style={{ fontSize: '0.85rem', margin: '0 0 0.5rem 0', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>
                    Quick Log Stats
                  </h3>
                  {snapshotError && <div style={{ color: 'var(--danger)', fontSize: '0.75rem', marginBottom: '0.5rem' }}>{snapshotError}</div>}
                  
                  <form onSubmit={handleCreateSnapshot}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <input 
                        type="number" 
                        value={snapDownloads} 
                        onChange={(e) => setSnapDownloads(e.target.value)} 
                        placeholder="Downloads" 
                        style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                      />
                      <input 
                        type="number" 
                        value={snapFollowers} 
                        onChange={(e) => setSnapFollowers(e.target.value)} 
                        placeholder="Followers" 
                        style={{ padding: '0.4rem', fontSize: '0.8rem' }}
                      />
                    </div>
                    <button type="submit" style={{ width: '100%', padding: '0.4rem', fontSize: '0.8rem' }} disabled={submittingSnapshot}>
                      {submittingSnapshot ? 'Saving...' : 'Add Stat Snapshot'}
                    </button>
                  </form>
                </div>
              </div>

              {/* Chart Visualizer */}
              <div className="panel">
                <h3 style={{ fontSize: '1rem', margin: '0 0 1rem 0' }}>Download Trend History</h3>
                
                {loadingStats ? (
                  <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="spinner" style={{ width: '32px', height: '32px' }}></div>
                  </div>
                ) : statsHistory.length < 2 ? (
                  <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                    <p>Not enough data points yet. Add a few snapshots to visualize a line trend!</p>
                  </div>
                ) : (
                  <div style={{ width: '100%', height: '300px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart 
                        data={statsHistory} 
                        margin={{ top: 10, right: 20, left: 10, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient id="purpleGlow" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="var(--accent-purple)" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="var(--accent-purple)" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                        <XAxis 
                          dataKey="snapshotDate" 
                          tickFormatter={formatDate}
                          stroke="var(--text-muted)"
                          fontSize={11}
                          tickLine={false}
                        />
                        <YAxis 
                          stroke="var(--text-muted)"
                          tickFormatter={formatCompact}
                          fontSize={11}
                          tickLine={false}
                          domain={['auto', 'auto']}
                        />
                        <Tooltip 
                          contentStyle={{ 
                            background: '#151720', 
                            border: '1px solid var(--panel-border)', 
                            borderRadius: '8px' 
                          }}
                          labelFormatter={(label) => new Date(label).toLocaleString(undefined, { 
                            dateStyle: 'medium', 
                            timeStyle: 'short' 
                          })}
                          formatter={(value: any) => [formatNumber(Number(value)), 'Downloads']}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="downloads" 
                          stroke="var(--accent-purple)" 
                          strokeWidth={3}
                          dot={{ fill: 'var(--accent-purple)', r: 4 }}
                          activeDot={{ r: 6, strokeWidth: 0 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Data Table */}
              <div className="panel">
                <h3 style={{ fontSize: '1rem', margin: '0 0 1rem 0' }}>Daily Log Breakdown</h3>
                
                {statsHistory.length === 0 ? (
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>No history records logged yet.</p>
                ) : (
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th>Snapshot Date</th>
                          <th>Downloads</th>
                          <th>Followers / Stars</th>
                          <th>Daily Growth</th>
                        </tr>
                      </thead>
                      <tbody>
                        {calculateGrowthData()
                          .reverse() // Display newest logs first
                          .map((snap) => (
                            <tr key={snap.id}>
                              <td>{new Date(snap.snapshotDate).toLocaleDateString(undefined, {
                                dateStyle: 'medium'
                              })}</td>
                              <td style={{ fontWeight: '700' }}>{formatNumber(snap.downloads)}</td>
                              <td>{formatNumber(snap.followers)}</td>
                              <td style={{ 
                                color: snap.dailyGrowth > 0 ? 'var(--accent-teal)' : 'var(--text-muted)',
                                fontWeight: '700'
                              }}>
                                {snap.dailyGrowth > 0 ? `+${formatNumber(snap.dailyGrowth)}` : '-'}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="panel empty-state" style={{ minHeight: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div>
                <h2>No Mod Selected</h2>
                <p>Track a mod or select one from the left sidebar to view statistics and charts.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
