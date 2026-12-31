<script context="module" lang="ts">
    import { CollectionView } from '@nativescript-community/ui-collectionview';
    import { confirm } from '@nativescript-community/ui-dialogs';
    import { ObservableArray } from '@nativescript/core';
    import { Template } from '@nativescript-community/svelte-native/components';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import ActionBarSearch from '@shared/components/ActionBarSearch.svelte';
    import CActionBar from '@shared/components/CActionBar.svelte';
    import { showError } from '@shared/utils/showError';
    import { goBack } from '@shared/utils/svelte/ui';
    import { openUrl } from '@akylas/nativescript/utils';
    import { filesize } from 'filesize';
    import { onDestroy, onMount } from 'svelte';
    import CookieIcon from '~/components/common/CookieIcon.svelte';
    import RoundButton from '~/components/common/RoundButton.svelte';
    import SelectedIndicator from '~/components/common/SelectedIndicator.svelte';
    import { isEInk } from '~/helpers/theme';
    import { l, lc } from '~/helpers/locale';
    import { PodcastEpisode, PodcastWithCounts } from '~/services/podcast/podcastRepository';
    import { EVENT_PODCASTS_CHANGED, EVENT_PODCAST_DOWNLOAD_PROGRESS, PodcastDownloadProgressEventData, PodcastsChangedEventData, podcastService } from '~/services/podcasts';
    import { createFormattedString, createTitleCaption } from '~/utils/formattedString';
    import { BACK_ICON } from '~/utils/icons';
    import { hideLoading, showLoading } from '~/utils/ui';
    import { showActionMenu } from '~/utils/menu';
    import { colors, fontScale, windowInset } from '~/variables';

    const CONFIRM_DOWNLOAD_THRESHOLD = 10;

    function formatDuration(duration: number) {
        if (!duration) {
            return '';
        }
        const totalMinutes = Math.round(duration / 60000);
        const hours = Math.floor(totalMinutes / 60);
        return hours > 0 ? `${hours}h${(totalMinutes % 60).toString().padStart(2, '0')}` : `${totalMinutes} min`;
    }
</script>

