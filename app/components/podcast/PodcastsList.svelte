<script context="module" lang="ts">
    import { CollectionView } from '@nativescript-community/ui-collectionview';
    import { confirm, prompt } from '@nativescript-community/ui-dialogs';
    import { ObservableArray, Utils } from '@nativescript/core';
    import { Template } from '@nativescript-community/svelte-native/components';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import CActionBar from '@shared/components/CActionBar.svelte';
    import { showError } from '@shared/utils/showError';
    import { closeModal, fade, navigate } from '@shared/utils/svelte/ui';
    import { onDestroy, onMount } from 'svelte';
    import RoundButton from '~/components/common/RoundButton.svelte';
    import ScreenHeader from '~/components/common/ScreenHeader.svelte';
    import SelectedIndicator from '~/components/common/SelectedIndicator.svelte';
    import { l, lc } from '~/helpers/locale';
    import { isEInk } from '~/helpers/theme';
    import { PodcastWithCounts } from '~/services/podcast/podcastRepository';
    import { podcastSearchAvailable } from '~/services/podcast/podcastIndex';
    import { EVENT_PODCASTS_CHANGED, podcastService } from '~/services/podcasts';
    import { createTitleCaption } from '~/utils/formattedString';
    import { syncObservableArray } from '~/utils/observableArray';
    import { hideLoading, showLoading } from '~/utils/ui';
    import { showActionMenu } from '~/utils/menu';
    import { colors, fontScale, windowInset } from '~/variables';
</script>

