<script lang="ts">
    import { lc } from '~/helpers/locale';
    import { isEInk } from '~/helpers/theme';
    import { BACK_ICON } from '~/utils/icons';
    import { createTitleCaption } from '~/utils/formattedString';
    import { colors, fontScale } from '~/variables';
    import RoundButton from './RoundButton.svelte';

    export let title: string;
    export let subtitle: string = null;
    export let onBack: () => void;
    export let backIcon = BACK_ICON;
    export let backLabel = lc('back');

    let { colorOnBackground, colorOnSurfaceVariant } = $colors;
    $: ({ colorOnBackground, colorOnSurfaceVariant } = $colors);

    $: formattedText = createTitleCaption({
        caption: subtitle,
        captionColor: isEInk ? 'black' : colorOnSurfaceVariant,
        captionSize: 18 * $fontScale,
        title,
        titleColor: isEInk ? 'black' : colorOnBackground,
        titleSize: 36 * $fontScale,
        titleWeight: 'bold'
    });
</script>

<!-- the back button and the actions (the default slot) on a row, then the title as in the design -->
<stacklayout {...$$restProps}>
    <gridlayout columns="auto,*,auto" margin="8 16 0 16">
        <RoundButton accessibilityLabel={backLabel} icon={backIcon} on:tap={onBack} />
        <stacklayout col={2} orientation="horizontal">
            <slot />
        </stacklayout>
    </gridlayout>
    <label {formattedText} margin="20 20 4 20" textWrap={true} />
</stacklayout>
