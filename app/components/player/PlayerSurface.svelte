<script lang="ts">
    import { isEInk } from '~/helpers/theme';
    import { colors } from '~/variables';

    export let borderRadius = 28;
    export let elevated = true;
    /** Android/e-ink only: false renders no surface at all, iOS always gets the glass */
    export let tonal = true;
    $: ({ colorOutlineVariant, colorSurfaceContainerHigh } = $colors);
</script>

<!-- iOS gets the Liquid Glass material, Android a Material 3 tonal surface, e-ink a flat bordered one -->
{#if __IOS__ && !isEInk}
    <gridlayout {borderRadius} iosGlassEffect={{ variant: 'regular', interactive: true }} {...$$restProps} on:tap>
        <slot />
    </gridlayout>
{:else}
    <gridlayout
        backgroundColor={!tonal ? null : isEInk ? 'white' : colorSurfaceContainerHigh}
        borderColor={isEInk ? 'black' : colorOutlineVariant}
        {borderRadius}
        borderWidth={isEInk && tonal ? 1 : 0}
        elevation={isEInk || !elevated || !tonal ? 0 : 6}
        {...$$restProps}
        on:tap>
        <slot />
    </gridlayout>
{/if}
