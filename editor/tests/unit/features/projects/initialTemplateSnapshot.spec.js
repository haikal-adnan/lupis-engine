import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setActivePinia, createPinia } from 'pinia';
import { projectSchema } from '@projects/projectSchema.js';
import { useProjectStore } from '@projects/useProjectStore.js';
import { useWorkspaceStore } from '@workspaces/workspaces.js';

const mockUpdateProject = vi.fn(async () => ({}));
const mockWriteFile = vi.fn(async () => {});
const mockCreateWritable = vi.fn(async () => ({
  write: mockWriteFile,
  close: vi.fn(async () => {})
}));
const mockGetFileHandle = vi.fn(async () => ({
  createWritable: mockCreateWritable
}));
const mockGetDirHandle = vi.fn(async () => ({
  getDirectoryHandle: mockGetDirHandle,
  getFileHandle: mockGetFileHandle
}));

vi.mock('@projects/projects.js', () => ({
  useProjectActions: () => ({
    updateProject: mockUpdateProject,
    getUserProjectsDir: async () => ({ getDirectoryHandle: mockGetDirHandle })
  })
}));

describe('Initial Template Snapshot Capture', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockUpdateProject.mockClear();
  });

  it('preserves pendingInitialSnapshot in projectSchema and defaults to false', () => {
    expect(projectSchema({ id: 'p1', name: 'Empty' }).pendingInitialSnapshot).toBe(false);
    expect(projectSchema({ id: 'p2', name: 'Game', pendingInitialSnapshot: true }).pendingInitialSnapshot).toBe(true);
  });

  it('skips auto-capture when pendingInitialSnapshot is false (e.g. empty project)', async () => {
    const projectStore = useProjectStore();
    projectStore.project = projectSchema({
      id: 'proj_empty',
      name: 'Empty',
      pendingInitialSnapshot: false
    });

    const res = await projectStore.captureInitialTemplateSnapshot({ width: 1920, height: 1080 });
    expect(res).toBeNull();
    expect(projectStore.project.snapshotUrl).toBeNull();
    expect(mockUpdateProject).not.toHaveBeenCalled();
  });

  it('skips auto-capture when custom thumbnailUrl already exists', async () => {
    const projectStore = useProjectStore();
    projectStore.project = projectSchema({
      id: 'proj_custom_thumb',
      name: 'Custom',
      thumbnailUrl: 'data:image/jpeg;base64,custom',
      pendingInitialSnapshot: true
    });

    const res = await projectStore.captureInitialTemplateSnapshot({ width: 1920, height: 1080 });
    expect(res).toBeNull();
    expect(mockUpdateProject).not.toHaveBeenCalled();
  });

  it('renders scene once, stores snapshotUrl, clears pendingInitialSnapshot, and persists', async () => {
    const projectStore = useProjectStore();
    const workspaceStore = useWorkspaceStore();
    const renderSpy = vi.fn();
    workspaceStore.engine = { game: { render: renderSpy } };

    projectStore.project = projectSchema({
      id: 'proj_tpl',
      name: 'Platformer',
      pendingInitialSnapshot: true
    });

    const mockCanvas = {
      width: 960,
      height: 540,
      toDataURL: vi.fn(() => 'data:image/jpeg;base64,captured_frame')
    };

    const origCreateElement = document.createElement.bind(document);
    const createSpy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ({ drawImage: vi.fn() }),
          toDataURL: () => 'data:image/jpeg;base64,captured_thumb'
        };
      }
      return origCreateElement(tag);
    });

    try {
      const dataUrl = await projectStore.captureInitialTemplateSnapshot(mockCanvas);
      expect(renderSpy).toHaveBeenCalledWith(1);
      expect(dataUrl).toBe('data:image/jpeg;base64,captured_thumb');
      expect(projectStore.project.snapshotUrl).toBe('data:image/jpeg;base64,captured_thumb');
      expect(projectStore.project.pendingInitialSnapshot).toBe(false);
      expect(mockUpdateProject).toHaveBeenCalledWith('proj_tpl', {
        snapshotUrl: 'data:image/jpeg;base64,captured_thumb',
        pendingInitialSnapshot: false
      });
    } finally {
      createSpy.mockRestore();
    }
  });
});
