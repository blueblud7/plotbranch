/**
 * Tests for API client
 */

import { authApi, projectsApi, chaptersApi, aiApi } from '@/lib/api-client';

// Mock axios
jest.mock('axios', () => ({
  create: jest.fn(() => ({
    post: jest.fn(),
    get: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() },
    },
  })),
}));

describe('API Client', () => {
  describe('authApi', () => {
    it('should have signup method', () => {
      expect(authApi.signup).toBeDefined();
    });

    it('should have login method', () => {
      expect(authApi.login).toBeDefined();
    });

    it('should have getCurrentUser method', () => {
      expect(authApi.getCurrentUser).toBeDefined();
    });
  });

  describe('projectsApi', () => {
    it('should have createProject method', () => {
      expect(projectsApi.createProject).toBeDefined();
    });

    it('should have listProjects method', () => {
      expect(projectsApi.listProjects).toBeDefined();
    });

    it('should have getProject method', () => {
      expect(projectsApi.getProject).toBeDefined();
    });

    it('should have updateProject method', () => {
      expect(projectsApi.updateProject).toBeDefined();
    });

    it('should have deleteProject method', () => {
      expect(projectsApi.deleteProject).toBeDefined();
    });
  });

  describe('chaptersApi', () => {
    it('should have createChapter method', () => {
      expect(chaptersApi.createChapter).toBeDefined();
    });

    it('should have listBranchChapters method', () => {
      expect(chaptersApi.listBranchChapters).toBeDefined();
    });

    it('should have getChapter method', () => {
      expect(chaptersApi.getChapter).toBeDefined();
    });

    it('should have updateChapter method', () => {
      expect(chaptersApi.updateChapter).toBeDefined();
    });

    it('should have deleteChapter method', () => {
      expect(chaptersApi.deleteChapter).toBeDefined();
    });
  });

  describe('aiApi', () => {
    it('should have checkConsistency method', () => {
      expect(aiApi.checkConsistency).toBeDefined();
    });

    it('should have extractEntities method', () => {
      expect(aiApi.extractEntities).toBeDefined();
    });
  });
});
