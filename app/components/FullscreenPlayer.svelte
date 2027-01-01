<script context="module" lang="ts">
    import { lc } from '@nativescript-community/l';
    import { showBottomSheet } from '@nativescript-community/ui-bottomsheet/svelte';
    import { Pager } from '@nativescript-community/ui-pager';
    import { AccessibilityRole, ApplicationSettings, Color, EventData, GridLayout, Image, Page, Screen, SwipeDirection, TouchGestureEventData, Utils, View } from '@nativescript/core';
    import { debounce } from '@nativescript/core/utils';
    import { onDestroy, onMount } from 'svelte';
    import { Template } from '@nativescript-community/svelte-native/components';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import {
        PackStartEvent,
        PackStopEvent,
        PlaybackEvent,
        PlaybackEventData,
        PlayingInfo,
        PlayingState,
        Playlist,
        StageEventData,
        StagesChangeEvent,
        StoryHandler,
        StoryStartEvent,
        StoryStopEvent,
        imagesMatrix,
        onlyInverseLuniiTypeImages
    } from '~/handlers/StoryHandler';
    import { formatDuration } from '~/helpers/formatter';
    import { colorTheme, isCookie, isEInk, isGlass } from '~/helpers/theme';
    import { Pack, Stage, Story } from '~/models/Pack';
    import { getBGServiceInstance } from '~/services/BgService';
    import { onSetup, onUnsetup } from '~/services/BgService.common';
    import { showError } from '@shared/utils/showError';
    import { closeModal } from '@shared/utils/svelte/ui';
    import { openLink, playStory } from '~/utils/ui';
    import { colors, coverSharedTransitionTag, fontScale, isLandscape, screenWidthDips, windowInset } from '~/variables';
    import { animateValue } from '~/utils/animate';
    import { COVER_THUMB_SIZE, DOCK_HEIGHT, dockProgress, getCoverSize, lerp, textSizeButtonVisible } from '~/utils/playerLayout';
    import CookieButton from '~/components/player/CookieButton.svelte';
    import FooterChip from '~/components/player/FooterChip.svelte';
    import RoundButton from '~/components/common/RoundButton.svelte';
    import PlayerBackdrop from '~/components/player/PlayerBackdrop.svelte';
    import SegmentedSwitch from '~/components/common/SegmentedSwitch.svelte';
    import { CanvasView, LayoutAlignment, Paint, StaticLayout } from '@nativescript-community/ui-canvas';
    import { CARD_RATIO } from '~/utils/constants';
    import { alert } from '@nativescript-community/ui-dialogs';
    import { createView } from '@shared/utils/ui';
    import { Label } from '@nativescript-community/ui-label';
    import PlayerSurface from '~/components/player/PlayerSurface.svelte';
    import LyricsView from '~/components/player/LyricsView.svelte';
    import { DEFAULT_TRANSCRIPTION, SETTINGS_TRANSCRIPTION } from '~/utils/constants';

    const PAGER_PAGE_PADDING = 16;
    const PAGE_ANIMATION_DURATION = 360;
    const SETTINGS_LYRICS_TEXT_SIZE = 'lyrics_text_size';
    // the three steps of the Aa control
    const LYRICS_TEXT_SIZES = [22, 26, 30];
    // the title is 30 on the cover page and 19 next to the thumbnail, the chapter line 16 and 13, the transport 76/104 and 44/56
    const TITLE_SMALL_SCALE = 19 / 30;
    const CHAPTER_SMALL_SCALE = 13 / 16;
    const TRANSPORT_SMALL_SCALE = 0.55;

    const textPaint = new Paint();
    interface Item {
        stage: Stage;
        image: string;
    }
</script>

