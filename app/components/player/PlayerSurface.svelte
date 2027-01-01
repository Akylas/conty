<script lang="ts">
    import { isEInk, isGlass } from '~/helpers/theme';
    import { colors } from '~/variables';

    export let borderRadius = 28;
    export let elevated = true;
    /** Android/e-ink only: false renders no surface at all, iOS always gets the glass */
    export let tonal = true;
    $: ({ colorOutlineVariant, colorSurfaceContainerHigh } = $colors);
</script>

<!-- Android gets a Material 3 tonal surface, e-ink a flat bordered one -->
<liquidglass
    backgroundColor={isGlass || !tonal ? null : isEInk ? 'white' : colorSurfaceContainerHigh}
    borderColor={isEInk ? 'black' : colorOutlineVariant}
    {borderRadius}
    borderWidth={isEInk && tonal ? 2 : 0}
    elevation={isGlass || isEInk || !elevated || !tonal ? 0 : 6}
    ios:iosGlassEffect={isGlass ? { variant: 'regular', interactive: true } : null}
    {...$$restProps}
    on:tap>
    <slot />
</liquidglass>
