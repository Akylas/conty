<script lang="ts">
    import { AccessibilityRole } from '@nativescript/core';
    import { isEInk, isGlass } from '~/helpers/theme';
    import { colors, fontScale } from '~/variables';

    /** a lucide glyph, or a short text such as `Aa` when `icon` is empty */
    export let icon: string = null;
    export let text: string = null;
    export let size = 48;
    export let accessibilityLabel: string;
    /** the container color of the primary instead of the neutral one */
    export let tonal = false;

    let { colorOnBackground, colorOnPrimaryContainer, colorPrimaryContainer, colorSurfaceContainerHigh } = $colors;
    $: ({ colorOnBackground, colorOnPrimaryContainer, colorPrimaryContainer, colorSurfaceContainerHigh } = $colors);

    $: color = isEInk ? 'black' : tonal ? colorOnPrimaryContainer : colorOnBackground;
</script>

<!-- iOS: a native button with the Liquid Glass configuration (the touch animation of the system) -->
{#if isGlass}
    <mdbutton
        class={icon ? 'lucide' : ''}
        {accessibilityLabel}
        {color}
        fontSize={icon ? 26 : 20 * $fontScale}
        fontWeight={icon ? 'normal' : '800'}
        height={size}
        padding={0}
        text={icon || text}
        variant="glass"
        width={size}
        {...$$restProps}
        on:tap />
{:else}
    <label
        class={icon ? 'lucide' : ''}
        {accessibilityLabel}
        accessibilityRole={AccessibilityRole.Button}
        accessible={true}
        backgroundColor={isEInk ? 'white' : tonal ? colorPrimaryContainer : colorSurfaceContainerHigh}
        borderColor="black"
        borderRadius={size / 2}
        borderWidth={isEInk ? 2 : 0}
        {color}
        fontSize={icon ? 26 : 20 * $fontScale}
        fontWeight={icon ? 'normal' : '800'}
        height={size}
        rippleColor={color}
        text={icon || text}
        textAlignment="center"
        verticalTextAlignment="middle"
        width={size}
        {...$$restProps}
        on:tap />
{/if}
