<script lang="ts">
    import { Color } from '@nativescript/core';
    import { isCookie, isGlass } from '~/helpers/theme';
    import { colors } from '~/variables';

    export let image: unknown;
    export let colorMatrix: number[] = null;
    /** a css gradient from the cover color, fading to the plain surface */
    export let washImage: string = null;

    let { colorSurface } = $colors;
    $: ({ colorSurface } = $colors);
    $: tint = new Color(colorSurface).setAlpha(140).toString();
</script>

<!-- iOS: the cover, blurred, under a tint. Android: a wash from the cover. e-ink: nothing -->
<image blurRadius={40} {colorMatrix} iosOverflowSafeArea={true} opacity={0.9} src={isGlass ? image : null} stretch="aspectFill" visibility={isGlass ? 'visible' : 'collapse'} />
<gridlayout backgroundColor={tint} ios:iosBlurEffect="system-thin-material" visibility={isGlass ? 'visible' : 'collapse'} />
<gridlayout backgroundImage={isCookie ? washImage : null} visibility={isCookie ? 'visible' : 'collapse'} />
