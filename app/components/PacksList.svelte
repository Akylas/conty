<script context="module" lang="ts">
    import { Align, Canvas, CanvasView, LayoutAlignment, Paint, Path, StaticLayout, Style } from '@nativescript-community/ui-canvas';
    import { CollectionView } from '@nativescript-community/ui-collectionview';
    import { showBottomSheet } from '@nativescript-community/ui-bottomsheet/svelte';
    import { openFilePicker } from '@nativescript-community/ui-document-picker';
    import { createNativeAttributedString } from '@nativescript-community/ui-label';
    import { confirm } from '@nativescript-community/ui-dialogs';
    import { HorizontalPosition, VerticalPosition } from '@nativescript-community/ui-popover';
    import { showPopover } from '@nativescript-community/ui-popover/svelte';
    import { AnimationDefinition, Application, ApplicationSettings, EventData, Frame, NavigatedData, ObservableArray, Page, Screen, Utils, View } from '@nativescript/core';
    import { AndroidActivityBackPressedEventData } from '@nativescript/core/application/application-interfaces';
    import { throttle } from '@nativescript/core/utils';
    import { showError } from '@shared/utils/showError';
    import { fade, goBack, showModal } from '@shared/utils/svelte/ui';
    import { filesize } from 'filesize';
    import { onDestroy, onMount } from 'svelte';
    import { Template } from '@nativescript-community/svelte-native/components';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import CActionBar from '@shared/components/CActionBar.svelte';
    import SelectedIndicator from '~/components/common/SelectedIndicator.svelte';
    import { l, lc } from '~/helpers/locale';
    import { colorTheme, isEInk, onThemeChanged } from '~/helpers/theme';
    import { Pack, PackFolder, RemoteContent, Story } from '~/models/Pack';
    import { downloadStories } from '~/services/api';
    import { FOLDER_COLOR_SEPARATOR, FolderUpdatedEventData, PackAddedEventData, PackDeletedEventData, PackMovedFolderEventData, PackUpdatedEventData, documentsService } from '~/services/documents';
    import {
        BOTTOM_BUTTON_OFFSET,
        EVENT_FOLDER_UPDATED,
        EVENT_PACK_ADDED,
        EVENT_PACK_DELETED,
        EVENT_PACK_MOVED_FOLDER,
        EVENT_PACK_UPDATED,
        SETTINGS_BIOMETRIC_LOCK,
        SETTINGS_PARENTAL_GATE
    } from '~/utils/constants';
    import {
        currentBottomOffset,
        goToFolderView,
        hideBarPlayer,
        hideLoading,
        onBackButton,
        playAudiobook,
        playPack,
        playStory,
        promptForFolderName,
        showAllPlayablePackStories,
        showBarPlayer,
        showLoading,
        showParentalGate,
        showSettings
    } from '~/utils/ui';
    import { getAudiobookResume, onAudiobookResumeChanged } from '~/utils/audiobook';
    import {
        colors,
        episodicCoverFill,
        folderBackgroundColor,
        fontScale,
        fonts,
        onEpisodicCoverFillChanged,
        onFolderBackgroundColorChanged,
        onPodcastModeChanged,
        podcastMode,
        screenWidthDips,
        windowInset
    } from '~/variables';

    import { request } from '@nativescript-community/perms';
    import ActionBarSearch from '@shared/components/ActionBarSearch.svelte';
    import IconButton from '@shared/components/IconButton.svelte';
    import { getBGServiceInstance } from '~/services/BgService';
    import { importService } from '~/services/importservice';
    import { getRealPath } from '~/utils';
    import { getCookiePoints } from '~/utils/cookie';
    import { isGrownUpsProtected } from '~/services/security';
    import { prefs } from '~/services/preferences';
    import { showActionMenu, showChoiceMenu } from '~/utils/menu';
    import EditNameActionBar from '~/components/common/EditNameActionBar.svelte';
    import RoundButton from '~/components/common/RoundButton.svelte';
    import type { GrownUpsAction } from '~/components/GrownUpsSheet.svelte';
    import { showSettings as showSettingsAfterGate } from '~/utils/ui/index.common';
    import { formatDuration } from '~/helpers/formatter';

    const textPaint = new Paint();
    const IMAGE_DECODE_WIDTH = Utils.layout.toDevicePixels(200);
    type ViewStyle = 'expanded' | 'condensed' | 'card';

    interface Item {
        type?: string;
        pack?: Pack;
        folder?: PackFolder;
        selected: boolean;
    }
</script>

