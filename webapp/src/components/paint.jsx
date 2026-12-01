import React, {Component} from 'react';
import PropTypes from 'prop-types';

import {
    FREEHAND_TOOLS,
    HIGHLIGHT_ALPHA,
    TOOLS,
    displayStrokeWidth,
    drawHighlight,
    drawShape,
    modifiersFromEvent,
    textSize,
} from './tools';

import styles from './paint.css';

const PAPER_COLOR = '#ffffff';
const TEXT_FONT = '"Open Sans", sans-serif';
const TEXT_WEIGHT = 600;
const TEXT_LINE_HEIGHT = 1.25;
const MIN_SHAPE_SIZE = 2;
const MIN_CURSOR = 8;
const MAX_CURSOR = 64;

let measureContext = null;
function measureText(text, font) {
    if (!measureContext) {
        measureContext = document.createElement('canvas').getContext('2d');
    }
    measureContext.font = font;
    return measureContext.measureText(text).width;
}

// Drawing surface made of two stacked canvases: the drawing itself and a
// transparent overlay used to preview shapes and highlighter strokes while
// they are being dragged. Pointer events are used so mouse, touch and stylus
// input all behave the same way.
//
// width/height are the canvas resolution (what gets exported), while
// displayWidth/displayHeight are its on-screen size. They differ when a large
// image is pasted: it keeps its full resolution and is scaled down to fit.
export default class Paint extends Component {
    static propTypes = {
        width: PropTypes.number.isRequired,
        height: PropTypes.number.isRequired,
        displayWidth: PropTypes.number.isRequired,
        displayHeight: PropTypes.number.isRequired,
        tool: PropTypes.oneOf(Object.values(TOOLS)).isRequired,
        color: PropTypes.string.isRequired,
        lineWidth: PropTypes.number.isRequired,
        fill: PropTypes.bool.isRequired,

        // Called after every change to the drawing.
        onDraw: PropTypes.func.isRequired,
    };

    canvas = React.createRef();
    overlay = React.createRef();
    textInput = React.createRef();

    // The stroke or shape being dragged: {tool, start, last, points, modifiers}.
    gesture = null;
    committedText = null;
    state = {text: null};

    // Canvas pixels per on-screen pixel.
    get scale() {
        return this.props.width / this.props.displayWidth;
    }

    getPoint(e) {
        const bb = this.overlay.current.getBoundingClientRect();
        return {
            x: (e.clientX - bb.left) * (this.props.width / bb.width),
            y: (e.clientY - bb.top) * (this.props.height / bb.height),
        };
    }

    strokeWidth(tool) {
        return displayStrokeWidth(tool, this.props.lineWidth) * this.scale;
    }

    shapeOptions(gesture) {
        return {
            modifiers: gesture.modifiers,
            color: this.props.color,
            width: this.strokeWidth(gesture.tool),
            fill: this.props.fill,
            unit: this.scale,
        };
    }

    freehandSegment(from, to) {
        const tool = this.gesture.tool;
        const context = this.canvas.current.getContext('2d');
        context.save();
        if (tool === TOOLS.ERASER) {
            context.globalCompositeOperation = 'destination-out';
        }
        context.strokeStyle = this.props.color;
        context.lineWidth = this.strokeWidth(tool);
        context.lineCap = 'round';
        context.lineJoin = 'round';
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.lineTo(to.x, to.y);
        context.stroke();
        context.restore();
    }

    clearOverlay() {
        this.overlay.current.getContext('2d').clearRect(0, 0, this.props.width, this.props.height);
    }

    renderPreview() {
        const gesture = this.gesture;
        const context = this.overlay.current.getContext('2d');
        context.clearRect(0, 0, this.props.width, this.props.height);
        if (gesture.tool === TOOLS.HIGHLIGHTER) {
            context.save();
            context.globalAlpha = HIGHLIGHT_ALPHA;
            drawHighlight(context, gesture.points, this.props.color, this.strokeWidth(gesture.tool));
            context.restore();
        } else {
            drawShape(context, gesture.tool, gesture.start, gesture.last, this.shapeOptions(gesture));
        }
    }

