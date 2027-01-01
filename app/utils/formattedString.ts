import { Color, FormattedString, Span } from '@nativescript/core';

export interface SpanOptions {
    backgroundColor?: string | Color;
    color?: string | Color;
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: string;
    text?: string;
    verticalTextAlignment?: 'top' | 'middle' | 'bottom';
}

/** the spans of a rich text: one label draws an icon, a title and a caption instead of one label each */
export function createFormattedString(spans: SpanOptions[]) {
    const formattedString = new FormattedString();
    // iOS reads the `verticalAlignment` of a span, Android its `verticalTextAlignment`
    spans.forEach((options) => formattedString.spans.push(Object.assign(new Span(), options.verticalTextAlignment ? { verticalAlignment: options.verticalTextAlignment } : {}, options)));
    return formattedString;
}

export interface TitleCaption {
    title: string;
    caption?: string;
    titleSize: number;
    captionSize: number;
    titleColor: string;
    captionColor: string;
    titleWeight?: string;
}

/** a title and the caption under it as the spans of one label */
export function createTitleCaption({ caption, captionColor, captionSize, title, titleColor, titleSize, titleWeight = '700' }: TitleCaption) {
    return createFormattedString([
        { color: titleColor, fontSize: titleSize, fontWeight: titleWeight, text: title },
        ...(caption ? [{ color: captionColor, fontSize: captionSize, text: '\n' + caption }] : [])
    ]);
}
