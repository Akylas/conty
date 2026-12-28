import { ApplicationSettings } from '@nativescript/core';
import { createGlobalEventListener, globalObservable } from '@shared/utils/svelte/ui';

const SETTINGS_AUDIOBOOK_RESUME_PREFIX = 'audiobook_resume_';
const EVENT_AUDIOBOOK_RESUME = 'audiobookResume';

/** called when the saved position of a pack changed */
export const onAudiobookResumeChanged = createGlobalEventListener(EVENT_AUDIOBOOK_RESUME);

export interface AudiobookResume {
    /** index of the audio file inside the chapter */
    audioIndex?: number;
    /** uuid of the first stage of the chapter, stable when chapters are added to a pack */
    stageUuid: string;
    /** seconds, inside the audio file */
    time: number;
    /** 0-1, played part of the whole pack */
    progress: number;
}

export function getAudiobookResume(packId: string): AudiobookResume | undefined {
    const saved = ApplicationSettings.getString(SETTINGS_AUDIOBOOK_RESUME_PREFIX + packId);
    return saved ? JSON.parse(saved) : undefined;
}

export function saveAudiobookResume(packId: string, resume: AudiobookResume) {
    ApplicationSettings.setString(SETTINGS_AUDIOBOOK_RESUME_PREFIX + packId, JSON.stringify(resume));
    globalObservable.notify({ eventName: EVENT_AUDIOBOOK_RESUME, data: packId });
}

export function clearAudiobookResume(packId: string) {
    ApplicationSettings.remove(SETTINGS_AUDIOBOOK_RESUME_PREFIX + packId);
    globalObservable.notify({ eventName: EVENT_AUDIOBOOK_RESUME, data: packId });
}

/** index of the chapter to resume, 0 when nothing saved or the chapter is gone */
export function findResumeIndex(chapters: { stages?: { uuid: string }[] }[], resume?: AudiobookResume) {
    const index = resume ? chapters.findIndex((chapter) => chapter.stages?.[0]?.uuid === resume.stageUuid) : -1;
    return Math.max(index, 0);
}
