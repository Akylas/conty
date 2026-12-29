<svelte:options accessors />

<script context="module" lang="ts">
    import { Screen } from '@nativescript/core';
    import { onDestroy, onMount } from 'svelte';
    import {
        PackStartEvent,
        PackStopEvent,
        PlaybackEvent,
        PlaybackEventData,
        PlayingInfo,
        PlayingState,
        StageEventData,
        StagesChangeEvent,
        StoryHandler,
        StoryStartEvent,
        StoryStopEvent,
        imagesMatrix,
        onlyInverseLuniiTypeImages
    } from '~/handlers/StoryHandler';
    import { formatDuration } from '~/helpers/formatter';
    import { Pack, Stage, Story } from '~/models/Pack';
    import { onSetup, onUnsetup } from '~/services/BgService.common';
    import { BAR_AUDIO_PLAYER_HEIGHT } from '~/utils/constants';
    import { showError } from '@shared/utils/showError';
    import { showFullscreenPlayer } from '~/utils/ui';
    import { colors, coverSharedTransitionTag, episodicCoverFill, windowInset } from '~/variables';
    import { throttle } from '@nativescript/core/utils';
    import { isEInk } from '~/helpers/theme';
    import PlayerSurface from '~/components/player/PlayerSurface.svelte';
</script>

