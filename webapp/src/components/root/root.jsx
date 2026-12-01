import React from 'react';
import PropTypes from 'prop-types';
import Modal from 'react-modal';

import ColorPicker, {PALETTE} from '../color_picker';
import Paint from '../paint';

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

// Material Design undo/redo glyphs; Compass icons doesn't ship these.
const UNDO_PATH = 'M12.5,8C9.85,8 7.45,9 5.6,10.6L2,7V16H11L7.38,12.38C8.77,11.22 10.54,10.5 12.5,10.5C16.04,10.5 19.05,12.81 20.1,16L22.47,15.22C21.08,11.03 17.15,8 12.5,8Z';
const REDO_PATH = 'M18.4,10.6C16.55,9 14.15,8 11.5,8C6.85,8 2.92,11.03 1.54,15.22L3.9,16C4.95,12.81 7.95,10.5 11.5,10.5C13.45,10.5 15.23,11.22 16.62,12.38L13,16H22V7L18.4,10.6Z';

const isMac = typeof navigator !== 'undefined' && (/Mac|iPhone|iPad/).test(navigator.platform || navigator.userAgent);
const MOD_KEY = isMac ? '⌘' : 'Ctrl+';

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

function SvgIcon({path}) {
    return (
        <svg
            className={styles.svgIcon}
            viewBox='0 0 24 24'
            aria-hidden={true}
        >
            <path d={path}/>
        </svg>
    );
}

SvgIcon.propTypes = {
    path: PropTypes.string.isRequired,
};

function ToolButton({label, onClick, disabled, children}) {
    return (
        <button
            type='button'
            className={`btn btn-icon btn-sm ${styles.toolButton}`}
            aria-label={label}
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
    children: PropTypes.node.isRequired,
};

const initialState = () => ({
    color: PALETTE[0].value,
    lineWidth: DEFAULT_BRUSH,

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
    state = initialState();

    // Shortcuts are handled at the document level so they work wherever focus is
    // inside the modal (or when it has fallen back to the body).
    componentDidUpdate(prevProps) {
        if (this.props.visible && !prevProps.visible) {
            document.addEventListener('keydown', this.handleKeyDown);

            // Capture phase on window runs before Mattermost's own paste handling,
            // so a pasted image goes to the canvas instead of the message draft.
            window.addEventListener('paste', this.handlePaste, true);
        } else if (!this.props.visible && prevProps.visible) {
            this.removeListeners();
        }
    }

    componentWillUnmount() {
        this.removeListeners();
    }

    removeListeners() {
        document.removeEventListener('keydown', this.handleKeyDown);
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

    setColor = (color) => {
        this.setState({color});
    };

    setLineWidth = (e) => {
        this.setState({lineWidth: Number(e.target.value)});
    };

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
        if (!(e.ctrlKey || e.metaKey) || e.altKey || this.state.sending) {
            return;
        }
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
            e.preventDefault();
            this.undo();
        } else if ((key === 'z' && e.shiftKey) || key === 'y') {
            e.preventDefault();
            this.redo();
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
        this.setState(initialState());
        this.props.close();
    };

    renderToolbar() {
        const {color, lineWidth, sending} = this.state;
        const previewSize = Math.min(lineWidth, PREVIEW_MAX);

        return (
            <div
                className={styles.toolbar}
                role='toolbar'
                aria-label='Drawing tools'
            >
                <div className={styles.group}>
                    <ToolButton
                        label={`Undo (${MOD_KEY}Z)`}
                        onClick={this.undo}
                        disabled={!this.canUndo() || sending}
                    >
                        <SvgIcon path={UNDO_PATH}/>
                    </ToolButton>
                    <ToolButton
                        label={`Redo (${MOD_KEY}Shift+Z)`}
                        onClick={this.redo}
                        disabled={!this.canRedo() || sending}
                    >
                        <SvgIcon path={REDO_PATH}/>
                    </ToolButton>
                </div>
                <span className={styles.divider}/>
                <ColorPicker
                    selected={color}
                    onChange={this.setColor}
                />
                <span className={styles.divider}/>
                <label
                    className={styles.brushSize}
                    title='Brush size'
                >
                    <span className={styles.previewBox}>
                        <span
                            className={styles.preview}
                            style={{width: previewSize, height: previewSize, backgroundColor: color}}
                        />
                    </span>
                    <input
                        type='range'
                        className={styles.range}
                        min={MIN_BRUSH}
                        max={MAX_BRUSH}
                        value={lineWidth}
                        onChange={this.setLineWidth}
                        aria-label='Brush size'
                    />
                    <span className={styles.sizeValue}>{`${lineWidth}px`}</span>
                </label>
                <span className={styles.spacer}/>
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
        );
    }

    render() {
        const {visible} = this.props;
        const {canvasSize, color, lineWidth, sending, error} = this.state;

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
                                color={color}
                                lineWidth={lineWidth}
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
