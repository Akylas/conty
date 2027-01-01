<script lang="ts">
    import CookieIcon from '~/components/common/CookieIcon.svelte';
    import { isEInk } from '~/helpers/theme';
    import { createTitleCaption } from '~/utils/formattedString';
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
</script>

<gridlayout columns="auto,*,auto" minHeight={72 * $fontScale} padding="10 16 10 12" rippleColor={colorOnBackground} {...$$restProps} on:tap>
    <CookieIcon margin="0 14 0 0" text={icon} verticalAlignment="center" visibility={icon ? 'visible' : 'collapse'} />
    <label col={1} {formattedText} marginLeft={icon ? 0 : 6} textWrap={true} verticalAlignment="center" verticalTextAlignment="middle" />
    <stacklayout col={2} marginLeft={12} orientation="horizontal" verticalAlignment="center">
        <!-- one label each: mixed spans of an icon font do not center -->
        <label
            color={isEInk ? 'black' : colorOnSurfaceVariant}
            fontSize={17 * $fontScale}
            fontWeight="600"
            marginRight={chevron ? 4 : 0}
            text={value || ''}
            verticalAlignment="center"
            visibility={value ? 'visible' : 'collapse'} />
        <label class="lucide" color={isEInk ? 'black' : colorOutline} fontSize={24} text="lucide-chevron-right" verticalAlignment="center" visibility={chevron ? 'visible' : 'collapse'} />
        <slot />
    </stacklayout>
</gridlayout>
