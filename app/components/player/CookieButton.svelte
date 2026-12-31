<script lang="ts">
    import { AccessibilityRole } from '@nativescript/core';
    import CookieIcon from '~/components/common/CookieIcon.svelte';

    /** a lucide glyph */
    export let icon: string;
    export let size = 104;
    export let fontSize = 48;
    /** tonal (container colors) instead of filled */
    export let tonal = false;
    export let accessibilityLabel: string;
</script>

<!-- the shape of the primary buttons of Material 3 Expressive: a cookie on Android, a circle elsewhere -->
<CookieIcon {accessibilityLabel} accessibilityRole={AccessibilityRole.Button} accessible={true} {fontSize} primary={!tonal} {size} text={icon} {...$$restProps} on:tap />
