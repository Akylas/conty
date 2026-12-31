export function getFreeStorageBytes(path?: string): number | undefined {
    try {
        const attributes = NSFileManager.defaultManager.attributesOfFileSystemForPathError(
            path || NSSearchPathForDirectoriesInDomains(NSSearchPathDirectory.DocumentDirectory, NSSearchPathDomainMask.UserDomainMask, true).objectAtIndex(0)
        );
        return attributes?.objectForKey(NSFileSystemFreeSize)?.longLongValue;
    } catch (error) {
        console.error('getFreeStorageBytes', error);
    }
    return undefined;
}
