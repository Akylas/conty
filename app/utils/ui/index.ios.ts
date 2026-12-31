import { showParentalGate, showSettings as showSettingsCommon } from './index.common';

export * from './index.common';

export async function showSettings(props?, options?) {
    if (!(await showParentalGate())) {
        return;
    }
    return showSettingsCommon(props, options);
}
