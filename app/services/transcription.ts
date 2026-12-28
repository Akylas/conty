import { HTTPError } from '@akylas/nativescript-app-utils/error';
import * as https from '@nativescript-community/https';
import { lc } from '@nativescript-community/l';
import { TranscriptionSegment, TranscriptionTask, isAvailable, requestPermission, transcribe } from '@nativescript-community/speech-transcription';
import { ApplicationSettings, File, Folder, knownFolders, path } from '@nativescript/core';
import { EventData, Observable } from '@nativescript/core/data/observable';
import { throttle } from '@nativescript/core/utils';
import { showError } from '@shared/utils/showError';
import { PackDeletedEventData, documentsService } from '~/services/documents';
import { Transcript } from '~/services/transcription/transcriptRepository';
import { DEFAULT_TRANSCRIPTION, DEFAULT_TRANSCRIPTION_MODEL, EVENT_PACK_DELETED, SETTINGS_TRANSCRIPTION, SETTINGS_TRANSCRIPTION_MODEL } from '~/utils/constants';
import { hideSnackMessage, showSnackMessage } from '~/utils/ui';

export const EVENT_TRANSCRIPT_CHANGED = 'transcriptChanged';

export type TranscriptionState = 'queued' | 'running' | 'done' | 'failed';

export interface TranscriptionStatus {
    state: TranscriptionState;
    /** 0-1 */
    progress: number;
    /** the lines found so far when running, all of them when done */
    segments: TranscriptionSegment[];
    /** 0-1, set while the model is being downloaded for this transcription */
    modelProgress?: number;
    /** file name of the model being downloaded */
    modelName?: string;
    /** message of the failure, when `state` is `failed` */
    error?: string;
}

export interface TranscriptChangedEventData extends EventData {
    packId: string;
    audio: string;
    status: TranscriptionStatus;
}

interface Job {
    packId: string;
    audioPath: string;
    audio: string;
}

// used when no model was chosen: the multilingual quantized `base` of whisper.cpp
const FALLBACK_MODEL_URL = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin';
const MODEL_REQUEST_TAG = 'transcription_model';
const HUGGING_FACE_REPO_REGEX = /^https:\/\/huggingface\.co\/(?!datasets\/|spaces\/)([^/]+\/[^/]+)(?:\/tree\/([^/]+))?\/?$/;

export interface RemoteModel {
    /** file name */
    name: string;
    /** bytes */
    size: number;
    url: string;
}

export interface LocalModel {
    name: string;
    size: number;
    path: string;
}

/** a link to a repository, where the model file still has to be chosen, instead of a link to a file */
export function isHuggingFaceRepoUrl(url: string) {
    return HUGGING_FACE_REPO_REGEX.test(url.trim());
}

