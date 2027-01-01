<script context="module" lang="ts">
    import { lc } from '@nativescript-community/l';
    import { CollectionView, SnapPosition } from '@nativescript-community/ui-collectionview';
    import { ObservableArray, TouchGestureEventData } from '@nativescript/core';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import { Template } from '@nativescript-community/svelte-native/components';
    import { createEventDispatcher, onDestroy, tick } from 'svelte';
    import { EVENT_TRANSCRIPT_CHANGED, TranscriptChangedEventData, TranscriptionStatus, getAudioName, transcriptionService } from '~/services/transcription';
    import { isEInk } from '~/helpers/theme';
    import { colors, fontScale } from '~/variables';

    // how much before the start of a line it becomes the focused one
    const FOCUS_ANTICIPATION_MS = 250;
    // lines a scroll can span and still be animated
    const MAX_ANIMATED_JUMP = 3;
    const FIRST_SCROLL_DELAY_MS = 300;

    interface Line {
        text: string;
        startMs: number;
        /** read by the cell, the list is refreshed when it changes */
        focused: boolean;
        /** already read: dimmed */
        past: boolean;
    }
</script>

<script lang="ts">
    /** pack and audio file being played */
    export let packId: string;
    export let audioPath: string;
    /** ms inside the audio file */
    export let time = 0;
    /** font size of the words, the Aa control of the player picks it */
    export let textSize = 26;

    let { colorOnPrimaryContainer, colorOnSurface, colorOnSurfaceVariant, colorPrimary, colorPrimaryContainer, colorSurfaceContainerHighest } = $colors;
    $: ({ colorOnPrimaryContainer, colorOnSurface, colorOnSurfaceVariant, colorPrimary, colorPrimaryContainer, colorSurfaceContainerHighest } = $colors);

    const dispatch = createEventDispatcher<{ seek: number }>();
    let collectionView: NativeViewElementNode<CollectionView>;
    let status: TranscriptionStatus;
    let loadedKey: string;

    $: audio = audioPath && getAudioName(audioPath);
    $: load(packId, audio);
    $: segments = status?.segments || [];
    // an observable array: the lines of a transcription still running are appended, the list is not reloaded (it would jump back to its first line)
    let lines = new ObservableArray<Line>();
    $: syncLines(segments);
    $: focusIndex = findFocusIndex(segments, time);
    // also when the lines change: new lines start unfocused
    $: updateFocus(focusIndex, segments);
    // dragging the lyrics pauses the following of the current line, until the user asks for it again
    let autoScroll = true;
    $: scrollToFocus(focusIndex, autoScroll);

    async function load(currentPackId: string, currentAudio: string) {
        const key = `${currentPackId}/${currentAudio}`;
        if (!currentPackId || !currentAudio || key === loadedKey) {
            return;
        }
        loadedKey = key;
        autoScroll = true;
        firstScroll = true;
        ready = false;
        status = undefined;
        const found = await transcriptionService.getStatus(currentPackId, currentAudio);
        if (key !== loadedKey) {
            return;
        }
        status = found;
        if (!found) {
            // setting enabled while playing
            transcriptionService.request(currentPackId, [audioPath], { first: true });
        }
    }

    function onTranscriptChanged(event: TranscriptChangedEventData) {
        if (event.packId === packId && event.audio === audio) {
            status = event.status;
        }
    }
    transcriptionService.on(EVENT_TRANSCRIPT_CHANGED, onTranscriptChanged);
    onDestroy(() => transcriptionService.off(EVENT_TRANSCRIPT_CHANGED, onTranscriptChanged));

    function findFocusIndex(lines: { startMs: number }[], currentTime: number) {
        let found = -1;
        for (let index = 0; index < lines.length && lines[index].startMs - FOCUS_ANTICIPATION_MS <= currentTime; index++) {
            found = index;
        }
        return found;
    }

    function syncLines(items: { text: string; startMs: number }[]) {
        const toLine = (segment): Line => ({ ...segment, focused: false, past: false });
        if (items.length === lines.length && lines.length > 0 && lines.getItem(lines.length - 1).startMs === items[items.length - 1].startMs) {
            return;
        }
        // the lines already there are the beginning of the new ones: only the end is added
        const sameBeginning =
            lines.length > 0 && items.length >= lines.length && lines.getItem(0).startMs === items[0].startMs && lines.getItem(lines.length - 1).startMs === items[lines.length - 1].startMs;
        if (lines.length === 0) {
            // the first lines: the list is collapsed and has no layout yet, inserting items in it breaks the native batch updates (and the app stops updating its views)
            lines = new ObservableArray(items.map(toLine));
        } else if (sameBeginning) {
            lines.push(...items.slice(lines.length).map(toLine));
        } else {
            lines.splice(0, lines.length, ...items.map(toLine));
        }
    }

    // the cells are only refreshed, the list items stay the same objects
    function updateFocus(index: number, _changed?: unknown) {
        lines.forEach((line, lineIndex) => {
            line.focused = lineIndex === index;
            line.past = lineIndex < index;
        });
        collectionView?.nativeView?.refreshVisibleItems();
    }

    // the text size is read when a cell is made: the cells are made again
    $: if (collectionView) {
        void textSize;
        collectionView.nativeView?.refresh();
    }

    // no animation for the first scroll, the lyrics open already on the current line
    let firstScroll = true;
    // the list stays invisible until it opened on the current line, it would show its first line and then jump
    let ready = false;
    $: if (showLines && focusIndex < 0) {
        ready = true;
    }
    let lastScrolledIndex = -1;
    async function scrollToFocus(index: number, following: boolean) {
        // the cells are created after the items are set
        await tick();
        if (firstScroll && index >= 0) {
            // the cells just got created: the list can only scroll to a position after its layout pass
            await new Promise((resolve) => setTimeout(resolve, FIRST_SCROLL_DELAY_MS));
        }
        const list = collectionView?.nativeView;
        if (following && index >= 0 && list) {
            // a long way (seek) is not worth a long smooth scroll
            list.scrollToIndex(index, !firstScroll && Math.abs(index - lastScrolledIndex) <= MAX_ANIMATED_JUMP, SnapPosition.CENTER);
            firstScroll = false;
            ready = true;
            lastScrolledIndex = index;
        }
    }

    $: computing = status?.state === 'queued' || status?.state === 'running';
    $: showLines = segments.length > 0;
    $: showProgress = showLines && computing;
    $: showSpinner = !showLines && (!status || computing);
    $: showResult = !showLines && !!status && !computing;
    $: failed = status?.state === 'failed';
    $: downloadingModel = status?.modelProgress !== undefined;
    $: progressText = downloadingModel
        ? lc('transcription_downloading_model', status.modelName, Math.round(status.modelProgress * 100))
        : lc('lyrics_loading', Math.round((status?.progress || 0) * 100));

    function onListTouch(args: TouchGestureEventData) {
        // a tap on a line is a seek, only a drag moves the lyrics away
        if (args.action === 'move') {
            autoScroll = false;
        }
    }

    function onLineTap(line: Line) {
        autoScroll = true;
        dispatch('seek', line.startMs);
    }

    function stop() {
        transcriptionService.stop();
    }

    function retry() {
        transcriptionService.request(packId, [audioPath], { first: true, retry: true });
    }

    // the sentence being read has a tonal highlight (an underline on e-ink), the ones read are dimmed, the ones to come keep the full contrast
    function getLineColor(focused: boolean) {
        if (isEInk) {
            return 'black';
        }
        return focused ? colorOnPrimaryContainer : colorOnSurface;
    }
