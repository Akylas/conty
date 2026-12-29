<script context="module" lang="ts">
    import { lc } from '@nativescript-community/l';
    import { CollectionView, SnapPosition } from '@nativescript-community/ui-collectionview';
    import { TouchGestureEventData } from '@nativescript/core';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import { Template } from '@nativescript-community/svelte-native/components';
    import { createEventDispatcher, onDestroy, tick } from 'svelte';
    import { EVENT_TRANSCRIPT_CHANGED, TranscriptChangedEventData, TranscriptionStatus, getAudioName, transcriptionService } from '~/services/transcription';
    import { isEInk } from '~/helpers/theme';
    import { colors } from '~/variables';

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
    }
</script>

<script lang="ts">
    /** pack and audio file being played */
    export let packId: string;
    export let audioPath: string;
    /** ms inside the audio file */
    export let time = 0;

    let { colorOnSurface, colorOnSurfaceVariant, colorPrimary, colorSurfaceContainerHighest } = $colors;
    $: ({ colorOnSurface, colorOnSurfaceVariant, colorPrimary, colorSurfaceContainerHighest } = $colors);

    const dispatch = createEventDispatcher<{ seek: number }>();
    let collectionView: NativeViewElementNode<CollectionView>;
    let status: TranscriptionStatus;
    let loadedKey: string;

    $: audio = audioPath && getAudioName(audioPath);
    $: load(packId, audio);
    $: segments = status?.segments || [];
    // the same lines coming again (the transcription requested on every play) must not reset the list
    let lines: Line[] = [];
    $: syncLines(segments);
    $: focusIndex = findFocusIndex(segments, time);
    $: updateFocus(focusIndex, lines);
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
        const last = lines[lines.length - 1];
        const newLast = items[items.length - 1];
        if (items.length === lines.length && last?.startMs === newLast?.startMs) {
            return;
        }
        lines = items.map((segment): Line => ({ ...segment, focused: false }));
    }

    // the cells are only refreshed, the list items stay the same objects
    function updateFocus(index: number, items: Line[]) {
        items.forEach((line, lineIndex) => (line.focused = lineIndex === index));
        collectionView?.nativeView?.refreshVisibleItems();
    }

    // no animation for the first scroll, the lyrics open already on the current line
    let firstScroll = true;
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

    function getLineColor(focused: boolean) {
        if (isEInk) {
            return focused ? 'black' : 'gray';
        }
        return focused ? colorOnSurface : colorOnSurfaceVariant;
    }
</script>

<gridlayout rows="auto,*">
    <collectionview bind:this={collectionView} items={lines} padding="48 24 48 24" row={1} visibility={showLines ? 'visible' : 'collapse'} on:touch={onListTouch}>
        <Template let:item>
            <label
                color={getLineColor(item.focused)}
                fontSize={item.focused ? 24 : 20}
                fontWeight={item.focused ? 'bold' : 'normal'}
                margin="0 0 14 0"
                opacity={item.focused || isEInk ? 1 : 0.55}
                text={item.text}
                on:tap={() => onLineTap(item)} />
        </Template>
    </collectionview>
    <mdbutton
        class="mdi"
        fontSize={24}
        height={48}
        horizontalAlignment="right"
        margin="0 8 8 0"
        padding={0}
        row={1}
        text="mdi-target"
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
        <mdbutton class="mdi" col={1} fontSize={20} height={36} padding={0} text="mdi-stop" variant="text" width={36} on:tap={stop} />
    </gridlayout>
    <stacklayout horizontalAlignment="center" row={1} verticalAlignment="center" visibility={showSpinner ? 'visible' : 'collapse'}>
        <activityindicator busy={showSpinner} height={36} width={36} />
        <label color={colorOnSurfaceVariant} fontSize={15} horizontalAlignment="center" margin="8 0 0 0" text={progressText} />
        <mdbutton class="mdi" fontSize={24} height={44} horizontalAlignment="center" padding={0} text="mdi-stop" variant="text" width={44} on:tap={stop} />
    </stacklayout>
    <stacklayout horizontalAlignment="center" row={1} verticalAlignment="center" visibility={showResult ? 'visible' : 'collapse'}>
        <label color={colorOnSurfaceVariant} fontSize={15} horizontalAlignment="center" text={failed ? `${lc('lyrics_failed')}\n${status?.error || ''}` : lc('lyrics_empty')} textAlignment="center" />
        <mdbutton horizontalAlignment="center" margin="8 0 0 0" text={lc('retry')} variant="text" visibility={failed ? 'visible' : 'collapse'} on:tap={retry} />
    </stacklayout>
</gridlayout>
