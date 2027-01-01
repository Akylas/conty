// (com as any).tns.Runtime.getCurrentRuntime().enableVerboseLogging();
import { install as installGestures } from '@nativescript-community/gesturehandler';
import { lc } from '@nativescript-community/l';
import { installMixins as installUIMixins } from '@nativescript-community/systemui';
import { WebViewTraceCategory } from '@nativescript-community/ui-webview';
import { overrideSpanAndFormattedString } from '@nativescript-community/text';
import { register as registerAppBar } from '@nativescript-community/ui-appbar/svelte';
import SwipeMenuElement from '@nativescript-community/ui-collectionview-swipemenu/svelte';
import CollectionViewElement from '@nativescript-community/ui-collectionview/svelte';
import { initialize } from '@nativescript-community/ui-image';
import { installMixins as installColorFilters } from '@nativescript-community/ui-image-colorfilter';
import { install as installBottomSheets } from '@nativescript-community/ui-bottomsheet';
import { installMixins, themer } from '@nativescript-community/ui-core';
import PagerElement from '@nativescript-community/ui-pager/svelte';
import { Application, ApplicationSettings, Trace } from '@nativescript/core';
import { NestedScrollView } from '@shared/components/NestedScrollView';
import { init as sharedInit } from '@shared/index';
import { startSentry } from '@shared/utils/sentry';
import { showError } from '@shared/utils/showError';
import { navigate } from '@shared/utils/svelte/ui';
import { FrameElement, PageElement, createElement, registerElement, registerNativeViewElement } from '@nativescript-community/svelte-native/dom';
import App from '~/components/App.svelte';
import { getBGServiceInstance } from '~/services/BgService';
import { RemoteContentProvider, setDocumentsService } from './models/Pack';
import { networkService } from './services/api';
import { createSharedDocumentsService, documentsService } from './services/documents';
import { importService } from './services/importservice';
import { svelteNativeNoFrame } from '@nativescript-community/svelte-native';
import { RMUH_URL, SETTINGS_REMOTE_SOURCES } from '~/utils/constants';
// import './app.scss';
declare module '@nativescript/core/application/application-common' {
    interface ApplicationCommon {
        servicesStarted: boolean;
    }
}
try {
    {
        // TODO: remove this after a while
        const sources = JSON.parse(ApplicationSettings.getString(SETTINGS_REMOTE_SOURCES, '[]')) as RemoteContentProvider[];
        let needsUpdate = false;
        for (let i = 0; i < sources.length; i++) {
            const source = sources[i];
            if (
                source.url === 'https://gist.githubusercontent.com/DantSu/3aea4c1fe15070bcf394a40b89aec33e/raw/stories.json' ||
                source.url === 'https://gist.githubusercontent.com/UnofficialStories/32702fb104aebfe650d4ef8d440092c1/raw/luniicreations.json' ||
                source.url === 'https://airtable.com/appPeKJE2w7yfGZyJ/shrQSwERXToKSQ18R'
            ) {
                source.url = RMUH_URL;
                needsUpdate = true;
                break;
            }
        }
        if (needsUpdate) {
            ApplicationSettings.setString(SETTINGS_REMOTE_SOURCES, JSON.stringify(sources));
        }
    }
    createSharedDocumentsService();
    startSentry();
    installGestures(true);
    installMixins();
    installBottomSheets();
    installUIMixins();
    installColorFilters();
    overrideSpanAndFormattedString();
    initialize({ isDownsampleEnabled: true });

    registerNativeViewElement('absolutelayout', () => require('@nativescript/core').AbsoluteLayout);
    registerElement('frame', () => new FrameElement());
    registerElement('page', () => new PageElement());
    registerNativeViewElement('gridlayout', () => require('@nativescript/core').GridLayout);
    // iOS: a UIVisualEffectView, the Liquid Glass with the touch animation of the system (a plain grid on Android)
    registerNativeViewElement('liquidglass', () => require('@nativescript/core').LiquidGlass);
    registerNativeViewElement('scrollview', () => NestedScrollView);
    registerNativeViewElement('stacklayout', () => require('@nativescript/core').StackLayout);
    registerNativeViewElement('wraplayout', () => require('@nativescript/core').WrapLayout);
    registerNativeViewElement('image', () => require('@nativescript-community/ui-image').Img);
    registerNativeViewElement('flexlayout', () => require('@nativescript/core').FlexboxLayout);
    // registerNativeViewElement('textfield', () => require('@nativescript/core').TextField);
    // registerNativeViewElement('image', () => require('@nativescript/core').Image);
    registerNativeViewElement('span', () => require('@nativescript/core').Span);
    registerNativeViewElement('button', () => require('@nativescript/core').Button);
    registerNativeViewElement('nimage', () => require('@nativescript/core').Image);

    registerNativeViewElement('uisegmentedbar', () => require('@nativescript-community/ui-segmentedbar').SegmentedBar);
    registerNativeViewElement('mdbutton', () => require('@nativescript-community/ui-button').Button, null, {}, { override: true });
    registerNativeViewElement('label', () => require('@nativescript-community/ui-label').Label, null, {}, { override: true });
    registerNativeViewElement('activityindicator', () => require('@nativescript-community/ui-activityindicator').ActivityIndicator);
    registerNativeViewElement('progress', () => require('@nativescript-community/ui-progress').Progress);
    registerNativeViewElement('slider', () => require('@nativescript-community/ui-slider').Slider, null, {}, { override: true });
    registerNativeViewElement('switch', () => require('@nativescript-community/ui-switch').Switch, null, {}, { override: true });
    registerNativeViewElement('textfield', () => require('@nativescript-community/ui-textfield').TextField, null, {}, { override: true });
    registerNativeViewElement('textview', () => require('@nativescript-community/ui-textview').TextView, null, {}, { override: true });
    registerNativeViewElement('canvasview', () => require('@nativescript-community/ui-canvas').CanvasView);
    registerNativeViewElement('canvaslabel', () => require('@nativescript-community/ui-canvaslabel').CanvasLabel);
    registerNativeViewElement('cspan', () => require('@nativescript-community/ui-canvaslabel').Span);
    registerNativeViewElement('cgroup', () => require('@nativescript-community/ui-canvaslabel').Group);
    // registerNativeViewElement('svgview', () => require('@nativescript-community/ui-svg').SVGView);
    // registerNativeViewElement('svg', () => require('@nativescript-community/ui-svg').SVG);
    registerNativeViewElement('bottomsheet', () => require('@nativescript-community/ui-persistent-bottomsheet').PersistentBottomSheet);
    registerNativeViewElement('gesturerootview', () => require('@nativescript-community/gesturehandler').GestureRootView);
    registerNativeViewElement('awebview', () => require('@nativescript-community/ui-webview').AWebView);
    registerNativeViewElement('checkbox', () => require('@nativescript-community/ui-checkbox').CheckBox);
    registerNativeViewElement('lottie', () => require('@nativescript-community/ui-lottie').LottieView);
    registerAppBar();
    CollectionViewElement.register();
    SwipeMenuElement.register();
    PagerElement.register();
    // DrawerElement.register();
    if (__IOS__ && PLAY_STORE_BUILD) {
        import('@shared/utils/inapp-purchase').then((r) => r.init());
    }

    if (!PRODUCTION) {
        // Trace.addCategories(Trace.categories.Navigation);
        // Trace.addCategories(Trace.categories.Transition);
        // Trace.addCategories(Trace.categories.Layout);
        // Trace.addCategories(WebViewTraceCategory);
        // Trace.enable();
    }

    themer.createShape('round', {
        cornerFamily: 'rounded' as any,
        cornerSize: {
            value: 0.5,
            unit: '%'
        }
    });
    themer.createShape('medium', {
        cornerFamily: 'rounded' as any,
        cornerSize: 16
    });
    themer.createShape('small', {
        cornerFamily: 'rounded' as any,
        cornerSize: 12
    });

    themer.createShape('none', {
        cornerFamily: 'rounded' as any,
        cornerSize: 0
    });

    // we need to instantiate it to "start" it
    const bgService = getBGServiceInstance();
    let launched = false;
    async function start() {
        try {
            Application.servicesStarted = false;
            DEV_LOG && console.log('start');
            setDocumentsService(documentsService);
            await documentsService.start();
            await Promise.all([networkService.start(), bgService.start()]);
            Application.servicesStarted = true;
            DEV_LOG && console.log('servicesStarted');
            Application.notify({ eventName: 'servicesStarted' });
            try {
                await importService.start();
                await importService.updateContentFromDataFolder({ showSnack: false });
            } catch (error) {
                console.error('start import from data error', error, error.stack);
            }
        } catch (error) {
            showError(error, { forcedMessage: lc('startup_error') });
        }
    }
    Application.on(Application.launchEvent, async () => {
        DEV_LOG && console.log('launch');
        launched = true;
        start();
    });
    Application.on(Application.resumeEvent, () => {
        if (!launched) {
            // DEV_LOG && console.log('resume');
            launched = true;
            start();
        }
    });
    Application.on(Application.exitEvent, async () => {
        DEV_LOG && console.log('exit');
        launched = false;
        //  ocrService.stop();
        try {
            // wait for sync to stop to stop documentService as their could be writes to the db
            await importService.stop();
            documentsService.stop();
            bgService.handleAppExit();
        } catch (error) {
            console.error(error, error.stack);
        }
    });
    sharedInit();
    svelteNativeNoFrame(App, {});

    // let rootFrame;
    // let pageInstance;
    // // we use custom start cause we want gesturerootview as parent of it all to add snacK message view
    // new Promise((resolve, reject) => {
    //     //wait for launch
    //     Application.on(Application.launchEvent, () => {
    //         DEV_LOG && console.log('launch', !!pageInstance);
    //         resolve(pageInstance);
    //     });
    //     Application.on(Application.exitEvent, () => {
    //         DEV_LOG && console.log('exit', !!pageInstance);
    //         if (pageInstance) {
    //             pageInstance.$destroy();
    //             pageInstance = null;
    //         }
    //     });
    //     try {
    //         Application.run({
    //             create: () => {
    //                 const rootGridLayout = createElement('gesturerootview', window.document as any);
    //                 const rootFrame = createElement('frame', rootGridLayout.ownerDocument);
    //                 rootFrame.setAttribute('id', 'app-root-frame');
    //                 //very important here to use svelte-native navigate
    //                 // the throttle one wont return the pageInstance
    //                 pageInstance = navigate({
    //                     page: App,
    //                     props: {},
    //                     frame: rootFrame as any
    //                 });
    //                 DEV_LOG && console.log('Application.run', !!pageInstance);
    //                 rootGridLayout.appendChild(rootFrame);
    //                 return rootGridLayout['nativeView'];
    //             }
    //         });
    //     } catch (e) {
    //         reject(e);
    //     }
    // });
} catch (error) {
    console.error(error, error.stack);
}
