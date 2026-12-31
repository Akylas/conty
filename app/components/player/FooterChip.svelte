<script lang="ts">
    import { AccessibilityRole } from '@nativescript/core';
    import CountPill from '~/components/common/CountPill.svelte';
    import { isEInk, isGlass } from '~/helpers/theme';
    import { createFormattedString } from '~/utils/formattedString';
    import { colors, fontScale } from '~/variables';
    import { lerp } from '~/utils/playerLayout';

    /** a lucide glyph */
    export let icon: string;
    export let label: string;
    export let accessibilityLabel: string = label;
    export let count: number = null;
    /** 0: pill with its label, 1: round icon button */
    export let e = 0;
    /** width of the pill at e = 0 */
    export let pillWidth: number;

    let { colorOnPrimaryContainer, colorOnSurface, colorPrimary, colorPrimaryContainer } = $colors;
    $: ({ colorOnPrimaryContainer, colorOnSurface, colorPrimary, colorPrimaryContainer } = $colors);

    $: color = isEInk ? 'black' : isGlass ? colorOnSurface : colorOnPrimaryContainer;
    $: height = lerp(60, 48, e);
    $: width = lerp(pillWidth, 48, e);
    $: showLabel = e < 0.5;
    // the chip is one label: its text, centered in both directions, is the icon, the title and the count
    $: formattedText = createFormattedString([
        { fontFamily: 'lucide', fontSize: 24, text: icon, verticalTextAlignment: 'middle' as const },
        ...(showLabel
            ? [
                  { fontSize: 18 * $fontScale, fontWeight: 'bold', text: '  ' + label, verticalTextAlignment: 'middle' as const },
                  ...(count > 0 ? [{ color: isEInk ? 'black' : colorPrimary, fontSize: 18 * $fontScale, fontWeight: 'bold', text: `  ${count}`, verticalTextAlignment: 'middle' as const }] : [])
              ]
            : [])
    ]);
</script>

<!-- the holder is not rounded: the badge sits on the corner of the button and a rounded button would clip it -->
<gridlayout verticalAlignment="bottom" {width} {...$$restProps}>
    <label
        {accessibilityLabel}
        accessibilityRole={AccessibilityRole.Button}
        accessible={true}
        backgroundColor={isGlass ? null : isEInk ? 'white' : colorPrimaryContainer}
        borderColor="black"
        borderRadius={30}
        borderWidth={isEInk ? 2 : 0}
        {color}
        {formattedText}
        {height}
        ios:iosGlassEffect={isGlass ? { variant: 'regular', interactive: true } : null}
        rippleColor={color}
        textAlignment="center"
        verticalAlignment="bottom"
        verticalTextAlignment="middle"
        on:tap />
    <CountPill badge={true} {count} horizontalAlignment="right" verticalAlignment="top" visibility={!showLabel && count > 0 ? 'visible' : 'collapse'} />
</gridlayout>