<script lang="ts">
    $: ({ colorOnSurface, colorOnSurfaceVariant, colorPrimary, colorSurfaceContainerHighest } = $colors);
    // inside the glass surface on iOS buttons stay flat (no glass stacked on glass)
    const iconVariant = __IOS__ ? 'plain' : 'text';
    const playVariant = __IOS__ ? 'filled' : 'text';
    let state: PlayingState = 'stopped';
    let currentStages: Stage[] = [];
    let selectedStageIndex = 0;
    let currentStage: Stage;
    let currentTime = 0;
    let currentImage: any;
    export let translateY = BAR_AUDIO_PLAYER_HEIGHT + 16;
    export const verticalAlignment = 'bottom';
    export const height = 'auto';
    export const rows = BAR_AUDIO_PLAYER_HEIGHT + '';
    let showReplay = false;
    let progress = 0;
    let playingInfo: PlayingInfo = null;
    let pack: Pack = null;
    let story: Story = null;

    function getPack() {
        return pack || story?.pack;
    }

    let colorMatrix = imagesMatrix;

    // let visible = false;
    let storyHandler: StoryHandler;
    let playerStateInterval;
    // let controlSettings: ControlSettings;
    $: currentStage = currentStages?.[selectedStageIndex];
    // $: controlSettings = currentStage?.controlSettings;
    // $: storyHandler?.getStageImage(pack, currentStage).then((r) => (currentImage = r));
    // $: DEV_LOG && console.log('controlSettings', JSON.stringify(controlSettings));
    // $: DEV_LOG && console.log('currentStage', JSON.stringify(currentStage));
    // $: DEV_LOG && console.info('image', !!pack, currentImage);

    // function show() {
    //     if (visible) {
    //         return;
    //     }
    //     visible = true;
    //     gridLayout.nativeView.animate({
    //         translate: {
    //             x: 0,
    //             y: 0
    //         },
    //         duration: 200
    //     });
    // }
    // function hide() {
    //     if (!visible) {
    //         return;
    //     }
    //     visible = false;
    //     gridLayout.nativeView.animate({
    //         translate: {
    //             x: -screenWidth,
    //             y: 0
    //         },
    //         duration: 200
    //     });
    // }

    function currentPack() {
        return pack || story?.pack;
    }

    function getTimeFromProgress(progress: number) {
        return playingInfo ? (playingInfo.duration || 1) * progress : 0;
    }
    onMount(() => {});
    onDestroy(() => {
        storyHandler?.off(PlaybackEvent, onPlayerState);
        storyHandler?.off(PackStartEvent, onPackStop);
        storyHandler?.off(PackStartEvent, onPackStart);
        storyHandler?.off(StoryStartEvent, onStoryStart);
        storyHandler?.off(StoryStopEvent, onStoryStop);
        storyHandler?.off(StagesChangeEvent, onStageChanged);
        state = 'stopped';
    });

    onSetup(async (handler) => {
        storyHandler = handler;
        handler.on(PlaybackEvent, onPlayerState);
        handler.on(StagesChangeEvent, onStageChanged);
        handler.on(PackStartEvent, onPackStart);
        handler.on(PackStopEvent, onPackStop);
        handler.on(StoryStartEvent, onStoryStart);
        handler.on(StoryStopEvent, onStoryStop);

        pack = handler.playingPack;
        story = handler.playingStory;
        // DEV_LOG && console.log('onSetup', selectedStageIndex);
        if (pack) {
            onPackStart({ pack });
            onPlayerState({ eventName: PlaybackEvent, state: handler.playerState, playingInfo: handler.currentPlayingInfo });
            onStageChanged({
                eventName: StagesChangeEvent,
                stages: handler.currentStages,
                selectedStageIndex: handler.selectedStageIndex,
                currentStage: handler.currentStageSelected(),
                playingInfo: handler.currentPlayingInfo
            });
        }
        if (story) {
            onStoryStart({ story });
            onPlayerState({ eventName: PlaybackEvent, state: handler.playerState, playingInfo: handler.currentPlayingInfo });
            onStageChanged({
                eventName: StagesChangeEvent,
                stages: handler.currentStages,
                selectedStageIndex: handler.selectedStageIndex,
                currentStage: handler.currentStageSelected(),
                playingInfo: handler.currentPlayingInfo
            });
        }
    });

    onUnsetup((handler) => {
        DEV_LOG && console.log('onUnsetup');
        storyHandler = null;
        handler?.off(PlaybackEvent, onPlayerState);
        handler?.off(StagesChangeEvent, onStageChanged);
        handler?.off(PackStartEvent, onPackStart);
        handler?.off(PackStopEvent, onPackStop);
        handler?.off(PackStartEvent, onPackStart);
        handler?.off(PackStopEvent, onPackStop);
        handler?.off(StoryStartEvent, onStoryStart);
        handler?.off(StoryStopEvent, onStoryStop);
    });

    function onPlayerProgressInterval() {
        if (story) {
            currentTime = (storyHandler?.playerCurrentTime || 0) + (playingInfo?.durations?.slice(0, storyHandler?.currentStoryAudioIndex).reduce((acc, duration) => acc + duration, 0) || 0);
        } else {
            currentTime = storyHandler?.playerCurrentTime || 0;
        }
        progress = playingInfo ? (currentTime / (playingInfo.duration || 1)) * 100 : 0;
    }
    function startPlayerInterval() {
        if (!playerStateInterval) {
            playerStateInterval = setInterval(onPlayerProgressInterval.bind(this), 1000);
        }
        onPlayerProgressInterval();
    }
    function stopPlayerInterval() {
        if (playerStateInterval) {
            clearInterval(playerStateInterval);
            playerStateInterval = null;
        }
    }

    function onPackStart(event) {
        DEV_LOG && console.log('BarPlayer', 'onPackStart');
        story = null;
        pack = event.pack;
    }
    function onPackStop(event) {
        DEV_LOG && console.log('BarPlayer', 'onPackStop');
        currentImage = null;
        pack = null;
        // controlSettings = null;
        playingInfo = null;
        currentStage = null;
        currentStages = [];
        selectedStageIndex = 0;
        showReplay = false;
    }

    function onStoryStart(event) {
        DEV_LOG && console.log('BarPlayer', 'onStoryStart');
        pack = null;
        story = event.story;
        currentImage = story.thumbnail;
        colorMatrix = null;
        // story.pack.getThumbnail().then((r) => (currentImage = r));
    }
    function onStoryStop(event) {
        DEV_LOG && console.log('BarPlayer', 'onStoryStop');
        playingInfo = null;
        story = null;
        playingInfo = null;
        currentStage = null;
        currentStages = [];
        selectedStageIndex = 0;
        showReplay = false;
    }
    function onPlayerState(event: PlaybackEventData) {
        playingInfo = event.playingInfo;
        if (event.state !== state) {
            state = event.state;
            if (state === 'playing') {
                startPlayerInterval();
            } else {
                stopPlayerInterval();
            }
            if (state === 'stopped') {
                progress = 0;
                currentTime = 0;
                showReplay = true;
            } else if (state === 'paused') {
                onPlayerProgressInterval();
            }
        }
    }
    function onStageChanged(event: StageEventData) {
        try {
            currentStages = event.stages;
            selectedStageIndex = event.selectedStageIndex;
            showReplay = false;
            currentImage = event.playingInfo.cover;
            colorMatrix = event.playingInfo.inverseImageColors ? imagesMatrix : null;
            // storyHandler?.getCurrentStageImage().then((r) => (currentImage = r));
        } catch (error) {
            showError(error);
        }
    }

    function stopPlayback() {
        storyHandler?.handleAction('stop');
    }

    function togglePlayState() {
        storyHandler?.handleAction('play');
    }
    async function onOkButton() {
        storyHandler?.handleAction('ok');
    }
    async function onHomeButton() {
        storyHandler?.handleAction('home');
    }

    function selectPreviousAction() {
        storyHandler?.handleAction('previous');
    }
    function selectNextAction() {
        storyHandler?.handleAction('next');
    }