<script lang="ts">
    // technique for only specific properties to get updated on store change
    let {
        colorOnPrimaryContainer,
        colorOnSecondaryContainer,
        colorOnSurface,
        colorOnSurfaceVariant,
        colorOnTertiaryContainer,
        colorOutline,
        colorOutlineVariant,
        colorPrimary,
        colorPrimaryContainer,
        colorSecondaryContainer,
        colorSurface,
        colorSurfaceContainer,
        colorSurfaceContainerHigh,
        colorTertiaryContainer
    } = $colors;
    $: ({
        colorOnPrimaryContainer,
        colorOnSecondaryContainer,
        colorOnSurface,
        colorOnSurfaceVariant,
        colorOnTertiaryContainer,
        colorOutline,
        colorOutlineVariant,
        colorPrimary,
        colorPrimaryContainer,
        colorSecondaryContainer,
        colorSurface,
        colorSurfaceContainer,
        colorSurfaceContainerHigh,
        colorTertiaryContainer
    } = $colors);
    $: footerColor = isEInk ? 'black' : isGlass ? colorOnSurface : colorOnPrimaryContainer;
    // a wash from the cover color that fades into the plain surface, it is gone on the words page
    $: washColor = (pack || story?.pack)?.extra?.colors?.[0];
    $: washImage = washColor ? `linear-gradient(to bottom, ${new Color(washColor).setAlpha(Math.round(110 * (1 - ew))).toString()}, ${new Color(colorSurface).setAlpha(0).toString()} 60%)` : null;
    let page: NativeViewElementNode<Page>;
    let pager: NativeViewElementNode<Pager>;
    let storyCoverImage: NativeViewElementNode<Image>;
    let storyCanvas: NativeViewElementNode<CanvasView>;
    let colorMatrix = imagesMatrix;

    const statusBarStyle = new Color(colorOnSurface).isDark() ? 'light' : 'dark';
    $: textPaint.textSize = 16 * $fontScale;
    let state: PlayingState = 'stopped';
    let items: Item[] = [];
    let selectedStageIndex = 0;
    let currentTime = 0;
    // position shown while the finger is on the progress, the seek happens on release
    let dragProgress: number = null;
    function onSeekTouch(event: TouchGestureEventData) {
        if (__ANDROID__ && event.action !== 'up') {
            // keeps the seek gesture away from parent scrolling and back gestures
            event.view.parent?.nativeViewProtected?.requestDisallowInterceptTouchEvent(true);
        }
        const value = Math.max(0, Math.min(100, (event.getX() / Utils.layout.toDeviceIndependentPixels(event.view.getMeasuredWidth())) * 100));
        switch (event.action) {
            case 'down':
            case 'move':
                dragProgress = value;
                break;
            case 'up':
                dragProgress = null;
                onSliderChange({ value });
                break;
            case 'cancel':
                dragProgress = null;
                break;
        }
    }

    // lyrics follow the position inside the audio file being played
    let audioTime = 0;
    let audioPath: string;
    // the words page is the Read page of the player, `e` goes from 0 (cover) to 1 (words)
    let showLyrics = false;
    let e = 0;
    let stopPageAnimation: () => void;
    let lyricsTextSizeIndex = Math.min(LYRICS_TEXT_SIZES.length - 1, Math.max(0, ApplicationSettings.getNumber(SETTINGS_LYRICS_TEXT_SIZE, 1)));
    // up next: the story playing is the first of the queue
    let queueCount = 0;
    function setPage(read: boolean, animated = !isEInk) {
        showLyrics = read;
        const target = read ? 1 : 0;
        stopPageAnimation?.();
        if (!animated || e === target) {
            e = target;
            return;
        }
        stopPageAnimation = animateValue(e, target, PAGE_ANIMATION_DURATION, (value) => (e = value));
    }
    let currentStage: Stage;
    let currentImage: any;
    let showReplay = false;
    let progress = 0;
    let playingInfo: PlayingInfo = null;
    let pack: Pack = null;
    let story: Story = null;
    let playerStateInterval;
    let hideOtherPageItems = false;
    // let controlSettings: ControlSettings;
    $: currentStage = items[selectedStageIndex]?.stage;
    $: hideOtherPageItems = !pack?.isMenuStage(currentStage) && items.length > 1;

    let pagerPeaking = 30;
    // $: pagerPeaking = $isLandscape ? 180 : 30;
    // $: DEV_LOG && console.log('isLandscape', $isLandscape);
    // $: storyHandler?.getStageImage(pack, currentStage).then((r) => (currentImage = r));
    // $: DEV_LOG && console.warn('currentImage', currentImage);
    // $: DEV_LOG && console.error('hideOtherPageItems', hideOtherPageItems);

    function getTimeFromProgress(progress: number) {
        return playingInfo ? (playingInfo.duration || 1) * progress : 0;
    }
    let storyHandler: StoryHandler;

    onMount(() => {});
    onDestroy(() => {
        stopPageAnimation?.();
        playlist?.off('change', onPlaylistChange);
        stopPlayerInterval();
        storyHandler?.off(PlaybackEvent, onPlayerState);
        storyHandler?.off(PackStartEvent, onPackStart);
        storyHandler?.off(StagesChangeEvent, onStageChanged);
        storyHandler?.off(PackStopEvent, onPackStop);
        storyHandler?.off(StoryStartEvent, onStoryStart);
        storyHandler?.off(StoryStopEvent, onStoryStop);
        state = 'stopped';
    });
    // layout numbers of the design boards, all the bottom ones follow the bottom inset
    const coverSize = getCoverSize(screenWidthDips, Screen.mainScreen.heightDIPs);
    $: coverTop = $windowInset.top + 64;
    $: titleTop = coverTop + coverSize + 18;
    $: titleHeight = Math.ceil(30 * $fontScale * 1.25);
    $: chapterTop = titleTop + titleHeight + 6;
    // on the words page the title sits at the top of the header block and the chapter line under it
    $: titleShift = coverTop + 8 - titleTop;
    $: chapterShift = coverTop + 32 - chapterTop;
    $: base = Math.max($windowInset.bottom, 20);
    $: dockBottom = Math.max(base - 10, 8);
    $: dockTop = dockBottom + DOCK_HEIGHT;
    $: pillWidth = (screenWidthDips - $windowInset.left - $windowInset.right - 44) / 2;
    $: ew = dockProgress(e);
    // the title and the chapter are scaled down and moved to the header: their width follows, to use all the room left
    $: headlineWidth = (screenWidthDips - $windowInset.left - $windowInset.right - 24 - 24 - lerp(0, 70, e)) / lerp(1, TITLE_SMALL_SCALE, e);
    $: chapterWidth = (screenWidthDips - $windowInset.left - $windowInset.right - 24 - 24 - lerp(0, 70, e)) / lerp(1, CHAPTER_SMALL_SCALE, e);
    const pageOptions = [
        { id: 'cover', label: lc('cover'), icon: 'lucide-image' },
        { id: 'read', label: lc('read'), icon: 'lucide-book-open' }
    ];
    $: titleText = story ? (story.pack?.isEpisodic ? story.pack.title : story.name) : pack ? getStageName(currentStage) : ' ';
    $: chapterLine = story?.pack?.isEpisodic ? (story.episode ? `${lc('chapter')} ${story.episode} · ${story.name}` : story.name) : null;

    let playlist: Playlist;
    function onPlaylistChange() {
        queueCount = Math.max((playlist?.length ?? 0) - 1, 0);
    }
    onSetup(async (handler) => {
        storyHandler = handler;
        playlist = getBGServiceInstance().storyHandler.playlist;
        playlist.on('change', onPlaylistChange);
        onPlaylistChange();
        handler.on(PlaybackEvent, onPlayerState);
        handler.on(StagesChangeEvent, onStageChanged);
        handler.on(PackStartEvent, onPackStart);
        handler.on(PackStopEvent, onPackStop);
        handler.on(StoryStartEvent, onStoryStart);
        handler.on(StoryStopEvent, onStoryStop);

        pack = handler.playingPack;
        story = handler.playingStory;
        // DEV_LOG && console.log('onSetup', handler.selectedStageIndex, JSON.stringify(handler.currentStages), JSON.stringify(handler.currentPlayingInfo), !!pack, !!story);
        if (pack) {
            onPackStart({ pack });
            onStageChanged({
                eventName: StagesChangeEvent,
                stages: handler.currentStages,
                selectedStageIndex: handler.selectedStageIndex,
                currentStage: handler.currentStageSelected(),
                currentStatesChanged: true,
                playingInfo: handler.currentPlayingInfo
            });
            onPlayerState({ eventName: PlaybackEvent, state: handler.playerState, playingInfo: handler.currentPlayingInfo });
        } else if (story) {
            onStoryStart({ story });
            onPlayerState({ eventName: PlaybackEvent, state: handler.playerState, playingInfo: handler.currentPlayingInfo });
        } else if (!closed) {
            close();
        }
    });

    onUnsetup((handler) => {
        DEV_LOG && console.log('onUnsetup', !!handler);
        storyHandler = null;
        playlist?.off('change', onPlaylistChange);
        handler?.off(PlaybackEvent, onPlayerState);
        handler?.off(StagesChangeEvent, onStageChanged);
        handler?.off(PackStartEvent, onPackStart);
        handler?.off(PackStopEvent, onPackStop);
        handler?.off(StoryStartEvent, onStoryStart);
        handler?.off(StoryStopEvent, onStoryStop);
    });

    function onPlayerProgressInterval() {
        if (story) {
            currentTime = (storyHandler?.playerCurrentTime || 0) + (playingInfo?.durations?.slice(0, storyHandler?.currentStoryAudioIndex).reduce((acc, d) => acc + d, 0) || 0);
        } else {
            currentTime = storyHandler?.playerCurrentTime || 0;
        }
        progress = playingInfo ? (currentTime / (playingInfo.duration || 1)) * 100 : 0;
        audioTime = storyHandler?.playerCurrentTime || 0;
        audioPath = story ? storyHandler?.currentAudioFile : undefined;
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

    function packDescription(pack: Pack, story: Story) {
        DEV_LOG && console.log('packDescription', !!pack, !!story);
        const thePack = pack || story?.pack;
        return thePack?.description || thePack?.subtitle || ' ';
    }
    function onPackStart(event) {
        // state = 'play';
        pack = event.pack;
        progress = 0;
        currentTime = 0;
        showReplay = false;
        DEV_LOG && console.log('Fullscreen', 'onPackStart', JSON.stringify(playingInfo));
    }
    function onStoryStart(event) {
        // state = 'play';
        story = event.story;
        storyCanvas?.nativeView?.redraw();
        progress = 0;
        currentTime = 0;
        showReplay = false;
        // story.pack.getThumbnail().then((r) => (currentImage = r));
        currentImage = story.thumbnail;
        colorMatrix = null;
        if (!pack && story.pack) {
            pack = story.pack;
        }
        DEV_LOG && console.log('Fullscreen', 'onStoryStart', !!story, currentImage, JSON.stringify(playingInfo));
    }

    let closed = false;
    function close() {
        if (closed) {
            return;
        }
        try {
            closed = true;
            closeModal();
        } catch (error) {
            showError(error);
        }
    }
    function onPackStop(event) {
        pack = null;
        currentImage = null;
        currentStage = null;
        items = [];
        selectedStageIndex = 0;
        showReplay = false;
        stopPlayerInterval();
        DEV_LOG && console.log('Fullscreen', 'onPackStop', !!event.closeFullscreenPlayer);
        if (!!event.closeFullscreenPlayer) {
            close();
        }
    }
    function onStoryStop(event) {
        DEV_LOG && console.log('Fullscreen', 'onStoryStop', event.closeFullscreenPlayer);
        currentImage = null;
        story = null;
        setPage(false, false);
        stopPlayerInterval();
        if (!!event.closeFullscreenPlayer) {
            close();
        }
    }
    function onPlayerState(event: PlaybackEventData) {
        playingInfo = event.playingInfo;
        // DEV_LOG && console.log('onPlayerState', JSON.stringify(playingInfo));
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
    async function getItem(stage: Stage) {
        return {
            stage,
            image: getImage(stage)
        };
    }
    function onStageChanged(event: StageEventData) {
        try {
            DEV_LOG && console.log('FullScreen', 'onStageChanged', selectedStageIndex, event.selectedStageIndex, event.currentStatesChanged, event.stages.length);
            if (event.currentStatesChanged) {
                // if (event.stages.length === 1) {
                //     currentImage = getImage(event.stages[0]);
                //     items = [];
                // } else {
                items = event.stages.map((stage) => {
                    const image = getImage(stage);
                    const inverseColors =
                        !onlyInverseLuniiTypeImages ||
                        (image !== pack.getThumbnail() &&
                            (pack.stageIsStory(stage) ? !pack.isEpisodic || stage['episode'] === undefined : !pack.isEpisodic || pack.nextStageFrom(stage)[0]?.['episode'] === undefined));
                    return {
                        stage,
                        imageMatrix: inverseColors ? imagesMatrix : null,
                        image
                    } as Item;
                });
                currentImage = null;
                // }
                // items = await Promise.all(
                //     event.stages.map(async (stage) => ({
                //         stage,
                //         image: await getImage(stage)
                //     }))
                // );
            } else {
                currentImage = event.playingInfo.cover;
                DEV_LOG && console.warn('currentImage', currentImage, event.playingInfo.inverseImageColors);
                colorMatrix = event.playingInfo.inverseImageColors ? imagesMatrix : null;
            }
            // we dont want stage change to be animated if event.currentStatesChanged
            if (selectedStageIndex !== event.selectedStageIndex) {
                if (pager?.nativeElement) {
                    pager.nativeElement.scrollToIndexAnimated(event.selectedStageIndex, !isEInk && !event.currentStatesChanged, !event.currentStatesChanged);
                } else {
                    selectedStageIndex = event.selectedStageIndex;
                }
            }
            playingInfo = event.playingInfo;
            // if (pager?.nativeElement) {
            //     pager.nativeElement.selectedIndex = event.selectedStageIndex;
            //     pager.nativeElement.scrollToIndexAnimated(event.selectedStageIndex, false);

            // }
            // DEV_LOG &&
            //     console.log(
            //         'FullScreen',
            //         'onStageChanged1',
            //         items[selectedStageIndex].image,
            //         items.map((i) => i.image)
            //     );

            // changing pager selectedIndex is animated by default
            showReplay = false;
            // storyHandler?.getCurrentStageImage().then((r) => (currentImage = r));
        } catch (error) {
            showError(error);
        }
    }

    const onSliderChange = debounce((e) => {
        const value = e.value;
        const actualProgress = Math.round(getTimeFromProgress(value / 100));
        if (Math.floor(value) === Math.floor(progress)) {
            return;
        }
        storyHandler?.setPlayerTimestamp(actualProgress);

        onPlayerProgressInterval();
    }, 50);

    function togglePlayState() {
        storyHandler?.handleAction('play');
    }
    async function onOkButton() {
        storyHandler?.handleAction('ok');
    }
    async function onOkButtonIfOption() {
        if (!pack?.canOk(currentStage) || items.length <= 1) {
            return;
        }
        storyHandler?.handleAction('ok');
    }
    function showPage(read: boolean) {
        if (!story || read === showLyrics) {
            return;
        }
        if (read && !ApplicationSettings.getBoolean(SETTINGS_TRANSCRIPTION, DEFAULT_TRANSCRIPTION)) {
            // the snack message lives under the modal
            alert({ message: lc('lyrics_disabled'), okButtonText: lc('ok') });
            return;
        }
        setPage(read);
        // paused, nothing refreshes the position: the lyrics start on the current line
        onPlayerProgressInterval();
    }
    function onCoverSwipe(event: { direction: SwipeDirection }) {
        if (event.direction === SwipeDirection.left || event.direction === SwipeDirection.right) {
            showPage(!showLyrics);
        }
    }
    function cycleLyricsTextSize() {
        lyricsTextSizeIndex = (lyricsTextSizeIndex + 1) % LYRICS_TEXT_SIZES.length;
        ApplicationSettings.setNumber(SETTINGS_LYRICS_TEXT_SIZE, lyricsTextSizeIndex);
    }
    function onLyricsSeek(event: CustomEvent<number>) {
        storyHandler?.setPlayerTimestamp(event.detail);
        onPlayerProgressInterval();
    }
    async function onHomeButton() {
        storyHandler?.handleAction(story ? 'previous' : 'home');
    }
    async function onPagerChanged(e) {
        DEV_LOG && console.log('onPagerChanged', !!pack, selectedStageIndex, e.value);
        if (pack && selectedStageIndex !== e.value) {
            selectedStageIndex = e.value;
            $coverSharedTransitionTag = `cover_${selectedStageIndex}`;
            storyHandler?.setSelectedStage(selectedStageIndex);
        }
    }
    function getImage(stage: Stage) {
        return storyHandler?.getStageImage(pack, stage);
    }

    function getStageName(stage: Stage) {
        return storyHandler?.getStageName(pack, stage) || ' ';
    }

    function onNavigatedFrom(args): void {
        stopPlayerInterval();
    }
    async function onLinkTap(e) {
        try {
            openLink(e.link);
        } catch (error) {
            showError(error);
        }
    }
    async function onDescriptionTap(e) {
        try {
            await alert({
                okButtonText: lc('ok'),
                view: createView(Label, {
                    padding: '10 20 0 20',
                    textWrap: true,
                    html: e.object.html
                }),
                iosForceClosePresentedViewController: true //ensure error popup is always showing
            });
        } catch (error) {
            showError(error);
        }
    }
    async function showChaptersQueue(tab: 'chapters' | 'queue') {
        try {
            const component = (await import('~/components/ChaptersQueueSheet.svelte')).default;
            const data = await showBottomSheet({
                view: component as any,
                props: {
                    pack: pack || story?.pack,
                    tab,
                    trackingScrollView: 'collectionView'
                }
            });
            if (data?.story) {
                const index = data.stories.findIndex((s) => s.id === data.story.id);
                storyHandler.playlist.splice(0, storyHandler.playlist.length, ...data.stories.slice(index).map((s) => ({ story: s })));
                playStory(data.story as Story, false, false);
            }
        } catch (error) {
            showError(error);
        }
    }

    function onSharedElement(event: EventData & { views?: View[] }) {
        try {
            event.views.push(page.nativeView?.getViewById('actionBarTitle'));
            let view: View;
            if (story) {
                view = storyCoverImage?.nativeView;
            } else {
            }
            view = pager?.nativeView?.getViewForItemAtIndex(selectedStageIndex)?.getViewById('cover');
            if (view) {
                event.views.push(view);
            }
        } catch (error) {
            console.error(error, error.stack);
        }
    }

    function onStoryDraw(event: { canvas: Canvas; object: CanvasView }) {
        if (story?.episode && story?.pack.extra?.episodeCount) {
            textPaint.color = colorOnTertiaryContainer;
            textPaint.fontWeight = 'bold';
            const canvas = event.canvas;
            const h = canvas.getHeight();
            const w = canvas.getWidth();
            const staticLayout = new StaticLayout(` ${story.episode}/${story?.pack.extra?.episodeCount} `, textPaint, w, LayoutAlignment.ALIGN_NORMAL, 1, 0, false);
            const width = staticLayout.getLineWidth(0);
            const height = staticLayout.getHeight();
            canvas.translate(24, h - height - 10);
            textPaint.setColor(colorTertiaryContainer);
            canvas.drawRoundRect(-4, -1, width + 4, height + 1, height / 2, height / 2, textPaint);
            textPaint.color = colorOnTertiaryContainer;
            staticLayout.draw(canvas);
        }
    }
    function onPagerHolderLayoutChanged({ object }: EventData<View>) {
        if ($isLandscape && object) {
            pagerPeaking = (object.getMeasuredWidth() - object.getMeasuredHeight() / CARD_RATIO) / 2;
        } else {
            pagerPeaking = 30;
        }
    }
</script>

<page
    bind:this={page}
    id="fullscreen"
    actionBarHidden={true}
    backgroundColor={isEInk ? 'white' : colorSurface}
    navigationBarColor={isEInk ? 'white' : colorSurface}
    {statusBarStyle}
    on:navigatedFrom={onNavigatedFrom}
    on:sharedElementTo={onSharedElement}
    on:sharedElementFrom={onSharedElement}>
    <!-- one layout, the page is the single value `e` (0 cover, 1 words): the elements only move with translate, scale and opacity -->
    <gridlayout paddingLeft={$windowInset.left} paddingRight={$windowInset.right}>
        <PlayerBackdrop {colorMatrix} image={currentImage} {washImage} />

        <!-- words page -->
        {#if story && (showLyrics || e > 0)}
            <gridlayout isUserInteractionEnabled={ew > 0.5} marginBottom={dockTop + 16} marginTop={coverTop + 76} opacity={ew} translateX={(1 - ew) * 40} on:swipe={onCoverSwipe}>
                <LyricsView {audioPath} packId={story.packId} textSize={LYRICS_TEXT_SIZES[lyricsTextSizeIndex]} time={audioTime} on:seek={onLyricsSeek} />
            </gridlayout>
        {/if}

        <!-- cover page: the pager of a pack, or the cover of a story that shrinks to the header -->
        <gridlayout height={coverSize} isUserInteractionEnabled={e < 0.5} marginTop={coverTop} verticalAlignment="top" on:layoutChanged={onPagerHolderLayoutChanged}>
            <pager
                bind:this={pager}
                disableAnimation={isEInk}
                {items}
                marginLeft={hideOtherPageItems ? pagerPeaking : 0}
                marginRight={hideOtherPageItems ? pagerPeaking : 0}
                orientation="horizontal"
                peaking={hideOtherPageItems ? 0 : pagerPeaking}
                preserveIndexOnItemsChange={true}
                selectedIndex={selectedStageIndex}
                visibility={!!pack ? 'visible' : 'collapse'}
                on:selectedIndexChange={onPagerChanged}>
                <Template let:index let:item>
                    <gridlayout padding={PAGER_PAGE_PADDING - 10} on:tap={onOkButtonIfOption}>
                        <!-- we need another gridlayout because elevation does not work on Image on iOS -->
                        <gridlayout class="einkBordered" borderRadius={28} horizontalAlignment="center" verticalAlignment="center">
                            <image id="cover" borderRadius={28} colorMatrix={item.imageMatrix} sharedTransitionTag={`cover_${index}`} src={item.image} />
                        </gridlayout>
                    </gridlayout>
                </Template>
            </pager>
            <!-- we need another gridlayout because elevation does not work on Image on iOS -->
            <gridlayout
                horizontalAlignment="center"
                originX={0}
                originY={0}
                scaleX={lerp(1, COVER_THUMB_SIZE / coverSize, e)}
                scaleY={lerp(1, COVER_THUMB_SIZE / coverSize, e)}
                translateX={lerp(0, 24 - (screenWidthDips - coverSize) / 2, e)}
                visibility={story ? 'visible' : 'collapse'}
                width={coverSize}
                on:swipe={onCoverSwipe}>
                <canvasview bind:this={storyCanvas} class="einkBordered" borderRadius={28} elevation={isCookie ? 6 : 0} on:draw={onStoryDraw}>
                    <image bind:this={storyCoverImage} borderRadius={28} {colorMatrix} sharedTransitionTag={$coverSharedTransitionTag} src={currentImage} />
                    {#if story?.images?.length > 1}
                        <stacklayout
                            height={50}
                            horizontalAlignment="center"
                            marginBottom={5}
                            opacity={1 - ew}
                            orientation="horizontal"
                            verticalAlignment="bottom"
                            visibility={story.images?.length ? 'visible' : 'hidden'}>
                            {#each story.images as image}
                                <gridlayout borderColor={colorOutline} borderRadius={10} borderWidth={1} horizontalAlignment="center" margin={3} verticalAlignment="center">
                                    <image borderRadius={10} {colorMatrix} opacity={0.6} src={story.pack?.getImage(image)} />
                                </gridlayout>
                            {/each}
                        </stacklayout>
                    {/if}
                </canvasview>
            </gridlayout>
        </gridlayout>

        <!-- title and chapter follow the cover into the header -->
        <label
            id="actionBarTitle"
            color={isEInk ? 'black' : colorOnSurface}
            fontSize={30 * $fontScale}
            fontWeight="800"
            height={titleHeight}
            horizontalAlignment="left"
            isUserInteractionEnabled={false}
            lineBreak="end"
            marginLeft={24}
            marginTop={titleTop}
            maxLines={1}
            originX={0}
            originY={0}
            scaleX={lerp(1, TITLE_SMALL_SCALE, e)}
            scaleY={lerp(1, TITLE_SMALL_SCALE, e)}
            sharedTransitionTag="title"
            text={titleText}
            translateX={lerp(0, 70, e)}
            translateY={lerp(0, titleShift, e)}
            verticalAlignment="top"
            width={headlineWidth} />
        <label
            color={isEInk ? 'black' : colorOnSurfaceVariant}
            fontSize={16 * $fontScale}
            horizontalAlignment="left"
            isUserInteractionEnabled={false}
            lineBreak="end"
            marginLeft={24}
            marginTop={chapterTop}
            maxLines={1}
            originX={0}
            originY={0}
            scaleX={lerp(1, CHAPTER_SMALL_SCALE, e)}
            scaleY={lerp(1, CHAPTER_SMALL_SCALE, e)}
            text={chapterLine}
            translateX={lerp(0, 70, e)}
            translateY={lerp(0, chapterShift, e)}
            verticalAlignment="top"
            visibility={chapterLine ? 'visible' : 'collapse'}
            width={chapterWidth} />
        <label
            color={isEInk ? 'black' : colorOnSurfaceVariant}
            fontSize={16 * $fontScale}
            horizontalAlignment="left"
            html={packDescription(pack, story)}
            isUserInteractionEnabled={e < 0.5}
            lineBreak="end"
            linkColor={colorPrimary}
            marginLeft={24}
            marginTop={chapterTop}
            maxLines={2}
            originX={0}
            originY={0}
            scaleX={lerp(1, CHAPTER_SMALL_SCALE, e)}
            scaleY={lerp(1, CHAPTER_SMALL_SCALE, e)}
            translateX={lerp(0, 70, e)}
            translateY={lerp(0, chapterShift, e)}
            verticalAlignment="top"
            visibility={chapterLine ? 'collapse' : 'visible'}
            width={chapterWidth}
            on:linkTap={onLinkTap}
            on:tap={onDescriptionTap} />

        <!-- dock: the controls of the words page sit on a glass capsule -->
        <PlayerSurface
            borderRadius={isEInk ? 0 : 48}
            elevated={false}
            height={DOCK_HEIGHT}
            margin={`0 12 ${dockBottom} 12`}
            opacity={ew}
            verticalAlignment="bottom"
            visibility={ew > 0 ? 'visible' : 'collapse'} />

        <!-- seek, times and transport are shared by the two pages: they slide down into the dock -->
        <gridlayout height={32} margin={`0 28 ${base + 246} 28`} translateY={lerp(0, 152, e)} verticalAlignment="bottom" on:touch={onSeekTouch}>
            <progress
                borderRadius={isEInk ? 0 : 4}
                color={isEInk ? 'black' : colorPrimary}
                height={isEInk ? 16 : 8}
                isUserInteractionEnabled={false}
                maxValue={100}
                padding={0}
                progressBackgroundColor={isEInk ? 'lightgray' : isGlass ? colorOutlineVariant : colorSecondaryContainer}
                value={dragProgress ?? progress}
                verticalAlignment="center"
                wavy={state === 'playing' && isCookie} />
        </gridlayout>
        <canvaslabel
            class="mono"
            color={isEInk ? 'black' : colorOnSurfaceVariant}
            fontSize={14 * $fontScale}
            height={18 * $fontScale}
            margin={`0 32 ${base + 228} 32`}
            translateY={lerp(0, 152, e)}
            verticalAlignment="bottom">
            <cspan text={formatDuration(currentTime, 'mm:ss')} verticalAlignment="bottom" />
            <cspan text={playingInfo ? '-' + formatDuration(Math.max(playingInfo.duration - currentTime, 0), 'mm:ss') : ''} textAlignment="right" verticalAlignment="bottom" />
        </canvaslabel>
        <!-- a layout with a transform that ends on an edge of the screen is stretched to that edge by the safe area overflow: it is not -->
        <gridlayout
            columns="auto,auto,auto"
            height={104}
            horizontalAlignment="center"
            iosOverflowSafeArea={false}
            margin={`0 0 ${base + 110} 0`}
            scaleX={lerp(1, TRANSPORT_SMALL_SCALE, e)}
            scaleY={lerp(1, TRANSPORT_SMALL_SCALE, e)}
            translateX={lerp(0, 106 - screenWidthDips / 2, e)}
            translateY={lerp(0, 124, e)}
            verticalAlignment="bottom">
            <mdbutton
                class="playerSideButton"
                accessibilityLabel={story ? lc('previous') : lc('home')}
                col={0}
                fontSize={32}
                height={76}
                isEnabled={!story || playingInfo?.canPrev}
                margin="0 12 0 12"
                text={story ? 'lucide-skip-back' : 'lucide-house'}
                variant={isGlass ? 'glass' : 'text'}
                verticalAlignment="center"
                visibility={playingInfo?.canHome || story?.pack?.isEpisodic ? 'visible' : 'hidden'}
                on:tap={onHomeButton} />
            <CookieButton
                col={1}
                accessibilityLabel={state === 'playing' ? lc('pause') : lc('play')}
                fontSize={48}
                icon={state === 'playing' ? 'lucide-pause' : pack && showReplay ? 'lucide-rotate-ccw' : 'lucide-play'}
                size={104}
                on:tap={togglePlayState} />
            <mdbutton
                id="ok"
                col={2}
                class="playerSideButton"
                accessibilityLabel={story ? lc('next') : lc('ok')}
                fontSize={32}
                height={76}
                isEnabled={!story || playingInfo?.canNext}
                margin="0 12 0 12"
                text={story ? 'lucide-skip-forward' : 'lucide-check'}
                variant={isGlass ? 'glass' : 'text'}
                verticalAlignment="center"
                visibility={story ? (playingInfo?.canNext || story.pack?.isEpisodic ? 'visible' : 'hidden') : playingInfo?.canOk ? 'visible' : 'hidden'}
                on:tap={onOkButton} />
        </gridlayout>

        <!-- Chapters and Queue: labelled pills on the cover page, icon buttons next to the transport on the words page -->
        <gridlayout height={60} iosOverflowSafeArea={false} isPassThroughParentEnabled={true} margin={`0 16 ${base + 34} 16`} translateY={lerp(0, 20, e)} verticalAlignment="bottom">
            <FooterChip
                {e}
                horizontalAlignment="left"
                icon="lucide-list"
                label={lc('chapters')}
                {pillWidth}
                translateX={lerp(0, screenWidthDips - 152, e)}
                on:tap={() => showChaptersQueue('chapters')} />
            <FooterChip
                accessibilityLabel={lc('queue_plays_next', queueCount)}
                count={queueCount}
                {e}
                horizontalAlignment="right"
                icon="lucide-list-plus"
                label={lc('queue')}
                {pillWidth}
                translateX={lerp(0, -16, e)}
                on:tap={() => showChaptersQueue('queue')} />
        </gridlayout>

        <!-- header -->
        <gridlayout columns="auto,*,auto" height={48} iosOverflowSafeArea={false} margin={`${$windowInset.top} 16 0 16`} verticalAlignment="top">
            <RoundButton accessibilityLabel={lc('close')} icon="lucide-chevron-down" on:tap={close} />
            <SegmentedSwitch col={1} onChange={(id) => showPage(id === 'read')} options={pageOptions} position={e} selected={showLyrics ? 'read' : 'cover'} visibility={story ? 'visible' : 'hidden'} />
            <RoundButton accessibilityLabel={lc('text_size')} col={2} opacity={ew} text="Aa" visibility={story && textSizeButtonVisible(e) ? 'visible' : 'hidden'} on:tap={cycleLyricsTextSize} />
        </gridlayout>
    </gridlayout>
</page>