/** accepts the page links of huggingface and github, which give an html page instead of the file */
export function normalizeModelUrl(url: string) {
    return url
        .trim()
        .replace(/^(https:\/\/github\.com\/[^/]+\/[^/]+)\/blob\//, '$1/raw/')
        .replace(/^(https:\/\/huggingface\.co\/.+?)\/blob\//, '$1/resolve/');
}

export function getAudioName(filePath: string) {
    return filePath.split('/').pop();
}

/** NativeScript `File.rename` is not reliable with absolute paths on recent Android */
function moveFile(source: string, destination: string) {
    if (File.exists(destination)) {
        File.fromPath(destination).removeSync();
    }
    if (__ANDROID__) {
        if (!new java.io.File(source).renameTo(new java.io.File(destination))) {
            throw new Error(`could not move ${source} to ${destination}`);
        }
    } else {
        File.fromPath(source).renameSync(getAudioName(destination));
    }
}

function getJobKey(packId: string, audio: string) {
    return `${packId}/${audio}`;
}

export class TranscriptionService extends Observable {
    private started = false;
    private queue: Job[] = [];
    private statuses = new Map<string, TranscriptionStatus>();
    /** set as soon as a job starts, the task only once the model is ready */
    private current?: { job: Job; task?: TranscriptionTask; stopped?: boolean };
    /** set by the user: nothing is queued anymore until a retry is asked */
    private stopped = false;
    private modelDownload?: Promise<boolean>;
    private modelError?: string;

    get enabled() {
        return ApplicationSettings.getBoolean(SETTINGS_TRANSCRIPTION, DEFAULT_TRANSCRIPTION);
    }

    get repository() {
        return documentsService.transcriptRepository;
    }

    async start() {
        if (this.started) {
            return;
        }
        this.started = true;
        documentsService.on(EVENT_PACK_DELETED, this.onPacksDeleted);
    }

    private onPacksDeleted = async (event: PackDeletedEventData) => {
        for (const packId of event.packIds) {
            this.queue = this.queue.filter((job) => job.packId !== packId);
            if (this.current?.job.packId === packId) {
                this.current.task?.cancel();
            }
            await this.repository.deleteTranscripts(packId);
            for (const key of [...this.statuses.keys()]) {
                if (key.startsWith(packId + '/')) {
                    this.statuses.delete(key);
                }
            }
        }
    };

    // ---- model ----

    private get modelsFolder() {
        return Folder.fromPath(path.join(knownFolders.documents().path, 'whisper'));
    }

    /** file name of the chosen model, inside the models folder */
    get modelName() {
        return ApplicationSettings.getString(SETTINGS_TRANSCRIPTION_MODEL, DEFAULT_TRANSCRIPTION_MODEL);
    }

    private get modelPath() {
        return path.join(this.modelsFolder.path, this.modelName);
    }

    /** iOS uses the system engine, Android needs the whisper model on disk */
    isModelReady() {
        return __IOS__ || (!!this.modelName && File.exists(this.modelPath));
    }

    getDownloadedModels(): LocalModel[] {
        return this.modelsFolder
            .getEntitiesSync()
            .filter((entity) => entity instanceof File && entity.name.endsWith('.bin'))
            .map((entity: File) => ({ name: entity.name, size: entity.size, path: entity.path }));
    }

    selectModel(name: string) {
        ApplicationSettings.setString(SETTINGS_TRANSCRIPTION_MODEL, name);
    }

    /** copies a model file picked by the user and uses it */
    async importModel(filePath: string) {
        const name = getAudioName(filePath);
        await File.fromPath(filePath).copy(path.join(this.modelsFolder.path, name));
        this.selectModel(name);
    }

    /** the ggml models of a huggingface repository, to let the user choose one */
    async listRemoteModels(repositoryUrl: string): Promise<RemoteModel[]> {
        const [, repository, revision = 'main'] = repositoryUrl.trim().match(HUGGING_FACE_REPO_REGEX);
        const requestParams = { url: `https://huggingface.co/api/models/${repository}/revision/${revision}?blobs=true`, method: 'GET' as const };
        const response = await https.request(requestParams);
        if (Math.round(response.statusCode / 100) !== 2) {
            throw new HTTPError({ statusCode: response.statusCode, message: 'HTTP error', requestParams });
        }
        const { siblings }: { siblings: { rfilename: string; size?: number }[] } = JSON.parse(await response.content.toStringAsync());
        return siblings
            .filter((sibling) => /^ggml-.*\.bin$/.test(sibling.rfilename))
            .map((sibling) => ({ name: sibling.rfilename, size: sibling.size || 0, url: `https://huggingface.co/${repository}/resolve/${revision}/${sibling.rfilename}` }));
    }

    /** downloads a model and uses it. Resolves false when the download failed or was cancelled */
    downloadModel(url: string): Promise<boolean> {
        this.modelDownload ??= this.doDownloadModel(normalizeModelUrl(url)).finally(() => {
            this.modelDownload = undefined;
        });
        return this.modelDownload;
    }

    private async doDownloadModel(url: string) {
        const name = getAudioName(url.split('?')[0]);
        const destination = path.join(this.modelsFolder.path, name);
        const temporary = destination + '.part';
        const onProgress = throttle((current: number, total: number) => {
            if (total > 0) {
                showSnackMessage({ text: lc('transcription_downloading_model', name, Math.round((current / total) * 100)), progress: Math.round((current / total) * 100) });
                this.setModelProgress(current / total, name);
            }
        }, 1000);
        this.modelError = undefined;
        this.setModelProgress(0, name);
        try {
            await https.getFile({ url, tag: MODEL_REQUEST_TAG, method: 'GET', onProgress }, temporary);
            if (File.exists(destination)) {
                File.fromPath(destination).removeSync();
            }
            moveFile(temporary, destination);
            this.selectModel(name);
            return true;
        } catch (error) {
            console.error('downloadModel', url, error, error?.stack);
            this.modelError = error?.message;
            showError(error, { forcedMessage: lc('transcription_model_failed') });
            return false;
        } finally {
            hideSnackMessage();
            this.setModelProgress(undefined);
        }
    }

    /** shows the download in the lyrics of the transcription which waits for the model */
    private setModelProgress(progress?: number, name?: string) {
        const job = this.current?.job;
        const status = job && this.statuses.get(getJobKey(job.packId, job.audio));
        if (status) {
            status.modelProgress = progress;
            status.modelName = name;
            this.notifyChanged(job.packId, job.audio);
        }
    }

    // ---- transcripts ----

    /** the status of a transcript: the live one when it is being computed, else the stored one */
    async getStatus(packId: string, audio: string): Promise<TranscriptionStatus | undefined> {
        const live = this.statuses.get(getJobKey(packId, audio));
        if (live) {
            return live;
        }
        const stored: Transcript | undefined = await this.repository.getTranscript(packId, audio);
        // empty ones come from a failed run: they are computed again
        if (stored?.segments.length) {
            const status: TranscriptionStatus = { state: 'done', progress: 1, segments: stored.segments };
            this.statuses.set(getJobKey(packId, audio), status);
            return status;
        }
    }

    /**
     * Queues the audio files of a pack for transcription, they are processed one after the other in the background.
     * `first` puts them at the front, and interrupts the running one if it is for another file.
     */
    async request(packId: string, audioPaths: string[], { first = false, retry = false } = {}) {
        if (retry) {
            this.stopped = false;
        }
        if (!this.enabled || this.stopped || !audioPaths.length) {
            return;
        }
        await this.start();
        const jobs: Job[] = [];
        for (const audioPath of audioPaths) {
            const audio = getAudioName(audioPath);
            const key = getJobKey(packId, audio);
            const known = await this.getStatus(packId, audio);
            // a failure is only retried when asked, else every chapter change would download the model again
            if (known && !(retry && known.state === 'failed')) {
                continue;
            }
            if (this.queue.some((job) => job.packId === packId && job.audio === audio) || (this.current?.job.packId === packId && this.current.job.audio === audio)) {
                continue;
            }
            this.statuses.set(key, { state: 'queued', progress: 0, segments: [] });
            jobs.push({ packId, audioPath, audio });
        }
        if (first) {
            // a job requested again goes to the front, even if it was already waiting
            const urgent = audioPaths.map((audioPath) => getAudioName(audioPath));
            this.queue = [...jobs, ...this.queue.filter((job) => !(job.packId === packId && urgent.includes(job.audio)))];
            const running = this.current;
            if (running && jobs.length && !(running.job.packId === packId && urgent.includes(running.job.audio))) {
                this.queue.push(running.job);
                this.statuses.set(getJobKey(running.job.packId, running.job.audio), { state: 'queued', progress: 0, segments: [] });
                running.task?.cancel();
            }
        } else {
            this.queue.push(...jobs);
        }
        for (const job of jobs) {
            this.notifyChanged(job.packId, job.audio);
        }
        this.processQueue();
    }

    private notifyChanged(packId: string, audio: string) {
        const data: TranscriptChangedEventData = { eventName: EVENT_TRANSCRIPT_CHANGED, object: this, packId, audio, status: this.statuses.get(getJobKey(packId, audio)) };
        this.notify(data);
    }

    /** whether something is waiting or running */
    get busy() {
        return !!this.current || this.queue.length > 0;
    }

    /** stops the running transcription and empties the queue, they can be started again with a retry */
    stop() {
        this.stopped = true;
        this.failQueue(lc('lyrics_stopped'));
        if (this.current) {
            this.current.stopped = true;
            this.current.task?.cancel();
        }
    }

    private failQueue(error: string) {
        for (const job of this.queue.splice(0)) {
            this.statuses.set(getJobKey(job.packId, job.audio), { state: 'failed', progress: 0, segments: [], error });
            this.notifyChanged(job.packId, job.audio);
        }
    }

    private async processQueue() {
        if (this.current || !this.queue.length) {
            return;
        }
        const job = this.queue.shift();
        const key = getJobKey(job.packId, job.audio);
        const status: TranscriptionStatus = { state: 'running', progress: 0, segments: [] };
        this.statuses.set(key, status);
        this.current = { job };
        try {
            if (!this.isModelReady() && !(await this.downloadModel(FALLBACK_MODEL_URL))) {
                throw new Error([lc('transcription_model_failed'), this.modelError].filter(Boolean).join(': '));
            }
            if (!(await requestPermission()) || !(await isAvailable())) {
                throw new Error('transcription not available');
            }
            if (this.current.stopped) {
                throw new Error(lc('lyrics_stopped'));
            }
            this.notifyChanged(job.packId, job.audio);
            const task = transcribe(job.audioPath, {
                modelPath: __ANDROID__ ? this.modelPath : undefined,
                onSegment: (segment) => {
                    status.segments.push(segment);
                    this.notifyChanged(job.packId, job.audio);
                },
                onProgress: (progress) => {
                    status.progress = progress;
                    this.notifyChanged(job.packId, job.audio);
                }
            });
            this.current.task = task;
            const segments = await task.promise;
            if (this.current.stopped) {
                throw new Error(lc('lyrics_stopped'));
            }
            // a cancelled task resolves with what it found: it is queued again unless its pack was deleted
            if (this.queue.some((queued) => queued.packId === job.packId && queued.audio === job.audio)) {
                return;
            }
            if (this.statuses.has(key)) {
                status.state = 'done';
                status.progress = 1;
                status.segments = segments;
                if (segments.length) {
                    await this.repository.saveTranscript({ packId: job.packId, audio: job.audio, segments });
                }
            }
        } catch (error) {
            console.error('transcription failed', job.audio, error, error?.stack);
            status.state = 'failed';
            status.error = error?.message;
            // without a model the next ones would all fail the same way
            if (!this.isModelReady()) {
                this.failQueue(status.error);
            }
        } finally {
            this.current = undefined;
            if (this.statuses.has(key)) {
                this.notifyChanged(job.packId, job.audio);
            }
            this.processQueue();
        }
    }
}

export const transcriptionService = new TranscriptionService();
