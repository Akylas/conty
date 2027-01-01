<script context="module" lang="ts">
    import { Canvas, CanvasView, LayoutAlignment, Paint, StaticLayout } from '@nativescript-community/ui-canvas';
    import { CollectionView } from '@nativescript-community/ui-collectionview';
    import { createNativeAttributedString } from '@nativescript-community/ui-label';
    import { showBottomSheet } from '@nativescript-community/ui-bottomsheet/svelte';
    import type { AppBarSearchEventData } from '@nativescript-community/ui-appbar';
    import { ApplicationSettings, File, NavigatedData, ObservableArray, Page, Utils } from '@nativescript/core';
    import { debounce } from '@nativescript/core/utils';
    import { showError } from '@shared/utils/showError';
    import { closeModal, fade } from '@shared/utils/svelte/ui';
    import { onDestroy, onMount } from 'svelte';
    import { Template } from '@nativescript-community/svelte-native/components';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import ScreenBar from '~/components/common/ScreenBar.svelte';
    import PillButton from '~/components/common/PillButton.svelte';
    import { syncObservableArray } from '~/utils/observableArray';
    import SelectedIndicator from '~/components/common/SelectedIndicator.svelte';
    import { getFreeStorageBytes } from '~/utils/storage';
    import { filesize } from 'filesize';
    import { l, lc } from '~/helpers/locale';
    import { colorTheme, isEInk, onThemeChanged } from '~/helpers/theme';
    import { RemoteContent, RemoteContentProvider } from '~/models/Pack';
    import { request } from '~/services/api';
    import { documentsService } from '~/services/documents';
    import { RMUH_URL, SETTINGS_REMOTE_SOURCES } from '~/utils/constants';
    import { showSettings } from '~/utils/ui';
    import { actionBarButtonHeight, colors, fontScale, windowInset } from '~/variables';
    import { openUrl } from '@akylas/nativescript/utils';
    import { confirm } from '@nativescript-community/ui-dialogs';
    import { AWebView } from '@nativescript-community/ui-webview';

    const textPaint = new Paint();
    const IMAGE_DECODE_WIDTH = Utils.layout.toDevicePixels(200);
</script>

