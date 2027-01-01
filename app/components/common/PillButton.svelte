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
    // the native button draws the icon and the text as the spans of an attributed title
    $: formattedText = createFormattedString([
        ...(icon ? [{ fontFamily: 'lucide', fontSize: 22 * $fontScale, text: icon, verticalTextAlignment: 'middle' as const }] : []),
        ...(text ? [{ fontSize: 17 * $fontScale, fontWeight: '700', text: (icon ? '  ' : '') + text, verticalTextAlignment: 'middle' as const }] : [])
    ]);
</script>

<!-- iOS outline: Liquid Glass (the touch animation of the system) around the icon and the text, one label each: mixed spans of an icon font do not center -->
{#if showGlass}
    <liquidglass
        {accessibilityLabel}
        borderRadius={(size * $fontScale) / 2}
        height={size * $fontScale}
        ios:iosGlassEffect={{ variant: 'regular', interactive: true }}
        minWidth={48}
        opacity={enabled ? 1 : 0.5}
        {...$$restProps}
        on:tap>
        <stacklayout horizontalAlignment="center" isUserInteractionEnabled={false} orientation="horizontal" padding="0 20 0 20" verticalAlignment="center">
            <label class="lucide" {color} fontSize={22 * $fontScale} text={icon || ''} verticalAlignment="center" visibility={icon ? 'visible' : 'collapse'} />
            <label {color} fontSize={17 * $fontScale} fontWeight="700" marginLeft={icon ? 8 : 0} text={text || ''} verticalAlignment="center" visibility={text ? 'visible' : 'collapse'} />
        </stacklayout>
    </liquidglass>
{:else}
    <label
        {accessibilityLabel}
        accessibilityRole={AccessibilityRole.Button}
        accessibilityState={!enabled ? AccessibilityState.Disabled : selected ? AccessibilityState.Selected : AccessibilityState.Unchecked}
        accessible={true}
        {backgroundColor}
        borderColor={isEInk ? 'black' : colorOutlineVariant}
        borderRadius={(size * $fontScale) / 2}
        borderWidth={isEInk ? 2 : kind === 'outline' ? 1 : 0}
        {color}
        height={size * $fontScale}
        isEnabled={enabled}
        minWidth={48}
        opacity={enabled ? 1 : 0.5}
        padding="0 20 0 20"
        rippleColor={color}
        textAlignment="center"
        verticalTextAlignment="middle"
        {...$$restProps}
        on:tap>
        <!-- one label: the icon and the text are its spans (iOS reads `verticalAlignment` of a span, Android `verticalTextAlignment`) -->
        <span fontFamily="lucide" fontSize={22 * $fontScale} text={icon || ''} verticalAlignment="middle" verticalTextAlignment="middle" />
        <span fontSize={17 * $fontScale} fontWeight="700" text={text ? (icon ? '  ' : '') + text : ''} verticalAlignment="middle" verticalTextAlignment="middle" />
    </label>
{/if}
