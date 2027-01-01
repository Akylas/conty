<script context="module" lang="ts">
    import { closeBottomSheet } from '@nativescript-community/ui-bottomsheet/svelte';
    import SheetHeader from '~/components/common/SheetHeader.svelte';
    import SettingsRow from '~/components/settings/SettingsRow.svelte';
    import { lc } from '~/helpers/locale';
    import { isEInk } from '~/helpers/theme';
    import { colors, fontScale } from '~/variables';

    export type GrownUpsAction = 'download' | 'import' | 'podcasts' | 'settings';
    interface Row {
        id: GrownUpsAction;
        icon: string;
        title: string;
        caption: string;
    }
</script>

<script lang="ts">
    let { colorOnSurfaceVariant, colorSurfaceContainer } = $colors;
    $: ({ colorOnSurfaceVariant, colorSurfaceContainer } = $colors);

    const groups = [
        {
            title: lc('add_stories'),
            rows: [
                { id: 'download', icon: 'lucide-cloud-download', title: lc('download_stories'), caption: lc('download_stories_caption') },
                { id: 'import', icon: 'lucide-file-plus', title: lc('import_files'), caption: lc('import_files_caption') },
                { id: 'podcasts', icon: 'lucide-podcast', title: lc('podcasts'), caption: lc('podcasts_caption') }
            ] as Row[]
        },
        {
            title: lc('this_app'),
            rows: [{ id: 'settings', icon: 'lucide-sliders-horizontal', title: lc('settings.title'), caption: lc('settings_caption') }] as Row[]
        }
    ];
</script>

<gesturerootview rows="auto,auto">
    <SheetHeader icon="lucide-lock" onClose={isEInk ? () => closeBottomSheet(null) : null} subtitle={lc('grown_ups_only')} title={lc('grown_ups')} />
    <stacklayout padding="0 16 24 16" row={1}>
        {#each groups as group}
            <label color={isEInk ? 'black' : colorOnSurfaceVariant} fontSize={14 * $fontScale} fontWeight="800" margin="16 8 8 8" text={group.title.toUpperCase()} />
            {#each group.rows as row}
                <SettingsRow
                    backgroundColor={isEInk ? 'white' : colorSurfaceContainer}
                    borderColor="black"
                    borderRadius={24}
                    borderWidth={isEInk ? 2 : 0}
                    caption={row.caption}
                    chevron={true}
                    icon={row.icon}
                    margin="0 0 4 0"
                    title={row.title}
                    titleSize={20}
                    on:tap={() => closeBottomSheet(row.id)} />
            {/each}
        {/each}
    </stacklayout>
</gesturerootview>