    handlePointerDown = (e) => {
        if (e.button !== 0) {
            return;
        }
        e.preventDefault();
        const point = this.getPoint(e);
        this.commitText();

        const {tool} = this.props;
        if (tool === TOOLS.TEXT) {
            this.startText(point);
            return;
        }

        e.currentTarget.setPointerCapture?.(e.pointerId);
        this.gesture = {tool, start: point, last: point, points: [point], modifiers: modifiersFromEvent(e)};
        if (FREEHAND_TOOLS.has(tool)) {
            // A single tap leaves a dot.
            this.freehandSegment(point, point);
        } else {
            this.renderPreview();
        }
    };

    handlePointerMove = (e) => {
        const gesture = this.gesture;
        if (!gesture) {
            return;
        }
        e.preventDefault();
        gesture.modifiers = modifiersFromEvent(e);

        // Coalesced events give smoother freehand strokes on fast movements.
        const coalesced = e.nativeEvent.getCoalescedEvents?.() || [];
        const points = coalesced.length ? coalesced.map((event) => this.getPoint(event)) : [this.getPoint(e)];
        for (const point of points) {
            if (FREEHAND_TOOLS.has(gesture.tool)) {
                this.freehandSegment(gesture.last, point);
            } else if (gesture.tool === TOOLS.HIGHLIGHTER) {
                gesture.points.push(point);
            }
            gesture.last = point;
        }
        if (!FREEHAND_TOOLS.has(gesture.tool)) {
            this.renderPreview();
        }
    };

    handlePointerUp = () => {
        const gesture = this.gesture;
        if (!gesture) {
            return;
        }
        this.gesture = null;
        this.clearOverlay();

        if (FREEHAND_TOOLS.has(gesture.tool)) {
            this.props.onDraw();
            return;
        }

        const context = this.canvas.current.getContext('2d');
        if (gesture.tool === TOOLS.HIGHLIGHTER) {
            // Multiply keeps dark text under the highlight readable.
            context.save();
            context.globalCompositeOperation = 'multiply';
            context.globalAlpha = HIGHLIGHT_ALPHA;
            drawHighlight(context, gesture.points, this.props.color, this.strokeWidth(gesture.tool));
            context.restore();
            this.props.onDraw();
            return;
        }

        // Ignore clicks that didn't drag out a shape.
        if (Math.hypot(gesture.last.x - gesture.start.x, gesture.last.y - gesture.start.y) < MIN_SHAPE_SIZE * this.scale) {
            return;
        }
        drawShape(context, gesture.tool, gesture.start, gesture.last, this.shapeOptions(gesture));
        this.props.onDraw();
    };

    // Cancels a shape or highlighter stroke in progress. Returns whether there
    // was one to cancel (freehand strokes are already on the canvas).
    cancelGesture() {
        if (!this.gesture || FREEHAND_TOOLS.has(this.gesture.tool)) {
            return false;
        }
        this.gesture = null;
        this.clearOverlay();
        return true;
    }

    // Updates the preview when Shift/Alt/Ctrl change mid-drag without moving.
    setModifiers(modifiers) {
        if (this.gesture && !FREEHAND_TOOLS.has(this.gesture.tool)) {
            this.gesture.modifiers = modifiers;
            this.renderPreview();
        }
    }

    startText(point) {
        this.setState({text: {x: point.x, y: point.y, value: ''}}, () => this.textInput.current?.focus());
    }

    handleTextChange = (e) => {
        this.setState({text: {...this.state.text, value: e.target.value}});
    };

