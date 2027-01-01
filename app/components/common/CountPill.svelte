<script lang="ts">
    import { isEInk } from '~/helpers/theme';
    import { colors, fontScale } from '~/variables';

    export let count: number;
    /** sits on a filled (selected) surface: inverts the colors */
    export let on = false;
    /** small badge on the top right of an icon, bigger outline */
    export let badge = false;

    let { colorOnPrimary, colorPrimary } = $colors;
    $: ({ colorOnPrimary, colorPrimary } = $colors);

    $: size = (badge ? 22 : 24) * $fontScale;
    $: backgroundColor = isEInk ? (on ? 'white' : 'black') : on ? colorOnPrimary : colorPrimary;
    $: color = isEInk ? (on ? 'black' : 'white') : on ? colorPrimary : colorOnPrimary;
</script>

<label
    {backgroundColor}
    borderColor={badge ? (isEInk ? 'white' : 'black') : null}
    borderRadius={size / 2}
    borderWidth={badge && isEInk ? 2 : 0}
    {color}
    fontSize={13 * $fontScale}
    fontWeight="800"
    height={size}
    horizontalAlignment="center"
    minWidth={size}
    padding="0 4 0 4"
    text={count}
    textAlignment="center"
    verticalAlignment="center"
    verticalTextAlignment="middle"
    {...$$restProps} />
