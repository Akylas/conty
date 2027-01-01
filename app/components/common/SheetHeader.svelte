<script lang="ts">
    import { lc } from '~/helpers/locale';
    import { isEInk } from '~/helpers/theme';
    import { createTitleCaption } from '~/utils/formattedString';
    import { colors, fontScale } from '~/variables';
    import CookieIcon from './CookieIcon.svelte';

    export let title: string;
    export let subtitle: string = null;
    /** a lucide glyph shown before the title block */
    export let icon: string = null;
    /** no close button without it: a sheet is dismissed by dragging it. e-ink sheets are full pages: the close button becomes a back arrow */
    export let onClose: () => void = null;
    export let closeIcon = isEInk ? 'lucide-arrow-left' : 'lucide-x';

    let { colorOnBackground, colorOnSurfaceVariant } = $colors;
    $: ({ colorOnBackground, colorOnSurfaceVariant } = $colors);

    $: formattedText = createTitleCaption({
        caption: subtitle,
        captionColor: isEInk ? 'black' : colorOnSurfaceVariant,
        captionSize: 15 * $fontScale,
        title,
        titleColor: isEInk ? 'black' : colorOnBackground,
        titleSize: 22 * $fontScale,
        titleWeight: 'bold'
    });
</script>

<gridlayout columns="auto,*,auto" padding="20 16 8 20" rows="auto" {...$$restProps}>
    <CookieIcon margin="0 12 0 0" size={48} text={icon} visibility={icon ? 'visible' : 'collapse'} />
    <label col={1} {formattedText} lineBreak="end" maxLines={2} verticalAlignment="center" />
    <mdbutton
        class="lucide"
        accessibilityLabel={lc('close')}
        col={2}
        fontSize={24}
        height={48}
        padding={0}
        text={closeIcon}
        variant="text"
        verticalAlignment="center"
        visibility={onClose ? 'visible' : 'collapse'}
        width={48}
        on:tap={onClose} />
</gridlayout>
