<script lang="ts">
    import { SegmentedBarItem } from '@nativescript-community/ui-segmentedbar';
    import { colors } from '~/variables';

    interface Option {
        id: string;
        label: string;
    }
    /** two to four short choices: the native control, connected Material buttons on Android and a UISegmentedControl on iOS */
    export let options: Option[];
    export let selected: string;
    export let onChange: (id: string) => void;

    let { colorOnBackground, colorOnPrimary, colorPrimary, colorSurfaceContainerHigh } = $colors;
    $: ({ colorOnBackground, colorOnPrimary, colorPrimary, colorSurfaceContainerHigh } = $colors);

    $: items = options.map((option) => {
        const item = new SegmentedBarItem();
        item.title = option.label;
        return item;
    });
    $: selectedIndex = Math.max(
        0,
        options.findIndex((option) => option.id === selected)
    );

    function onIndexChange(event: { value?: number; newIndex?: number }) {
        const option = options[event.newIndex ?? event.value ?? -1];
        if (option && option.id !== selected) {
            onChange(option.id);
        }
    }
</script>

<!-- `expressive`: the Material 3 Expressive connected button group on Android -->
<uisegmentedbar
    apportionsSegmentWidthsByContent={false}
    backgroundColor={colorSurfaceContainerHigh}
    color={colorOnBackground}
    expressive={true}
    {items}
    selectedBackgroundColor={colorPrimary}
    {selectedIndex}
    selectedTextColor={colorOnPrimary}
    {...$$restProps}
    on:selectedIndexChange={onIndexChange} />
