<script context="module" lang="ts">
    import { ObservableArray } from '@nativescript/core';
    import { Template } from '@nativescript-community/svelte-native/components';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import { CollectionView } from '@nativescript-community/ui-collectionview';
    import { TextField } from '@nativescript-community/ui-textfield';
    import { debounce } from '@nativescript/core/utils';
    import { showError } from '@shared/utils/showError';
    import { goBack } from '@shared/utils/svelte/ui';
    import PillButton from '~/components/common/PillButton.svelte';
    import ScreenHeader from '~/components/common/ScreenHeader.svelte';
    import { lang, lc } from '~/helpers/locale';
    import { isEInk } from '~/helpers/theme';
    import { createTitleCaption } from '~/utils/formattedString';
    import { PodcastSearchResult, searchPodcasts } from '~/services/podcast/podcastIndex';
    import { podcastService } from '~/services/podcasts';
    import { hideLoading, showLoading } from '~/utils/ui';
    import { actionBarButtonHeight, colors, fontScale, windowInset } from '~/variables';
</script>

<script lang="ts">
    let { colorOnBackground, colorOnSurfaceVariant, colorOutline, colorSurfaceContainer, colorSurfaceContainerHigh } = $colors;
    $: ({ colorOnBackground, colorOnSurfaceVariant, colorOutline, colorSurfaceContainer, colorSurfaceContainerHigh } = $colors);

    // what the search found, and the language it is filtered to (the api has no language filter: the feeds tell theirs)
    interface LanguageChip {
        code: string | null;
        label: string;
    }
    let found: PodcastSearchResult[] = null;
    let languageFilter: string = null;
    const results = new ObservableArray<PodcastSearchResult>();
    const chips = new ObservableArray<LanguageChip>();
    let shown = 0;
    let hasChips = false;
    let chipsView: NativeViewElementNode<CollectionView>;
    const baseLanguage = (language?: string) => language?.toLowerCase().split(/[-_]/)[0] || null;
    function getLanguages(list: PodcastSearchResult[]) {
        const counts = new Map<string, number>();
        list?.forEach((result) => {
            const code = baseLanguage(result.language);
            if (code) {
                counts.set(code, (counts.get(code) || 0) + 1);
            }
        });
        return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([code]) => code);
    }
    // the observable arrays are changed in place: the lists only update what moved
    function showResults() {
        const filtered = found ? found.filter((result) => !languageFilter || baseLanguage(result.language) === languageFilter) : [];
        results.splice(0, results.length, ...filtered);
        shown = filtered.length;
    }
    function showLanguages() {
        const languages = getLanguages(found);
        hasChips = languages.length > 1;
        chips.splice(0, chips.length, ...(hasChips ? [{ code: null, label: lc('all') }, ...languages.slice(0, 8).map((code) => ({ code, label: getLanguageName(code) }))] : []));
    }
    function setLanguage(code: string) {
        languageFilter = code;
        showResults();
        chipsView?.nativeView?.refreshVisibleItems();
    }
    function getSubtitle(result: PodcastSearchResult) {
        return [result.author || result.description, result.episodeCount ? lc('episodes', result.episodeCount) : null].filter((part) => !!part).join(' · ');
    }
    function getLanguageName(code: string) {
        try {
            return new Intl.DisplayNames([lang || 'en'], { type: 'language' }).of(code) || code.toUpperCase();
        } catch {
            return code.toUpperCase();
        }
    }
    let loading = false;
    let searched = false;
    let searchField: NativeViewElementNode<TextField>;
    let term = '';
    const searchLater = debounce((value: string) => search(true, value), 800);
    function clearSearch() {
        term = '';
        search(true, '');
    }
    function onTextChange(event: { value?: string }) {
        term = event.value || '';
        searchLater(term);
    }
    // only the answer to the last typed term is shown
    let currentTerm: string | undefined;

    async function search(force?: boolean, term?: string) {
        currentTerm = term;
        if (!term) {
            found = null;
            searched = false;
            loading = false;
            showLanguages();
            showResults();
            return;
        }
        loading = true;
        try {
            const result = await searchPodcasts(term);
            if (term === currentTerm) {
                found = result;
                // the language of the app when the feeds speak it
                const appLanguage = baseLanguage(lang);
                languageFilter = getLanguages(result).includes(appLanguage) ? appLanguage : null;
                showLanguages();
                showResults();
                searched = true;
            }
        } catch (error) {
            if (term === currentTerm) {
                showError(error);
            }
        } finally {
            if (term === currentTerm) {
                loading = false;
            }
        }
    }

    // the text field only takes the focus once the page is on screen
    function onNavigatedTo() {
        searchField?.nativeView?.focus();
    }

    async function subscribe(result: PodcastSearchResult) {
        showLoading(lc('loading'));
        let added = false;
        try {
            await podcastService.addByUrl(result.feedUrl);
            added = true;
        } catch (error) {
            showError(error);
        } finally {
            await hideLoading();
        }
        // on iOS the loading overlay is presented above the frame, which then ignores a back navigation
        if (added) {
            goBack();
        }
    }
