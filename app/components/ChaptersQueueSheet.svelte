<script context="module" lang="ts">
    import { closeBottomSheet } from '@nativescript-community/ui-bottomsheet/svelte';
    import type { CollectionViewReorderEventData } from '@nativescript-community/ui-collectionview';
    import { Template } from '@nativescript-community/svelte-native/components';
    import { Screen } from '@nativescript/core';
    import { showError } from '@shared/utils/showError';
    import { onDestroy, onMount } from 'svelte';
    import PillButton from '~/components/common/PillButton.svelte';
    import SegmentedControl from '~/components/common/SegmentedControl.svelte';
    import SheetHeader from '~/components/common/SheetHeader.svelte';
    import StateRow from '~/components/common/StateRow.svelte';
    import { PlaylistItem } from '~/handlers/StoryHandler';
    import { formatDuration } from '~/helpers/formatter';
    import { createTitleCaption } from '~/utils/formattedString';
    import { l, lc } from '~/helpers/locale';
    import { isEInk } from '~/helpers/theme';
    import { Pack, Story } from '~/models/Pack';
    import { getBGServiceInstance } from '~/services/BgService';
    import { colors, fontScale } from '~/variables';
</script>

<script lang="ts">
    export let pack: Pack = null;
    /** the tab opened is the button that was tapped */
    export let tab: 'chapters' | 'queue' = 'chapters';

    const storyHandler = getBGServiceInstance().storyHandler;
    const playlist = storyHandler.playlist;
    let { colorOnBackground, colorOnSurfaceVariant, colorOutlineVariant, colorPrimaryContainer, colorSurfaceContainer } = $colors;
    $: ({ colorOnBackground, colorOnSurfaceVariant, colorOutlineVariant, colorPrimaryContainer, colorSurfaceContainer } = $colors);

    let chapters: Story[] = [];
    // the audiobook index of the story playing now
    let currentIndex = -1;
    // read by the template: svelte does not see the length of the playlist change
    let queueCount = playlist.length;
    // the playing story is the first of the queue, the rest plays next
    $: upNext = Math.max(queueCount - 1, 0);
    const maxHeight = Screen.mainScreen.heightDIPs * 0.7;

    onMount(async () => {
        try {
            chapters = (await pack?.findAllStories(true)) || [];
            const playing = storyHandler.playingStory;
            currentIndex = chapters.findIndex((story) => story.id === playing?.id);
        } catch (error) {
            showError(error);
        }
    });
    const onPlaylistChange = () => (queueCount = playlist.length);
    playlist.on('change', onPlaylistChange);
    onDestroy(() => playlist.off('change', onPlaylistChange));

    $: totalDuration = chapters.reduce((acc, story) => acc + (story.duration || 0), 0);
    $: subtitle = tab === 'chapters' ? `${lc('chapters_count', chapters.length)} · ${formatDuration(totalDuration)}` : lc('queue_plays_next', upNext);
    $: title = pack?.title || storyHandler.playingStory?.name || '';
    $: tabs = [
        { id: 'chapters', label: `${lc('chapters')} ${chapters.length}` },
        { id: 'queue', label: `${lc('queue')} ${upNext}` }
    ];

    function getState(index: number, current: number) {
        return index === current ? 'current' : index < current ? 'done' : 'todo';
    }
    function getCaption(index: number, current: number) {
        const state = getState(index, current);
        return state === 'current' ? lc('playing_now') : state === 'done' ? lc('listened') : null;
    }
    function onChapterTap(story: Story) {
        closeBottomSheet({ story, stories: chapters });
    }

    function clearQueue() {
        if (playlist.length > 1) {
            playlist.splice(1, playlist.length - 1);
        }
    }
    function removeFromQueue(item: PlaylistItem) {
        const index = playlist.findIndex((d) => d === item);
        if (index > 0) {
            playlist.splice(index, 1);
        }
    }
    function onReorderCheck(event: CollectionViewReorderEventData) {
        // the story playing now stays first
        if (event.data?.targetIndex === 0 || event.index === 0) {
            event.returnValue = false;
        }
    }
    function getTitle(item: PlaylistItem) {
        return item.pack?.title || item.story?.name || '';
    }
    function getCover(item: PlaylistItem) {
        return item.story?.thumbnail || (item.pack || item.story?.pack)?.getThumbnail();
    }
    // the title and what is under it, as the spans of one label
    function getQueueText(item: PlaylistItem, index: number, scale: number) {
        return createTitleCaption({
            caption: index === 0 ? lc('playing_now') : getAge(item),
            captionColor: isEInk ? 'black' : colorOnSurfaceVariant,
            captionSize: 14 * scale,
            title: getTitle(item),
            titleColor: isEInk ? 'black' : colorOnBackground,
            titleSize: 18 * scale
        });
    }
    function getAge(item: PlaylistItem) {
        const age = (item.pack || item.story?.pack)?.age;
        return [age ? `${age}+` : null, item.story ? formatDuration(item.story.duration) : null].filter((part) => !!part).join(' · ');
    }
