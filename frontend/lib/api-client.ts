/**
 * API Client - Axios wrapper for PlotBranch Backend
 */

import axios, { AxiosInstance, InternalAxiosRequestConfig } from "axios";

// 접속한 호스트 기준으로 API URL 자동 결정
// - localhost/127.0.0.1: 로컬 개발용
// - 그 외(LAN IP 등): 같은 호스트의 8000 포트
const getApiBaseUrl = (): string => {
  if (typeof window === "undefined") {
    return process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
  }
  const { hostname } = window.location;
  if (hostname === "localhost" || hostname === "127.0.0.1") {
    return "http://localhost:8000";
  }
  return `http://${hostname}:8000`;
};

const API_BASE_URL = getApiBaseUrl();

// Create Axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add request interceptor to include JWT token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = localStorage.getItem("access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Add response interceptor for error handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear token and redirect to login
      localStorage.removeItem("access_token");
      localStorage.removeItem("user");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

// API service methods
export const authApi = {
  signup: (data: { email: string; name: string; password: string }) =>
    apiClient.post("/api/auth/signup", data),

  login: (data: { email: string; password: string }) =>
    apiClient.post("/api/auth/login", data),

  getCurrentUser: () => apiClient.get("/api/auth/me"),
};

export const projectsApi = {
  createProject: (data: { title: string; description?: string; genre?: string }) =>
    apiClient.post("/api/projects", data),

  listProjects: () => apiClient.get("/api/projects"),

  getProject: (projectId: string) => apiClient.get(`/api/projects/${projectId}`),

  updateProject: (projectId: string, data: Partial<{ title: string; description: string; genre: string; status: string }>) =>
    apiClient.put(`/api/projects/${projectId}`, data),

  deleteProject: (projectId: string) => apiClient.delete(`/api/projects/${projectId}`),
};

export const branchesApi = {
  createBranch: (data: { project_id: string; name: string; description?: string; parent_branch_id?: string; is_main?: boolean }) =>
    apiClient.post("/api/branches", data),

  listProjectBranches: (projectId: string) =>
    apiClient.get(`/api/branches/project/${projectId}`),

  getBranch: (branchId: string) => apiClient.get(`/api/branches/${branchId}`),

  updateBranch: (branchId: string, data: Partial<{ name: string; description: string; is_main: boolean }>) =>
    apiClient.put(`/api/branches/${branchId}`, data),

  deleteBranch: (branchId: string) => apiClient.delete(`/api/branches/${branchId}`),
};

export const chaptersApi = {
  createChapter: (data: { branch_id: string; title: string; content_json?: Record<string, any> }) =>
    apiClient.post("/api/chapters", data),

  listBranchChapters: (branchId: string) =>
    apiClient.get(`/api/chapters/branch/${branchId}`),

  getChapter: (chapterId: string) => apiClient.get(`/api/chapters/${chapterId}`),

  updateChapter: (chapterId: string, data: Partial<{ title: string; content_json: Record<string, any>; scene_meta: Record<string, any> }>) =>
    apiClient.put(`/api/chapters/${chapterId}`, data),

  deleteChapter: (chapterId: string) => apiClient.delete(`/api/chapters/${chapterId}`),
};

export const aiApi = {
  checkConsistency: (data: { chapter_id: string; chapter_content: string; characters: any[]; world_rules: any[] }) =>
    apiClient.post("/api/ai/check-consistency", data),

  extractEntities: (data: { chapter_id: string; chapter_content: string; existing_entities: Record<string, any> }) =>
    apiClient.post("/api/ai/extract-entities", data),
};

