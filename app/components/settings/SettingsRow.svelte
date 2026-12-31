<script lang="ts">
    import CookieIcon from '~/components/common/CookieIcon.svelte';
    import { isEInk } from '~/helpers/theme';
    import { createFormattedString, createTitleCaption } from '~/utils/formattedString';
    import { colors, fontScale } from '~/variables';

    /** a lucide glyph, in a cookie on Android and a circle elsewhere */
    export let icon: string = null;
    export let title: string;
    /** under the title */
    export let caption: string = null;
    /** at the end, before the chevron */
    export let value: string = null;
    /** the row opens something */
    export let chevron = false;
    /** the size of the title: the grown-ups sheet has bigger rows */
    export let titleSize = 19;

    let { colorOnBackground, colorOnSurfaceVariant, colorOutline } = $colors;
    $: ({ colorOnBackground, colorOnSurfaceVariant, colorOutline } = $colors);

    $: formattedText = createTitleCaption({
        caption,
        captionColor: isEInk ? 'black' : colorOnSurfaceVariant,
        captionSize: 15 * $fontScale,
        title,
        titleColor: isEInk ? 'black' : colorOnBackground,
        titleSize: titleSize * $fontScale
    });
    // the value and the chevron are one label
    $: trailingText = createFormattedString([
        ...(value ? [{ color: isEInk ? 'black' : colorOnSurfaceVariant, fontSize: 17 * $fontScale, fontWeight: '600', text: value }] : []),
        ...(chevron ? [{ color: isEInk ? 'black' : colorOutline, fontFamily: 'lucide', fontSize: 24, text: (value ? ' ' : '') + 'lucide-chevron-right' }] : [])
    ]);
</script>

<gridlayout columns="auto,*,auto" minHeight={72 * $fontScale} padding="10 16 10 12" rippleColor={colorOnBackground} {...$$restProps} on:tap>
    <CookieIcon margin="0 14 0 0" text={icon} verticalAlignment="center" visibility={icon ? 'visible' : 'collapse'} />
    <label col={1} {formattedText} marginLeft={icon ? 0 : 6} textWrap={true} verticalAlignment="center" />
    <stacklayout col={2} marginLeft={12} orientation="horizontal" verticalAlignment="center">
        <label formattedText={trailingText} verticalAlignment="center" visibility={value || chevron ? 'visible' : 'collapse'} />
        <slot />
    </stacklayout>
</gridlayout>