<script lang="ts">
    // technique for only specific properties to get updated on store change
    let { colorOnBackground, colorPrimaryContainer } = $colors;
    $: ({
        colorError,
        colorOnBackground,
        colorOnPrimaryContainer,
        colorOnSecondary,
        colorOnSurfaceVariant,
        colorOutline,
        colorOutlineVariant,
        colorPrimary,
        colorPrimaryContainer,
        colorSurface,
        colorSurfaceContainer,
        colorSurfaceContainerHigh,
        colorSurfaceContainerLow
    } = $colors);

    interface Item {
        pack: RemoteContent;
        selected: boolean;
    }
    let packs: ObservableArray<Item> = null;
    let filteredPacks: ObservableArray<Item> = null;
    let nbPacks: number = 0;
    let lastRefreshFilter = null;
    let showNoPack = false;
    let page: NativeViewElementNode<Page>;
    let collectionView: NativeViewElementNode<CollectionView>;
    let webView: NativeViewElementNode<AWebView>;
    let screenBar: ScreenBar;
    let loading = false;
    // the chips: the sources, then the button to add one (no source)
    const sourceChips = new ObservableArray<RemoteContentProvider | null>();
    let sourcesChipsView: NativeViewElementNode<CollectionView>;
    function loadSources() {
        const sources = JSON.parse(ApplicationSettings.getString(SETTINGS_REMOTE_SOURCES, '[]')) as RemoteContentProvider[];
        syncObservableArray<RemoteContentProvider | null>(sourceChips, [...sources, null], (source) => source?.url ?? null);
        return sources;
    }
    let currentRemoteSource: RemoteContentProvider = loadSources()[0];

    let freeStorage: string = null;
    let usedStorage: string = null;
    let usedRatio = 0;
    async function updateStorage() {
        const free = getFreeStorageBytes();
        if (free === undefined) {
            return;
        }
        const packs = await documentsService.packRepository.findPacks({});
        const used = packs.reduce((acc, pack) => acc + (pack.size && !isNaN(pack.size) ? pack.size : 0), 0);
        freeStorage = filesize(free, { output: 'string', round: 0 });
        usedStorage = filesize(used, { output: 'string', round: 1 });
        usedRatio = used / (used + free);
    }

    const viewStyle: string = ApplicationSettings.getString('packs_list_view_style', 'normal');
    const condensed = viewStyle === 'condensed';
    // let items: ObservableArray<{
    //     doc: Pack; selected: boolean
    // }> = null;

    function updateFiltered(filter: string) {
        if (filter) {
            filteredPacks = packs?.filter((d) => d.pack.title.toLowerCase().indexOf(filter) !== -1 || d.pack.description.toLowerCase().indexOf(filter) !== -1);
        } else {
            filteredPacks = packs;
        }
    }
    let useWebView = false;
    async function refresh(force = true, filter?: string) {
        if (loading || !currentRemoteSource || (!force && lastRefreshFilter === filter)) {
            return;
        }
        useWebView = !currentRemoteSource.url.endsWith('.json');
        if (useWebView) {
            return;
        }
        lastRefreshFilter = filter;
        loading = true;

        try {
            if (force || !packs) {
                const r = await request({
                    method: 'GET',
                    url: currentRemoteSource.url
                });
                if (!r.data) {
                    throw new Error(lc('remote_source_wrong_format'));
                }
                DEV_LOG && console.log('got remote packs', r.data.length);
                packs = new ObservableArray(
                    r.data.map((pack) => ({
                        pack,
                        selected: false
                    }))
                );
            }
            loading = false;
            updateFiltered(filter);
            updateNoPack();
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

    onMount(() => {
        DEV_LOG && console.log('RemoteList', 'onMount');
        // refresh();
    });
    onDestroy(() => {
        DEV_LOG && console.log('RemoteList', 'onDestroy');
    });

    async function onNavigatedTo(e: NavigatedData) {
        DEV_LOG && console.log('onNavigatedTo');
        currentRemoteSource = loadSources()[0];
        updateStorage();
        if (documentsService.started) {
            refresh();
        } else {
            documentsService.once('started', refreshSimple);
        }
    }

    async function onItemTap(item: Item) {
        try {
            if (item.pack.download.startsWith('https://mega.nz/')) {
                const result = await confirm({
                    message: lc('need_download_browser'),
                    okButtonText: lc('open'),
                    cancelButtonText: lc('cancel')
                });
                if (result) {
                    openUrl(item.pack.download);
                }
                return;
            }
            if (!item.pack.download.endsWith('.zip')) {
                const component = (await import('~/components/DownloadWebview.svelte')).default;
                const actualUrl = await showBottomSheet({
                    view: component,
                    props: {
                        url: item.pack.download
                    }
                });
                DEV_LOG && console.log('actualUrl', actualUrl);
                if (actualUrl) {
                    item.pack.download = actualUrl;
                    //wait a bit because closeModal would not work because of the precedent closeBottomSheet
                    // await timeout(1500);
                    closeModal(item.pack);
                }
            } else {
                closeModal(item.pack);
            }
        } catch (error) {
            showError(error);
        }
    }

    function refreshCollectionView() {
        collectionView?.nativeView?.refresh();
    }
    onThemeChanged(refreshCollectionView);

    // a row of the design: a 64 cover, the title on two lines, the description, on a tonal card
    function getItemImageHeight(viewStyle) {
        return 64 * $fontScale;
    }
    function getItemRowHeight(viewStyle) {
        return 104;
    }
    function getImageMargin(viewStyle) {
        return 12;
    }
    function selectSourceChip(source: RemoteContentProvider) {
        if (source !== currentRemoteSource) {
            currentRemoteSource = source;
            sourcesChipsView?.nativeView?.refreshVisibleItems();
            refresh();
        }
    }

    $: textPaint.color = colorOnBackground || 'black';
    $: textPaint.textSize = (condensed ? 11 : 14) * $fontScale;

    function onCanvasDraw(item: Item, { canvas }: { canvas: Canvas; object: CanvasView }) {
        const w = canvas.getWidth();
        const h = canvas.getHeight();
        const dx = 12 + getItemImageHeight(viewStyle) + 14;
        const textWidth = w - dx - 14;
        textPaint.textSize = 18 * $fontScale;
        textPaint.fontWeight = 'bold';
        textPaint.color = isEInk ? 'black' : colorOnBackground;
        const title = new StaticLayout(item.pack.title, textPaint, textWidth, LayoutAlignment.ALIGN_NORMAL, 1, 0, true, 'end', textWidth, 2 * 24 * $fontScale);
        textPaint.fontWeight = 'normal';
        textPaint.textSize = 15 * $fontScale;
        textPaint.color = isEInk ? 'black' : colorOnSurfaceVariant;
        const titleHeight = Math.min(title.getHeight(), 2 * 24 * $fontScale);
        const description = new StaticLayout(item.pack.description || '', textPaint, textWidth, LayoutAlignment.ALIGN_NORMAL, 1, 0, true, 'end', textWidth, Math.max(h - 24 - titleHeight, 0));
        canvas.save();
        canvas.translate(dx, (h - titleHeight - Math.min(description.getHeight(), h - 24 - titleHeight)) / 2);
        title.draw(canvas);
        canvas.translate(0, titleHeight);
        description.draw(canvas);
        canvas.restore();
    }

    async function addSource() {
        try {
            await showSettings(
                {
                    subSettingsOptions: 'remote_sources'
                },
                {
                    frame: 'download'
                }
            );
        } catch (error) {
            showError(error);
        }
    }
    function onGoBack() {
        if (!screenBar?.closeSearch()) {
            closeModal();
        }
    }
    // the native search of the bar: the list is filtered once the typing stops
    const onSearchChange = debounce((event: AppBarSearchEventData) => refresh(false, event.text?.length >= 2 ? event.text : null), 500);

    function callJSFunction<T>(method: string, ...args) {
        // DEV_LOG && console.log('callJSFunction', method, `${method}(${args ? args.map((s) => (typeof s === 'string' ? `"${s}"` : s)).join(',') : ''})`);
        const nView = webView?.nativeView;
        if (!nView) {
            return;
        }
        try {
            return nView.executeJavaScript<T>(`${method}(${args ? args.map((s) => (typeof s === 'string' ? `"${s}"` : s)).join(',') : ''})`);
        } catch (err) {
            showError(err);
        }
    }

    // `loadJavaScriptFile` goes through the plugin bridge, which appends a <script> element and gets blocked by the site CSP.
    // `executeJavaScript` maps to `evaluateJavascript`, which is not subject to the page CSP.
    async function injectExtractor() {
        const nView = webView?.nativeView;
        if (!nView) {
            return;
        }
        const filepath = nView.resolveLocalResourceFilePath('~/assets/webview/rmuhInjection.js');
        if (!filepath) {
            return;
        }
        await nView.executeJavaScript(await File.fromPath(filepath).readText());
    }

    async function onLoadFinished({ url }: { url }) {
        DEV_LOG && console.log('onLoadFinished', url);
        try {
            if (url?.startsWith(RMUH_URL)) {
                await injectExtractor();
            }
        } catch (error) {
            console.error(error, error.stack);
        }
    }

    async function onLoadStarted({ url }: { url }) {
        DEV_LOG && console.log('onLoadStarted', url);
        // iOS does not run the navigation policy hook for a server redirect, it reports it here instead
        if (__IOS__ && pendingRmuhPack && url && !url.startsWith(RMUH_URL)) {
            await closeWithRmuhPack(url);
        }
    }

    function onWebViewLoaded() {
        DEV_LOG && console.log('onWebViewLoaded');
        // download links use target="_blank", which on iOS would open a separate popup WKWebView presented
        // modally. Cancelling the navigation there would leave an empty modal on screen, so keep every
        // navigation in this webview. Set imperatively: the plugin svelte typings don't expose it yet.
        if (webView?.nativeView) {
            webView.nativeView.supportPopups = false;
        }
    }

    // a `/download/` link redirects to the real (public) file url. We grab the metadata when the link is
    // tapped, let the navigation run, then close with the metadata + the url it redirected to.
    let pendingRmuhPack: Promise<any> = null;

    async function closeWithRmuhPack(download: string) {
        const pending = pendingRmuhPack;
        pendingRmuhPack = null;
        try {
            const pack = await pending;
            DEV_LOG && console.log('closeWithRmuhPack', download, JSON.stringify(pack));
            if (pack?.error) {
                throw new Error(pack.error);
            }
            closeModal({ ...pack, download });
        } catch (error) {
            showError(error);
        }
    }
    function onShouldOverrideUrlLoading(args: { url; httpMethod; cancel }) {
        DEV_LOG && console.log('onShouldOverrideUrlLoading', args.url, currentRemoteSource.url);
        if (args.url.startsWith('https://js.stripe.com/') || args.url.startsWith('https://m.stripe.com/')) {
            args.cancel = true;
        } else if (currentRemoteSource.url.startsWith(RMUH_URL) && args.url.startsWith(RMUH_URL + '/download/')) {
            pendingRmuhPack = callJSFunction<string>('__extractRmuhCardFromDownload', args.url)?.then(JSON.parse);
        } else if (pendingRmuhPack && !args.url.startsWith(RMUH_URL)) {
            args.cancel = true;
            closeWithRmuhPack(args.url);
        }
    }
</script>

<frame id="download">
    <appPage bind:this={page} id="remoteList" on:navigatedTo={onNavigatedTo} on:navigatingFrom={() => Utils.dismissSoftInput()}>
        <ScreenBar
            modal={true}
            bind:this={screenBar}
            backIcon="lucide-x"
            backLabel={lc('close')}
            onBack={onGoBack}
            large={!useWebView}
            scrollTargetId={useWebView ? undefined : 'remotePacksList'}
            searchable={!useWebView}
            title={lc('download_stories')}
            on:searchCancel={() => refresh(false, null)}
            on:searchChange={onSearchChange}>
            <appBarItem class="screenBarIcon" icon="font://lucide-settings" text={lc('add_source')} on:tap={addSource} />
        </ScreenBar>
        <gridlayout paddingLeft={$windowInset.left} paddingRight={$windowInset.right} rows="auto,auto,*,auto">
            <gridlayout row={1} rows="56,auto" visibility={currentRemoteSource ? 'visible' : 'collapse'}>
                <collectionView
                    bind:this={sourcesChipsView}
                    colWidth="auto"
                    height={56}
                    itemTemplateSelector={(item) => (item ? 'source' : 'add')}
                    items={sourceChips}
                    orientation="horizontal"
                    paddingLeft={12}
                    rowHeight={56}>
                    <Template key="source" let:item>
                        <PillButton
                            kind={item === currentRemoteSource ? 'filled' : 'tonal'}
                            margin="4 8 4 0"
                            selected={item === currentRemoteSource}
                            text={item.name}
                            on:tap={() => selectSourceChip(item)} />
                    </Template>
                    <Template key="add">
                        <PillButton accessibilityLabel={lc('add_source')} icon="lucide-plus" kind="outline" margin="4 8 4 0" on:tap={addSource} />
                    </Template>
                </collectionView>
                <!-- the storage meter: what the stories use and what is left on the phone -->
                <gridlayout columns="*,auto" margin="4 20 8 20" row={1} rows="auto,auto" visibility={freeStorage ? 'visible' : 'collapse'}>
                    <label color={isEInk ? 'black' : colorOnSurfaceVariant} fontSize={14 * $fontScale} text={`${lc('on_this_phone')}: ${usedStorage}`} />
                    <label col={1} color={isEInk ? 'black' : colorOnSurfaceVariant} fontSize={14 * $fontScale} text={`${freeStorage} ${lc('free')}`} />
                    <progress
                        backgroundColor={isEInk ? 'white' : colorSurfaceContainerHigh}
                        borderColor="black"
                        borderRadius={isEInk ? 0 : 3}
                        borderWidth={isEInk ? 2 : 0}
                        colSpan={2}
                        color={isEInk ? 'black' : colorPrimary}
                        height={isEInk ? 16 : 6}
                        margin="6 0 0 0"
                        maxValue={100}
                        padding={0}
                        row={1}
                        value={usedRatio * 100} />
                </gridlayout>
            </gridlayout>
            <!-- {/if} -->
            <awebview
                bind:this={webView}
                android:marginBottom={$windowInset.bottom}
                debugMode={!PRODUCTION}
                domStorage={true}
                row={2}
                src={currentRemoteSource?.url}
                userAgent="Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:148.0) Gecko/20100101 Firefox/148.0"
                visibility={useWebView ? 'visible' : 'hidden'}
                webConsoleEnabled={!PRODUCTION}
                on:loadFinished={onLoadFinished}
                on:loadStarted={onLoadStarted}
                on:loaded={onWebViewLoaded}
                on:shouldOverrideUrlLoading={onShouldOverrideUrlLoading} />
            <collectionView
                bind:this={collectionView}
                id="remotePacksList"
                iosOverflowSafeArea={true}
                items={filteredPacks}
                row={2}
                rowHeight={getItemRowHeight(viewStyle) * $fontScale}
                visibility={useWebView ? 'hidden' : 'visible'}
                android:paddingBottom={$windowInset.bottom}>
                <Template let:item>
                    <canvasview
                        class="card"
                        backgroundColor={isEInk ? 'transparent' : colorSurfaceContainer}
                        borderColor="black"
                        borderRadius={24}
                        borderWidth={isEInk ? 2 : 0}
                        on:tap={() => onItemTap(item)}
                        on:draw={(e) => onCanvasDraw(item, e)}>
                        <image
                            borderRadius={16}
                            decodeWidth={IMAGE_DECODE_WIDTH}
                            horizontalAlignment="left"
                            marginBottom={getImageMargin(viewStyle)}
                            marginLeft={12}
                            marginTop={getImageMargin(viewStyle)}
                            src={item.pack.thumbs.medium}
                            stretch="aspectFill"
                            width={getItemImageHeight(viewStyle)} />
                        <SelectedIndicator horizontalAlignment="left" margin={10} selected={item.selected} />
                    </canvasview>
                </Template>
            </collectionView>
            {#if showNoPack || !currentRemoteSource || loading}
                <flexlayout flexDirection="column" horizontalAlignment="center" paddingLeft={16} paddingRight={16} row={2} verticalAlignment="center" width="80%" transition:fade={{ duration: 200 }}>
                    <image flexShrink={2} src="res://icon_star" visibility={!loading ? 'visible' : 'collapse'} />
                    <activityindicator busy={loading} height={$actionBarButtonHeight} verticalAlignment="middle" visibility={loading ? 'visible' : 'collapse'} width={$actionBarButtonHeight} />
                    <label
                        color={colorOnSurfaceVariant}
                        flexShrink={0}
                        fontSize={19}
                        text={loading ? lc('loading') : !currentRemoteSource ? lc('no_remote_source') : lc('please_refresh')}
                        textAlignment="center"
                        textWrap={true} />
                    <mdbutton text={lc('add_source')} visibility={!currentRemoteSource ? 'visible' : 'collapse'} on:tap={addSource} />
                </flexlayout>
            {/if}
        </gridlayout>
    </appPage>
</frame>