    handleTextKeyDown = (e) => {
        if (e.key === 'Escape') {
            // Discard the text without closing the modal.
            e.preventDefault();
            e.stopPropagation();
            this.committedText = this.state.text;
            this.setState({text: null});
        } else if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            this.commitText();
        }
    };

    commitText = () => {
        const text = this.state.text;
        if (!text || this.committedText === text) {
            return;
        }
        this.committedText = text;
        this.setState({text: null});
        if (!text.value.trim()) {
            return;
        }
        const size = textSize(this.props.lineWidth) * this.scale;
        const lineHeight = size * TEXT_LINE_HEIGHT;
        const context = this.canvas.current.getContext('2d');
        context.save();
        context.font = `${TEXT_WEIGHT} ${size}px ${TEXT_FONT}`;
        context.fillStyle = this.props.color;
        context.textBaseline = 'middle';
        text.value.split('\n').forEach((line, i) => {
            context.fillText(line, text.x, text.y + (lineHeight * (i + 0.5)));
        });
        context.restore();
        this.props.onDraw();
    };

    getSnapshot() {
        const {width, height} = this.props;
        return this.canvas.current.getContext('2d').getImageData(0, 0, width, height);
    }

    restore(snapshot) {
        const context = this.canvas.current.getContext('2d');
        context.clearRect(0, 0, this.props.width, this.props.height);
        if (snapshot) {
            context.putImageData(snapshot, 0, 0);
        }
    }

    // Draws an image scaled down (never up) to fit the canvas, centered.
    drawImage(image) {
        const {width, height} = this.props;
        const scale = Math.min(1, width / image.width, height / image.height);
        const drawWidth = image.width * scale;
        const drawHeight = image.height * scale;
        const context = this.canvas.current.getContext('2d');
        context.drawImage(image, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
        this.props.onDraw();
    }

    // Exports the drawing as a PNG on a white background, matching what the user sees.
    toBlob() {
        const {width, height} = this.props;
        const output = document.createElement('canvas');
        output.width = width;
        output.height = height;
        const context = output.getContext('2d');
        context.fillStyle = PAPER_COLOR;
        context.fillRect(0, 0, width, height);
        context.drawImage(this.canvas.current, 0, 0);
        return new Promise((resolve) => output.toBlob(resolve, 'image/png'));
    }

    cursor() {
        const {tool, lineWidth} = this.props;
        if (tool === TOOLS.TEXT) {
            return 'text';
        }
        if (tool !== TOOLS.ERASER) {
            return 'crosshair';
        }

        // Circle showing the eraser size.
        const size = Math.round(Math.min(MAX_CURSOR, Math.max(MIN_CURSOR, displayStrokeWidth(tool, lineWidth))));
        const center = (size / 2) + 1;
        const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${size + 2}' height='${size + 2}'>` +
            `<circle cx='${center}' cy='${center}' r='${size / 2}' fill='white' fill-opacity='0.5' stroke='black' stroke-width='1'/></svg>`;
        return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${center} ${center}, crosshair`;
    }

    renderTextInput() {
        const {text} = this.state;
        if (!text) {
            return null;
        }
        const fontSize = textSize(this.props.lineWidth);
        const font = `${TEXT_WEIGHT} ${fontSize}px ${TEXT_FONT}`;
        const lines = text.value.split('\n');
        const textWidth = Math.max(...lines.map((line) => measureText(line, font)));

        return (
            <textarea
                ref={this.textInput}
                className={styles.textInput}
                value={text.value}
                onChange={this.handleTextChange}
                onKeyDown={this.handleTextKeyDown}
                onBlur={this.commitText}
                spellCheck={false}
                aria-label='Text'
                style={{
                    left: text.x / this.scale,
                    top: text.y / this.scale,
                    width: Math.max(textWidth + fontSize, fontSize * 2),
                    height: lines.length * fontSize * TEXT_LINE_HEIGHT,
                    font,
                    lineHeight: TEXT_LINE_HEIGHT,
                    color: this.props.color,
                }}
            />
        );
    }

    render() {
        const {width, height, displayWidth, displayHeight, tool} = this.props;

        return (
            <div
                className={styles.surface}
                style={{width: displayWidth, height: displayHeight}}
            >
                <canvas
                    ref={this.canvas}
                    className={styles.canvas}
                    width={width}
                    height={height}
                    style={{width: displayWidth, height: displayHeight}}
                />
                <canvas
                    ref={this.overlay}
                    className={tool === TOOLS.HIGHLIGHTER ? `${styles.overlay} ${styles.multiply}` : styles.overlay}
                    width={width}
                    height={height}
                    style={{cursor: this.cursor()}}
                    aria-label='Drawing canvas'
                    onPointerDown={this.handlePointerDown}
                    onPointerMove={this.handlePointerMove}
                    onPointerUp={this.handlePointerUp}
                    onPointerCancel={this.handlePointerUp}
                />
                {this.renderTextInput()}
            </div>
        );
    }
}