<script lang="ts">
    let {
        colorError,
        colorOnPrimary,
        colorOnPrimaryContainer,
        colorOnSurfaceVariant,
        colorOnTertiaryContainer,
        colorOutline,
        colorPrimary,
        colorPrimaryContainer,
        colorSurfaceContainer,
        colorTertiaryContainer
    } = $colors;
    $: ({
        colorError,
        colorOnPrimary,
        colorOnPrimaryContainer,
        colorOnSurfaceVariant,
        colorOnTertiaryContainer,
        colorOutline,
        colorPrimary,
        colorPrimaryContainer,
        colorSurfaceContainer,
        colorTertiaryContainer
    } = $colors);

    interface Item {
        episode: PodcastEpisode;
        selected: boolean;
        /** 0-100 while queued/downloading, undefined otherwise */
        progress?: number;
    }

    export let podcastId: number;
    let podcast: PodcastWithCounts = null;
    let episodes: ObservableArray<Item> = null;
    let nbSelected = 0;
    let showSearch = false;
    let search: ActionBarSearch;
    let filter: string = null;
    let refreshing = false;
    let showFullDescription = false;
    let collectionView: NativeViewElementNode<CollectionView>;

    // several loads can overlap (events come in bursts): only the latest one is applied
    let loadId = 0;
    async function load() {
        const currentLoadId = ++loadId;
        const loadedPodcast = await podcastService.getPodcast(podcastId);
        const list = await podcastService.listEpisodes(podcastId, filter);
        if (currentLoadId !== loadId) {
            return;
        }
        // read the selection only now: it can change while the database is queried
        const selectedIds = new Set(getSelectedEpisodes().map((episode) => episode.id));
        podcast = loadedPodcast;
        episodes = new ObservableArray(
            list.map((episode) => ({
                episode,
                selected: selectedIds.has(episode.id),
                progress: podcastService.getDownloadProgress(episode.id)
            }))
        );
        updateSelected();
    }
    async function safeLoad() {
        try {
            await load();
        } catch (error) {
            showError(error);
        }
    }
    // search is done by the database
    function onSearch(force?: boolean, newFilter?: string) {
        filter = newFilter;
        safeLoad();
    }

    // the service only notifies once the database is up to date, so we can reload right away
    function onPodcastsChanged(event: PodcastsChangedEventData) {
        if (event.podcastId === podcastId) {
            safeLoad();
        }
    }
    function onDownloadProgress(event: PodcastDownloadProgressEventData) {
        if (event.podcastId !== podcastId || !episodes) {
            return;
        }
        if (event.progress < 0) {
            // download finished or cancelled: the episode is already updated in the database
            safeLoad();
            return;
        }
        const index = episodes.findIndex((item) => item.episode.id === event.episodeId);
        if (index >= 0) {
            const item = episodes.getItem(index);
            item.progress = event.progress >= 0 ? event.progress : undefined;
            episodes.setItem(index, item);
        }
    }
    onMount(() => {
        podcastService.on(EVENT_PODCASTS_CHANGED, onPodcastsChanged);
        podcastService.on(EVENT_PODCAST_DOWNLOAD_PROGRESS, onDownloadProgress);
        safeLoad();
    });
    onDestroy(() => {
        podcastService.off(EVENT_PODCASTS_CHANGED, onPodcastsChanged);
        podcastService.off(EVENT_PODCAST_DOWNLOAD_PROGRESS, onDownloadProgress);
    });

    function updateSelected() {
        nbSelected = getSelectedEpisodes().length;
    }
    function toggleSelect(item: Item) {
        item.selected = !item.selected;
        episodes.setItem(episodes.indexOf(item), item);
        updateSelected();
    }
    function setAllSelected(selected: boolean) {
        episodes.forEach((item, index) => {
            if (item.selected !== selected) {
                item.selected = selected;
                episodes.setItem(index, item);
            }
        });
        updateSelected();
    }
    const unselectAll = () => setAllSelected(false);
    function getSelectedEpisodes() {
        const selected: PodcastEpisode[] = [];
        episodes?.forEach((item) => {
            if (item.selected) {
                selected.push(item.episode);
            }
        });
        return selected;
    }

    async function confirmDownload(count: number) {
        if (count <= CONFIRM_DOWNLOAD_THRESHOLD) {
            return true;
        }
        return confirm({ message: lc('download_episodes_confirm', count), okButtonText: lc('download'), cancelButtonText: lc('cancel') });
    }
    async function downloadEpisodes(list: PodcastEpisode[]) {
        const missing = list.filter((episode) => !episode.file);
        if (missing.length && (await confirmDownload(missing.length))) {
            await podcastService.downloadEpisodes(
                podcastId,
                missing.map((episode) => episode.id)
            );
        }
    }
    async function downloadAll() {
        await downloadEpisodes(await podcastService.listEpisodes(podcastId));
    }
    async function downloadSelected() {
        await downloadEpisodes(getSelectedEpisodes());
        unselectAll();
    }
    /** asks for confirmation then deletes the downloaded files, with a loading to prevent further taps */
    async function removeEpisodes(list: PodcastEpisode[]) {
        const downloaded = list.filter((episode) => !!episode.file);
        if (!downloaded.length) {
            return false;
        }
        const result = await confirm({ message: lc('delete_episodes_confirm', downloaded.length), okButtonText: lc('delete'), cancelButtonText: lc('cancel') });
        if (!result) {
            return false;
        }
        showLoading(lc('deleting'));
        try {
            await podcastService.deleteEpisodes(
                podcastId,
                downloaded.map((episode) => episode.id)
            );
        } finally {
            await hideLoading();
        }
        // on iOS the loading overlay covers the list: refresh once it is gone
        await safeLoad();
        return true;
    }
    async function removeSelected() {
        if (await removeEpisodes(getSelectedEpisodes())) {
            unselectAll();
        }
    }
    async function onEpisodeButton(item: Item) {
        try {
            if (item.episode.file) {
                await removeEpisodes([item.episode]);
            } else if (item.progress === undefined) {
                await podcastService.downloadEpisodes(podcastId, [item.episode.id]);
            }
        } catch (error) {
            showError(error);
        }
    }

    async function refresh() {
        if (refreshing) {
            return;
        }
        refreshing = true;
        try {
            await podcastService.refresh(podcastId);
            await load();
        } catch (error) {
            showError(error);
        } finally {
            refreshing = false;
        }
    }

    async function showOptions(event) {
        try {
            await showActionMenu({
                options: [
                    { id: 'download_all', name: lc('download_all'), icon: 'lucide-download' },
                    { id: 'download_missing', name: lc('download_missing'), icon: 'lucide-download', visible: podcast?.downloadedCount > 0 },
                    { id: 'select_all', name: lc('select_all'), icon: 'lucide-list-checks' },
                    { id: 'open_link', name: lc('open_website'), icon: 'lucide-globe', visible: /^https?:\/\//i.test(podcast?.link ?? '') }
                ].filter((option) => option.visible !== false),
                anchor: event.object,
                onClose: async (item) => {
                    try {
                        switch (item.id) {
                            case 'download_all':
                            case 'download_missing':
                                // both only download what we do not have yet
                                await downloadAll();
                                break;
                            case 'select_all':
                                setAllSelected(true);
                                break;
                            case 'open_link':
                                openLink();
                                break;
                        }
                    } catch (error) {
                        showError(error);
                    }
                }
            });
        } catch (error) {
            showError(error);
        }
    }
    async function showSelectedOptions(event) {
        try {
            await showActionMenu({
                options: [
                    { id: 'select_all', name: lc('select_all'), icon: 'lucide-list-checks' },
                    { id: 'download', name: lc('download_selected'), icon: 'lucide-download' },
                    { id: 'remove', name: lc('delete_selected'), icon: 'lucide-trash-2', color: colorError, visible: getSelectedEpisodes().some((episode) => !!episode.file) }
                ].filter((option) => option.visible !== false),
                anchor: event.object,
                onClose: async (item) => {
                    try {
                        switch (item.id) {
                            case 'select_all':
                                setAllSelected(true);
                                break;
                            case 'download':
                                await downloadSelected();
                                break;
                            case 'remove':
                                await removeSelected();
                                break;
                        }
                    } catch (error) {
                        showError(error);
                    }
                }
            });
        } catch (error) {
            showError(error);
        }
    }

    function openLink() {
        // the link comes from the feed: only open web urls
        if (/^https?:\/\//i.test(podcast?.link ?? '')) {
            try {
                openUrl(podcast.link);
            } catch (error) {
                // e.g. no browser installed
                showError(error);
            }
        }
    }
    function onGoBack() {
        if (showSearch) {
            search.hideSearch();
        } else if (nbSelected > 0) {
            unselectAll();
        } else {
            goBack();
        }
    }
    function getSubtitle(episode: PodcastEpisode) {
        return [episode.pubDate ? new Date(episode.pubDate).toLocaleDateString() : '', formatDuration(episode.duration), episode.size ? filesize(episode.size, { output: 'string' }) : '']
            .filter((part) => part.length > 0)
            .join(' · ');
    }
</script>

<page actionBarHidden={true} on:navigatingFrom={() => search?.unfocusSearch()}>
    <gridlayout paddingLeft={$windowInset.left} paddingRight={$windowInset.right} rows="auto,auto,*">
        <stacklayout marginTop={$windowInset.top + 60} row={1} visibility={podcast ? 'visible' : 'collapsed'}>
            <!-- the show: a caption, its cover, its name and publisher, a sticker with the counts -->
            <gridlayout columns="148,*" margin="8 16 8 16">
                <image
                    borderColor="black"
                    borderRadius={28}
                    borderWidth={isEInk ? 2 : 0}
                    decodeWidth={300}
                    height={148}
                    src={podcast?.image}
                    stretch="aspectFill"
                    verticalAlignment="top"
                    width={148} />
                <stacklayout col={1} marginLeft={16} on:tap={() => (showFullDescription = !showFullDescription)}>
                    <label
                        formattedText={createFormattedString([
                            { color: isEInk ? 'black' : colorOutline, fontSize: 13 * $fontScale, fontWeight: 'bold', text: lc('podcast').toUpperCase() },
                            { fontSize: 28 * $fontScale, fontWeight: 'bold', text: '\n' + (podcast?.title ?? '') },
                            ...(podcast?.author ? [{ color: isEInk ? 'black' : colorOnSurfaceVariant, fontSize: 16 * $fontScale, text: '\n' + podcast.author }] : [])
                        ])}
                        lineBreak="end"
                        maxLines={6} />
                    <label
                        backgroundColor={isEInk ? 'white' : colorTertiaryContainer}
                        borderColor="black"
                        borderRadius={14}
                        borderWidth={isEInk ? 2 : 0}
                        color={isEInk ? 'black' : colorOnTertiaryContainer}
                        fontSize={14 * $fontScale}
                        fontWeight="800"
                        horizontalAlignment="left"
                        margin="6 0 0 0"
                        padding="3 12 3 12"
                        text={podcast ? lc('episodes', podcast.episodeCount) : ''} />
                </stacklayout>
            </gridlayout>
            <label
                color={isEInk ? 'black' : colorOnSurfaceVariant}
                fontSize={15 * $fontScale}
                lineBreak="end"
                margin="0 20 8 20"
                maxLines={showFullDescription ? 1000 : 3}
                text={podcast?.description}
                on:tap={() => (showFullDescription = !showFullDescription)} />
            <label
                color={isEInk ? 'black' : colorOutline}
                fontSize={14 * $fontScale}
                fontWeight="800"
                margin="8 24 4 24"
                text={`${lc('episodes_title')} · ${podcast?.episodeCount ?? 0}`.toUpperCase()} />
        </stacklayout>
        <collectionView bind:this={collectionView} iosOverflowSafeArea={true} items={episodes} row={2} rowHeight={92 * $fontScale} android:paddingBottom={$windowInset.bottom}>
            <Template let:item>
                <gridlayout
                    backgroundColor={isEInk ? (item.selected ? 'black' : 'white') : item.selected ? colorPrimaryContainer : colorSurfaceContainer}
                    borderColor="black"
                    borderRadius={24}
                    borderWidth={isEInk ? 2 : 0}
                    columns="*,auto"
                    margin="4 16 4 16"
                    padding="10 8 10 16"
                    on:tap={() => toggleSelect(item)}
                    on:longPress={() => toggleSelect(item)}>
                    <label
                        formattedText={createTitleCaption({
                            caption: getSubtitle(item.episode),
                            captionColor: isEInk ? (item.selected ? 'white' : 'black') : colorOnSurfaceVariant,
                            captionSize: 14 * $fontScale,
                            title: item.episode.title,
                            titleColor: isEInk ? (item.selected ? 'white' : 'black') : $colors.colorOnBackground,
                            titleSize: 17 * $fontScale
                        })}
                        lineBreak="end"
                        marginLeft={item.selected ? 28 : 0}
                        maxLines={3}
                        verticalAlignment="center" />
                    <SelectedIndicator horizontalAlignment="left" margin={0} selected={item.selected} verticalAlignment="top" />
                    {#if item.progress !== undefined}
                        <activityindicator busy={true} col={1} height={40} indeterminate={item.progress === 0} margin="0 10 0 10" maxValue={100} value={item.progress} width={40} />
                    {:else}
                        <CookieIcon
                            accessibilityLabel={item.episode.file ? lc('downloaded') : lc('download')}
                            col={1}
                            fontSize={26}
                            margin="0 4 0 8"
                            primary={!!item.episode.file}
                            size={48}
                            text={item.episode.file ? 'lucide-check' : 'lucide-cloud-download'}
                            verticalAlignment="center"
                            on:tap={() => onEpisodeButton(item)} />
                    {/if}
                </gridlayout>
            </Template>
        </collectionView>
        <!-- the buttons float over the header: back on the left, the other actions on the right -->
        <gridlayout columns="auto,*,auto,auto,auto" margin={`${$windowInset.top + 8} 16 0 16`} verticalAlignment="top">
            <RoundButton accessibilityLabel={lc('back')} icon={BACK_ICON} on:tap={onGoBack} />
            <RoundButton accessibilityLabel={lc('search')} col={2} icon="lucide-search" margin="0 8 0 0" on:tap={() => search.showSearch()} />
            <RoundButton accessibilityLabel={lc('refresh')} col={3} icon="lucide-refresh-cw" margin="0 8 0 0" opacity={refreshing ? 0.5 : 1} on:tap={refresh} />
            <RoundButton accessibilityLabel={lc('options')} col={4} icon="lucide-ellipsis-vertical" on:tap={showOptions} />
        </gridlayout>
        <!-- the filter field of the episodes replaces the buttons while it is open -->
        <CActionBar {onGoBack} title="" visibility={showSearch ? 'visible' : 'collapse'}>
            <ActionBarSearch bind:this={search} slot="center" refresh={onSearch} bind:visible={showSearch} />
        </CActionBar>
        {#if nbSelected > 0}
            <CActionBar forceCanGoBack={true} onGoBack={unselectAll} title={l('selected', nbSelected)} titleProps={{ maxLines: 1, autoFontSize: true }}>
                <mdbutton class="actionBarButton lucide" text="lucide-ellipsis-vertical" variant="text" on:tap={showSelectedOptions} />
            </CActionBar>
        {/if}
    </gridlayout>
</page>
