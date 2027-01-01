import { MenuItem, setMenuColors, showMenu } from '@nativescript-community/ui-menu';
import { ActionItem, Color, View } from '@nativescript/core';
import { get } from 'svelte/store';
import { createFormattedString } from '~/utils/formattedString';
import { colors } from '~/variables';

/** a lucide glyph as the icon of a menu item (the menu draws the spans into an icon) */
export function lucideIcon(glyph: string, color?: string) {
    return createFormattedString([{ color: color ? new Color(color) : undefined, fontFamily: 'lucide', fontSize: 22, text: glyph }]);
}

// the app theme can differ from the Material theme of the activity: the menu takes the colors of the app (Android only, iOS uses the system menu)
if (__ANDROID__) {
    colors.subscribe((theme) => {
        setMenuColors({
            accent: theme.colorPrimary,
            error: theme.colorError,
            onAccent: theme.colorOnPrimary,
            onSelected: theme.colorOnPrimaryContainer,
            onSurface: theme.colorOnBackground,
            onSurfaceVariant: theme.colorOnSurfaceVariant,
            outline: theme.colorOutline,
            row: theme.colorSurfaceContainerHigh,
            selected: theme.colorPrimaryContainer,
            surface: theme.colorSurfaceContainer
        });
    });
}

/** the view a menu opens under, for the tap of a view or of an app bar item (which is not a view: the bar) */
export function getMenuAnchor(target: View | ActionItem): View {
    return target instanceof View ? target : target.actionBar;
}

export interface ChoiceItem {
    id: string;
    title: string;
    /** a lucide glyph */
    icon?: string;
}

/** a native menu to choose one of the items: the chosen one is tonal with a check (Material 3 Expressive on Android, the system menu with its glass on iOS) */
export async function showChoiceMenu(anchor: View, items: ChoiceItem[], selected: string) {
    const theme = get(colors);
    const menuItems: MenuItem[] = items.map((item) => ({
        id: item.id,
        title: item.title,
        icon: item.icon ? lucideIcon(item.icon, item.id === selected ? theme.colorOnPrimaryContainer : theme.colorOnSurfaceVariant) : undefined,
        checked: item.id === selected
    }));
    const item = await showMenu({ anchor, items: menuItems, placement: { horizontal: 'end', vertical: 'below' } });
    return item?.id as string | undefined;
}

export interface ActionMenuItem {
    id: string;
    name: string;
    /** a lucide glyph */
    icon?: string;
    /** a color means a destructive item */
    color?: string;
    visible?: boolean;
}

/** a native menu of actions, `onClose` gets the item touched: the shape the popover menus of the app had */
export async function showActionMenu({ anchor, onClose, options }: { anchor: View; options: ActionMenuItem[]; onClose?: (item: ActionMenuItem) => unknown }) {
    const theme = get(colors);
    const visible = options.filter((option) => option.visible !== false);
    const items: MenuItem[] = visible.map((option) => ({
        id: option.id,
        title: option.name,
        icon: option.icon ? lucideIcon(option.icon, option.color ? theme.colorError : theme.colorOnSurfaceVariant) : undefined,
        destructive: !!option.color
    }));
    const item = await showMenu({ anchor, items, placement: { horizontal: 'end', vertical: 'below' } });
    const chosen = visible.find((option) => option.id === item?.id);
    if (chosen) {
        await onClose?.(chosen);
    }
}
