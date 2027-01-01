export function getFreeStorageBytes(path?: string): number | undefined {
    try {
        return new android.os.StatFs(path || android.os.Environment.getDataDirectory().getAbsolutePath()).getAvailableBytes();
    } catch (error) {
        console.error('getFreeStorageBytes', error);
    }
    return undefined;
}