async function fetchSSEStream(
  url: string,
  body: Record<string, unknown>,
  onChunk: (text: string) => void
): Promise<void> {
  const token = localStorage.getItem("access_token");

  const response = await fetch(`${API_BASE_URL}${url}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        const payload = line.slice(6).trim();
        if (payload === "[DONE]") return;

        try {
          const parsed = JSON.parse(payload);
          if (parsed.text) {
            onChunk(parsed.text);
          }
        } catch {
          // Skip malformed JSON
        }
      }
    }
  }
}

export const aiChatApi = {
  chatStream: async (
    data: {
      project_id: string;
      chapter_id?: string;
      chapter_content?: string;
      message: string;
      action?: string;
    },
    onChunk: (text: string) => void
  ): Promise<void> => {
    return fetchSSEStream("/api/ai/chat", data, onChunk);
  },

  generatePlotStream: async (
    data: {
      project_id: string;
      title: string;
      genre: string;
      synopsis: string;
      chapter_count: number;
    },
    onChunk: (text: string) => void
  ): Promise<void> => {
    return fetchSSEStream("/api/ai/generate-plot", data, onChunk);
  },

  analyzeStyle: (projectId: string) =>
    apiClient.post("/api/ai/analyze-style", { project_id: projectId }),

  analyzeReference: (data: { project_id: string; reference_text: string; source_title: string }) =>
    apiClient.post("/api/ai/analyze-reference", data),

  compareReference: (data: { project_id: string; reference_id: string; user_text: string }) =>
    apiClient.post("/api/ai/compare-reference", data),

  listReferences: (projectId: string) =>
    apiClient.get(`/api/ai/references/${projectId}`),

  deleteReference: (referenceId: string) =>
    apiClient.delete(`/api/ai/references/${referenceId}`),
};

export const charactersApi = {
  createCharacter: (data: { project_id: string; name: string; aliases?: string; profile_json?: Record<string, any> }) =>
    apiClient.post("/api/characters", data),

  listProjectCharacters: (projectId: string) =>
    apiClient.get(`/api/characters/project/${projectId}`),

  getCharacter: (characterId: string) =>
    apiClient.get(`/api/characters/${characterId}`),

  updateCharacter: (characterId: string, data: Partial<{ name: string; aliases: string; profile_json: Record<string, any> }>) =>
    apiClient.put(`/api/characters/${characterId}`, data),

  deleteCharacter: (characterId: string) =>
    apiClient.delete(`/api/characters/${characterId}`),
};

export const worldRulesApi = {
  createWorldRule: (data: { project_id: string; category: string; title?: string; rule_text: string }) =>
    apiClient.post("/api/world-rules", data),

  listProjectWorldRules: (projectId: string) =>
    apiClient.get(`/api/world-rules/project/${projectId}`),

  getWorldRule: (worldRuleId: string) =>
    apiClient.get(`/api/world-rules/${worldRuleId}`),

  updateWorldRule: (worldRuleId: string, data: Partial<{ category: string; title: string; rule_text: string }>) =>
    apiClient.put(`/api/world-rules/${worldRuleId}`, data),

  deleteWorldRule: (worldRuleId: string) =>
    apiClient.delete(`/api/world-rules/${worldRuleId}`),
};

export const snapshotsApi = {
  createManualSnapshot: (data: { chapter_id: string; trigger_type?: string; metadata?: Record<string, any> }) =>
    apiClient.post("/api/snapshots/manual", data),

  listChapterSnapshots: (chapterId: string) =>
    apiClient.get(`/api/snapshots/chapter/${chapterId}`),

  getSnapshot: (snapshotId: string) =>
    apiClient.get(`/api/snapshots/${snapshotId}`),

  restoreSnapshot: (snapshotId: string) =>
    apiClient.post(`/api/snapshots/${snapshotId}/restore`),
};

export const volumesApi = {
  createVolume: (data: { branch_id: string; title: string; description?: string }) =>
    apiClient.post('/api/volumes', data),

  listBranchVolumes: (branchId: string) =>
    apiClient.get(`/api/volumes/branch/${branchId}`),

  updateVolume: (volumeId: string, data: Partial<{ title: string; description: string; order_index: number }>) =>
    apiClient.put(`/api/volumes/${volumeId}`, data),

  deleteVolume: (volumeId: string) =>
    apiClient.delete(`/api/volumes/${volumeId}`),

  assignChapter: (volumeId: string, chapterId: string) =>
    apiClient.put(`/api/volumes/${volumeId}/chapters/${chapterId}`),
};

export const filesApi = {
  parseFile: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post('/api/files/parse-file', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const searchApi = {
  search: (projectId: string, query: string, type?: string) =>
    apiClient.get('/api/search', { params: { project_id: projectId, q: query, ...(type ? { type } : {}) } }),
};

export const progressionApi = {
  deepCheck: (projectId: string, chapterId: string) =>
    apiClient.post('/api/ai/deep-check', { project_id: projectId, chapter_id: chapterId }),

  generateDigest: (projectId: string, chapterId: string) =>
    apiClient.post('/api/ai/generate-digest', { project_id: projectId, chapter_id: chapterId }),

  getProgression: (projectId: string) =>
    apiClient.get(`/api/ai/progression/${projectId}`),
};

export const exportApi = {
  exportProject: (projectId: string, branchId?: string) =>
    apiClient.get(`/api/export/${projectId}`, {
      params: { ...(branchId ? { branch_id: branchId } : {}) },
      responseType: 'blob',
    }),

  getStats: (projectId: string) =>
    apiClient.get(`/api/stats/${projectId}`),
};

export const aiChecksApi = {
  listChapterChecks: (chapterId: string, includeResolved: boolean = false) =>
    apiClient.get(`/api/ai-checks/chapter/${chapterId}`, { params: { include_resolved: includeResolved } }),

  getCheck: (checkId: string) =>
    apiClient.get(`/api/ai-checks/${checkId}`),

  resolveCheck: (checkId: string) =>
    apiClient.put(`/api/ai-checks/${checkId}/resolve`),
};

export default apiClient;
