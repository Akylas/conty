import { ObservableArray } from '@nativescript/core';

/** brings `target` to the items of `next` in place, so a list only updates the rows that were added, removed or changed */
export function syncObservableArray<T>(target: ObservableArray<T>, next: T[], getKey: (item: T) => unknown) {
    const nextKeys = new Set(next.map(getKey));
    for (let index = target.length - 1; index >= 0; index--) {
        if (!nextKeys.has(getKey(target.getItem(index)))) {
            target.splice(index, 1);
        }
    }
    next.forEach((item, index) => {
        if (index < target.length && getKey(target.getItem(index)) === getKey(item)) {
            target.setItem(index, item);
        } else {
            target.splice(index, 0, item);
        }
    });
}