</script>

<page actionBarHidden={true} on:navigatedTo={onNavigatedTo}>
    <gridlayout paddingLeft={$windowInset.left} paddingRight={$windowInset.right} rows="auto,*">
        <collectionView items={results} row={1} rowHeight={104 * $fontScale} android:paddingBottom={$windowInset.bottom}>
            <Template let:item>
                <gridlayout
                    backgroundColor={isEInk ? 'white' : colorSurfaceContainer}
                    borderColor="black"
                    borderRadius={24}
                    borderWidth={isEInk ? 2 : 0}
                    columns="72,*,auto"
                    margin="4 16 4 16"
                    padding={14}
                    on:tap={() => subscribe(item)}>
                    <image borderRadius={16} decodeWidth={200} height={72} src={item.image} stretch="aspectFill" width={72} />
                    <label
                        col={1}
                        formattedText={createTitleCaption({
                            caption: getSubtitle(item),
                            captionColor: isEInk ? 'black' : colorOnSurfaceVariant,
                            captionSize: 15 * $fontScale,
                            title: item.title,
                            titleColor: isEInk ? 'black' : colorOnBackground,
                            titleSize: 20 * $fontScale,
                            titleWeight: 'bold'
                        })}
                        lineBreak="end"
                        marginLeft={12}
                        maxLines={3}
                        verticalAlignment="center" />
                    <PillButton col={2} icon="lucide-plus" kind="filled" margin="0 0 0 8" size={52} text={lc('add')} verticalAlignment="center" on:tap={() => subscribe(item)} />
                </gridlayout>
            </Template>
        </collectionView>
        {#if loading}
            <activityindicator busy={true} height={$actionBarButtonHeight} horizontalAlignment="center" row={1} verticalAlignment="center" width={$actionBarButtonHeight} />
        {:else if searched && shown === 0}
            <label color={colorOnSurfaceVariant} fontSize={22} fontWeight="600" horizontalAlignment="center" row={1} text={lc('no_results')} verticalAlignment="center" />
        {/if}
        <!-- header: back, the title and the subtitle, the search field, the languages and the count of the shows found -->
        <stacklayout marginTop={$windowInset.top}>
            <ScreenHeader onBack={() => goBack()} subtitle={lc('find_shows_for_your_child')} title={lc('podcasts')} />
            <gridlayout
                backgroundColor={isEInk ? 'white' : colorSurfaceContainerHigh}
                borderColor="black"
                borderRadius={28}
                borderWidth={isEInk ? 2 : 0}
                columns="auto,*"
                height={56}
                margin="16 16 8 16">
                <label class="lucide" color={isEInk ? 'black' : colorOnSurfaceVariant} fontSize={24} margin="0 0 0 16" text="lucide-search" verticalAlignment="center" />
                <textfield
                    bind:this={searchField}
                    backgroundColor="transparent"
                    col={1}
                    color={isEInk ? 'black' : colorOnBackground}
                    fontSize={18 * $fontScale}
                    height={56}
                    margin="0 12 0 8"
                    padding={0}
                    placeholder={lc('search_podcast')}
                    returnKeyType="search"
                    text={term}
                    variant="none"
                    verticalAlignment="center"
                    on:returnPress={() => search(true, term)}
                    on:textChange={onTextChange} />
                <label
                    class="lucide"
                    accessibilityLabel={lc('clear')}
                    col={1}
                    color={isEInk ? 'black' : colorOnSurfaceVariant}
                    fontSize={24}
                    height={48}
                    horizontalAlignment="right"
                    text="lucide-x"
                    textAlignment="center"
                    verticalTextAlignment="middle"
                    visibility={term ? 'visible' : 'collapse'}
                    width={48}
                    on:tap={clearSearch} />
            </gridlayout>
            <collectionView bind:this={chipsView} colWidth="auto" height={56} items={chips} orientation="horizontal" paddingLeft={16} rowHeight={56} visibility={hasChips ? 'visible' : 'collapse'}>
                <Template let:item>
                    <PillButton
                        kind={(languageFilter ?? null) === item.code ? 'filled' : 'tonal'}
                        margin="4 8 4 0"
                        selected={(languageFilter ?? null) === item.code}
                        text={item.label}
                        on:tap={() => setLanguage(item.code)} />
                </Template>
            </collectionView>
            <label
                color={isEInk ? 'black' : colorOutline}
                fontSize={14 * $fontScale}
                fontWeight="700"
                margin="4 24 8 24"
                text={searched ? lc('shows_found', shown).toUpperCase() : ''}
                visibility={searched && shown ? 'visible' : 'collapse'} />
        </stacklayout>
    </gridlayout>
</page>