<script lang="ts">
    // technique for only specific properties to get updated on store change
    const { mdi } = $fonts;
    let {
        colorBackground,
        colorError,
        colorOnBackground,
        colorOnSurfaceVariant,
        colorOnTertiaryContainer,
        colorOutline,
        colorPrimary,
        colorPrimaryContainer,
        colorSurface,
        colorSurfaceContainer,
        colorSurfaceContainerHigh,
        colorTertiaryContainer
    } = $colors;
    $: ({
        colorBackground,
        colorError,
        colorOnBackground,
        colorOnSurfaceVariant,
        colorOnTertiaryContainer,
        colorOutline,
        colorPrimary,
        colorPrimaryContainer,
        colorSurface,
        colorSurfaceContainer,
        colorSurfaceContainerHigh,
        colorTertiaryContainer
    } = $colors);
    const orientation = Application.orientation();
    const screenWidth = Math.round(screenWidthDips);

    export let folder: PackFolder = null;
    export let title = lc('my_stories');
    let folders: PackFolder[] = [];

    $: updateTitle(folder);

    function updateTitle(folder) {
        title = folder
            ? createNativeAttributedString({
                  spans: [
                      {
                          fontFamily: $fonts.mdi,
                          fontSize: 24,
                          color: folder.color || colorOutline,
                          text: 'mdi-folder  '
                      },
                      {
                          text: folder.name
                      }
                  ]
              })
            : lc('my_stories');
    }

    let packs: ObservableArray<Item> = null;
    let folderItems: ObservableArray<Item> = null;
    let nbPacks: number = 0;
    let showNoPack = false;
    let page: NativeViewElementNode<Page>;
    let collectionView: NativeViewElementNode<CollectionView>;
    let search: ActionBarSearch;

    const stepIndex = 1;

    let showSearch = false;
    let lastRefreshFilter = null;
    let editingTitle = false;

    let loading = false;

    const colWidth = null;
    let viewStyle: ViewStyle = ApplicationSettings.getString('packs_list_view_style', 'card') as ViewStyle;

    $: if (nbSelected > 0) search.unfocusSearch();
    $: condensed = viewStyle === 'condensed';

    async function refresh(force = true, filter?: string) {
        DEV_LOG && console.log('refresh', force);
        if (loading || (!force && lastRefreshFilter === filter)) {
            return;
        }
        lastRefreshFilter = filter;
        loading = true;
        try {
            DEV_LOG && console.log('refresh', filter);
            const r = await documentsService.packRepository.findPacks({ filter, folder, omitThoseWithFolders: true });

            folders = filter?.length || folder ? [] : await documentsService.folderRepository.findFolders();

            folderItems = new ObservableArray(
                folders
                    .filter((f) => f.count > 0)
                    .map(
                        (folder) =>
                            ({
                                folder,
                                selected: false
                            }) as any
                    )
            );
            packs = new ObservableArray(
                (folderItems.length ? [{ type: 'folders', selected: false }] : []).concat(
                    r.map(
                        (pack) =>
                            ({
                                pack,
                                selected: false
                            }) as any
                    )
                )
            );
            DEV_LOG && console.log('refresh done', filter, r.length);
            updateNoPack();

            // if (packs.length) {
            // await playPack(packs.getItem(0).pack);
            // }

            // if (DEV_LOG) {
            //     const component = (await import('~/components/PDFPreview.svelte')).default;
            //     await showModal({
            //         page: component,
            //         animated: true,
            //         fullscreen: true,
            //         props: {
            //             packs: [packs.getItem(0).doc]
            //         }
            //     });
            // }
            // await Promise.all(r.map((d) => d.pages[0]?.imagePath));
        } catch (error) {
            showError(error);
        } finally {
            loading = false;
        }
    }
    const refreshSimple = () => refresh();

    function updateNoPack() {
        nbPacks = packs?.length ?? 0;
        showNoPack = nbPacks === 0;
    }
    function onPackAdded(event: PackAddedEventData) {
        DEV_LOG && console.log('onPackAdded', nbPacks, folder, event.folder);
        if ((!event.folder && !folder) || folder?.id === event.folder?.id) {
            const index = packs?.findIndex((d) => !!d.pack);
            if (index !== -1) {
                packs?.splice(index, 0, {
                    pack: event.pack,
                    selected: false
                } as Item);
                collectionView?.nativeElement.scrollToIndex(index, false);
            } else {
                refresh();
            }
            updateNoPack();
        } else if (!folder && event.folder) {
            refresh();
        }
    }
    function onPackMovedFolder(event: PackMovedFolderEventData) {
        // TODO: for now we refresh otherwise the order might be lost
        DEV_LOG && console.log('onPackMovedFolder', folder?.id, event.folder?.id, event.oldFolderId);
        if (!folder && (!event.folder || !event.oldFolderId)) {
            // if (!event.folder) {
            //     const index = documents.findIndex(d=>d.doc && d.doc.id === event.object.id)
            //     if (index === -1) {
            //         documents.push
            //     }
            // }
            refresh();
        } else if (folder && (folder.id === event.folder?.id || folder.id === event.oldFolderId)) {
            refresh();
        }
    }
    function onPackUpdated(event: PackUpdatedEventData) {
        let index = -1;
        packs?.some((d, i) => {
            if (d.pack && d.pack.id === event.pack.id) {
                index = i;
                return true;
            }
        });
        DEV_LOG && console.log('onPackUpdated', event.pack.id, index);
        if (index >= 0) {
            const item = packs?.getItem(index);
            if (item) {
                item.pack = event.pack;
                packs.setItem(index, item);
            }
        }
    }
    function onFolderUpdated(event: FolderUpdatedEventData) {
        DEV_LOG && console.log('onFolderUpdated', event.folder);
        if (event.folder && folder && event.folder.id === folder?.id) {
            folder = event.folder;
        }
        let index = -1;
        folderItems?.some((d, i) => {
            if (d.folder && d.folder.id === event.folder.id) {
                index = i;
                return true;
            }
        });
        DEV_LOG && console.log('onFolderUpdated', event.folder, index);
        if (index >= 0) {
            const item = folderItems?.getItem(index);
            if (item) {
                item.folder = event.folder;
                folderItems.setItem(index, item);
            }
        }
    }
    async function onPacksDeleted(event: PackDeletedEventData) {
        try {
            if (!packs) {
                return;
            }
            for (let i = 0; i < event.packIds.length; i++) {
                const id = event.packIds[i];
                const index = packs.findIndex((item) => item.pack && item.pack.id === id);
                if (index !== -1) {
                    packs.splice(index, 1);
                    if (nbSelected > 0) {
                        nbSelected = Math.max(nbSelected - 1, 0);
                    }
                }
            }
            if (!folder && event.folders?.length) {
                for (let i = 0; i < event.folders.length; i++) {
                    const folderId = event.folders[i];
                    const index = folderItems.findIndex((item) => item.folder && item.folder.id === folderId);
                    if (index !== -1) {
                        const item = folderItems.getItem(index);
                        const res = await documentsService.folderRepository.findFolderById(folderId);
                        item.folder = res[0];
                        if (item.folder.count > 0) {
                            folderItems.setItem(index, folderItems.getItem(index));
                        } else {
                            folderItems.splice(index, 1);
                        }
                    }
                }
                if (folderItems.length === 0) {
                    packs.splice(0, 1);
                }
            }
            updateNoPack();
        } catch (error) {
            showError(error);
        }
    }

    let bottomOffset = 0;
    function onBottomOffsetAnimation({ animationArgs, offset }: EventData & { animationArgs: AnimationDefinition[]; offset }) {
        // DEV_LOG && console.log('onBottomOffsetAnimation', !!fabHolder, offset);
        bottomOffset = offset;
    }

    onMount(async () => {
        // if (!folder) {
        bottomOffset = currentBottomOffset;
        DEV_LOG && console.log('PackList', 'onMount', currentBottomOffset);
        Application.on('bottomOffsetAnimation', onBottomOffsetAnimation);
        // }
        if (__ANDROID__) {
            Application.android.on(Application.android.activityBackPressedEvent, onAndroidBackButton);
            // Application.android.on(Application.android.activityNewIntentEvent, onAndroidNewItent);
            // const intent = Application.android['startIntent'];
            // if (intent) {
            //     onAndroidNewItent({ intent } as any);
            // }
        }
        documentsService.on(EVENT_PACK_ADDED, onPackAdded);
        documentsService.on(EVENT_PACK_UPDATED, onPackUpdated);
        documentsService.on(EVENT_PACK_DELETED, onPacksDeleted);
        documentsService.on(EVENT_PACK_MOVED_FOLDER, onPackMovedFolder);
        documentsService.on(EVENT_FOLDER_UPDATED, onFolderUpdated);
    });
    onDestroy(() => {
        DEV_LOG && console.log('PackList', 'onDestroy');
        // if (!folder) {
        Application.off('bottomOffsetAnimation', onBottomOffsetAnimation);
        // }
        if (__ANDROID__) {
            Application.android.off(Application.android.activityBackPressedEvent, onAndroidBackButton);
            // Application.android.off(Application.android.activityNewIntentEvent, onAndroidNewItent);
        }
        documentsService.off(EVENT_PACK_UPDATED, onPackUpdated);
        documentsService.off(EVENT_PACK_ADDED, onPackAdded);
        documentsService.off(EVENT_PACK_DELETED, onPacksDeleted);
        documentsService.off(EVENT_PACK_MOVED_FOLDER, onPackMovedFolder);
        documentsService.off(EVENT_FOLDER_UPDATED, onFolderUpdated);
    });

    async function importPack(importPDFs = true) {
        DEV_LOG && console.log('importPack', importPDFs);
        try {
            const pickerResult = await openFilePicker({
                extensions: ['zip'],
                multipleSelection: true,
                pickerMode: 0,
                forceSAF: true
            });
            const files = pickerResult?.files;
            if (files?.length) {
                const confirmed = await confirm({
                    title: lc('import_files'),
                    message: lc('confirm_copy_file_import'),
                    okButtonText: lc('ok'),
                    cancelButtonText: lc('cancel')
                });
                if (confirmed) {
                    showLoading('loading');
                    DEV_LOG && console.log('importContentFromFiles', files);
                    await importService.importContentFromFiles(
                        files.map((f) => ({ filePath: getRealPath(f) })),
                        folder?.id
                    );
                }
            }
        } catch (error) {
            showError(error);
        } finally {
            hideLoading();
        }
    }
    async function downloadPack() {
        DEV_LOG && console.log('downloadPack');
        try {
            const component = (await import('~/components/RemoteList.svelte')).default;
            const toDownload: RemoteContent = await showModal({
                page: component,
                fullscreen: true
            });
            DEV_LOG && console.log('toDownload', toDownload);
            if (toDownload) {
                await downloadStories(toDownload, folder?.id);
            }
        } catch (error) {
            showError(error);
        }
    }

    // the gate comes first, then the sheet that leads to everything that is for the parents
    // a lock when something asks before the grown-ups area opens, a menu when it opens right away
    let protectedArea = isGrownUpsProtected();
    const updateProtectedArea = () => (protectedArea = isGrownUpsProtected());
    prefs.on(`key:${SETTINGS_PARENTAL_GATE}`, updateProtectedArea);
    prefs.on(`key:${SETTINGS_BIOMETRIC_LOCK}`, updateProtectedArea);
    onDestroy(() => {
        prefs.off(`key:${SETTINGS_PARENTAL_GATE}`, updateProtectedArea);
        prefs.off(`key:${SETTINGS_BIOMETRIC_LOCK}`, updateProtectedArea);
    });

    async function openGrownUps() {
        try {
            if (!(await showParentalGate())) {
                return;
            }
            const component = (await import('~/components/GrownUpsSheet.svelte')).default;
            const action: GrownUpsAction = await showBottomSheet({
                view: component as any
            });
            switch (action) {
                case 'download':
                    return downloadPack();
                case 'import':
                    return importPack();
                case 'podcasts':
                    return openPodcasts();
                case 'settings':
                    return showSettingsAfterGate();
            }
        } catch (error) {
            showError(error);
        }
    }

    async function openPodcasts() {
        try {
            const component = (await import('~/components/podcast/PodcastsList.svelte')).default;
            await showModal({ page: component, fullscreen: true });
        } catch (error) {
            showError(error);
        }
    }

    async function onNavigatedTo(e: NavigatedData) {
        try {
            if (!e.isBackNavigation) {
                await request('storage');
                await request('notification');
                const showFirstPresentation = ApplicationSettings.getBoolean('showFirstPresentation', true);
                if (showFirstPresentation) {
                    const result = await confirm({
                        title: lc('welcome'),
                        message: lc('first_presentation'),
                        okButtonText: lc('add_source'),
                        cancelButtonText: lc('cancel')
                    });
                    if (result) {
                        const parentalGate = await showParentalGate();
                        if (!parentalGate) {
                            return;
                        }
                        // ApplicationSettings.remove(SETTINGS_REMOTE_SOURCES);
                        await showSettings({
                            subSettingsOptions: 'remote_sources'
                        });
                    }
                    ApplicationSettings.setBoolean('showFirstPresentation', false);
                }

                if (documentsService.started) {
                    refresh();
                } else {
                    documentsService.once('started', refreshSimple);
                }
            }
        } catch (error) {
            showError(error);
        }
    }
    let nbSelected = 0;
    function selectItem(item: Item) {
        if (!item.selected) {
            if (item.folder) {
                folderItems?.some((d, index) => {
                    if (d === item) {
                        nbSelected += d.folder.count;
                        d.selected = true;
                        folderItems.setItem(index, d);
                        return true;
                    }
                });
            } else {
                packs?.some((d, index) => {
                    if (d === item) {
                        nbSelected += 1;
                        DEV_LOG && console.log('selecting pack', nbSelected);
                        d.selected = true;
                        packs.setItem(index, d);
                        return true;
                    }
                });
            }
        }
    }

    function unselectItem(item: Item) {
        DEV_LOG && console.log('unselectItem', item);
        if (item.selected) {
            if (item.folder) {
                folderItems?.some((d, index) => {
                    if (d === item) {
                        nbSelected -= d.folder.count;
                        d.selected = false;
                        folderItems.setItem(index, d);
                        return true;
                    }
                });
            } else {
                packs?.some((d, index) => {
                    if (d === item) {
                        nbSelected -= 1;
                        d.selected = false;
                        packs.setItem(index, d);
                        return true;
                    }
                });
            }
        }
    }
    function unselectAll() {
        nbSelected = 0;
        if (packs) {
            packs.splice(0, packs.length, ...packs.map((i) => ({ ...i, selected: false })));
        }
        if (folderItems) {
            folderItems.splice(0, folderItems.length, ...folderItems.map((i) => ({ ...i, selected: false })));
        }
    }
    function selectAll() {
        let newCount = packs.length;
        if (packs) {
            packs.splice(0, packs.length, ...packs.map((i) => ({ ...i, selected: true })));
        }
        if (folderItems) {
            folderItems.splice(
                0,
                folderItems.length,
                ...folderItems.map((i) => {
                    newCount += i.folder.count;
                    return { ...i, selected: false };
                })
            );
        }
        nbSelected = newCount;
    }
    let ignoreTap = false;
    function onItemLongPress(item: Item, event?) {
        // if (event && event.ios && event.ios.state !== 1) {
        //     return;
        // }
        // if (event && event.ios) {
        //     ignoreTap = true;
        // }
        // console.log('onItemLongPress', item, Object.keys(event));
        if (item.selected) {
            unselectItem(item);
        } else {
            selectItem(item);
        }
    }
    const onItemTap = throttle(async function onItemTap(item: Item) {
        try {
            if (ignoreTap) {
                ignoreTap = false;
                return;
            }
            // console.log('onItemTap', event && event.ios && event.ios.state, selectedSessions.length);
            if (nbSelected > 0) {
                onItemLongPress(item);
            } else if (item.folder) {
                await goToFolderView(item.folder);
            } else {
                if (!($podcastMode && (await playAudiobook(item.pack)))) {
                    await playPack(item.pack);
                }
            }
        } catch (error) {
            showError(error);
        }
    }, 500);
    function onGoBack(data) {
        if (editingTitle) {
            if (data) {
                data.cancel = true;
            }
            editingTitle = false;
        }
    }
    function actionBarOnGoBack() {
        if (showSearch) {
            search.hideSearch();
        } else if (Frame.topmost().canGoBack()) {
            goBack();
        }
    }

    const onAndroidBackButton = (data: AndroidActivityBackPressedEventData) =>
        onBackButton(page?.nativeView, () => {
            if (nbSelected > 0) {
                data.cancel = true;
                unselectAll();
            } else {
                onGoBack(data);
            }
        });

    async function getSelectedPacks() {
        const selected: Pack[] = [];
        for (let index = 0; index < packs.length; index++) {
            const d = packs.getItem(index);
            if (d.selected) {
                if (d.pack) {
                    selected.push(d.pack);
                }
            }
        }
        for (let index = 0; index < folderItems.length; index++) {
            const d = folderItems.getItem(index);
            if (d.selected) {
                if (d.folder) {
                    selected.push(...(await documentsService.packRepository.findPacks({ folder: d.folder })));
                }
            }
        }
        return selected;
    }

    async function deleteSelectedPacks() {
        if (nbSelected > 0) {
            try {
                const result = await confirm({
                    title: lc('delete'),
                    message: lc('confirm_delete_packs', nbSelected),
                    okButtonText: lc('delete'),
                    cancelButtonText: lc('cancel')
                });
                if (result) {
                    const storyHandler = getBGServiceInstance().storyHandler;
                    const currentPack = storyHandler?.getPlayingPack();
                    const selectedPacks = await getSelectedPacks();
                    if (currentPack && selectedPacks.some((d) => d.id === currentPack.id)) {
                        storyHandler?.stopPlaying();
                    }
                    await importService.deletePacks(selectedPacks);
                }
            } catch (error) {
                showError(error);
            }
        }
    }
    // a native menu on the button: the three styles, the one in use is checked
    async function selectViewStyle(event) {
        try {
            const id = await showChoiceMenu(
                event.object as View,
                [
                    { id: 'card', title: lc('card'), icon: 'lucide-layout-grid' },
                    { id: 'expanded', title: lc('expanded'), icon: 'lucide-rows-3' },
                    { id: 'condensed', title: lc('condensed'), icon: 'lucide-list' }
                ],
                viewStyle
            );
            if (id) {
                viewStyle = id as ViewStyle;
                refreshCollectionView();
                ApplicationSettings.setString('packs_list_view_style', viewStyle);
            }
        } catch (error) {
            showError(error);
        }
    }

    function refreshCollectionView() {
        collectionView?.nativeView?.refresh();
    }
    onThemeChanged(refreshCollectionView);
    onPodcastModeChanged(refreshCollectionView);
    onEpisodicCoverFillChanged(refreshCollectionView);
    onAudiobookResumeChanged(refreshCollectionView);
    onFolderBackgroundColorChanged(refreshCollectionView);

    function getItemImageWidth(viewStyle) {
        switch (viewStyle) {
            case 'condensed':
                return 54 * $fontScale;
            case 'card':
                return null;
            default:
                return 94 * $fontScale;
        }
    }
    // a card is a square cover, the title on two lines and the badges under it
    const CARD_MARGIN = 8;
    const CARD_PADDING = 8;
    const CARD_TEXT_HEIGHT = 84;
    function getCardCoverSize() {
        return screenWidth / 2 - 2 * CARD_MARGIN - 2 * CARD_PADDING;
    }
    function getItemRowHeight(viewStyle, fontScale: number) {
        switch (viewStyle) {
            case 'condensed':
                return 100 * fontScale;
            case 'card':
                return getCardCoverSize() + 2 * CARD_PADDING + CARD_TEXT_HEIGHT * fontScale;
            default:
                return 150 * fontScale;
        }
    }
    function getFolderRowHeight(viewStyle) {
        switch (viewStyle) {
            case 'card':
                return screenWidth / 2;
            default:
                return 70;
        }
    }
    function getImageMargin(viewStyle) {
        switch (viewStyle) {
            case 'card':
                return CARD_PADDING;
            default:
                return 10;
        }
    }
    function getImageHorizontalAlignment(viewStyle) {
        switch (viewStyle) {
            case 'card':
                return 'stretch';
            default:
                return 'left';
        }
    }

    $: textPaint.color = colorOnBackground || 'black';
    $: textPaint.textSize = (condensed ? 12 : 15) * $fontScale;

    function onCanvasDraw(item: Item, { canvas, object }: { canvas: Canvas; object: CanvasView }) {
        const w = canvas.getWidth();
        const h = canvas.getHeight();
        const dx = 10 + getItemImageWidth(viewStyle) + 10;

        const progress = item.pack.isEpisodic ? getAudiobookResume(item.pack.id)?.progress : 0;
        if (progress) {
            if (viewStyle === 'card') {
                // a rounded bar on the bottom of the cover
                const barHeight = 8;
                const left = 2 * CARD_PADDING;
                const right = w - 2 * CARD_PADDING;
                const bottom = CARD_PADDING + getCardCoverSize() - CARD_PADDING;
                textPaint.color = isEInk ? 'white' : colorTertiaryContainer;
                canvas.drawRoundRect(left, bottom - barHeight, right, bottom, barHeight / 2, barHeight / 2, textPaint);
                textPaint.color = isEInk ? 'black' : colorPrimary;
                canvas.drawRoundRect(left, bottom - barHeight, left + (right - left) * progress, bottom, barHeight / 2, barHeight / 2, textPaint);
            } else {
                // a rounded bar under the text, inside the card
                const barHeight = 6;
                const left = dx;
                const right = w - 64;
                const bottom = h - 12;
                textPaint.color = isEInk ? 'white' : colorTertiaryContainer;
                canvas.drawRoundRect(left, bottom - barHeight, right, bottom, barHeight / 2, barHeight / 2, textPaint);
                textPaint.color = isEInk ? 'black' : colorPrimary;
                canvas.drawRoundRect(left, bottom - barHeight, left + (right - left) * progress, bottom, barHeight / 2, barHeight / 2, textPaint);
            }
        }

        // iconPaint.textSize = h / 2;

        if (viewStyle === 'card') {
            drawCardText(item, canvas, w);
            return;
        }
        // canvas.drawText('mdi-play-outline', (1 * dx) / 4, (6 * h) / 9, iconPaint);

        // a row: the cover on the left, the title, the description and the badges on the right
        const left = dx;
        const textWidth = w - dx - 14;
        const badgeHeight = 15 * $fontScale * 1.3 + 4;
        const hasProgress = item.pack.isEpisodic && !!getAudiobookResume(item.pack.id)?.progress;
        const badgesTop = h - 12 - badgeHeight - (hasProgress ? 14 : 0);
        textPaint.textSize = 18 * $fontScale;
        textPaint.fontWeight = 'bold';
        textPaint.color = isEInk ? 'black' : colorOnBackground;
        const title = new StaticLayout(item.pack.title, textPaint, textWidth, LayoutAlignment.ALIGN_NORMAL, 1, 0, true, 'end', textWidth, 2 * 24 * $fontScale);
        canvas.save();
        canvas.translate(left, 12);
        title.draw(canvas);
        canvas.restore();
        textPaint.fontWeight = 'normal';
        textPaint.textSize = (condensed ? 12 : 15) * $fontScale;
        const descriptionTop = 12 + Math.min(title.getHeight(), 2 * 24 * $fontScale) + 2;
        const descriptionHeight = badgesTop - 4 - descriptionTop;
        if (!condensed && item.pack.description && descriptionHeight > 18 * $fontScale) {
            textPaint.color = isEInk ? 'black' : colorOnSurfaceVariant;
            const description = new StaticLayout(item.pack.description, textPaint, textWidth, LayoutAlignment.ALIGN_NORMAL, 1, 0, true, 'end', textWidth, descriptionHeight);
            canvas.save();
            canvas.translate(left, descriptionTop);
            description.draw(canvas);
            canvas.restore();
        }
        textPaint.textSize = 15 * $fontScale;
        let x = left;
        if (item.pack.age) {
            x += drawBadge(canvas, item.pack.age + '+', x, badgesTop) + 8;
        }
        const infos = [
            item.pack.extra?.episodeCount ? lc('episodes', item.pack.extra.episodeCount) : null,
            item.pack.size && !isNaN(item.pack.size) ? filesize(item.pack.size, { output: 'string', round: 0 }) : null
        ].filter((info) => !!info);
        if (infos.length) {
            textPaint.color = isEInk ? 'black' : colorOnSurfaceVariant;
            const label = new StaticLayout(infos.join(' · '), textPaint, w - x - 14, LayoutAlignment.ALIGN_NORMAL, 1, 0, false, 'end', w - x - 14, 24 * $fontScale);
            canvas.save();
            canvas.translate(x, badgesTop + 2);
            label.draw(canvas);
            canvas.restore();
        }
    }

    /** pill with the text inside, a sticker (filled) or outlined on e-ink; returns its width */
    function drawBadge(canvas: Canvas, text: string, x: number, y: number) {
        textPaint.color = isEInk ? 'black' : colorOnTertiaryContainer;
        textPaint.fontWeight = 'bold';
        const layout = new StaticLayout(text, textPaint, 1000, LayoutAlignment.ALIGN_NORMAL, 1, 0, false);
        const paddingX = 10 * $fontScale;
        const width = layout.getLineWidth(0) + 2 * paddingX;
        const height = layout.getHeight() + 4;
        canvas.save();
        canvas.translate(x, y);
        if (isEInk) {
            textPaint.setStyle(Style.STROKE);
            textPaint.strokeWidth = 2;
            canvas.drawRoundRect(1, 1, width - 1, height - 1, height / 2, height / 2, textPaint);
            textPaint.setStyle(Style.FILL);
        } else {
            textPaint.color = colorTertiaryContainer;
            canvas.drawRoundRect(0, 0, width, height, height / 2, height / 2, textPaint);
        }
        canvas.translate(paddingX, 2);
        textPaint.color = isEInk ? 'black' : colorOnTertiaryContainer;
        layout.draw(canvas);
        canvas.restore();
        textPaint.fontWeight = 'normal';
        return width;
    }

    function drawCardText(item: Item, canvas: Canvas, w: number) {
        const left = 2 * CARD_PADDING;
        const top = 2 * CARD_PADDING + getCardCoverSize() + 2;
        textPaint.textSize = 18 * $fontScale;
        textPaint.fontWeight = 'bold';
        textPaint.color = isEInk ? 'black' : colorOnBackground;
        const title = new StaticLayout(item.pack.title, textPaint, w - 2 * left, LayoutAlignment.ALIGN_NORMAL, 1, 0, true, 'end', w - 2 * left, 2 * 24 * $fontScale);
        canvas.save();
        canvas.translate(left, top);
        title.draw(canvas);
        canvas.restore();
        textPaint.fontWeight = 'normal';
        textPaint.textSize = 15 * $fontScale;
        const badgesTop = top + Math.min(title.getHeight(), 2 * 24 * $fontScale) + 6;
        let x = left;
        if (item.pack.age) {
            x += drawBadge(canvas, item.pack.age + '+', x, badgesTop) + 8;
        }
        const episodeCount = item.pack.extra?.episodeCount;
        if (episodeCount) {
            textPaint.color = isEInk ? 'black' : colorOnSurfaceVariant;
            textPaint.fontWeight = 'bold';
            const label = new StaticLayout(lc('episodes', episodeCount), textPaint, w - x - left, LayoutAlignment.ALIGN_NORMAL, 1, 0, false);
            canvas.save();
            canvas.translate(x, badgesTop + 2);
            label.draw(canvas);
            canvas.restore();
            textPaint.fontWeight = 'normal';
        }
    }

    async function showSelectedOptions(event) {
        const options = [
            { icon: 'lucide-folder-input', id: 'move_folder', name: lc('move_folder') },
            { id: 'delete', name: lc('delete'), icon: 'lucide-trash-2', color: colorError }
        ];
        return showActionMenu({
            options,
            anchor: event.object,
            onClose: async (item) => {
                try {
                    switch (item.id) {
                        case 'select_all':
                            selectAll();
                            break;
                        case 'move_folder':
                            const selected = await getSelectedPacks();
                            let defaultFolder;
                            const folderName = await promptForFolderName(
                                defaultFolder,
                                Object.values(folders).filter((g) => g.name !== 'none')
                            );
                            DEV_LOG && console.log('folderName', folderName, selected.length);
                            if (typeof folderName === 'string') {
                                for (let index = 0; index < selected.length; index++) {
                                    const doc = selected[index];
                                    await doc.setFolder({ folderName: folderName === 'none' ? undefined : folderName });
                                }
                                unselectAll();
                            }

                            break;
                        case 'delete':
                            await deleteSelectedPacks();
                            unselectAll();
                            break;
                    }
                } catch (error) {
                    showError(error);
                }
            }
        });
    }

    async function showAllPodcastStories(item: Item) {
        try {
            const data = await showAllPlayablePackStories(item.pack, true);
            if (data?.story) {
                const storyHandler = getBGServiceInstance().storyHandler;
                const index = data.stories.findIndex((s) => s.id === data.story.id);
                storyHandler.playlist.splice(0, storyHandler.playlist.length, ...data.stories.slice(index).map((s) => ({ story: s })));
                playStory(data?.story as Story, true, false);
            }
        } catch (error) {
            showError(error);
        }
    }

    function itemTemplateSelector(item: Item, index, items) {
        if (item.type) {
            return item.type;
        }
        if (item.folder) {
            return 'folder';
        }
        return 'default';
    }
    function itemTemplateSpanSize(item: Item, index, items) {
        if (item.type !== 'folders' && (item.folder || viewStyle === 'card')) {
            return 1;
        }
        return 2;
    }

    async function pickFolderColor(event) {
        try {
            const ColorPickerView = (await import('~/components/common/ColorPickerView.svelte')).default;
            // const result: any = await showModal({ page: Settings, fullscreen: true, props: { position } });
            const anchorView = event.object as View;
            const color: string = await showPopover({
                backgroundColor: colorSurfaceContainer,
                vertPos: VerticalPosition.BELOW,
                horizPos: HorizontalPosition.RIGHT,
                view: ColorPickerView,
                anchor: anchorView,
                props: {
                    borderRadius: 10,
                    elevation: __ANDROID__ ? 3 : 0,
                    margin: 4,
                    width: screenWidthDips * 0.7,
                    backgroundColor: colorSurfaceContainer,
                    defaultColor: folder.color
                }
            });
            DEV_LOG && console.log('pickFolderColor', color);
            if (color) {
                await folder.save({ color });
                DEV_LOG && console.log('updating folder', folder);
                folder = folder; //for svelte to pick up change
            }
        } catch (error) {
            showError(error);
        }
    }

    const folderIconPaint = new Paint();
    folderIconPaint.setTextAlign(Align.CENTER);
    // a folder: its icon in a cookie (a circle on iOS and e-ink), the name and the count
    function onFolderCanvasDraw(item: Item, { canvas }: { canvas: Canvas; object: CanvasView }) {
        const w = canvas.getWidth();
        const h = canvas.getHeight();
        const { folder } = item;
        const accent = !$folderBackgroundColor && folder.color ? folder.color : colorPrimary;
        const iconRadius = 24;
        const iconCenterX = 14 + iconRadius;
        const iconCenterY = h / 2;
        if (!isEInk) {
            textPaint.color = colorPrimaryContainer;
            if (__ANDROID__) {
                const path = new Path();
                const points = getCookiePoints(iconCenterX, iconCenterY, iconRadius, 8);
                path.moveTo(points[0], points[1]);
                for (let index = 2; index < points.length; index += 2) {
                    path.lineTo(points[index], points[index + 1]);
                }
                path.close();
                canvas.drawPath(path, textPaint);
            } else {
                canvas.drawCircle(iconCenterX, iconCenterY, iconRadius, textPaint);
            }
        } else {
            textPaint.color = 'black';
            textPaint.setStyle(Style.STROKE);
            textPaint.strokeWidth = 2;
            canvas.drawCircle(iconCenterX, iconCenterY, iconRadius - 1, textPaint);
            textPaint.setStyle(Style.FILL);
        }
        folderIconPaint.fontFamily = 'lucide';
        folderIconPaint.textSize = 26;
        folderIconPaint.color = isEInk ? 'black' : accent;
        canvas.drawText('lucide-folder', iconCenterX, iconCenterY + 9, folderIconPaint);

        const dx = 2 * 14 + 2 * iconRadius - 4;
        textPaint.fontWeight = 'bold';
        textPaint.textSize = 18 * $fontScale;
        textPaint.color = isEInk ? 'black' : colorOnBackground;
        const title = new StaticLayout(folder.name, textPaint, w - dx - 10, LayoutAlignment.ALIGN_NORMAL, 1, 0, true, 'end', w - dx - 10, 24 * $fontScale);
        textPaint.fontWeight = 'normal';
        textPaint.textSize = 15 * $fontScale;
        textPaint.color = isEInk ? 'black' : colorOnSurfaceVariant;
        const caption = new StaticLayout(lc('packs_count', item.folder.count), textPaint, w - dx - 10, LayoutAlignment.ALIGN_NORMAL, 1, 0, true, 'end', w - dx - 10, 22 * $fontScale);
        const total = title.getHeight() + caption.getHeight();
        canvas.save();
        canvas.translate(dx, h / 2 - total / 2);
        title.draw(canvas);
        canvas.translate(0, title.getHeight());
        caption.draw(canvas);
        canvas.restore();
    }
    let firstLayout = true;
    function onLayoutChanged() {
        if (firstLayout) {
            firstLayout = false;
            const storyHandler = getBGServiceInstance().storyHandler;
            if (storyHandler?.pack) {
                showBarPlayer();
            } else {
                hideBarPlayer();
            }
        }
    }
