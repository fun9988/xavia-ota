import { NextApiRequest, NextApiResponse } from 'next';

import { DatabaseFactory } from '../../apiUtils/database/DatabaseFactory';
import { StorageFactory } from '../../apiUtils/storage/StorageFactory';

export default async function releasesHandler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  try {
    const storage = StorageFactory.getStorage();
    const directories = await storage.listDirectories('updates/');

    const releaseRecords = await DatabaseFactory.getDatabase().listReleases();
    const activePathsByRuntimeVersion = new Map<string, string>();
    releaseRecords.forEach((release) => {
      if (!activePathsByRuntimeVersion.has(release.runtimeVersion)) {
        activePathsByRuntimeVersion.set(release.runtimeVersion, release.path);
      }
    });

    const releases = [];
    for (const directory of directories) {
      const folderPath = `updates/${directory}`;
      const files = await storage.listFiles(folderPath);
      const runtimeVersion = directory;
      let activePathForRuntime: string | null | undefined =
        activePathsByRuntimeVersion.get(runtimeVersion);
      if (activePathForRuntime === undefined) {
        activePathForRuntime = getLatestStoragePath(folderPath, files);
      }

      for (const file of files) {
        const release = releaseRecords.find((r) => r.path === `${folderPath}/${file.name}`);
        const commitHash = release ? release.commitHash : null;
        let releasePath = `${folderPath}/${file.name}`;
        if (release) {
          releasePath = release.path;
        }
        releases.push({
          path: releasePath,
          runtimeVersion,
          timestamp: file.created_at,
          size: file.metadata.size,
          commitHash,
          commitMessage: release?.commitMessage,
          rolloutPercentage: release?.rolloutPercentage,
          isActiveForRuntime: activePathForRuntime === releasePath,
        });
      }
    }

    res.status(200).json({ releases });
  } catch (error) {
    console.error('Failed to fetch releases:', error);
    res.status(500).json({ error: 'Failed to fetch releases' });
  }
}

function getLatestStoragePath(
  folderPath: string,
  files: { name: string; created_at: string }[]
): string | null {
  if (!files.length) {
    return null;
  }

  const latestFile = [...files].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )[0];

  return `${folderPath}/${latestFile.name}`;
}
