// Drawing tools: definitions, sizing and the geometry used to render shapes.
// Coordinates here are canvas (internal resolution) pixels.

export const TOOLS = {
    PEN: 'pen',
    HIGHLIGHTER: 'highlighter',
    LINE: 'line',
    ARROW: 'arrow',
    RECTANGLE: 'rectangle',
    ELLIPSE: 'ellipse',
    TEXT: 'text',
    ERASER: 'eraser',
};

// Tools that paint straight onto the canvas while dragging.
export const FREEHAND_TOOLS = new Set([TOOLS.PEN, TOOLS.ERASER]);

// Tools that can be drawn filled instead of outlined.
export const FILLABLE_TOOLS = new Set([TOOLS.RECTANGLE, TOOLS.ELLIPSE]);

export const HIGHLIGHT_ALPHA = 0.4;

const WIDE_TOOL_FACTOR = 3;
const WIDE_TOOL_EXTRA = 6;
const TEXT_BASE_SIZE = 12;
const TEXT_SIZE_FACTOR = 2;
const SNAP_ANGLE = Math.PI / 4;
const ARROW_SPREAD = Math.PI / 7;
const ARROW_HEAD_FACTOR = 3;
const ARROW_HEAD_MIN = 12;
const ARROW_HEAD_MAX_RATIO = 0.6;
const ARROW_SHAFT_RATIO = 0.8;

// Width in on-screen pixels for a tool at the given size setting. The
// highlighter and eraser are naturally wider than the pen.
export function displayStrokeWidth(tool, size) {
    if (tool === TOOLS.HIGHLIGHTER || tool === TOOLS.ERASER) {
        return (size * WIDE_TOOL_FACTOR) + WIDE_TOOL_EXTRA;
    }
    return size;
}

// Font size in on-screen pixels for the text tool.
export function textSize(size) {
    return TEXT_BASE_SIZE + (size * TEXT_SIZE_FACTOR);
}

// Shift constrains shapes (squares, circles, 45° lines); Alt/Option or Ctrl
// draws rectangles and ellipses from their center.
export function modifiersFromEvent(e) {
    return {
        constrain: Boolean(e.shiftKey),
        fromCenter: Boolean(e.altKey || e.ctrlKey),
    };
}

// End point of a line, snapped to multiples of 45° when constrained.
export function lineEnd(start, end, {constrain}) {
    if (!constrain) {
        return end;
    }
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const angle = Math.round(Math.atan2(end.y - start.y, end.x - start.x) / SNAP_ANGLE) * SNAP_ANGLE;
    return {
        x: start.x + (Math.cos(angle) * length),
        y: start.y + (Math.sin(angle) * length),
    };
}

// Bounding box of a rectangle/ellipse dragged from start to end.
export function shapeBounds(start, end, {constrain, fromCenter}) {
    let dx = end.x - start.x;
    let dy = end.y - start.y;
    if (constrain) {
        const size = Math.max(Math.abs(dx), Math.abs(dy));
        dx = (dx < 0 ? -1 : 1) * size;
        dy = (dy < 0 ? -1 : 1) * size;
    }
    const x0 = fromCenter ? start.x - dx : start.x;
    const y0 = fromCenter ? start.y - dy : start.y;
    const x1 = start.x + dx;
    const y1 = start.y + dy;
    return {
        x: Math.min(x0, x1),
        y: Math.min(y0, y1),
        width: Math.abs(x1 - x0),
        height: Math.abs(y1 - y0),
    };
}

function drawArrow(context, from, to, width, unit) {
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (!length) {
        return;
    }
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const head = Math.min(length * ARROW_HEAD_MAX_RATIO, (width * ARROW_HEAD_FACTOR) + (ARROW_HEAD_MIN * unit));

    // Stop the shaft inside the head so its round cap doesn't poke through the tip.
    const shaftEnd = {
        x: to.x - (Math.cos(angle) * head * ARROW_SHAFT_RATIO),
        y: to.y - (Math.sin(angle) * head * ARROW_SHAFT_RATIO),
    };
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(shaftEnd.x, shaftEnd.y);
    context.stroke();

    context.beginPath();
    context.moveTo(to.x, to.y);
    context.lineTo(to.x - (Math.cos(angle - ARROW_SPREAD) * head), to.y - (Math.sin(angle - ARROW_SPREAD) * head));
    context.lineTo(to.x - (Math.cos(angle + ARROW_SPREAD) * head), to.y - (Math.sin(angle + ARROW_SPREAD) * head));
    context.closePath();
    context.fill();
    context.stroke();
}

// Draws a line, arrow, rectangle or ellipse dragged from start to end.
export function drawShape(context, tool, start, end, {modifiers, color, width, fill, unit}) {
    context.save();
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.lineJoin = 'round';

    if (tool === TOOLS.LINE || tool === TOOLS.ARROW) {
        const to = lineEnd(start, end, modifiers);
        if (tool === TOOLS.ARROW) {
            drawArrow(context, start, to, width, unit);
        } else {
            context.beginPath();
            context.moveTo(start.x, start.y);
            context.lineTo(to.x, to.y);
            context.stroke();
        }
    } else {
        const bounds = shapeBounds(start, end, modifiers);
        context.beginPath();
        if (tool === TOOLS.RECTANGLE) {
            context.rect(bounds.x, bounds.y, bounds.width, bounds.height);
        } else {
            context.ellipse(
                bounds.x + (bounds.width / 2),
                bounds.y + (bounds.height / 2),
                bounds.width / 2,
                bounds.height / 2,
                0,
                0,
                Math.PI * 2,
            );
        }
        if (fill) {
            context.fill();
        } else {
            context.stroke();
        }
    }
    context.restore();
}

// Draws a highlighter stroke as a single path, so overlapping parts of the
// same stroke don't get darker. Transparency is applied by the caller.
export function drawHighlight(context, points, color, width) {
    context.save();
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    context.moveTo(points[0].x, points[0].y);
    for (const point of points.length > 1 ? points.slice(1) : points) {
        context.lineTo(point.x, point.y);
    }
    context.stroke();
    context.restore();
}
