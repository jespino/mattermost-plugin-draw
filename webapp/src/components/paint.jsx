import React, {Component} from 'react';
import PropTypes from 'prop-types';

import styles from './paint.css';

const PAPER_COLOR = '#ffffff';

// Drawing surface. Strokes are drawn with pointer events so mouse, touch and
// stylus input all behave the same way.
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
        color: PropTypes.string.isRequired,
        lineWidth: PropTypes.number.isRequired,

        // Called after every completed stroke or image import.
        onDraw: PropTypes.func.isRequired,
    };

    canvas = React.createRef();
    drawing = false;
    lastPoint = null;

    getContext() {
        const context = this.canvas.current.getContext('2d');

        // Keep the brush the same visual size however much the canvas is scaled.
        context.lineWidth = this.props.lineWidth * (this.props.width / this.props.displayWidth);
        context.strokeStyle = this.props.color;
        context.lineJoin = 'round';
        context.lineCap = 'round';
        return context;
    }

    getPoint(e) {
        const canvas = this.canvas.current;
        const bb = canvas.getBoundingClientRect();

        // clientLeft/clientTop skip the border; clientWidth/Height are the drawable area.
        const scaleX = canvas.clientWidth ? canvas.width / canvas.clientWidth : 1;
        const scaleY = canvas.clientHeight ? canvas.height / canvas.clientHeight : 1;
        return [
            (e.clientX - bb.left - canvas.clientLeft) * scaleX,
            (e.clientY - bb.top - canvas.clientTop) * scaleY,
        ];
    }

    strokeTo(point) {
        const context = this.getContext();
        const [fromX, fromY] = this.lastPoint;
        context.beginPath();
        context.moveTo(fromX, fromY);
        context.lineTo(point[0], point[1]);
        context.stroke();
        this.lastPoint = point;
    }

    handlePointerDown = (e) => {
        if (e.button !== 0) {
            return;
        }
        e.preventDefault();
        e.currentTarget.setPointerCapture?.(e.pointerId);
        this.drawing = true;
        this.lastPoint = this.getPoint(e);

        // A single tap leaves a dot.
        this.strokeTo(this.lastPoint);
    };

    handlePointerMove = (e) => {
        if (!this.drawing) {
            return;
        }
        e.preventDefault();
        this.strokeTo(this.getPoint(e));
    };

    handlePointerUp = () => {
        if (!this.drawing) {
            return;
        }
        this.drawing = false;
        this.lastPoint = null;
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

    render() {
        const {width, height, displayWidth, displayHeight} = this.props;

        return (
            <canvas
                ref={this.canvas}
                className={styles.canvas}
                width={width}
                height={height}
                style={{width: displayWidth, height: displayHeight, backgroundColor: PAPER_COLOR}}
                aria-label='Drawing canvas'
                onPointerDown={this.handlePointerDown}
                onPointerMove={this.handlePointerMove}
                onPointerUp={this.handlePointerUp}
                onPointerCancel={this.handlePointerUp}
            />
        );
    }
}