<script lang="ts">
    let { colorError, colorOnBackground, colorOnSurfaceVariant, colorOnTertiaryContainer, colorPrimary, colorPrimaryContainer, colorSurfaceContainer, colorTertiaryContainer } = $colors;
    $: ({ colorError, colorOnBackground, colorOnSurfaceVariant, colorOnTertiaryContainer, colorPrimary, colorPrimaryContainer, colorSurfaceContainer, colorTertiaryContainer } = $colors);

    interface Item {
        podcast: PodcastWithCounts;
        selected: boolean;
    }
    const podcasts = new ObservableArray<Item>();
    let podcastCount = 0;
    let nbSelected = 0;
    let loaded = false;
    let refreshing = false;
    let collectionView: NativeViewElementNode<CollectionView>;

    async function load() {
        const selectedIds = new Set(getSelected().map((podcast) => podcast.id));
        const list = await podcastService.listPodcasts();
        syncObservableArray(
            podcasts,
            list.map((podcast) => ({ podcast, selected: selectedIds.has(podcast.id) })),
            (item) => item.podcast.id
        );
        podcastCount = podcasts.length;
        updateSelected();
        loaded = true;
    }
    function updateSelected() {
        nbSelected = getSelected().length;
    }
    async function safeLoad() {
        try {
            await load();
        } catch (error) {
            showError(error);
        }
    }

    // the service notifies on each episode download, no need to reload more than once in a while
    let reloadTimer;
    function onPodcastsChanged() {
        clearTimeout(reloadTimer);
        reloadTimer = setTimeout(safeLoad, 300);
    }
    onMount(() => {
        podcastService.on(EVENT_PODCASTS_CHANGED, onPodcastsChanged);
        safeLoad();
    });
    onDestroy(() => {
        clearTimeout(reloadTimer);
        podcastService.off(EVENT_PODCASTS_CHANGED, onPodcastsChanged);
    });

    function toggleSelect(item: Item) {
        item.selected = !item.selected;
        podcasts.setItem(podcasts.indexOf(item), item);
        updateSelected();
    }
    function unselectAll() {
        podcasts.forEach((item, index) => {
            if (item.selected) {
                item.selected = false;
                podcasts.setItem(index, item);
            }
        });
        updateSelected();
    }
    function getSelected() {
        const selected: PodcastWithCounts[] = [];
        podcasts.forEach((item) => {
            if (item.selected) {
                selected.push(item.podcast);
            }
        });
        return selected;
    }

    async function openPodcast(item: Item) {
        if (nbSelected > 0) {
            toggleSelect(item);
            return;
        }
        const PodcastDetail = (await import('~/components/podcast/PodcastDetail.svelte')).default;
        navigate({ page: PodcastDetail, frame: 'podcasts', props: { podcastId: item.podcast.id } });
    }

    async function addByUrl() {
        const result = await prompt({
            title: lc('add_podcast_url'),
            message: lc('add_podcast_url_desc'),
            okButtonText: lc('add'),
            cancelButtonText: lc('cancel'),
            autoFocus: true,
            textFieldProperties: { hint: 'https://', keyboardType: 'url', autocapitalizationType: 'none', autocorrect: false }
        });
        Utils.dismissSoftInput();
        if (result?.result && result.text?.trim().length) {
            showLoading(lc('loading'));
            try {
                await podcastService.addByUrl(result.text);
                await load();
            } finally {
                hideLoading();
            }
        }
    }
    async function searchPodcast() {
        const PodcastSearch = (await import('~/components/podcast/PodcastSearch.svelte')).default;
        navigate({ page: PodcastSearch, frame: 'podcasts' });
    }
    async function showAddOptions(event) {
        try {
            if (!podcastSearchAvailable) {
                return await addByUrl();
            }
            await showActionMenu({
                options: [
                    { id: 'search', name: lc('search_podcast'), icon: 'lucide-search' },
                    { id: 'url', name: lc('add_podcast_url'), icon: 'lucide-link' }
                ],
                anchor: event.object,
                onClose: async (item) => {
                    try {
                        if (item.id === 'search') {
                            await searchPodcast();
                        } else {
                            await addByUrl();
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

    async function refreshAll() {
        if (refreshing) {
            return;
        }
        refreshing = true;
        try {
            await podcastService.refreshAll();
            await load();
        } catch (error) {
            showError(error);
        } finally {
            refreshing = false;
        }
    }

    async function downloadSelected() {
        for (const podcast of getSelected()) {
            await podcastService.downloadMissing(podcast.id);
        }
        unselectAll();
    }
    async function deleteSelectedDownloads() {
        const result = await confirm({ message: lc('delete_downloads_confirm', nbSelected), okButtonText: lc('delete'), cancelButtonText: lc('cancel') });
        if (result) {
            showLoading(lc('deleting'));
            try {
                for (const podcast of getSelected()) {
                    await podcastService.deleteDownloads(podcast.id);
                }
                unselectAll();
                await load();
            } finally {
                hideLoading();
            }
        }
    }
    async function removeSelected() {
        const result = await confirm({ message: lc('remove_podcasts_confirm', nbSelected), okButtonText: lc('remove'), cancelButtonText: lc('cancel') });
        if (result) {
            showLoading(lc('deleting'));
            try {
                for (const podcast of getSelected()) {
                    await podcastService.removePodcast(podcast.id);
                }
                await load();
            } finally {
                hideLoading();
            }
        }
    }
    async function showSelectedOptions(event) {
        const selected = getSelected();
        const hasDownloaded = selected.some((podcast) => podcast.downloadedCount > 0);
        try {
            await showActionMenu({
                options: [
                    { id: 'download', name: hasDownloaded ? lc('download_missing') : lc('download_all'), icon: 'lucide-download' },
                    ...(hasDownloaded ? [{ id: 'delete_downloads', name: lc('delete_downloads'), icon: 'lucide-trash-2', color: colorError }] : []),
                    { id: 'remove', name: lc('remove_podcast'), icon: 'lucide-list-x', color: colorError }
                ],
                anchor: event.object,
                onClose: async (item) => {
                    try {
                        switch (item.id) {
                            case 'download':
                                await downloadSelected();
                                break;
                            case 'delete_downloads':
                                await deleteSelectedDownloads();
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

    function onGoBack() {
        if (nbSelected > 0) {
            unselectAll();
        } else {
            closeModal();
        }
    }
    function getSubtitle(podcast: PodcastWithCounts) {
        return [podcast.author, podcast.downloadedCount > 0 ? lc('downloaded_count', podcast.downloadedCount) : null].filter((part) => !!part).join(' · ');
    }
</script>

<frame id="podcasts">
    <page actionBarHidden={true}>
        <gridlayout paddingLeft={$windowInset.left} paddingRight={$windowInset.right} rows="auto,*">
            <collectionView bind:this={collectionView} iosOverflowSafeArea={true} items={podcasts} row={1} rowHeight={128 * $fontScale} android:paddingBottom={$windowInset.bottom + 80}>
                <Template let:item>
                    <gridlayout
                        backgroundColor={item.selected ? colorPrimaryContainer : isEInk ? 'white' : colorSurfaceContainer}
                        borderColor="black"
                        borderRadius={24}
                        borderWidth={isEInk ? 2 : 0}
                        columns="72,*"
                        margin="4 16 4 16"
                        padding={14}
                        on:tap={() => openPodcast(item)}
                        on:longPress={() => toggleSelect(item)}>
                        <image borderRadius={16} decodeWidth={200} height={72} src={item.podcast.image} stretch="aspectFill" width={72} />
                        <SelectedIndicator horizontalAlignment="left" margin={2} selected={item.selected} />
                        <stacklayout col={1} marginLeft={12} verticalAlignment="center">
                            <label
                                formattedText={createTitleCaption({
                                    caption: getSubtitle(item.podcast),
                                    captionColor: isEInk ? 'black' : colorOnSurfaceVariant,
                                    captionSize: 15 * $fontScale,
                                    title: item.podcast.title,
                                    titleColor: isEInk ? 'black' : colorOnBackground,
                                    titleSize: 20 * $fontScale,
                                    titleWeight: 'bold'
                                })}
                                lineBreak="end"
                                maxLines={3} />
                            <label
                                backgroundColor={isEInk ? 'white' : colorTertiaryContainer}
                                borderColor="black"
                                borderRadius={14}
                                borderWidth={isEInk ? 2 : 0}
                                color={isEInk ? 'black' : colorOnTertiaryContainer}
                                fontSize={14 * $fontScale}
                                fontWeight="800"
                                horizontalAlignment="left"
                                margin="4 0 0 0"
                                padding="3 12 3 12"
                                text={lc('episodes', item.podcast.episodeCount)} />
                        </stacklayout>
                    </gridlayout>
                </Template>
            </collectionView>
            {#if loaded && podcastCount === 0}
                <flexlayout flexDirection="column" horizontalAlignment="center" paddingLeft={16} paddingRight={16} row={1} verticalAlignment="center" width="80%" transition:fade={{ duration: 200 }}>
                    <label color={colorOnSurfaceVariant} fontSize={19} text={lc('no_podcast_yet')} textAlignment="center" textWrap={true} />
                </flexlayout>
            {/if}
            <mdbutton class="fab lucide" horizontalAlignment="right" marginBottom={$windowInset.bottom + 16} row={1} text="lucide-plus" verticalAlignment="bottom" on:tap={showAddOptions} />
            <!-- header: close and refresh on a row, then the title as in the design -->
            <ScreenHeader backIcon="lucide-x" backLabel={lc('close')} marginTop={$windowInset.top} onBack={onGoBack} subtitle={lc('your_shows')} title={lc('podcasts')}>
                <RoundButton accessibilityLabel={lc('refresh')} icon="lucide-refresh-cw" opacity={refreshing ? 0.5 : 1} on:tap={refreshAll} />
            </ScreenHeader>
            {#if nbSelected > 0}
                <CActionBar forceCanGoBack={true} onGoBack={unselectAll} title={l('selected', nbSelected)} titleProps={{ maxLines: 1, autoFontSize: true }}>
                    <mdbutton class="actionBarButton lucide" text="lucide-ellipsis-vertical" variant="text" on:tap={showSelectedOptions} />
                </CActionBar>
            {/if}
        </gridlayout>
    </page>
</frame>