</script>

<page
    bind:this={page}
    id="packList"
    actionBarHidden={true}
    on:navigatedTo={onNavigatedTo}
    on:navigatingFrom={() => search.unfocusSearch()}
    on:layoutChanged={onLayoutChanged}
    on:loaded={(e) => __IOS__ && updateTitle(folder)}>
    <gridlayout paddingLeft={$windowInset.left} paddingRight={$windowInset.right} rows="auto,auto,*,auto">
        <collectionView
            bind:this={collectionView}
            colWidth="50%"
            height="100%"
            ios:iosOverflowSafeArea={true}
            {itemTemplateSelector}
            items={packs}
            paddingBottom={Math.max($windowInset.bottom, BOTTOM_BUTTON_OFFSET) + bottomOffset}
            row={2}
            spanSize={itemTemplateSpanSize}
            width="100%">
            <Template key="folders" let:item>
                <collectionView
                    bind:this={collectionView}
                    colWidth={196}
                    height={84}
                    items={folderItems}
                    orientation="horizontal"
                    row={1}
                    rowHeight={84}
                    ios:iosOverflowSafeArea={true}
                    visibility={folders?.length ? 'visible' : 'collapsed'}>
                    <Template let:item>
                        <canvasview
                            backgroundColor={($folderBackgroundColor && item.folder.color) || isEInk ? 'transparent' : colorSurfaceContainer}
                            borderColor="black"
                            borderRadius={20}
                            borderWidth={isEInk ? 2 : 0}
                            margin="0 8 0 8"
                            rippleColor={colorSurface}
                            on:tap={() => onItemTap(item)}
                            on:longPress={(e) => onItemLongPress(item, e)}
                            on:draw={(e) => onFolderCanvasDraw(item, e)}>
                            <SelectedIndicator horizontalAlignment="right" margin={10} selected={item.selected} verticalAlignment="top" />
                            <!-- <SyncIndicator synced={item.doc._synced} visible={syncEnabled} /> -->
                            <!-- <PageIndicator horizontalAlignment="right" margin={10} text={item.doc.pages.length} /> -->
                        </canvasview>
                    </Template>
                </collectionView>
            </Template>
            <Template let:item>
                <canvasview
                    class="card"
                    backgroundColor={isEInk || viewStyle === 'card' ? 'transparent' : colorSurfaceContainer}
                    borderWidth={isEInk ? 2 : 0}
                    height={getItemRowHeight(viewStyle, $fontScale)}
                    on:tap={() => onItemTap(item)}
                    on:longPress={(e) => onItemLongPress(item, e)}
                    on:draw={(e) => onCanvasDraw(item, e)}>
                    <image
                        backgroundColor={isEInk ? null : item.pack.extra?.colors?.[0]}
                        borderRadius={16}
                        decodeWidth={IMAGE_DECODE_WIDTH}
                        failureImageUri="res://icon_not_found"
                        height={viewStyle === 'card' ? getCardCoverSize() : null}
                        horizontalAlignment={getImageHorizontalAlignment(viewStyle)}
                        margin={getImageMargin(viewStyle)}
                        rippleColor={colorSurface}
                        src={item.pack.getThumbnail()}
                        stretch={$episodicCoverFill && item.pack.isEpisodic ? 'aspectFill' : 'aspectFit'}
                        verticalAlignment={viewStyle === 'card' ? 'top' : 'center'}
                        width={getItemImageWidth(viewStyle)} />
                    <SelectedIndicator horizontalAlignment="left" margin={10} selected={item.selected} />
                    <IconButton
                        horizontalAlignment="right"
                        size={40}
                        text="mdi-podcast"
                        verticalAlignment={viewStyle === 'card' ? 'top' : 'bottom'}
                        visibility={item.pack.isEpisodic ? 'visible' : 'hidden'}
                        on:tap={() => showAllPodcastStories(item)} />
                </canvasview>
            </Template>
        </collectionView>
        <progress backgroundColor="transparent" busy={true} indeterminate={true} row={2} verticalAlignment="top" visibility={loading ? 'visible' : 'hidden'} />

        <!-- <gridlayout prop:bottomSheet rows={`90,${BAR_AUDIO_PLAYER_HEIGHT}`} width="100%"> -->
        <!-- <BarAudioPlayerWidget padding={2} row={1} /> -->
        <!-- </gridlayout> -->
        <!-- </bottomsheet> -->

        {#if showNoPack}
            <flexlayout
                flexDirection="column"
                horizontalAlignment="center"
                marginBottom="10%"
                paddingLeft={16}
                paddingRight={16}
                row={2}
                rowSpan={2}
                verticalAlignment="center"
                width="80%"
                transition:fade={{ duration: 200 }}>
                <nimage flexShrink={2} src="res://icon_star" />
                <label color={colorOnSurfaceVariant} flexShrink={0} fontSize={22} fontWeight="600" text={lc('no_pack_yet')} textAlignment="center" textWrap={true} />
            </flexlayout>
        {/if}

        <CActionBar modalWindow={showSearch} onGoBack={actionBarOnGoBack} onTitleTap={folder ? () => (editingTitle = true) : null} {title}>
            <mdbutton class="actionBarButton lucide" text="lucide-search" variant="text" on:tap={() => search.showSearch()} />
            {#if folder}
                <mdbutton class="actionBarButton lucide" text="lucide-palette" variant="text" on:tap={pickFolderColor} />
            {/if}
            <RoundButton accessibilityLabel={lc('look_of_list')} icon="lucide-layout-grid" margin="0 4 0 4" on:tap={selectViewStyle} />
            <RoundButton accessibilityLabel={lc('grown_ups')} icon={protectedArea ? 'lucide-lock' : 'lucide-menu'} margin="0 8 0 4" tonal={true} on:tap={throttle(() => openGrownUps(), 500)} />
            <ActionBarSearch bind:this={search} slot="center" {refresh} bind:visible={showSearch} />
        </CActionBar>
        <!-- {#if nbSelected > 0} -->
        {#if nbSelected > 0}
            <CActionBar forceCanGoBack={true} onGoBack={unselectAll} title={l('selected', nbSelected)} titleProps={{ maxLines: 1, autoFontSize: true }}>
                <!-- <mdbutton class="actionBarButton" text="mdi-share-variant" variant="text" visibility={nbSelected ? 'visible' : 'collapse'} on:tap={showImageExportPopover} /> -->
                <mdbutton class="actionBarButton lucide" text="lucide-ellipsis-vertical" variant="text" on:tap={showSelectedOptions} />
            </CActionBar>
        {/if}
        {#if editingTitle}
            <EditNameActionBar {folder} bind:editingTitle />
        {/if}
        {#if __IOS__}
            <absolutelayout backgroundColor={colorBackground} height={$windowInset.bottom} row={2} verticalAlignment="bottom" />
        {/if}
    </gridlayout>
</page>
