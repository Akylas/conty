<script context="module" lang="ts">
    import { CheckBox } from '@nativescript-community/ui-checkbox';
    import { CollectionView } from '@nativescript-community/ui-collectionview';
    import { openFilePicker, pickFolder, saveFile } from '@nativescript-community/ui-document-picker';
    import { showBottomSheet } from '@nativescript-community/ui-bottomsheet/svelte';
    import { alert, confirm, login, prompt } from '@nativescript-community/ui-dialogs';
    import { showSnack } from '@nativescript-community/ui-snackbar';
    import { TextField } from '@nativescript-community/ui-textfield';
    import { TextView } from '@nativescript-community/ui-textview';
    import { ApplicationSettings, File, ObservableArray, Page, Screen, ScrollView, StackLayout, Utils, View } from '@nativescript/core';
    import { SDK_VERSION, copyToClipboard, openUrl } from '@nativescript/core/utils';
    import dayjs from 'dayjs';
    import { Template } from '@nativescript-community/svelte-native/components';
    import type { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';
    import CActionBar from '@shared/components/CActionBar.svelte';
    import ListItemAutoSize from '@shared/components/ListItemAutoSize.svelte';
    import { goBack } from '@shared/utils/svelte/ui';
    import { syncObservableArray } from '~/utils/observableArray';
    import RoundButton from '~/components/common/RoundButton.svelte';
    import ScreenHeader from '~/components/common/ScreenHeader.svelte';
    import SettingsRow from '~/components/settings/SettingsRow.svelte';
    import { getLocaleDisplayName, l, lc, onLanguageChanged, selectLanguage, slc } from '~/helpers/locale';
    import { enableBiometricLock, isBiometricAvailable, isBiometricLockEnabled, isParentalGateEnabled, verifyBiometric } from '~/services/security';
    import { getColorThemeDisplayName, getThemeDisplayName, isEInk, onColorThemeChanged, onThemeChanged, selectColorTheme, selectTheme } from '~/helpers/theme';
    import { RemoteContentProvider } from '~/models/Pack';
    import { getBGServiceInstance } from '~/services/BgService';
    import { documentsService } from '~/services/documents';
    import { getRealPath, restartApp } from '~/utils';
    import {
        DEFAULT_DRAW_FOLDERS_BACKGROUND,
        DEFAULT_EPISODIC_COVER_FILL,
        DEFAULT_FORCE_LONG_PRESS_VOLUME_WHEN_NOT_PLAYING,
        DEFAULT_HANDLE_VOLUME_BUTTONS,
        DEFAULT_INVERSE_IMAGES,
        DEFAULT_ONLY_INVERSE_LUNII_TYPE_IMAGES,
        DEFAULT_PODCAST_MODE,
        DEFAULT_SHOW_SHUTDOWN_IN_NOTIF,
        DEFAULT_TRANSCRIPTION,
        DEFAULT_TRANSCRIPTION_MODEL_URL,
        DEFAULT_TRANSCRIPTION_WHOLE_PACK,
        RMUH_URL,
        SETTINGS_BIOMETRIC_LOCK,
        SETTINGS_DRAW_FOLDERS_BACKGROUND,
        SETTINGS_EPISODIC_COVER_FILL,
        SETTINGS_FORCE_LONG_PRESS_VOLUME_WHEN_NOT_PLAYING,
        SETTINGS_HANDLE_VOLUME_BUTTONS,
        SETTINGS_INVERSE_IMAGES,
        SETTINGS_LANGUAGE,
        SETTINGS_ONLY_INVERSE_LUNII_TYPE_IMAGES,
        SETTINGS_PARENTAL_GATE,
        SETTINGS_PODCAST_MODE,
        SETTINGS_REMOTE_SOURCES,
        SETTINGS_SHOW_SHUTDOWN_IN_NOTIF,
        SETTINGS_TRANSCRIPTION,
        SETTINGS_TRANSCRIPTION_MODEL_URL,
        SETTINGS_TRANSCRIPTION_WHOLE_PACK
    } from '~/utils/constants';
    import { RemoteModel, isHuggingFaceRepoUrl, transcriptionService } from '~/services/transcription';
    import { CustomError, NoNetworkError, NoSpaceLeftError, SilentError } from '@akylas/nativescript-app-utils/error';
    import { copyFolderContent, removeFolderContent } from '~/utils/file';
    import { Sentry } from '@shared/utils/sentry';
    import { share } from '@akylas/nativescript-app-utils/share';
    import { showError } from '@shared/utils/showError';
    import { createView, currentBottomOffset, hideLoading, openLink, showAlertOptionSelect, showLoading, showSettings, showSliderPopover } from '~/utils/ui';
    import { colors, fontScale, fonts, onFontScaleChanged, windowInset } from '~/variables';
    import IconButton from '@shared/components/IconButton.svelte';
    import { getJSON } from '@nativescript-community/https';
    import { inappItems, presentInAppSponsorBottomsheet } from '@shared/utils/inapp-purchase';
    const version = __APP_VERSION__ + ' Build ' + __APP_BUILD_NUMBER__;
    const storeSettings = {};
</script>

<script lang="ts">
    // technique for only specific properties to get updated on store change
    let { colorOnBackground, colorPrimary, colorSurfaceContainer } = $colors;
    $: ({ colorOnBackground, colorPrimary, colorSurfaceContainer } = $colors);
    $: ({ bottom: windowInsetBottom } = $windowInset);

    let collectionView: NativeViewElementNode<CollectionView>;
    let page: NativeViewElementNode<Page>;

    const inAppAvailable = PLAY_STORE_BUILD && inappItems?.length > 0;

    let items: ObservableArray<any>;
    const bottomOffset = currentBottomOffset;

    export let title = null;
    export let reorderEnabled = false;
    export let actionBarButtons = [
        { icon: 'lucide-share-2', id: 'share' },
        { icon: 'lucide-code', id: 'github' }
    ];
    export let subSettingsOptions: string = null;
    export let options: (page, updateImte) => any[] = null;
    if (!options && subSettingsOptions) {
        options = () => getSubSettings(subSettingsOptions);
        actionBarButtons = getSubSettingsActions(subSettingsOptions);
        title = getSubSettingsTitle(subSettingsOptions);
    }
    function getSubSettingsTitle(id: string) {
        switch (id) {
            case SETTINGS_REMOTE_SOURCES:
                return lc('remote_sources');
            case 'notifs_buttons':
                return lc('notifs_buttons_settings');
            case 'folders':
                return lc('folders');
            case 'images':
                return lc('images');
            case 'transcription':
                return lc('transcription_settings');
            default:
                break;
        }
    }
    // a description given as a function is the value of the setting (the name of the theme...), a string is a caption
    function isValue(item) {
        return typeof item.description === 'function';
    }
    function getDescription(item) {
        return typeof item.description === 'function' ? item.description(item) : item.description;
    }

    function getStoreSetting(k: string, defaultValue) {
        if (!storeSettings[k]) {
            storeSettings[k] = JSON.parse(ApplicationSettings.getString(k, defaultValue));
        }
        return storeSettings[k];
    }
    function getSubSettingsActions(id: string) {
        switch (id) {
            case SETTINGS_REMOTE_SOURCES:
                return [{ icon: 'lucide-plus', id: 'add_remote_source' }];
        }
        return [];
    }

    function addRemoteSource(source: RemoteContentProvider) {
        const sources = JSON.parse(ApplicationSettings.getString(SETTINGS_REMOTE_SOURCES, '[]')) as RemoteContentProvider[];
        // if (sources.findIndex((s) => s.url === source.url) !== -1) {
        //     return alert({ message: lc('remote_source_already_added') });
        // }

        sources.push(source);
        ApplicationSettings.setString(SETTINGS_REMOTE_SOURCES, JSON.stringify(sources));
        refresh();
    }
    function updateRemoteSource(source: RemoteContentProvider, updateData) {
        const sources = JSON.parse(ApplicationSettings.getString(SETTINGS_REMOTE_SOURCES, '[]')) as RemoteContentProvider[];
        const index = sources.findIndex((s) => s.url === source.url);
        if (index !== -1) {
            Object.assign(source, updateData);
            sources.splice(index, 1, source);
            ApplicationSettings.setString(SETTINGS_REMOTE_SOURCES, JSON.stringify(sources));
            refresh();
        }
    }
    function removeRemoteSource(source: RemoteContentProvider) {
        const sources = JSON.parse(ApplicationSettings.getString(SETTINGS_REMOTE_SOURCES, '[]')) as RemoteContentProvider[];
        const index = sources.findIndex((s) => s.url === source.url);
        if (index !== -1) {
            sources.splice(index, 1);
            ApplicationSettings.setString(SETTINGS_REMOTE_SOURCES, JSON.stringify(sources));
            refresh();
        }
    }
    function getSubSettings(id: string) {
        switch (id) {
            case SETTINGS_REMOTE_SOURCES:
                const sources = JSON.parse(ApplicationSettings.getString(SETTINGS_REMOTE_SOURCES, '[]')) as RemoteContentProvider[];
                DEV_LOG && console.log('sources', sources);
                const defaultSource = {
                    name: 'Raconte moi une histoire',
                    url: RMUH_URL,
                    attribution:
                        'La communauté <a href="https://monurl.ca/lunii.creations">Raconte moi une histoire</a> crée et partage des histoires et des outils pour gérer ce contenu sur la Lunii, spécifiquement conçus pour cet appareil',
                    image: 'https://cdn.discordapp.com/icons/911349645752541244/2300753397affc590b981bcb582f2a65.png'
                } as RemoteContentProvider;
                const hasDefaultSource = sources.findIndex((s) => s.url === RMUH_URL) !== -1;
                return []
                    .concat(
                        hasDefaultSource
                            ? []
                            : ([
                                  {
                                      type: 'sectionheader',
                                      title: lc('proposed_sources')
                                  },
                                  {
                                      type: 'button',
                                      html: defaultSource.name + '<br/><small><small>' + defaultSource.attribution + '</small></small>',
                                      image: () => defaultSource.image,
                                      data: defaultSource,
                                      buttonText: lc('add'),
                                      onLinkTap: (e) => openLink(e.link),
                                      showBottomLine: true,
                                      titleProps: defaultSource.attribution ? { linkColor: colorPrimary, verticalTextAlignment: 'top', paddingTop: 10, paddingBottom: 10, fontSize: 18 } : undefined,
                                      onButtonTap: () => {
                                          addRemoteSource(defaultSource);
                                      }
                                  }
                              ] as any)
                    )
                    .concat([
                        {
                            type: 'sectionheader',
                            title: lc('added_remote_sources')
                        }
                    ] as any)
                    .concat(
                        sources.length
                            ? sources.map((s) => ({
                                  type: 'imageLeft',
                                  data: s,
                                  id: 'source',
                                  html: s.attribution ? defaultSource.name + '<br/><small><small>' + s.attribution + '</small></small>' : undefined,
                                  title: s.attribution ? undefined : s.name,
                                  showBottomLine: true,
                                  image: () => s.image,
                                  onLinkTap: (e) => openLink(e.link),
                                  titleProps: s.attribution ? { linkColor: colorPrimary, verticalTextAlignment: 'top', paddingTop: 10, paddingBottom: 10, fontSize: 18 } : undefined
                              }))
                            : [
                                  {
                                      description: () => lc('no_remote_source'),
                                      titleProps: { textAlignment: 'center' }
                                  }
                              ]
                    );

            case 'folders':
                return [
                    {
                        type: 'switch',
                        id: SETTINGS_DRAW_FOLDERS_BACKGROUND,
                        title: lc('folder_color_as_background'),
                        description: lc('folder_color_as_background_desc'),
                        value: ApplicationSettings.getBoolean(SETTINGS_DRAW_FOLDERS_BACKGROUND, DEFAULT_DRAW_FOLDERS_BACKGROUND)
                    }
                ];
            case 'transcription':
                return (
                    [
                        {
                            type: 'switch',
                            id: SETTINGS_TRANSCRIPTION,
                            title: lc('transcription'),
                            description: lc('transcription_desc'),
                            value: ApplicationSettings.getBoolean(SETTINGS_TRANSCRIPTION, DEFAULT_TRANSCRIPTION)
                        },
                        {
                            type: 'switch',
                            id: SETTINGS_TRANSCRIPTION_WHOLE_PACK,
                            title: lc('transcription_whole_pack'),
                            description: lc('transcription_whole_pack_desc'),
                            value: ApplicationSettings.getBoolean(SETTINGS_TRANSCRIPTION_WHOLE_PACK, DEFAULT_TRANSCRIPTION_WHOLE_PACK)
                        }
                    ]
                        // iOS uses the system speech engine, only Android needs a model
                        .concat(
                            __ANDROID__
                                ? [
                                      {
                                          type: 'rightIcon',
                                          id: 'transcription_model',
                                          title: lc('transcription_model'),
                                          description: getTranscriptionModelDescription,
                                          rightBtnIcon: 'mdi-file-search-outline',
                                          onTap: chooseDownloadedModel,
                                          onRightIconTap: pickModelFile
                                      },
                                      {
                                          type: 'rightIcon',
                                          id: 'transcription_model_download',
                                          title: lc('transcription_model_download'),
                                          description: () => ApplicationSettings.getString(SETTINGS_TRANSCRIPTION_MODEL_URL, DEFAULT_TRANSCRIPTION_MODEL_URL),
                                          rightBtnIcon: 'mdi-pencil',
                                          onTap: downloadTranscriptionModel,
                                          onRightIconTap: editModelUrl
                                      }
                                  ]
                                : ([] as any)
                        )
                );
            case 'images':
                return [
                    {
                        type: 'switch',
                        id: SETTINGS_INVERSE_IMAGES,
                        title: lc('inverse_images'),
                        description: lc('inverse_images_desc'),
                        value: ApplicationSettings.getBoolean(SETTINGS_INVERSE_IMAGES, DEFAULT_INVERSE_IMAGES)
                    },
                    {
                        type: 'switch',
                        id: SETTINGS_ONLY_INVERSE_LUNII_TYPE_IMAGES,
                        title: lc('only_inverse_lunii_type_images'),
                        description: lc('only_inverse_lunii_type_images_desc'),
                        value: ApplicationSettings.getBoolean(SETTINGS_ONLY_INVERSE_LUNII_TYPE_IMAGES, DEFAULT_ONLY_INVERSE_LUNII_TYPE_IMAGES)
                    }
                ];
            case 'notifs_buttons':
                return [
                    {
                        type: 'switch',
                        id: SETTINGS_SHOW_SHUTDOWN_IN_NOTIF,
                        title: lc('notif_shutdown_button'),
                        description: lc('notif_shutdown_button_desc'),
                        value: ApplicationSettings.getBoolean(SETTINGS_SHOW_SHUTDOWN_IN_NOTIF, DEFAULT_SHOW_SHUTDOWN_IN_NOTIF)
                    },
                    {
                        type: 'switch',
                        id: SETTINGS_HANDLE_VOLUME_BUTTONS,
                        title: lc('handle_volume_button'),
                        description: lc('handle_volume_button_desc'),
                        value: ApplicationSettings.getBoolean(SETTINGS_HANDLE_VOLUME_BUTTONS, DEFAULT_HANDLE_VOLUME_BUTTONS)
                    },
                    {
                        type: 'switch',
                        id: SETTINGS_FORCE_LONG_PRESS_VOLUME_WHEN_NOT_PLAYING,
                        title: lc('force_long_press_volume_when_not_playing'),
                        description: lc('force_long_press_volume_when_not_playing_desc'),
                        value: ApplicationSettings.getBoolean(SETTINGS_FORCE_LONG_PRESS_VOLUME_WHEN_NOT_PLAYING, DEFAULT_FORCE_LONG_PRESS_VOLUME_WHEN_NOT_PLAYING)
                    }
                ];
            default:
                break;
        }
        return null;
    }
    // the settings in groups, the groups of the design: look, listening, grown-ups, this phone, about
    let biometricAvailable = false;
    isBiometricAvailable().then((available) => {
        if (available !== biometricAvailable) {
            biometricAvailable = available;
            refresh();
        }
    });
    function getTopLevelItems(): any[] {
        const subSettings = (settings: string, icon: string, description: string) => ({ id: 'sub_settings', settings, icon, title: getSubSettingsTitle(settings), description });
        return [
            { type: 'header', title: lc('donate') },
            // LOOK
            { type: 'sectionheader', title: lc('look') },
            { id: 'theme', icon: 'lucide-sun-moon', description: () => getThemeDisplayName(), title: lc('theme.title') },
            { id: 'color_theme', icon: 'lucide-palette', description: () => getColorThemeDisplayName(), title: lc('color_theme.title') },
            { type: 'switch', id: 'auto_black', icon: 'lucide-moon', title: lc('auto_black'), value: ApplicationSettings.getBoolean('auto_black', false) },
            subSettings('folders', 'lucide-folder', lc('folders_settings_desc')),
            subSettings('images', 'lucide-image', lc('images_setings_desc')),
            // LISTENING
            { type: 'sectionheader', title: lc('listening') },
            {
                type: 'switch',
                id: SETTINGS_PODCAST_MODE,
                icon: 'lucide-podcast',
                title: lc('podcast_mode'),
                description: lc('podcast_mode_desc'),
                value: ApplicationSettings.getBoolean(SETTINGS_PODCAST_MODE, DEFAULT_PODCAST_MODE)
            },
            {
                type: 'switch',
                id: SETTINGS_EPISODIC_COVER_FILL,
                icon: 'lucide-crop',
                title: lc('episodic_cover_fill'),
                description: lc('episodic_cover_fill_desc'),
                value: ApplicationSettings.getBoolean(SETTINGS_EPISODIC_COVER_FILL, DEFAULT_EPISODIC_COVER_FILL)
            },
            subSettings('transcription', 'lucide-captions', lc('transcription_desc')),
            ...(__ANDROID__ ? [subSettings('notifs_buttons', 'lucide-bell-off', lc('notifs_buttons_settings_desc'))] : []),
            // GROWN-UPS
            { type: 'sectionheader', title: lc('grown_ups') },
            {
                type: 'switch',
                id: SETTINGS_PARENTAL_GATE,
                icon: 'lucide-shield',
                title: lc('parental_gate'),
                description: lc('parental_gate_desc'),
                value: isParentalGateEnabled()
            },
            ...(biometricAvailable || isBiometricLockEnabled()
                ? [
                      {
                          type: 'switch',
                          id: SETTINGS_BIOMETRIC_LOCK,
                          icon: 'lucide-fingerprint',
                          title: lc('biometric_lock'),
                          description: lc('biometric_lock_desc'),
                          value: isBiometricLockEnabled()
                      }
                  ]
                : []),
            // THIS PHONE
            { type: 'sectionheader', title: lc('this_phone') },
            { id: SETTINGS_LANGUAGE, icon: 'lucide-globe', description: () => getLocaleDisplayName(), title: lc('language') },
            ...(__ANDROID__ && (!PLAY_STORE_BUILD || SDK_VERSION < 30)
                ? [{ id: 'data_location', icon: 'lucide-hard-drive', title: lc('data_location'), description: documentsService.dataFolder.path }]
                : []),
            subSettings(SETTINGS_REMOTE_SOURCES, 'lucide-cloud-download', lc('remote_sources_desc')),
            { id: 'export_settings', icon: 'lucide-upload', title: lc('export_settings'), description: lc('export_settings_desc') },
            { id: 'import_settings', icon: 'lucide-download', title: lc('import_settings'), description: lc('import_settings_desc') },
            // ABOUT
            { type: 'sectionheader', title: lc('about') },
            { id: 'third_party', icon: 'lucide-scale', title: lc('third_parties'), description: lc('list_used_third_parties') },
            ...(SENTRY_ENABLED || !PRODUCTION ? [{ id: 'feedback', icon: 'lucide-megaphone', title: lc('send_feedback') }] : []),
            ...(PLAY_STORE_BUILD ? [{ id: 'review', icon: 'lucide-star', title: lc('review_application') }] : [])
        ];
    }
    function refresh() {
        const newItems: any[] = options?.(page, updateItem) || getTopLevelItems();

        if (items) {
            syncObservableArray(items, newItems, (item) => item.id ?? item.key ?? `${item.type}:${item.title}`);
        } else {
            items = new ObservableArray(newItems);
        }
    }
    refresh();

    async function onLongPress(id, item, event) {
        DEV_LOG && console.log('onLongPress', id, item);
        try {
            switch (id) {
                case 'version':
                    if (SENTRY_ENABLED) {
                        throw new NoSpaceLeftError(new Error('test'));
                    }
                    break;
                case 'source':
                    const source = item.data as RemoteContentProvider;
                    const result = await login({
                        title: lc('add_source'),
                        autoFocus: true,
                        userName: source.name,
                        password: source.url,
                        usernameTextFieldProperties: {
                            margin: 10,
                            hint: lc('name')
                        },
                        passwordTextFieldProperties: {
                            margin: 10,
                            hint: lc('remote_source_json_url'),
                            secure: false
                        },
                        cancelButtonText: lc('delete')
                    });
                    DEV_LOG && console.log('result', result);
                    if (result?.result) {
                        // update source
                        const data = {
                            name: result.userName,
                            url: result.password
                        };
                        if (result.password.endsWith('.json')) {
                            const newData = await getJSON<any>(result.password);
                            Object.assign(data, {
                                image: newData.image || newData.banner?.image,
                                attribution: newData.attribution || newData.banner?.attribution
                            });
                        }
                        updateRemoteSource(source, data);
                    } else if (result && result.result === false) {
                        removeRemoteSource(source);
                    }
            }
        } catch (error) {
            showError(error);
        }
    }
    function updateItem(item, key = 'key') {
        const index = items.findIndex((it) => it[key] === item[key]);
        if (index !== -1) {
            items.setItem(index, item);
        }
    }
    let checkboxTapTimer;
    function clearCheckboxTimer() {
        if (checkboxTapTimer) {
            clearTimeout(checkboxTapTimer);
            checkboxTapTimer = null;
        }
    }
    async function onRightIconTap(item, event) {
        try {
            const needsUpdate = await item.onRightIconTap?.(item, event);
            if (needsUpdate) {
                updateItem(item);
            }
        } catch (error) {
            showError(error);
        }
    }
    async function onButtonTap(item, event) {
        try {
            const needsUpdate = await item.onButtonTap?.(item, event);
            if (needsUpdate) {
                updateItem(item);
            }
        } catch (error) {
            showError(error);
        }
    }
    async function onTap(item, event) {
        try {
            if (item.type === 'checkbox' || item.type === 'switch') {
                // we dont want duplicate events so let s timeout and see if we clicking diretly on the checkbox
                const checkboxView: CheckBox = ((event.object as View).parent as View).getViewById('checkbox');
                clearCheckboxTimer();
                checkboxTapTimer = setTimeout(() => {
                    checkboxView.checked = !checkboxView.checked;
                }, 10);
                return;
            }
            switch (item.id) {
                case 'sub_settings': {
                    showSettings({
                        title: item.title,
                        subSettingsOptions: item.settings
                    });
                    break;
                }
                case 'github':
                    openLink(GIT_URL);
                    break;
                case SETTINGS_LANGUAGE:
                    await selectLanguage();
                    break;
                case 'theme':
                    await selectTheme();
                    break;
                case 'color_theme':
                    await selectColorTheme();
                    break;
                case 'share':
                    await share({
                        message: GIT_URL
                    });
                    break;
                case 'add_remote_source': {
                    const result = await login({
                        title: lc('add_source'),
                        autoFocus: true,
                        usernameTextFieldProperties: {
                            margin: 10,
                            hint: lc('name')
                        },
                        passwordTextFieldProperties: {
                            margin: 10,
                            hint: lc('remote_source_json_url'),
                            secure: false
                        }
                    });
                    if (result?.result) {
                        if (!result.password || !result.userName) {
                            throw new SilentError(lc('missing_name_or_url'));
                        }
                        const data = result.password.endsWith('.json') ? await getJSON<any>(result.password) : undefined;
                        addRemoteSource({
                            name: result.userName,
                            image: data?.image || data?.banner?.image,
                            attribution: data?.attribution || data?.banner?.attribution,
                            url: result.password
                        });
                    }
                    break;
                }
                case 'review':
                    openLink(STORE_REVIEW_LINK);
                    break;
                case 'sponsor':
                case 'sponsor':
                    switch (item.type) {
                        case 'librepay':
                            openLink('https://liberapay.com/farfromrefuge');
                            break;
                        case 'patreon':
                            openLink('https://patreon.com/farfromrefuge');
                            break;

                        default:
                            if (__IOS__ && PLAY_STORE_BUILD) {
                                presentInAppSponsorBottomsheet();
                            } else {
                                // Apple wants us to use in-app purchase for donations => taking 30% ...
                                // so lets just open github and ask for love...
                                openLink(__IOS__ ? GIT_URL : SPONSOR_URL);
                            }
                            break;
                    }
                    break;
                case 'third_party':
                    const ThirdPartySoftwareBottomSheet = (await import('~/components/settings/ThirdPartySoftwareBottomSheet.svelte')).default;
                    showBottomSheet({
                        parent: this,
                        peekHeight: Math.min(400, Screen.mainScreen.heightDIPs * 0.7),
                        view: ThirdPartySoftwareBottomSheet
                    });
                    break;
                case 'feedback': {
                    if (SENTRY_ENABLED || !PRODUCTION) {
                        const view = createView(ScrollView);
                        const stackLayout = createView(StackLayout, {});
                        const commentsTF = createView(TextView, {
                            hint: lc('comments'),
                            variant: 'outline',
                            margin: 10,
                            height: 150,
                            returnKeyType: 'done'
                        });
                        const emailTF = createView(TextField, {
                            hint: lc('email'),
                            variant: 'outline',
                            autocapitalizationType: 'none',
                            margin: 10,
                            autocorrect: false,
                            keyboardType: 'email',
                            returnKeyType: 'next'
                        });
                        const nameTF = createView(TextField, {
                            hint: lc('name'),
                            margin: 10,
                            variant: 'outline',
                            returnKeyType: 'next'
                        });
                        stackLayout.addChild(nameTF);
                        stackLayout.addChild(emailTF);
                        stackLayout.addChild(commentsTF);
                        view.content = stackLayout;
                        const result = await confirm({
                            title: lc('send_feedback'),
                            okButtonText: l('send'),
                            cancelButtonText: l('cancel'),
                            view
                        });
                        if (result && nameTF.text?.length && commentsTF.text?.length) {
                            const eventId = Sentry.captureMessage('User Feedback');

                            Sentry.captureUserFeedback({
                                event_id: eventId,
                                name: nameTF.text,
                                email: emailTF.text,
                                comments: commentsTF.text
                            });
                            Sentry.flush();
                            showSnack({ message: l('feedback_sent') });
                        }
                    } else {
                        openLink(GIT_URL + '/issues');
                    }
                    break;
                }
                case 'export_settings':
                    // if (__ANDROID__ && SDK_VERSION < 29) {
                    //     const permRes = await request('storage');
                    //     if (!isPermResultAuthorized(permRes)) {
                    //         throw new Error(lc('missing_storage_perm_settings'));
                    //     }
                    // }
                    DEV_LOG && console.log('export_settings');
                    const jsonStr = ApplicationSettings.getAllJSON();
                    DEV_LOG && console.log('export_settings1', typeof jsonStr, jsonStr);
                    if (jsonStr) {
                        const result = await saveFile({
                            name: `${__APP_ID__}_settings_${dayjs().format('YYYY-MM-DD')}.json`,
                            data: jsonStr,
                            forceSAF: true
                        });
                        DEV_LOG && console.log('export_settings done', result, jsonStr);
                    }
                    break;
                case 'import_settings':
                    const result = await openFilePicker({
                        extensions: ['json'],

                        multipleSelection: false,
                        pickerMode: 0,
                        forceSAF: true
                    });
                    const filePath = result.files[0];
                    DEV_LOG && console.log('import_settings from file picker', filePath, filePath && File.exists(filePath));
                    if (filePath && File.exists(filePath)) {
                        showLoading();
                        const text = await File.fromPath(filePath).readText();
                        DEV_LOG && console.log('import_settings', text);
                        const json = JSON.parse(text);
                        const nativePref = ApplicationSettings.getNative();
                        if (__ANDROID__) {
                            const editor = (nativePref as android.content.SharedPreferences).edit();
                            editor.clear();
                            Object.keys(json).forEach((k) => {
                                if (k.startsWith('_')) {
                                    return;
                                }
                                const value = json[k];
                                const type = typeof value;
                                switch (type) {
                                    case 'boolean':
                                        editor.putBoolean(k, value);
                                        break;
                                    case 'number':
                                        editor.putLong(k, java.lang.Double.doubleToRawLongBits(double(value)));
                                        break;
                                    case 'string':
                                        editor.putString(k, value);
                                        break;
                                }
                            });
                            editor.apply();
                        } else {
                            const userDefaults = nativePref as NSUserDefaults;
                            const domain = NSBundle.mainBundle.bundleIdentifier;
                            userDefaults.removePersistentDomainForName(domain);
                            Object.keys(json).forEach((k) => {
                                if (k.startsWith('_')) {
                                    return;
                                }
                                const value = json[k];
                                const type = typeof value;
                                switch (type) {
                                    case 'boolean':
                                        userDefaults.setBoolForKey(value, k);
                                        break;
                                    case 'number':
                                        userDefaults.setDoubleForKey(value, k);
                                        break;
                                    case 'string':
                                        userDefaults.setObjectForKey(value, k);
                                        break;
                                }
                            });
                        }
                        await hideLoading();
                        if (__ANDROID__) {
                            const result = await confirm({
                                message: lc('restart_app'),
                                okButtonText: lc('restart'),
                                cancelButtonText: lc('later')
                            });
                            if (result) {
                                restartApp();
                            }
                        } else {
                            showSnack({ message: lc('please_restart_app') });
                        }
                    }
                    break;
                case 'battery_optimisation':
                    await getBGServiceInstance().checkBatteryOptimDisabled();
                    refreshCollectionView();
                    break;
                // case 'accessibility_service':
                //     await getBGServiceInstance().enableAccessibilityService();
                //     refreshCollectionView();
                //     break;
                case 'data_location': {
                    const result = await pickFolder({
                        permissions: {
                            read: true,
                            write: true,
                            recursive: true,
                            persistable: true
                        }
                    });
                    const resultPath = result.folders[0];
                    if (resultPath) {
                        const dstFolder = getRealPath(resultPath);
                        const srcFolder = documentsService.dataFolder.path;
                        DEV_LOG &&
                            console.log(
                                'move data location',
                                JSON.stringify({
                                    srcFolder,
                                    resultPath,
                                    dstFolder
                                })
                            );
                        let confirmed = true;
                        if (srcFolder !== getRealPath(resultPath, true)) {
                            confirmed = await confirm({
                                title: lc('move_data'),
                                message: lc('move_data_desc'),
                                okButtonText: lc('ok'),
                                cancelButtonText: lc('cancel')
                            });
                        }
                        if (confirmed) {
                            DEV_LOG && console.log('confirmed move data to', srcFolder, dstFolder);
                            showLoading(lc('moving_files'));
                            await copyFolderContent(srcFolder, dstFolder);
                            await removeFolderContent(srcFolder);
                            DEV_LOG && console.log('copyFolderContent done');
                        }
                        ApplicationSettings.setString('data_folder', dstFolder);
                        // documentsService.dataFolder = Folder.fromPath(dstFolder);
                        await alert({
                            cancelable: false,
                            message: lc('restart_app'),
                            okButtonText: lc('restart')
                        });
                        restartApp();
                        // item.text = dstFolder;
                        item.description = dstFolder;
                        updateItem(item);
                    }
                    break;
                }
                case 'setting': {
                    if (item.type === 'prompt') {
                        const result = await prompt({
                            title: item.title,
                            message: item.full_description || item.description,
                            okButtonText: l('save'),
                            cancelButtonText: l('cancel'),
                            textFieldProperties: item.textFieldProperties,
                            autoFocus: true,
                            defaultText: typeof item.rightValue === 'function' ? item.rightValue() : item.default
                        });
                        Utils.dismissSoftInput();
                        if (result) {
                            if (result.result && result.text.length > 0) {
                                if (item.valueType === 'string') {
                                    ApplicationSettings.setString(item.key, result.text);
                                } else {
                                    ApplicationSettings.setNumber(item.key, parseInt(result.text, 10));
                                }
                            } else {
                                ApplicationSettings.remove(item.key);
                            }
                            updateItem(item);
                        }
                    } else if (item.type === 'slider') {
                        await showSliderPopover({
                            anchor: event.object,
                            value: (item.currentValue || item.rightValue)?.(),
                            ...item,
                            onChange(value) {
                                if (item.transformValue) {
                                    value = item.transformValue(value, item);
                                } else {
                                    value = Math.round(value / item.step) * item.step;
                                }
                                if (item.id === 'store_setting') {
                                    const store = getStoreSetting(item.storeKey, item.storeDefault);
                                    if (item.valueType === 'string') {
                                        store[item.key] = value + '';
                                    } else {
                                        store[item.key] = value;
                                    }
                                    ApplicationSettings.setString(item.storeKey, JSON.stringify(store));
                                } else {
                                    if (item.valueType === 'string') {
                                        ApplicationSettings.setString(item.key, value + '');
                                    } else {
                                        ApplicationSettings.setNumber(item.key, value);
                                    }
                                }
                                updateItem(item);
                            }
                        });
                    } else {
                        let selectedIndex = -1;
                        const currentValue = (item.currentValue || item.rightValue)?.() ?? item.currentValue;
                        const options = item.values.map((k, index) => {
                            const selected = currentValue === k.value;
                            if (selected) {
                                selectedIndex = index;
                            }
                            return {
                                name: k.title || k.name,
                                data: k.value,
                                boxType: 'circle',
                                type: 'checkbox',
                                value: selected
                            };
                        });
                        const result = await showAlertOptionSelect(
                            {
                                height: Math.min(item.values.length * 56, 400),
                                rowHeight: 56,
                                selectedIndex,
                                options
                            },
                            {
                                title: item.title,
                                message: item.full_description
                            }
                        );
                        if (result?.data !== undefined) {
                            if (item.valueType === 'string') {
                                ApplicationSettings.setString(item.key, result.data);
                            } else {
                                ApplicationSettings.setNumber(item.key, parseInt(result.data, 10));
                            }
                            updateItem(item);
                        }
                    }

                    break;
                }
                default: {
                    const needsUpdate = await item.onTap?.(item, event);
                    if (needsUpdate) {
                        updateItem(item);
                    }
                    break;
                }
            }
        } catch (err) {
            showError(err);
        } finally {
            hideLoading();
        }
    }
    onLanguageChanged(refresh);

    // the rows of a group are tonal segments: big corners on the outside of the group, small ones between the rows
    function getRowProps(index: number, list: ObservableArray<any>) {
        const previous = index > 0 ? list.getItem(index - 1) : null;
        const next = index < list.length - 1 ? list.getItem(index + 1) : null;
        const isBoundary = (other) => !other || other.type === 'sectionheader' || other.type === 'header';
        const big = 24;
        const small = 6;
        const top = isBoundary(previous) ? big : small;
        const bottom = isBoundary(next) ? big : small;
        return {
            backgroundColor: isEInk ? 'white' : colorSurfaceContainer,
            borderColor: 'black',
            borderTopLeftRadius: top,
            borderTopRightRadius: top,
            borderBottomLeftRadius: bottom,
            borderBottomRightRadius: bottom,
            borderWidth: isEInk ? 2 : 0,
            margin: '0 16 2 16'
        };
    }

    function selectTemplate(item, index, items) {
        if (item.type) {
            if (item.type === 'prompt' || item.type === 'slider') {
                return 'default';
            }
            return item.type;
        }
        if (item.icon) {
            return 'leftIcon';
        }
        return 'default';
    }

    let ignoreNextOnCheckBoxChange = false;
    async function onCheckBox(item, event) {
        if (ignoreNextOnCheckBoxChange || item.value === event.value) {
            return;
        }
        const value = event.value;
        item.value = value;
        clearCheckboxTimer();
        DEV_LOG && console.log('onCheckBox', item.id, value);
        try {
            ignoreNextOnCheckBoxChange = true;
            switch (item.id) {
                case SETTINGS_BIOMETRIC_LOCK: {
                    // only someone who passes the lock can turn it on or off
                    const done = value ? await enableBiometricLock() : await verifyBiometric();
                    if (done) {
                        ApplicationSettings.setBoolean(SETTINGS_BIOMETRIC_LOCK, value);
                    } else {
                        refresh();
                    }
                    break;
                }
                default:
                    DEV_LOG && console.log('updating setting for checkbox', item.id, item.key, value);
                    ApplicationSettings.setBoolean(item.key || item.id, value);
                    break;
            }
        } catch (error) {
            showError(error);
        } finally {
            ignoreNextOnCheckBoxChange = false;
        }
    }
    function getTranscriptionModelDescription() {
        const [model] = transcriptionService.getDownloadedModels().filter((downloaded) => downloaded.name === transcriptionService.modelName);
        return model ? `${model.name} (${Math.round(model.size / 1e6)} MB)` : lc('transcription_model_missing');
    }
    /** switches between the models already on the device */
    async function chooseDownloadedModel() {
        const models = transcriptionService.getDownloadedModels();
        if (!models.length) {
            showSnack({ message: lc('transcription_model_missing') });
            return;
        }
        const result = await showAlertOptionSelect(
            {
                height: Math.min(models.length * 56, 400),
                rowHeight: 56,
                options: models.map((model) => ({
                    name: `${model.name} (${Math.round(model.size / 1e6)} MB)`,
                    data: model.name,
                    boxType: 'circle',
                    type: 'checkbox',
                    value: model.name === transcriptionService.modelName
                }))
            },
            { title: lc('transcription_model') }
        );
        if (result?.data) {
            transcriptionService.selectModel(result.data);
            return true;
        }
    }
    /** uses a ggml model file from the device storage */
    async function pickModelFile() {
        const result = await openFilePicker({ extensions: ['bin'], multipleSelection: false, pickerMode: 0, forceSAF: true });
        const filePath = result.files[0];
        if (filePath && File.exists(filePath)) {
            showLoading();
            try {
                await transcriptionService.importModel(filePath);
            } finally {
                hideLoading();
            }
            return true;
        }
    }
    /** a repository link lets the user choose the model, any other link is the model file itself */
    async function downloadTranscriptionModel() {
        const url = ApplicationSettings.getString(SETTINGS_TRANSCRIPTION_MODEL_URL, DEFAULT_TRANSCRIPTION_MODEL_URL);
        let modelUrl = url;
        if (isHuggingFaceRepoUrl(url)) {
            showLoading();
            let models: RemoteModel[];
            try {
                models = await transcriptionService.listRemoteModels(url);
            } finally {
                hideLoading();
            }
            const result = await showAlertOptionSelect(
                {
                    height: Math.min(models.length * 56, 400),
                    rowHeight: 56,
                    options: models.map((model) => ({ name: `${model.name} (${Math.round(model.size / 1e6)} MB)`, data: model.url, boxType: 'circle', type: 'checkbox', value: false }))
                },
                { title: lc('transcription_model_download'), message: url }
            );
            modelUrl = result?.data;
        }
        if (modelUrl && (await transcriptionService.downloadModel(modelUrl))) {
            refreshCollectionView();
        }
    }
    async function editModelUrl() {
        const result = await prompt({
            title: lc('transcription_model_download'),
            message: lc('transcription_model_url_desc'),
            okButtonText: lc('save'),
            cancelButtonText: lc('cancel'),
            autoFocus: true,
            defaultText: ApplicationSettings.getString(SETTINGS_TRANSCRIPTION_MODEL_URL, DEFAULT_TRANSCRIPTION_MODEL_URL)
        });
        Utils.dismissSoftInput();
        const url = result?.text.trim();
        if (result?.result && /^https?:\/\//.test(url)) {
            ApplicationSettings.setString(SETTINGS_TRANSCRIPTION_MODEL_URL, url);
            return true;
        }
    }
    function refreshCollectionView() {
        collectionView?.nativeView?.refresh();
    }
    function refreshCollectionViewVisibleItems() {
        collectionView?.nativeView?.refreshVisibleItems();
    }
    onFontScaleChanged(refreshCollectionViewVisibleItems);
    onThemeChanged(refreshCollectionView);
    onColorThemeChanged(refreshCollectionView);
</script>

<page bind:this={page} id={title || $slc('settings.title')} actionBarHidden={true}>
    <gridlayout paddingLeft={$windowInset.left} paddingRight={$windowInset.right} rows="auto,*">
        <collectionview
            bind:this={collectionView}
            accessibilityValue="settingsCV"
            itemTemplateSelector={selectTemplate}
            {items}
            {reorderEnabled}
            row={1}
            android:paddingBottom={windowInsetBottom + bottomOffset}>
            <Template key="header" let:item>
                <gridlayout rows="auto,auto">
                    <gridlayout columns="*,auto,auto" margin="10 16 0 16">
                        <stacklayout
                            backgroundColor="#ea4bae"
                            borderRadius={24}
                            orientation="horizontal"
                            padding={10}
                            rippleColor="white"
                            verticalAlignment="center"
                            on:tap={(event) => onTap({ id: 'sponsor' }, event)}>
                            <label color="white" fontFamily="lucide" fontSize={26} marginRight={10} text="lucide-heart" verticalAlignment="center" />
                            <label color="white" fontSize={12} text={item.title} textWrap={true} verticalAlignment="center" />
                        </stacklayout>
                        {#if __ANDROID__}
                            <image
                                borderRadius={6}
                                col={1}
                                height={40}
                                margin="0 10 0 10"
                                rippleColor="white"
                                src="~/assets/images/librepay.png"
                                verticalAlignment="center"
                                on:tap={(event) => onTap({ id: 'sponsor', type: 'librepay' }, event)} />
                            <image borderRadius={6} col={2} height={40} rippleColor="#f96754" src="~/assets/images/patreon.png" on:tap={(event) => onTap({ id: 'sponsor', type: 'patreon' }, event)} />
                        {/if}
                    </gridlayout>

                    <stacklayout horizontalAlignment="center" marginBottom={0} marginTop={20} row={1} verticalAlignment="center">
                        <image borderRadius="25" height={50} horizontalAlignment="center" src="res://icon" width={50} />
                        <label fontSize={13} marginTop={4} text={version} on:longPress={(event) => onLongPress('version', item, event)} />
                    </stacklayout>
                </gridlayout>
            </Template>
            <Template key="sectionheader" let:item>
                <label class="sectionHeader" {...item.additionalProps || {}} text={item.title} />
            </Template>
            <Template key="switch" let:index let:item>
                <SettingsRow {...getRowProps(index, items)} caption={getDescription(item)} icon={item.icon} title={item.title} on:tap={(event) => onTap(item, event)}>
                    <switch id="checkbox" checked={item.value} verticalAlignment="center" on:checkedChange={(e) => onCheckBox(item, e)} />
                </SettingsRow>
            </Template>
            <Template key="checkbox" let:index let:item>
                <ListItemAutoSize {...getRowProps(index, items)} fontSize={20} item={{ ...item, subtitle: getDescription(item) }} on:tap={(event) => onTap(item, event)}>
                    <checkbox id="checkbox" checked={item.value} col={1} marginLeft={10} on:checkedChange={(e) => onCheckBox(item, e)} />
                </ListItemAutoSize>
            </Template>
            <Template key="rightIcon" let:index let:item>
                <ListItemAutoSize {...getRowProps(index, items)} fontSize={20} item={{ ...item, subtitle: getDescription(item) }} on:tap={(event) => onTap(item, event)}>
                    <IconButton col={1} text={item.rightBtnIcon} on:tap={(event) => onRightIconTap(item, event)} />
                </ListItemAutoSize>
            </Template>
            <Template key="button" let:index let:item>
                <ListItemAutoSize
                    {...getRowProps(index, items)}
                    columns="50,*,auto"
                    fontSize={20}
                    item={{ ...item, subtitle: getDescription(item) }}
                    mainCol={1}
                    on:tap={(event) => onTap(item, event)}>
                    <image height={45} marginRight={4} marginTop={15} src={item.image()} verticalAlignment="top" width={45} />
                    <mdbutton col={2} marginTop={20} text={item.buttonText} verticalAlignment="top" on:tap={(event) => onButtonTap(item, event)} />
                </ListItemAutoSize>
            </Template>
            <Template key="leftIcon" let:index let:item>
                <SettingsRow
                    {...getRowProps(index, items)}
                    caption={isValue(item) ? null : getDescription(item)}
                    chevron={true}
                    icon={item.icon}
                    title={item.title}
                    value={isValue(item) ? getDescription(item) : null}
                    on:tap={(event) => onTap(item, event)} />
            </Template>
            <Template key="imageLeft" let:index let:item>
                <ListItemAutoSize
                    {...getRowProps(index, items)}
                    columns="50,*,auto"
                    item={{ ...item, subtitle: getDescription(item) }}
                    mainCol={1}
                    on:tap={(event) => onTap(item, event)}
                    on:longPress={(event) => onLongPress(item.id, item, event)}>
                    <image height={45} marginRight={10} marginTop={15} src={item.image()} verticalAlignment="top" visibility={!!item.image ? 'visible' : 'hidden'} />
                </ListItemAutoSize>
            </Template>
            <Template key="image" let:index let:item>
                <ListItemAutoSize {...getRowProps(index, items)} fontSize={20} item={{ ...item, subtitle: getDescription(item) }} on:tap={(event) => onTap(item, event)}>
                    <image col={1} height={45} src={item.image()} />
                </ListItemAutoSize>
            </Template>
            <Template let:index let:item>
                <ListItemAutoSize {...getRowProps(index, items)} fontSize={20} item={{ ...item, subtitle: getDescription(item) }} on:tap={(event) => onTap(item, event)}></ListItemAutoSize>
            </Template>
        </collectionview>
        <!-- header: back (and the actions) on a row, then the title as in the design -->
        <ScreenHeader marginTop={$windowInset.top} onBack={() => goBack()} title={title || $slc('settings.title')}>
            {#each actionBarButtons as button}
                <RoundButton accessibilityLabel={button.id} icon={button.icon} margin="0 0 0 8" on:tap={(event) => onTap({ id: button.id }, event)} />
            {/each}
        </ScreenHeader>
    </gridlayout>
</page>