</script>

<gesturerootview height={maxHeight} rows="auto,auto,*">
    <SheetHeader onClose={() => closeBottomSheet(null)} {subtitle} {title} />
    <SegmentedControl margin="4 20 8 20" onChange={(id) => (tab = id === 'queue' ? 'queue' : 'chapters')} options={tabs} row={1} selected={tab} />
    <gridlayout row={2}>
        {#if tab === 'chapters'}
            <collectionview items={chapters} paddingBottom={80} rowHeight={72 * $fontScale}>
                <Template let:index let:item>
                    <StateRow
                        caption={getCaption(index, currentIndex)}
                        index={index + 1}
                        margin="0 8 4 8"
                        state={getState(index, currentIndex)}
                        title={item.name}
                        value={formatDuration(item.duration)}
                        on:tap={() => onChapterTap(item)} />
                </Template>
            </collectionview>
            <label color={isEInk ? 'black' : colorOnSurfaceVariant} fontSize={14} horizontalAlignment="center" margin="0 0 16 0" text={lc('tap_chapter_to_listen')} verticalAlignment="bottom" />
        {:else}
            <gridlayout rows="*,auto">
                <label
                    color={isEInk ? 'black' : colorOnSurfaceVariant}
                    fontSize={18}
                    horizontalAlignment="center"
                    text={lc('nothing_waiting')}
                    verticalAlignment="center"
                    visibility={queueCount > 1 ? 'collapse' : 'visible'} />
                <collectionview items={playlist} reorderEnabled={true} reorderLongPressEnabled={true} rowHeight={72 * $fontScale} on:itemReorderCheck={onReorderCheck}>
                    <Template let:index let:item>
                        <gridlayout
                            backgroundColor={isEInk ? 'white' : index === 0 ? colorPrimaryContainer : colorSurfaceContainer}
                            borderColor="black"
                            borderRadius={20}
                            borderWidth={isEInk ? 2 : 0}
                            columns="auto,*,auto"
                            margin="0 8 4 8"
                            padding="6 12 6 12">
                            <image borderRadius={16} height={56} margin="0 12 0 0" src={getCover(item)} width={56} />
                            <label col={1} formattedText={getQueueText(item, index, $fontScale)} lineBreak="end" maxLines={2} verticalAlignment="center" />
                            <label
                                class="lucide"
                                accessibilityLabel={lc('remove')}
                                col={2}
                                color={isEInk ? 'black' : colorOnSurfaceVariant}
                                fontSize={24}
                                height={48}
                                text={index === 0 ? 'lucide-volume-2' : 'lucide-x'}
                                textAlignment="center"
                                verticalTextAlignment="middle"
                                width={48}
                                on:tap={() => index > 0 && removeFromQueue(item)} />
                        </gridlayout>
                    </Template>
                </collectionview>
                <PillButton
                    horizontalAlignment="center"
                    icon="lucide-list-x"
                    kind="outline"
                    margin="8 0 16 0"
                    row={1}
                    text={lc('clear_queue')}
                    visibility={queueCount > 1 ? 'visible' : 'collapse'}
                    on:tap={clearQueue} />
            </gridlayout>
        {/if}
    </gridlayout>
</gesturerootview>
