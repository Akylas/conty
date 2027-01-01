<script lang="ts">
    import { isCookie, isEInk } from '~/helpers/theme';
    import { colors } from '~/variables';

    /** a lucide glyph, or a short text when `glyph` is false */
    export let text: string | number;
    export let glyph = true;
    export let size = 44;
    export let fontSize = Math.round(size * 0.55);
    /** the container colors of the primary instead of the neutral ones */
    export let primary = false;
    export let backgroundColor: string = null;
    export let color: string = null;

    let { colorOnBackground, colorOnPrimary, colorOnPrimaryContainer, colorPrimary, colorPrimaryContainer, colorSurfaceContainerHigh } = $colors;
    $: ({ colorOnBackground, colorOnPrimary, colorOnPrimaryContainer, colorPrimary, colorPrimaryContainer, colorSurfaceContainerHigh } = $colors);

    $: fill = backgroundColor ?? (isEInk ? 'white' : primary ? colorPrimary : colorPrimaryContainer);
    $: ink = color ?? (isEInk ? 'black' : primary ? colorOnPrimary : colorOnPrimaryContainer);
</script>

<!-- a cookie on Android, a circle elsewhere: the label is the shape and the glyph -->
<label
    class="{glyph ? 'lucide' : ''} {isCookie ? 'cookie9' : ''}"
    backgroundColor={fill}
    borderColor="black"
    borderRadius={size / 2}
    borderWidth={isEInk ? 2 : 0}
    color={ink}
    {fontSize}
    fontWeight={glyph ? 'normal' : '700'}
    height={size}
    rippleColor={ink}
    {text}
    textAlignment="center"
    verticalAlignment="center"
    verticalTextAlignment="middle"
    width={size}
    {...$$restProps}
    on:tap />
