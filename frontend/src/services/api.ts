const API_BASE_URL = 'http://localhost:5000/api';

export interface StatSnapshot {
  id: string;
  modId: string;
  downloads: number;
  followers: number;
  snapshotDate: string;
  createdAt: string;
}

export interface Mod {
  id: string;
  name: string;
  description: string | null;
  platform: 'CURSEFORGE' | 'MODRINTH';
  platformModId: string;
  createdAt: string;
  updatedAt: string;
  latestSnapshot: StatSnapshot | null;
}

export interface ApiResponse<T> {
  status: 'success' | 'error';
  data: T;
  message?: string;
}

/**
 * Fetch all tracked mods from the backend API
 */
export async function fetchMods(): Promise<Mod[]> {
  const response = await fetch(`${API_BASE_URL}/mods`);
  const payload: ApiResponse<Mod[]> = await response.json();
  if (payload.status === 'error') {
    throw new Error(payload.message || 'Failed to fetch mods');
  }
  return payload.data;
}

/**
 * Fetch historical stats for a single mod
 */
export async function fetchModStats(modId: string): Promise<StatSnapshot[]> {
  const response = await fetch(`${API_BASE_URL}/mods/${modId}/stats`);
  const payload: ApiResponse<StatSnapshot[]> = await response.json();
  if (payload.status === 'error') {
    throw new Error(payload.message || 'Failed to fetch mod stats');
  }
  return payload.data;
}

/**
 * Request tracking of a new mod
 */
export async function createMod(data: {
  name: string;
  platform: 'CURSEFORGE' | 'MODRINTH';
  platformModId: string;
  description?: string;
}): Promise<Mod> {
  const response = await fetch(`${API_BASE_URL}/mods`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  
  const payload: ApiResponse<Mod> = await response.json();
  if (!response.ok || payload.status === 'error') {
    throw new Error(payload.message || 'Failed to create mod');
  }
  return payload.data;
}

/**
 * Manually add a statistics snapshot for a mod
 */
export async function createManualSnapshot(data: {
  modId: string;
  downloads: number;
  followers: number;
}): Promise<StatSnapshot> {
  const response = await fetch(`${API_BASE_URL}/snapshots/manual`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  const payload: ApiResponse<StatSnapshot> = await response.json();
  if (!response.ok || payload.status === 'error') {
    throw new Error(payload.message || 'Failed to create manual snapshot');
  }
  return payload.data;
}

/**
 * Trigger sync of all mods from external platforms
 */
export async function syncAllMods(): Promise<any> {
  const response = await fetch(`${API_BASE_URL}/mods/sync`, {
    method: 'POST',
  });
  const payload: ApiResponse<any> = await response.json();
  if (!response.ok || payload.status === 'error') {
    throw new Error(payload.message || 'Failed to sync mods stats');
  }
  return payload.data;
}

/**
 * Trigger sync of a single mod from external platforms
 */
export async function syncSingleMod(modId: string): Promise<StatSnapshot> {
  const response = await fetch(`${API_BASE_URL}/mods/${modId}/sync`, {
    method: 'POST',
  });
  const payload: ApiResponse<StatSnapshot> = await response.json();
  if (!response.ok || payload.status === 'error') {
    throw new Error(payload.message || 'Failed to sync mod stats');
  }
  return payload.data;
}
