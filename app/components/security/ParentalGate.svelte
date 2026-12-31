<svelte:options accessors={true} />

<script context="module" lang="ts">
    import { lc } from '@nativescript-community/l';
    import { AccessibilityRole } from '@nativescript/core';
    import { closeModal } from '@shared/utils/svelte/ui';
    import CookieIcon from '~/components/common/CookieIcon.svelte';
    import { isEInk, isGlass } from '~/helpers/theme';
    import { colors, fontScale } from '~/variables';

    const numberStrMap = {
        1: lc('one'),
        2: lc('two'),
        3: lc('three'),
        4: lc('four'),
        5: lc('five'),
        6: lc('six'),
        7: lc('seven'),
        8: lc('eight'),
        9: lc('nine')
    };

    function getRandomInt(min: number, max: number, ignore: number[]) {
        min = Math.ceil(min);
        max = Math.floor(max);

        let result: number;
        while (!result || ignore.indexOf(result) !== -1) {
            result = Math.floor(Math.random() * (max - min + 1)) + min;
        }
        return result;
    }
</script>

<script lang="ts">
    export let onClose = null;
    const randomNumbers: number[] = [];
    for (let index = 0; index < 3; index++) {
        randomNumbers.push(getRandomInt(1, 9, randomNumbers));
    }
    let selectedNumbers = [];
    function selectNumber(n) {
        const isSelected = selectedNumbers.indexOf(n) !== -1;
        if (isSelected) {
            selectedNumbers.splice(selectedNumbers.indexOf(n), 1);
        } else if (selectedNumbers.length < 3) {
            selectedNumbers.push(n);
        }
        selectedNumbers = selectedNumbers; // for svelte update
        if (selectedNumbers.length === 3) {
            if (JSON.stringify(selectedNumbers.map((n) => parseInt(n, 10)).sort()) === JSON.stringify(randomNumbers.sort())) {
                onClose(true);
            } else {
                selectedNumbers = [];
            }
        }
    }
    // technique for only specific properties to get updated on store change
    let { colorOnPrimary, colorOnSurface, colorOnSurfaceVariant, colorPrimary, colorSurfaceContainerHigh } = $colors;
    $: ({ colorOnPrimary, colorOnSurface, colorOnSurfaceVariant, colorPrimary, colorSurfaceContainerHigh } = $colors);
    const words = randomNumbers.map((n) => numberStrMap[n]);
</script>

<gesturerootview {...$$restProps} padding="24 20 12 20" rows="auto,auto,auto,auto,auto,auto,auto">
    <CookieIcon fontSize={30} horizontalAlignment="center" size={60} text="lucide-lock" />
    <label color={isEInk ? 'black' : colorOnSurface} fontSize={30 * $fontScale} fontWeight="800" marginTop={12} row={1} text={lc('ask_parents')} textAlignment="center" />
    <label color={isEInk ? 'black' : colorOnSurfaceVariant} fontSize={18 * $fontScale} marginTop={4} row={2} text={lc('match_numbers')} textAlignment="center" />
    <label color={isEInk ? 'black' : colorPrimary} fontSize={30 * $fontScale} fontWeight="800" marginTop={8} row={3} text={words.join(' · ')} textAlignment="center" />
    <stacklayout horizontalAlignment="center" marginBottom={16} marginTop={12} orientation="horizontal" row={4}>
        {#each [0, 1, 2] as dot}
            <label
                backgroundColor={selectedNumbers.length > dot ? (isEInk ? 'black' : colorPrimary) : null}
                borderColor={isEInk ? 'black' : colorPrimary}
                borderRadius={7}
                borderWidth={2}
                height={14}
                margin="0 5 0 5"
                width={14} />
        {/each}
    </stacklayout>
    <gridlayout columns="auto,auto,auto" horizontalAlignment="center" row={5} rows="auto,auto,auto">
        {#each Object.keys(numberStrMap) as n}
            <label
                accessibilityLabel={numberStrMap[n]}
                accessibilityRole={AccessibilityRole.Button}
                accessible={true}
                backgroundColor={selectedNumbers.indexOf(n) !== -1 ? (isEInk ? 'black' : colorPrimary) : isGlass ? null : isEInk ? 'white' : colorSurfaceContainerHigh}
                borderColor="black"
                borderRadius={42}
                borderWidth={isEInk ? 2 : 0}
                col={(parseInt(n, 10) - 1) % 3}
                color={selectedNumbers.indexOf(n) !== -1 ? (isEInk ? 'white' : colorOnPrimary) : isEInk ? 'black' : colorOnSurface}
                fontSize={36 * $fontScale}
                fontWeight="800"
                height={84}
                ios:iosGlassEffect={isGlass && selectedNumbers.indexOf(n) === -1 ? { variant: 'regular', interactive: true } : null}
                margin={5}
                rippleColor={colorOnSurface}
                row={Math.floor((parseInt(n, 10) - 1) / 3)}
                text={n}
                textAlignment="center"
                verticalTextAlignment="middle"
                width={84}
                on:tap={() => selectNumber(n)} />
        {/each}
    </gridlayout>
    <mdbutton
        color={isEInk ? 'black' : colorPrimary}
        fontSize={20 * $fontScale}
        fontWeight="700"
        height={56}
        horizontalAlignment="center"
        marginTop={8}
        row={6}
        text={lc('not_now')}
        variant="text"
        on:tap={() => onClose(false)} />
</gesturerootview>
