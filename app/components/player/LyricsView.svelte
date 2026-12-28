<script context="module" lang="ts">
    import { lc } from '@nativescript-community/l';
    import { Label, ScrollView, StackLayout, TouchGestureEventData, Utils } from '@nativescript/core';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import { createEventDispatcher, onDestroy, tick } from 'svelte';
    import { EVENT_TRANSCRIPT_CHANGED, TranscriptChangedEventData, TranscriptionStatus, getAudioName, transcriptionService } from '~/services/transcription';
    import { isEInk } from '~/helpers/theme';
    import { colors } from '~/variables';

    // how much before the start of a line it becomes the focused one
    const FOCUS_ANTICIPATION_MS = 250;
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
    let scrollView: NativeViewElementNode<ScrollView>;
    let stack: NativeViewElementNode<StackLayout>;
    let labels: NativeViewElementNode<Label>[] = [];
    let status: TranscriptionStatus;
    let loadedKey: string;

    $: audio = audioPath && getAudioName(audioPath);
    $: load(packId, audio);
    $: segments = status?.segments || [];
    $: focusIndex = findFocusIndex(segments, time);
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
        labels = [];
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

    // no animation for the first scroll, the lyrics open already on the current line
    let firstScroll = true;
    async function scrollToFocus(index: number, following: boolean) {
        // the lines are created after the segments are set
        await tick();
        if (firstScroll) {
            // the lines just got created: their position is only known after the layout pass
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        const view = labels[index]?.nativeView;
        const scroller = scrollView?.nativeView;
        if (following && view && scroller && stack?.nativeView) {
            // keeps the focused line a third from the top
            const { y: lineTop } = view.getLocationRelativeTo(stack.nativeView);
            scroller.scrollToVerticalOffset(Math.max(0, lineTop - Utils.layout.toDeviceIndependentPixels(scroller.getMeasuredHeight()) / 3), !firstScroll);
            firstScroll = false;
        }
    }

    $: computing = status?.state === 'queued' || status?.state === 'running';
    $: downloadingModel = status?.modelProgress !== undefined;
    $: progressText = downloadingModel
        ? lc('transcription_downloading_model', status.modelName, Math.round(status.modelProgress * 100))
        : lc('lyrics_loading', Math.round((status?.progress || 0) * 100));

    function onScrollViewTouch(args: TouchGestureEventData) {
        // a tap on a line is a seek, only a drag moves the lyrics away
        if (args.action === 'move') {
            autoScroll = false;
        }
    }

    function onLineTap(segment: { startMs: number }) {
        autoScroll = true;
        dispatch('seek', segment.startMs);
    }

    function stop() {
        transcriptionService.stop();
    }

    function retry() {
        transcriptionService.request(packId, [audioPath], { first: true, retry: true });
    }

    function getLineColor(index: number) {
        if (isEInk) {
            return index === focusIndex ? 'black' : 'gray';
        }
        return index === focusIndex ? colorOnSurface : colorOnSurfaceVariant;
    }
</script>

<gridlayout rows="auto,*">
    <scrollview bind:this={scrollView} row={1} visibility={segments.length ? 'visible' : 'collapse'} on:touch={onScrollViewTouch}>
        <stacklayout bind:this={stack} padding="48 24 48 24">
            {#each segments as segment, index}
                <label
                    bind:this={labels[index]}
                    color={getLineColor(index)}
                    fontSize={index === focusIndex ? 24 : 20}
                    fontWeight={index === focusIndex ? 'bold' : 'normal'}
                    margin="0 0 14 0"
                    opacity={index === focusIndex || isEInk ? 1 : 0.55}
                    text={segment.text}
                    on:tap={() => onLineTap(segment)} />
            {/each}
        </stacklayout>
    </scrollview>
    {#if segments.length && !autoScroll && focusIndex >= 0}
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
            width={48}
            on:tap={() => (autoScroll = true)} />
    {/if}
    {#if segments.length && computing}
        <!-- the lines are still coming: the progress stays visible above them -->
        <gridlayout columns="*,auto" margin="0 16 0 24">
            <stacklayout>
                <progress
                    backgroundColor={isEInk ? 'lightgray' : colorSurfaceContainerHighest}
                    borderRadius={2}
                    color={isEInk ? 'black' : colorPrimary}
                    height={4}
                    maxValue={100}
                    padding={0}
                    value={downloadingModel ? status.modelProgress * 100 : status.progress * 100} />
                <label color={colorOnSurfaceVariant} fontSize={12} horizontalAlignment="center" margin="4 0 0 0" text={progressText} />
            </stacklayout>
            <mdbutton class="mdi" col={1} fontSize={20} height={36} padding={0} text="mdi-stop" variant="text" width={36} on:tap={stop} />
        </gridlayout>
    {/if}
    {#if !segments.length}
        <stacklayout horizontalAlignment="center" row={1} verticalAlignment="center">
            {#if !status || computing}
                <activityindicator busy={true} height={36} width={36} />
                <label color={colorOnSurfaceVariant} fontSize={15} horizontalAlignment="center" margin="8 0 0 0" text={progressText} />
                <mdbutton class="mdi" fontSize={24} height={44} horizontalAlignment="center" padding={0} text="mdi-stop" variant="text" width={44} on:tap={stop} />
            {:else}
                <label
                    color={colorOnSurfaceVariant}
                    fontSize={15}
                    horizontalAlignment="center"
                    text={status?.state === 'failed' ? `${lc('lyrics_failed')}\n${status.error || ''}` : lc('lyrics_empty')}
                    textAlignment="center" />
                {#if status?.state === 'failed'}
                    <mdbutton horizontalAlignment="center" margin="8 0 0 0" text={lc('retry')} variant="text" on:tap={retry} />
                {/if}
            {/if}
        </stacklayout>
    {/if}
</gridlayout>
