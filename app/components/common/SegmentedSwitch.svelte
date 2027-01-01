<script lang="ts">
    import { AccessibilityRole, AccessibilityState } from '@nativescript/core';
    import { isEInk, isGlass } from '~/helpers/theme';
    import { animateValue } from '~/utils/animate';
    import { createFormattedString } from '~/utils/formattedString';
    import { colors, fontScale } from '~/variables';

    interface Option {
        id: string;
        label: string;
        /** a lucide glyph */
        icon?: string;
    }

    export let options: Option[];
    export let selected: string;
    /** continuous position (0 to options.length - 1) driven by the parent, e.g. while dragging */
    export let position: number = null;
    /** the selection is controlled: the parent decides if it moves */
    export let onChange: (id: string) => void;
    export let width = 204;
    export let height = 48;

    let { colorOnBackground, colorOnPrimary, colorOutlineVariant, colorPrimary, colorSurfaceContainerHigh } = $colors;
    $: ({ colorOnBackground, colorOnPrimary, colorOutlineVariant, colorPrimary, colorSurfaceContainerHigh } = $colors);

    const inset = 4;
    $: segmentWidth = (width - inset * 2) / options.length;
    $: selectedIndex = Math.max(
        0,
        options.findIndex((option) => option.id === selected)
    );
    // `selectedIndex` is only known after the first reactive pass, the thumb then moves to it
    let animatedIndex = 0;
    let stopAnimation: () => void;
    $: moveThumb(selectedIndex);
    function moveThumb(index: number) {
        stopAnimation?.();
        if (isEInk) {
            animatedIndex = index;
        } else {
            stopAnimation = animateValue(animatedIndex, index, 220, (value) => (animatedIndex = value));
        }
    }
    $: thumbIndex = position ?? animatedIndex;

    function select(option: Option) {
        if (option.id !== selected) {
            onChange(option.id);
        }
    }
    // the label is drawn over the thumb: the color follows what is under it
    // the position is an argument: svelte only tracks what the template itself reads
    function getText(option: Option, thumb: number, index: number) {
        const color = isEInk ? (Math.abs(thumb - index) < 0.5 ? 'white' : 'black') : Math.abs(thumb - index) < 0.5 ? colorOnPrimary : colorOnBackground;
        return createFormattedString([
            ...(option.icon ? [{ color, fontFamily: 'lucide', fontSize: 20 * $fontScale, text: option.icon, verticalTextAlignment: 'middle' as const }] : []),
            { color, fontSize: 16 * $fontScale, fontWeight: '700', text: (option.icon ? '  ' : '') + option.label, verticalTextAlignment: 'middle' as const }
        ]);
    }
</script>

<liquidglass
    backgroundColor={isGlass ? null : isEInk ? 'white' : colorSurfaceContainerHigh}
    borderColor={isEInk ? 'black' : colorOutlineVariant}
    borderRadius={height / 2}
    borderWidth={isEInk ? 2 : isGlass ? 1 : 0}
    {height}
    horizontalAlignment="center"
    ios:iosGlassEffect={isGlass ? { variant: 'regular', interactive: true } : null}
    {width}
    {...$$restProps}>
    <gridlayout
        backgroundColor={isEInk ? 'black' : colorPrimary}
        borderRadius={(height - inset * 2) / 2}
        height={height - inset * 2}
        horizontalAlignment="left"
        isUserInteractionEnabled={false}
        margin={inset}
        translateX={thumbIndex * segmentWidth}
        width={segmentWidth} />
    <gridlayout columns={options.map(() => '*').join(',')} margin={inset}>
        {#each options as option, index}
            <label
                accessibilityLabel={option.label}
                accessibilityRole={AccessibilityRole.RadioButton}
                accessibilityState={option.id === selected ? AccessibilityState.Selected : AccessibilityState.Unchecked}
                accessible={true}
                borderRadius={(height - inset * 2) / 2}
                col={index}
                formattedText={getText(option, thumbIndex, index)}
                textAlignment="center"
                verticalTextAlignment="middle"
                on:tap={() => select(option)} />
        {/each}
    </gridlayout>
</liquidglass>
