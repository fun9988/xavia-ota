import { createMocks } from 'node-mocks-http';

import { DatabaseFactory } from '../apiUtils/database/DatabaseFactory';
import { StorageFactory } from '../apiUtils/storage/StorageFactory';
import releasesHandler from '../pages/api/releases';

jest.mock('../apiUtils/database/DatabaseFactory');
jest.mock('../apiUtils/storage/StorageFactory');

describe('Releases API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return 405 for non-GET requests', async () => {
    const { req, res } = createMocks({ method: 'POST' });
    await releasesHandler(req, res);
    expect(res._getStatusCode()).toBe(405);
    expect(JSON.parse(res._getData())).toMatchSnapshot();
  });

  it('should return releases successfully', async () => {
    const mockStorage = {
      listDirectories: jest.fn().mockResolvedValue(['1.0.0']),
      listFiles: jest.fn().mockResolvedValue([
        {
          name: '20240321000000.zip',
          created_at: '2024-03-21T00:00:00Z',
          metadata: { size: 1000 },
        },
        {
          name: '20240320000000.zip',
          created_at: '2024-03-20T00:00:00Z',
          metadata: { size: 900 },
        },
      ]),
    };

    const mockDatabase = {
      listReleases: jest.fn().mockResolvedValue([
        {
          path: 'updates/1.0.0/20240321000000.zip',
          runtimeVersion: '1.0.0',
          commitHash: 'abc123',
          commitMessage: 'latest runtime 1',
          rolloutPercentage: 100,
        },
        {
          path: 'updates/1.0.0/20240320000000.zip',
          runtimeVersion: '1.0.0',
          commitHash: 'def456',
          commitMessage: 'previous runtime 1',
          rolloutPercentage: 50,
        },
      ]),
    };

    (StorageFactory.getStorage as jest.Mock).mockReturnValue(mockStorage);
    (DatabaseFactory.getDatabase as jest.Mock).mockReturnValue(mockDatabase);

    const { req, res } = createMocks({ method: 'GET' });
    await releasesHandler(req, res);

    expect(res._getStatusCode()).toBe(200);
    const data = JSON.parse(res._getData());
    expect(data.releases).toEqual([
      expect.objectContaining({
        path: 'updates/1.0.0/20240321000000.zip',
        isActiveForRuntime: true,
        rolloutPercentage: 100,
      }),
      expect.objectContaining({
        path: 'updates/1.0.0/20240320000000.zip',
        isActiveForRuntime: false,
        rolloutPercentage: 50,
      }),
    ]);
  });

  it('should handle errors gracefully', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const mockStorage = {
      listDirectories: jest.fn().mockRejectedValue(new Error('Storage error')),
    };

    (StorageFactory.getStorage as jest.Mock).mockReturnValue(mockStorage);

    const { req, res } = createMocks({ method: 'GET' });
    await releasesHandler(req, res);

    expect(res._getStatusCode()).toBe(500);
    expect(JSON.parse(res._getData())).toMatchSnapshot();
    expect(consoleErrorSpy).toHaveBeenCalledWith('Failed to fetch releases:', expect.any(Error));
    consoleErrorSpy.mockRestore();
  });
});
