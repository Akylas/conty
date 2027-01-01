<script lang="ts">
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import type { AppBar } from '@nativescript-community/ui-appbar';
    import { lc } from '~/helpers/locale';
    import { isEInk } from '~/helpers/theme';
    import { BACK_ICON } from '~/utils/icons';
    import { colors } from '~/variables';

    export let title: string;
    export let subtitle: string = null;
    export let onBack: () => void;
    export let backIcon = BACK_ICON;
    export let backLabel = lc('back');
    /** false on the root screen: no back button */
    export let canGoBack = true;
    /** the root of a modal frame: iOS has no system back button there, the button is a bar item */
    export let modal = false;
    /** a large title that collapses on scroll, the content scrolls under the bar */
    export let large = true;
    /** the id of the scrolling view of the page the bar follows */
    export let scrollTargetId: string = undefined;

    let bar: NativeViewElementNode<AppBar>;
    /** closes the search of the bar: true when there was one to close (a back button handler) */
    export function closeSearch() {
        return !!bar?.nativeView?.closeSearch();
    }
    export function isSearchExpanded() {
        return !!bar?.nativeView?.searchExpanded;
    }

    let { colorBackground, colorOnBackground, colorOnSurfaceVariant } = $colors;
    $: ({ colorBackground, colorOnBackground, colorOnSurfaceVariant } = $colors);
</script>

<!-- the native bar of a screen (ui-appbar): a large title collapsing on scroll, the content scrolling under it with a blur. The buttons (the default slot) are `<appBarItem>`s -->
<appBar
    bind:this={bar}
    backgroundColor={colorBackground}
    color={isEInk ? 'black' : colorOnBackground}
    scrollBehavior="lift"
    {scrollTargetId}
    size={large ? 'large' : 'small'}
    {subtitle}
    subtitleFontSize={16}
    {title}
    titleFontWeight="bold"
    translucent={!isEInk}
    {...$$restProps}
    on:searchCancel
    on:searchChange
    on:searchExpandedChange
    on:searchSubmit
    on:titleTap>
    {#if canGoBack}
        {#if modal && __IOS__}
            <appBarItem class="screenBarIcon" icon={'font://' + backIcon} ios.position="left" text={backLabel} on:tap={onBack} />
        {:else}
            <navigationButton class="screenBarIcon" icon={'font://' + backIcon} text={backLabel} on:tap={onBack} />
        {/if}
    {/if}
    <slot />
</appBar>