</script>

<gridlayout rows="auto,*">
    <collectionview bind:this={collectionView} items={lines} opacity={ready ? 1 : 0} padding="8 16 24 16" row={0} rowSpan={2} visibility={showLines ? 'visible' : 'collapse'} on:touch={onListTouch}>
        <Template let:item>
            <label
                backgroundColor={item.focused && !isEInk ? colorPrimaryContainer : null}
                borderRadius={12}
                color={getLineColor(item.focused)}
                fontSize={textSize * $fontScale}
                fontWeight="700"
                lineHeight={textSize * 1.4 * $fontScale}
                margin="0 0 14 0"
                opacity={item.past && !isEInk ? 0.55 : 1}
                padding="2 8 2 8"
                text={item.text}
                textDecoration={item.focused && isEInk ? 'underline' : 'none'}
                on:tap={() => onLineTap(item)} />
        </Template>
    </collectionview>
    <mdbutton
        class="lucide"
        fontSize={24}
        height={48}
        horizontalAlignment="right"
        margin="0 8 8 0"
        padding={0}
        row={1}
        text="lucide-crosshair"
        variant="filled"
        verticalAlignment="bottom"
        visibility={showLines && !autoScroll && focusIndex >= 0 ? 'visible' : 'collapse'}
        width={48}
        on:tap={() => (autoScroll = true)} />
    <!-- the lines are still coming: the progress stays visible above them -->
    <gridlayout columns="*,auto" margin="0 16 0 24" visibility={showProgress ? 'visible' : 'collapse'}>
        <stacklayout>
            <progress
                backgroundColor={isEInk ? 'lightgray' : colorSurfaceContainerHighest}
                borderRadius={2}
                color={isEInk ? 'black' : colorPrimary}
                height={4}
                maxValue={100}
                padding={0}
                value={(downloadingModel ? status?.modelProgress : status?.progress) * 100 || 0} />
            <label color={colorOnSurfaceVariant} fontSize={12} horizontalAlignment="center" margin="4 0 0 0" text={progressText} />
        </stacklayout>
        <mdbutton class="lucide" col={1} fontSize={20} height={36} padding={0} text="lucide-square" variant="text" width={36} on:tap={stop} />
    </gridlayout>
    <stacklayout horizontalAlignment="center" row={1} verticalAlignment="center" visibility={showSpinner ? 'visible' : 'collapse'}>
        <activityindicator busy={showSpinner} height={36} width={36} />
        <label color={colorOnSurfaceVariant} fontSize={15} horizontalAlignment="center" margin="8 0 0 0" text={progressText} />
        <mdbutton class="lucide" fontSize={24} height={44} horizontalAlignment="center" padding={0} text="lucide-square" variant="text" width={44} on:tap={stop} />
    </stacklayout>
    <stacklayout horizontalAlignment="center" row={1} verticalAlignment="center" visibility={showResult ? 'visible' : 'collapse'}>
        <label color={colorOnSurfaceVariant} fontSize={15} horizontalAlignment="center" text={failed ? `${lc('lyrics_failed')}\n${status?.error || ''}` : lc('lyrics_empty')} textAlignment="center" />
        <mdbutton horizontalAlignment="center" margin="8 0 0 0" text={lc('retry')} variant="text" visibility={failed ? 'visible' : 'collapse'} on:tap={retry} />
    </stacklayout>
</gridlayout>
