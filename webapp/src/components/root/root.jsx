import React from 'react';
import PropTypes from 'prop-types';
import Modal from 'react-modal';

import ColorPicker, {PALETTE} from '../color_picker';
import Icon from '../icons';
import Paint from '../paint';
import {FILLABLE_TOOLS, TOOLS, displayStrokeWidth, modifiersFromEvent, textSize} from '../tools';

import styles from './root.css';

const MAX_CANVAS_WIDTH = 850;
const MAX_CANVAS_HEIGHT = 600;
const MIN_CANVAS_SIZE = 120;
const CANVAS_BORDER = 2;
const HISTORY_LIMIT = 20;

// Snapshots of large pasted images are big (4 bytes per pixel), so history is
// also capped by memory. The newest two entries are always kept.
const HISTORY_MAX_BYTES = 150 * 1024 * 1024;
const BYTES_PER_PIXEL = 4;

// Pasted/imported images keep their resolution up to this size on the long side.
const MAX_IMAGE_DIMENSION = 2560;
const MIN_BRUSH = 1;
const MAX_BRUSH = 50;
const DEFAULT_BRUSH = 4;
const PREVIEW_MAX = 24;

const isMac = typeof navigator !== 'undefined' && (/Mac|iPhone|iPad/).test(navigator.platform || navigator.userAgent);
const MOD_KEY = isMac ? '⌘' : 'Ctrl+';
const ALT_KEY = isMac ? 'Option' : 'Alt';

const SHAPE_HINT = `hold Shift for a %s, ${ALT_KEY} or Ctrl to draw from the center`;
const LINE_HINT = 'hold Shift to snap to 45°';

const TOOL_BUTTONS = [
    {tool: TOOLS.PEN, label: 'Pen', key: 'P'},
    {tool: TOOLS.HIGHLIGHTER, label: 'Highlighter', key: 'H'},
    {tool: TOOLS.LINE, label: 'Line', key: 'L', hint: LINE_HINT},
    {tool: TOOLS.ARROW, label: 'Arrow', key: 'A', hint: LINE_HINT},
    {tool: TOOLS.RECTANGLE, label: 'Rectangle', key: 'R', hint: SHAPE_HINT.replace('%s', 'square')},
    {tool: TOOLS.ELLIPSE, label: 'Ellipse', key: 'O', hint: SHAPE_HINT.replace('%s', 'circle')},
    {tool: TOOLS.TEXT, label: 'Text', key: 'T', hint: 'click to type, Enter to place'},
    {tool: TOOLS.ERASER, label: 'Eraser', key: 'E'},
];

const TOOL_SHORTCUTS = {b: TOOLS.PEN};
for (const button of TOOL_BUTTONS) {
    TOOL_SHORTCUTS[button.key.toLowerCase()] = button.tool;
}

Modal.setAppElement('#root');

