<script lang="ts">
    import { AccessibilityRole } from '@nativescript/core';
    import CookieIcon from '~/components/common/CookieIcon.svelte';
    import { isGlass } from '~/helpers/theme';
    import { colors } from '~/variables';

    /** a lucide glyph */
    export let icon: string;
    export let size = 104;
    export let fontSize = 48;
    /** tonal (container colors) instead of filled */
    export let tonal = false;
    export let accessibilityLabel: string;

    let { colorOnPrimary, colorOnPrimaryContainer, colorPrimary, colorPrimaryContainer } = $colors;
    $: ({ colorOnPrimary, colorOnPrimaryContainer, colorPrimary, colorPrimaryContainer } = $colors);
</script>

<!-- the shape of the primary buttons of Material 3 Expressive: a cookie on Android, a circle elsewhere (a native Liquid Glass button tinted like it on iOS) -->
{#if isGlass}
    <mdbutton
        class="lucide"
        {accessibilityLabel}
        backgroundColor={tonal ? colorPrimaryContainer : colorPrimary}
        color={tonal ? colorOnPrimaryContainer : colorOnPrimary}
        {fontSize}
        height={size}
        padding={0}
        text={icon}
        variant="prominentGlass"
        width={size}
        {...$$restProps}
        on:tap />
{:else}
    <CookieIcon {accessibilityLabel} accessibilityRole={AccessibilityRole.Button} accessible={true} {fontSize} primary={!tonal} {size} text={icon} {...$$restProps} on:tap />
{/if}
