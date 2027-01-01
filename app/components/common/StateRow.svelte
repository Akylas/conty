<script lang="ts">
    import { isEInk } from '~/helpers/theme';
    import { createTitleCaption } from '~/utils/formattedString';
    import { colors, fontScale } from '~/variables';
    import CookieIcon from './CookieIcon.svelte';

    /** done: listened, current: playing now, todo: still to come */
    export let state: 'done' | 'current' | 'todo' = 'todo';
    /** shown in the circle when todo */
    export let index: number = null;
    export let title: string;
    export let caption: string = null;
    /** a duration, drawn in mono */
    export let value: string = null;
    export let height = 64;

    let { colorOnBackground, colorOnPrimary, colorOnPrimaryContainer, colorOnSurfaceVariant, colorOutline, colorPrimary, colorPrimaryContainer, colorSurfaceContainer, colorSurfaceContainerHigh } =
        $colors;
    $: ({ colorOnBackground, colorOnPrimary, colorOnPrimaryContainer, colorOnSurfaceVariant, colorOutline, colorPrimary, colorPrimaryContainer, colorSurfaceContainer, colorSurfaceContainerHigh } =
        $colors);

    $: current = state === 'current';
    // e-ink: the current row is inverted
    $: rowBackground = isEInk ? (current ? 'black' : 'white') : current ? colorPrimaryContainer : colorSurfaceContainer;
    $: textColor = current ? (isEInk ? 'white' : colorOnPrimaryContainer) : isEInk ? 'black' : colorOnBackground;
    $: captionColor = current ? textColor : isEInk ? 'black' : colorOnSurfaceVariant;
    $: circleBackground = current ? (isEInk ? 'white' : colorPrimary) : isEInk ? 'white' : colorSurfaceContainerHigh;
    $: circleColor = current ? (isEInk ? 'black' : colorOnPrimary) : isEInk ? 'black' : colorOnBackground;
    $: formattedText = createTitleCaption({
        caption,
        captionColor,
        captionSize: 14 * $fontScale,
        title,
        titleColor: textColor,
        titleSize: 18 * $fontScale
    });
    $: icon = state === 'done' ? 'lucide-check' : current ? 'lucide-volume-2' : null;
</script>

<gridlayout
    backgroundColor={rowBackground}
    borderColor="black"
    borderRadius={20}
    borderWidth={isEInk ? 2 : 0}
    columns="auto,*,auto"
    minHeight={height * $fontScale}
    padding="8 16 8 12"
    rippleColor={textColor}
    {...$$restProps}
    on:tap>
    <CookieIcon
        backgroundColor={circleBackground}
        borderColor={circleColor}
        borderWidth={current ? 0 : isEInk ? 2 : 0}
        color={circleColor}
        fontSize={icon ? 22 : 16}
        glyph={!!icon}
        margin="0 12 0 0"
        size={40}
        text={icon || index}
        verticalAlignment="center" />
    <label col={1} {formattedText} lineBreak="end" maxLines={3} verticalAlignment="center" />
    <label class="mono" col={2} color={captionColor} fontSize={14 * $fontScale} margin="0 0 0 12" text={value} verticalAlignment="center" visibility={value ? 'visible' : 'collapse'} />
</gridlayout>