// crypto.randomUUID is only available in secure contexts (HTTPS or localhost).
function generateId() {
    if (window.crypto?.randomUUID) {
        return window.crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.floor(Math.random() * 16);
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
}

// Keyboard shortcuts are ignored while typing (e.g. in the text tool).
function isTypingTarget(target) {
    if (!target || !target.tagName) {
        return false;
    }
    if (target.tagName === 'TEXTAREA' || target.isContentEditable) {
        return true;
    }
    return target.tagName === 'INPUT' && !['range', 'color', 'button', 'checkbox', 'radio', 'file'].includes(target.type);
}

function ToolButton({label, onClick, disabled, active, children}) {
    let className = `btn btn-icon btn-sm ${styles.toolButton}`;
    if (active) {
        className += ` ${styles.active}`;
    }
    return (
        <button
            type='button'
            className={className}
            aria-label={label}
            aria-pressed={typeof active === 'boolean' ? active : null}
            title={label}
            disabled={disabled}
            onClick={onClick}
        >
            {children}
        </button>
    );
}

ToolButton.propTypes = {
    label: PropTypes.string.isRequired,
    onClick: PropTypes.func.isRequired,
    disabled: PropTypes.bool,
    active: PropTypes.bool,
    children: PropTypes.node.isRequired,
};

// Tool and style settings are kept between drawings; the drawing itself is not.
const initialStyle = () => ({
    tool: TOOLS.PEN,
    color: PALETTE[0].value,
    lineWidth: DEFAULT_BRUSH,
    fill: false,
});

const initialDrawing = () => ({

    // {width, height, displayWidth, displayHeight}; see Paint.
    canvasSize: null,

    // Newest first. Each entry is {snapshot, blank, size}.
    history: [{snapshot: null, blank: true, size: null}],
    historyCursor: 0,
    sending: false,
    error: null,
});

export default class Root extends React.Component {
    static propTypes = {
        visible: PropTypes.bool.isRequired,
        channelId: PropTypes.string.isRequired,
        rootId: PropTypes.string,
        userId: PropTypes.string.isRequired,
        close: PropTypes.func.isRequired,
        uploadFile: PropTypes.func.isRequired,
        createPost: PropTypes.func.isRequired,
    };

    paintRef = React.createRef();
    canvasAreaRef = React.createRef();
    inputFileRef = React.createRef();
    state = {...initialStyle(), ...initialDrawing()};

    // Listeners are registered on window in the capture phase, so they run
    // before Mattermost's own handlers: Esc can cancel a shape instead of
    // closing the modal, and a pasted image goes to the canvas instead of the
    // message draft.
    componentDidUpdate(prevProps) {
        if (this.props.visible && !prevProps.visible) {
            window.addEventListener('keydown', this.handleKeyDown, true);
            window.addEventListener('keyup', this.handleKeyUp, true);
            window.addEventListener('paste', this.handlePaste, true);
        } else if (!this.props.visible && prevProps.visible) {
            this.removeListeners();
        }
    }

    componentWillUnmount() {
        this.removeListeners();
    }

    removeListeners() {
        window.removeEventListener('keydown', this.handleKeyDown, true);
        window.removeEventListener('keyup', this.handleKeyUp, true);
        window.removeEventListener('paste', this.handlePaste, true);
    }

    // Measure the space the modal actually has once it is laid out.
    handleAfterOpen = () => {
        const area = this.canvasAreaRef.current;
        if (!area) {
            return;
        }
        this.availableWidth = Math.max(MIN_CANVAS_SIZE, area.clientWidth - CANVAS_BORDER);
        this.availableHeight = Math.max(MIN_CANVAS_SIZE, area.clientHeight - CANVAS_BORDER);
        const size = this.defaultCanvasSize();
        this.setState({
            canvasSize: size,
            history: [{snapshot: null, blank: true, size}],
        });
    };

    defaultCanvasSize() {
        const width = Math.floor(Math.min(MAX_CANVAS_WIDTH, this.availableWidth));
        const height = Math.floor(Math.min(MAX_CANVAS_HEIGHT, this.availableHeight));
        return {width, height, displayWidth: width, displayHeight: height};
    }

    // Full image resolution (capped), displayed scaled down to fit the modal.
    imageCanvasSize(image) {
        const resolutionScale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * resolutionScale));
        const height = Math.max(1, Math.round(image.height * resolutionScale));
        const displayScale = Math.min(1, this.availableWidth / width, this.availableHeight / height);
        return {
            width,
            height,
            displayWidth: Math.max(1, Math.round(width * displayScale)),
            displayHeight: Math.max(1, Math.round(height * displayScale)),
        };
    }

    setTool = (tool) => {
        this.setState({tool});
    };

    toggleFill = () => {
        this.setState((state) => ({fill: !state.fill}));
    };

    setColor = (color) => {
        this.setState({color});
    };

    setLineWidth = (e) => {
        this.setState({lineWidth: Number(e.target.value)});
    };

    changeLineWidth(delta) {
        this.setState((state) => ({lineWidth: Math.min(MAX_BRUSH, Math.max(MIN_BRUSH, state.lineWidth + delta))}));
    }

    pushHistory(blank) {
        const snapshot = blank ? null : this.paintRef.current.getSnapshot();
        this.setState((state) => {
            const entries = [{snapshot, blank, size: state.canvasSize}, ...state.history.slice(state.historyCursor)];
            const history = [];
            let bytes = 0;
            for (const entry of entries) {
                if (entry.snapshot) {
                    bytes += entry.snapshot.width * entry.snapshot.height * BYTES_PER_PIXEL;
                }
                if (history.length >= 2 && (history.length >= HISTORY_LIMIT || bytes > HISTORY_MAX_BYTES)) {
                    break;
                }
                history.push(entry);
            }
            return {history, historyCursor: 0, error: null};
        });
    }

    handleDraw = () => {
        this.pushHistory(false);
    };

    // Start over on a fresh canvas of the default size.
    clear = () => {
        this.setState({canvasSize: this.defaultCanvasSize()}, () => {
            this.paintRef.current.restore(null);
            this.pushHistory(true);
        });
    };

    canUndo = () => this.state.history.length > this.state.historyCursor + 1;

    canRedo = () => this.state.historyCursor > 0;

    // Entries can have different canvas sizes, so resize first and restore after rendering.
    moveInHistory(cursor) {
        const entry = this.state.history[cursor];
        this.setState({historyCursor: cursor, canvasSize: entry.size}, () => {
            this.paintRef.current.restore(entry.snapshot);
        });
    }

    undo = () => {
        if (this.canUndo()) {
            this.moveInHistory(this.state.historyCursor + 1);
        }
    };

    redo = () => {
        if (this.canRedo()) {
            this.moveInHistory(this.state.historyCursor - 1);
        }
    };

    handleKeyDown = (e) => {
        const paint = this.paintRef.current;

        // Esc cancels a shape being dragged rather than closing the modal.
        if (e.key === 'Escape' && paint?.cancelGesture()) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        if (['Shift', 'Alt', 'Control'].includes(e.key)) {
            paint?.setModifiers(modifiersFromEvent(e));
            return;
        }
        if (isTypingTarget(e.target)) {
            return;
        }

        if (this.handleShortcut(e)) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }

        // Mattermost moves focus to the message box behind the modal when a
        // character is typed. Keep plain keystrokes inside the modal instead.
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
            e.stopPropagation();
        }
    };

    // Runs the shortcut for a key press, returning whether there was one.
    handleShortcut(e) {
        if (this.state.sending) {
            return false;
        }
        const key = e.key.toLowerCase();
        if (e.ctrlKey || e.metaKey) {
            if (e.altKey) {
                return false;
            }
            if (key === 'z' && !e.shiftKey) {
                this.undo();
                return true;
            }
            if ((key === 'z' && e.shiftKey) || key === 'y') {
                this.redo();
                return true;
            }
            return false;
        }
        if (e.altKey) {
            return false;
        }
        if (TOOL_SHORTCUTS[key]) {
            this.setTool(TOOL_SHORTCUTS[key]);
            return true;
        }
        if (key === 'f') {
            this.toggleFill();
            return true;
        }
        if (key === '[' || key === ']') {
            this.changeLineWidth(key === '[' ? -1 : 1);
            return true;
        }
        return false;
    }

    handleKeyUp = (e) => {
        if (['Shift', 'Alt', 'Control'].includes(e.key)) {
            this.paintRef.current?.setModifiers(modifiersFromEvent(e));
        }
    };

    handleImage = (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (file) {
            this.loadImageFile(file);
        }
    };

    handlePaste = (e) => {
        if (this.state.sending || !this.paintRef.current || !e.clipboardData) {
            return;
        }
        const item = Array.from(e.clipboardData.items).find((i) => i.kind === 'file' && i.type.startsWith('image/'));
        if (!item) {
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        this.loadImageFile(item.getAsFile());
    };

    loadImageFile(file) {
        const url = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
            URL.revokeObjectURL(url);
            this.insertImage(image);
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            this.setState({error: 'That image could not be loaded.'});
        };
        image.src = url;
    }

    // On an empty canvas the image becomes the background at its own size, ready
    // to annotate. Otherwise it is placed, fitted, on top of the current drawing.
    insertImage(image) {
        if (!this.isBlank()) {
            this.paintRef.current.drawImage(image);
            return;
        }
        this.setState({canvasSize: this.imageCanvasSize(image)}, () => {
            this.paintRef.current.drawImage(image);
        });
    }

    isBlank = () => this.state.history[this.state.historyCursor].blank;

    send = async () => {
        const {channelId, rootId, userId} = this.props;
        this.setState({sending: true, error: null});
        try {
            const blob = await this.paintRef.current.toBlob();
            const data = await this.props.uploadFile(blob, 'drawing.png', channelId, generateId());
            await this.props.createPost({
                channel_id: channelId,
                root_id: rootId,
                message: '',
                user_id: userId,
            }, data.file_infos);
            this.close();
        } catch {
            this.setState({sending: false, error: 'The drawing could not be sent. Please try again.'});
        }
    };

    close = () => {
        this.setState(initialDrawing());
        this.props.close();
    };

    renderSizePreview() {
        const {tool, color, lineWidth} = this.state;
        if (tool === TOOLS.TEXT) {
            return (
                <span
                    className={styles.textPreview}
                    style={{color, fontSize: Math.min(textSize(lineWidth), PREVIEW_MAX)}}
                >
                    {'A'}
                </span>
            );
        }
        const size = Math.min(displayStrokeWidth(tool, lineWidth), PREVIEW_MAX);
        return (
            <span
                className={styles.preview}
                style={{
                    width: size,
                    height: size,
                    backgroundColor: tool === TOOLS.ERASER ? 'transparent' : color,
                    opacity: tool === TOOLS.HIGHLIGHTER ? 0.5 : 1,
                }}
            />
        );
    }

    renderToolbar() {
        const {tool, color, lineWidth, fill, sending} = this.state;
        const isText = tool === TOOLS.TEXT;
        const effectiveSize = isText ? textSize(lineWidth) : displayStrokeWidth(tool, lineWidth);

        return (
            <div
                className={styles.toolbar}
                role='toolbar'
                aria-label='Drawing tools'
            >
                <div className={styles.toolbarRow}>
                    <div
                        className={styles.group}
                        role='group'
                        aria-label='Tools'
                    >
                        {TOOL_BUTTONS.map((button) => (
                            <ToolButton
                                key={button.tool}
                                label={`${button.label} (${button.key})${button.hint ? ` — ${button.hint}` : ''}`}
                                onClick={() => this.setTool(button.tool)}
                                active={tool === button.tool}
                                disabled={sending}
                            >
                                <Icon
                                    name={button.tool}
                                    className={styles.svgIcon}
                                />
                            </ToolButton>
                        ))}
                    </div>
                    <span className={styles.divider}/>
                    <ToolButton
                        label='Fill shapes (F)'
                        onClick={this.toggleFill}
                        active={fill}
                        disabled={!FILLABLE_TOOLS.has(tool) || sending}
                    >
                        <Icon
                            name={fill ? 'fillOn' : 'fillOff'}
                            className={styles.svgIcon}
                        />
                    </ToolButton>
                    <span className={styles.spacer}/>
                    <div className={styles.group}>
                        <ToolButton
                            label={`Undo (${MOD_KEY}Z)`}
                            onClick={this.undo}
                            disabled={!this.canUndo() || sending}
                        >
                            <Icon
                                name='undo'
                                className={styles.svgIcon}
                            />
                        </ToolButton>
                        <ToolButton
                            label={`Redo (${MOD_KEY}Shift+Z)`}
                            onClick={this.redo}
                            disabled={!this.canRedo() || sending}
                        >
                            <Icon
                                name='redo'
                                className={styles.svgIcon}
                            />
                        </ToolButton>
                    </div>
                    <span className={styles.divider}/>
                    <div className={styles.group}>
                        <input
                            type='file'
                            accept='image/*'
                            hidden={true}
                            style={{display: 'none'}}
                            onChange={this.handleImage}
                            ref={this.inputFileRef}
                            tabIndex={-1}
                        />
                        <ToolButton
                            label={`Add image (or paste with ${MOD_KEY}V)`}
                            onClick={() => this.inputFileRef.current.click()}
                            disabled={sending}
                        >
                            <i className='icon icon-image-outline'/>
                        </ToolButton>
                        <ToolButton
                            label='Clear canvas'
                            onClick={this.clear}
                            disabled={this.isBlank() || sending}
                        >
                            <i className='icon icon-trash-can-outline'/>
                        </ToolButton>
                    </div>
                </div>
                <div className={styles.toolbarRow}>
                    <ColorPicker
                        selected={color}
                        onChange={this.setColor}
                    />
                    <span className={styles.divider}/>
                    <label
                        className={styles.brushSize}
                        title={isText ? 'Text size ([ and ])' : 'Size ([ and ])'}
                    >
                        <span className={styles.previewBox}>
                            {this.renderSizePreview()}
                        </span>
                        <input
                            type='range'
                            className={styles.range}
                            min={MIN_BRUSH}
                            max={MAX_BRUSH}
                            value={lineWidth}
                            onChange={this.setLineWidth}
                            aria-label={isText ? 'Text size' : 'Size'}
                        />
                        <span className={styles.sizeValue}>{`${effectiveSize}px`}</span>
                    </label>
                </div>
            </div>
        );
    }

    render() {
        const {visible} = this.props;
        const {canvasSize, tool, color, lineWidth, fill, sending, error} = this.state;

        return (
            <Modal
                isOpen={visible}
                onRequestClose={this.close}
                onAfterOpen={this.handleAfterOpen}
                shouldCloseOnOverlayClick={!sending}
                className={styles.modal}
                overlayClassName={styles.overlay}
                contentLabel='Draw'
            >
                <div className={styles.content}>
                    <header className={styles.header}>
                        <h1 className={styles.title}>{'Draw'}</h1>
                        <button
                            type='button'
                            className={`btn btn-icon btn-sm ${styles.closeButton}`}
                            aria-label='Close'
                            title='Close'
                            onClick={this.close}
                        >
                            <i className='icon icon-close'/>
                        </button>
                    </header>
                    {this.renderToolbar()}
                    <div
                        className={styles.canvasArea}
                        ref={this.canvasAreaRef}
                    >
                        {canvasSize && (
                            <Paint
                                ref={this.paintRef}
                                width={canvasSize.width}
                                height={canvasSize.height}
                                displayWidth={canvasSize.displayWidth}
                                displayHeight={canvasSize.displayHeight}
                                tool={tool}
                                color={color}
                                lineWidth={lineWidth}
                                fill={fill}
                                onDraw={this.handleDraw}
                            />
                        )}
                        {canvasSize && this.isBlank() && (
                            <div
                                className={styles.hint}
                                aria-hidden={true}
                            >
                                <i className='icon icon-image-outline'/>
                                {`Draw here, or paste an image (${MOD_KEY}V) to annotate it`}
                            </div>
                        )}
                    </div>
                    <footer className={styles.footer}>
                        {error && (
                            <span
                                className={styles.error}
                                role='alert'
                            >
                                <i className='icon icon-alert-circle-outline'/>
                                {error}
                            </span>
                        )}
                        <button
                            type='button'
                            className='btn btn-tertiary'
                            onClick={this.close}
                        >
                            {'Cancel'}
                        </button>
                        <button
                            type='button'
                            className='btn btn-primary'
                            disabled={this.isBlank() || sending}
                            onClick={this.send}
                        >
                            {sending ? 'Sending…' : 'Send'}
                        </button>
                    </footer>
                </div>
            </Modal>
        );
    }
}
