/**
 * API Client - Axios wrapper for PlotBranch Backend
 */

import axios, { AxiosInstance, InternalAxiosRequestConfig } from "axios";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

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

  updateChapter: (chapterId: string, data: Partial<{ title: string; content_json: Record<string, any> }>) =>
    apiClient.put(`/api/chapters/${chapterId}`, data),

  deleteChapter: (chapterId: string) => apiClient.delete(`/api/chapters/${chapterId}`),
};

export const aiApi = {
  checkConsistency: (data: { chapter_id: string; chapter_content: string; characters: any[]; world_rules: any[] }) =>
    apiClient.post("/api/ai/check-consistency", data),

  extractEntities: (data: { chapter_id: string; chapter_content: string; existing_entities: Record<string, any> }) =>
    apiClient.post("/api/ai/extract-entities", data),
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

export const aiChecksApi = {
  listChapterChecks: (chapterId: string, includeResolved: boolean = false) =>
    apiClient.get(`/api/ai-checks/chapter/${chapterId}`, { params: { include_resolved: includeResolved } }),

  getCheck: (checkId: string) =>
    apiClient.get(`/api/ai-checks/${checkId}`),

  resolveCheck: (checkId: string) =>
    apiClient.put(`/api/ai-checks/${checkId}/resolve`),
};

export default apiClient;