</script>

<!-- margins live on the surface, not on this holder, so that the elevation shadow is not clipped -->
<gridlayout {height} {translateY} {verticalAlignment} {...$$restProps} on:tap={() => {}}>
    <PlayerSurface
        borderRadius={isEInk ? 12 : 28}
        columns="72,*,auto"
        height={BAR_AUDIO_PLAYER_HEIGHT}
        margin={`8 12 ${$windowInset.bottom + 8} 12`}
        rows="*,auto"
        on:tap={throttle(() => showFullscreenPlayer(), 500)}>
        <gridlayout borderRadius={isEInk ? 8 : 18} height={52} horizontalAlignment="center" margin="6 0 0 6" verticalAlignment="center" width={52}>
            <image
                backgroundColor={isEInk ? null : (pack || story?.pack)?.extra?.colors?.[0]}
                {colorMatrix}
                sharedTransitionTag={$coverSharedTransitionTag}
                src={currentImage}
                stretch={$episodicCoverFill && (pack || story?.pack)?.isEpisodic ? 'aspectFill' : 'aspectFit'} />
        </gridlayout>
        <stacklayout col={1} margin="6 4 0 6" verticalAlignment="center">
            <label color={isEInk ? 'black' : colorOnSurface} fontSize={16} fontWeight="600" lineBreak="end" maxLines={1} sharedTransitionTag="title" text={playingInfo?.name || ''} />
            <label
                color={isEInk ? 'black' : colorOnSurfaceVariant}
                fontSize={13}
                lineBreak="end"
                maxLines={1}
                text={playingInfo
                    ? [formatDuration(currentTime, 'mm:ss') + ' / ' + formatDuration(playingInfo.duration, 'mm:ss'), playingInfo.description].filter((part) => !!part).join(' · ')
                    : ''} />
        </stacklayout>
        <stacklayout col={2} margin="6 8 0 0" orientation="horizontal" verticalAlignment="center">
            <mdbutton class="playerIconButton" text="mdi-home" variant={iconVariant} visibility={pack?.canHome(currentStage) ? 'visible' : 'collapsed'} on:tap={onHomeButton} />
            <mdbutton class="playerIconButton" text="mdi-arrow-left-bold" variant={iconVariant} visibility={pack && currentStages.length > 1 ? 'visible' : 'collapsed'} on:tap={selectPreviousAction} />
            <mdbutton class="playerIconButton" text="mdi-arrow-right-bold" variant={iconVariant} visibility={pack && currentStages.length > 1 ? 'visible' : 'collapsed'} on:tap={selectNextAction} />
            <mdbutton
                class="playerPlayButton"
                class:playing={state === 'playing'}
                elevation={0}
                margin="0 4 0 4"
                text={state === 'playing' ? 'mdi-pause' : state !== 'paused' && showReplay ? 'mdi-replay' : 'mdi-play'}
                variant={playVariant}
                visibility={story || currentStages?.length ? 'visible' : 'hidden'}
                on:tap={togglePlayState} />
            <mdbutton class="playerIconButton" text="mdi-check" variant={iconVariant} visibility={pack?.canOk(currentStage) ? 'visible' : 'collapsed'} on:tap={onOkButton} />
            <mdbutton class="playerIconButton" text="mdi-skip-next" variant={iconVariant} visibility={story && playingInfo?.canNext ? 'visible' : 'collapsed'} on:tap={selectNextAction} />
            <mdbutton class="playerIconButton" text="mdi-close" variant={iconVariant} on:tap={stopPlayback} />
        </stacklayout>

        <progress
            backgroundColor={isEInk ? 'lightgray' : colorSurfaceContainerHighest}
            borderRadius={2}
            colSpan={3}
            color={isEInk ? 'black' : colorPrimary}
            height={4}
            margin="8 24 10 24"
            maxValue=" 100"
            padding={0}
            row={1}
            value={progress}
            verticalAlignment="bottom" />
    </PlayerSurface>
</gridlayout>
