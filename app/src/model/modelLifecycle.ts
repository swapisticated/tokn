// modelLifecycle — knows where the model file lives (HLD d8).
// no UI here: this file only does logic and returns data.
import * as RNFS from '@dr.pogodin/react-native-fs';

const MODEL_FILE = 'Qwen3-0.6B-Q4_K_M.gguf';

export async function checkModel(): Promise<{ path: string; exists: boolean; size: number }> {
    const path = `${RNFS.DocumentDirectoryPath}/models/${MODEL_FILE}`;

    const exists = await RNFS.exists(path);

    // stat throws on a missing file, so only ask when it exists
    let size = 0;
    if (exists) {
        const stats = await RNFS.stat(path);
        size = stats.size;
    }

    return { path, exists, size };
}
