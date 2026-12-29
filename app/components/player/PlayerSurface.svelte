<script lang="ts">
    import { isEInk } from '~/helpers/theme';
    import { colors } from '~/variables';

    export let borderRadius = 28;
    export let elevated = true;
    /** Android/e-ink only: false renders no surface at all, iOS always gets the glass */
    export let tonal = true;
    $: ({ colorOutlineVariant, colorSurfaceContainerHigh } = $colors);
    // iOS gets the Liquid Glass material, which replaces the surface
    const glass = __IOS__ && !isEInk;
</script>

<!-- Android gets a Material 3 tonal surface, e-ink a flat bordered one -->
<gridlayout
    backgroundColor={glass || !tonal ? null : isEInk ? 'white' : colorSurfaceContainerHigh}
    borderColor={isEInk ? 'black' : colorOutlineVariant}
    {borderRadius}
    borderWidth={isEInk && tonal ? 1 : 0}
    elevation={glass || isEInk || !elevated || !tonal ? 0 : 6}
    ios:iosGlassEffect={glass ? { variant: 'regular', interactive: true } : null}
    {...$$restProps}
    on:tap>
    <slot />
</gridlayout>
