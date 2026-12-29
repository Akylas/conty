/// <reference path="../node_modules/@nativescript-community/ui-document-picker/typings/android.d.ts" />

/// <reference path="../node_modules/@nativescript/types-ios/lib/ios/objc-x86_64/objc!LinkPresentation.d.ts" />
/// <reference path="../node_modules/@nativescript/types-ios/lib/ios/objc-x86_64/objc!AVFoundation.d.ts" />
/// <reference path="../node_modules/@nativescript/types-ios/lib/ios/objc-x86_64/objc!CoreMedia.d.ts" />
/// <reference path="../node_modules/@nativescript/types-ios/lib/ios/objc-x86_64/objc!MediaPlayer.d.ts" />
/// <reference path="../node_modules/@nativescript/types-ios/lib/ios/objc-x86_64/objc!AVFAudio.d.ts" />

declare const TEST_PARENTAL_GATE: boolean;
declare const PODCAST_INDEX_KEY: string;
declare const PODCAST_INDEX_SECRET: string;
declare const START_ACCESSIBILITY: boolean;

declare namespace svelteNative.JSX {
    interface ProgressAttributes {
        /** @nativescript-community/ui-progress, Android Material 3 Expressive wavy indicator */
        wavy?: boolean;
    }
}
