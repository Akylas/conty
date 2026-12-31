<script lang="ts">
    import { AccessibilityRole, AccessibilityState } from '@nativescript/core';
    import { isEInk, isGlass } from '~/helpers/theme';
    import { createFormattedString } from '~/utils/formattedString';
    import { colors, fontScale } from '~/variables';

    /** filled = primary, tonal = primaryContainer, outline = glass on iOS, bordered elsewhere */
    export let kind: 'filled' | 'tonal' | 'outline' = 'tonal';
    export let text: string = null;
    /** a lucide glyph */
    export let icon: string = null;
    export let size = 48;
    export let accessibilityLabel: string = text;
    export let selected = false;
    export let enabled = true;

    let { colorOnBackground, colorOnPrimary, colorOnPrimaryContainer, colorOutlineVariant, colorPrimary, colorPrimaryContainer } = $colors;
    $: ({ colorOnBackground, colorOnPrimary, colorOnPrimaryContainer, colorOutlineVariant, colorPrimary, colorPrimaryContainer } = $colors);

    // e-ink: outlined, inverted when pressed or selected
    $: inverted = isEInk && (selected || kind === 'filled');
    $: backgroundColor = isEInk ? (inverted ? 'black' : 'white') : kind === 'filled' ? colorPrimary : kind === 'tonal' ? colorPrimaryContainer : isGlass ? null : 'transparent';
    $: color = isEInk ? (inverted ? 'white' : 'black') : kind === 'filled' ? colorOnPrimary : kind === 'tonal' ? colorOnPrimaryContainer : colorOnBackground;
    $: showGlass = isGlass && kind === 'outline';
    // one label: the icon and the text are its spans
    $: formattedText = createFormattedString([
        ...(icon ? [{ fontFamily: 'lucide', fontSize: 22 * $fontScale, text: icon, verticalTextAlignment: 'middle' as const }] : []),
        ...(text ? [{ fontSize: 17 * $fontScale, fontWeight: '700', text: (icon ? '  ' : '') + text, verticalTextAlignment: 'middle' as const }] : [])
    ]);
</script>

<label
    {accessibilityLabel}
    accessibilityRole={AccessibilityRole.Button}
    accessibilityState={!enabled ? AccessibilityState.Disabled : selected ? AccessibilityState.Selected : AccessibilityState.Unchecked}
    accessible={true}
    {backgroundColor}
    borderColor={isEInk ? 'black' : colorOutlineVariant}
    borderRadius={(size * $fontScale) / 2}
    borderWidth={isEInk ? 2 : kind === 'outline' && !isGlass ? 1 : 0}
    {color}
    {formattedText}
    height={size * $fontScale}
    ios:iosGlassEffect={showGlass ? { variant: 'regular', interactive: true } : null}
    isEnabled={enabled}
    minWidth={48}
    opacity={enabled ? 1 : 0.5}
    padding="0 20 0 20"
    rippleColor={color}
    textAlignment="center"
    verticalTextAlignment="middle"
    {...$$restProps}
    on:tap />
