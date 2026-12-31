import { BiometricAuth, ERROR_CODES } from '@nativescript/biometrics';
import { ApplicationSettings } from '@nativescript/core';
import { lc } from '@nativescript-community/l';
import { DEFAULT_BIOMETRIC_LOCK, DEFAULT_PARENTAL_GATE, SETTINGS_BIOMETRIC_LOCK, SETTINGS_PARENTAL_GATE } from '~/utils/constants';

const biometricAuth = new BiometricAuth();

/** the lock of the grown-ups area: the numbers question, biometrics (or the lock of the phone), both or none */
export function isParentalGateEnabled() {
    return ApplicationSettings.getBoolean(SETTINGS_PARENTAL_GATE, DEFAULT_PARENTAL_GATE);
}
export function isBiometricLockEnabled() {
    return ApplicationSettings.getBoolean(SETTINGS_BIOMETRIC_LOCK, DEFAULT_BIOMETRIC_LOCK);
}
export function isGrownUpsProtected() {
    return isParentalGateEnabled() || isBiometricLockEnabled();
}

/** on Android `any` is true as soon as the phone is secured (biometrics enrolled or a device credential) */
export async function isBiometricAvailable() {
    try {
        const result = await biometricAuth.available();
        return !!result.any;
    } catch (error) {
        DEV_LOG && console.error('isBiometricAvailable', error);
        return false;
    }
}

/** true when the user got through */
export async function verifyBiometric() {
    try {
        const result = await biometricAuth.verifyBiometric({
            title: lc('grown_ups'),
            message: lc('unlock_grown_ups'),
            // the prompt accepts the PIN, pattern or password of the phone and not only the enrolled biometrics
            pinFallback: true
        });
        return result.code === ERROR_CODES.SUCCESS;
    } catch (error) {
        // cancelled, or too many tries
        DEV_LOG && console.log('verifyBiometric', error);
        return false;
    }
}

/** the biometric lock can only be turned on by someone who passes it, and the phone must have a lock */
export async function enableBiometricLock() {
    if (!(await isBiometricAvailable())) {
        throw new Error(lc('no_device_lock_setup'));
    }
    return verifyBiometric();
}
