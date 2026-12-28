<script context="module" lang="ts">
    import { Canvas, CanvasView, Cap, Paint, Path, Style } from '@nativescript-community/ui-canvas';
    import { Utils } from '@nativescript/core';

    const STROKE_WIDTH = 8;
    const WAVE_LENGTH = 32;
    const WAVE_AMPLITUDE = 3.5;
    const HANDLE_WIDTH = 6;
    const HANDLE_HEIGHT = 32;
    // space left between the handle and the tracks, as in Material 3 Expressive sliders
    const HANDLE_GAP = 6;
</script>

<script lang="ts">
    import { createEventDispatcher } from 'svelte';
    import { NativeViewElementNode } from '@nativescript-community/svelte-native/dom';

    /** 0 - 100 */
    export let progress = 0;
    export let playing = false;
    export let activeColor: string;
    export let trackColor: string;
    /** a flat line instead of a wave, for e-ink */
    export let flat = false;

    const dispatch = createEventDispatcher<{ seek: number }>();
    const paint = new Paint();
    paint.setStrokeCap(Cap.ROUND);
    paint.setAntiAlias(true);

    let canvasView: NativeViewElementNode<CanvasView>;
    let dragProgress: number = null;

    $: redraw(progress, dragProgress, playing, flat);

    // the arguments only make svelte redraw when they change
    function redraw(value: number, drag: number | null, isPlaying: boolean, isFlat: boolean) {
        canvasView?.nativeView?.redraw();
    }

    function onDraw({ canvas }: { canvas: Canvas }) {
        const width = canvas.getWidth();
        const height = canvas.getHeight();
        const centerY = height / 2;
        const start = STROKE_WIDTH / 2;
        const end = width - STROKE_WIDTH / 2;
        const value = Math.max(0, Math.min(100, dragProgress ?? progress));
        const handleX = start + ((end - start) * value) / 100;

        paint.setStyle(Style.STROKE);
        paint.setStrokeWidth(STROKE_WIDTH);

        const trackStart = handleX + HANDLE_GAP + HANDLE_WIDTH / 2;
        if (trackStart < end) {
            paint.setColor(trackColor);
            canvas.drawLine(trackStart, centerY, end, centerY, paint);
        }

        const activeEnd = handleX - HANDLE_GAP - HANDLE_WIDTH / 2;
        if (activeEnd > start) {
            const amplitude = playing && !flat ? WAVE_AMPLITUDE : 0;
            const path = new Path();
            path.moveTo(start, centerY);
            for (let posX = start; posX <= activeEnd; posX += 2) {
                path.lineTo(posX, centerY + amplitude * Math.sin(((posX - start) / WAVE_LENGTH) * 2 * Math.PI));
            }
            paint.setColor(activeColor);
            canvas.drawPath(path, paint);
        }

        paint.setStyle(Style.FILL);
        paint.setColor(activeColor);
        canvas.drawRoundRect(handleX - HANDLE_WIDTH / 2, centerY - HANDLE_HEIGHT / 2, handleX + HANDLE_WIDTH / 2, centerY + HANDLE_HEIGHT / 2, HANDLE_WIDTH / 2, HANDLE_WIDTH / 2, paint);
    }

    function onTouch(args) {
        const view = canvasView?.nativeView;
        if (!view) {
            return;
        }
        if (__ANDROID__ && args.action !== 'up') {
            // keeps the seek gesture away from parent scrolling and back gestures
            args.view?.parent?.nativeViewProtected?.requestDisallowInterceptTouchEvent(true);
        }
        const width = Utils.layout.toDeviceIndependentPixels(view.getMeasuredWidth());
        const value = Math.max(0, Math.min(100, (args.getX() / width) * 100));
        switch (args.action) {
            case 'down':
            case 'move':
                dragProgress = value;
                break;
            case 'up':
                dragProgress = null;
                dispatch('seek', value);
                break;
            case 'cancel':
                dragProgress = null;
                break;
        }
    }
</script>

<canvasview bind:this={canvasView} height={44} {...$$restProps} on:draw={onDraw} on:touch={onTouch} />
