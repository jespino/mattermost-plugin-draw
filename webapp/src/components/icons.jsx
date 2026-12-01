import React from 'react';
import PropTypes from 'prop-types';

import {TOOLS} from './tools';

// Toolbar icons. Compass icons doesn't ship drawing-tool glyphs, so these are
// simple 24px line icons that match its weight.
const STROKE_ICONS = {
    [TOOLS.PEN]: (
        <>
            <path d='M4 20l1.2-4.2L15.8 5.2a2 2 0 0 1 2.8 0l.2.2a2 2 0 0 1 0 2.8L8.2 18.8z'/>
            <path d='M14 7l3 3'/>
        </>
    ),
    [TOOLS.HIGHLIGHTER]: (
        <>
            <path d='M9.5 15.5l-3-3L15 4l5 5-8.5 8.5z'/>
            <path d='M6.5 12.5L4 17h4.5l1-1.5'/>
            <path d='M3 21h18'/>
        </>
    ),
    [TOOLS.LINE]: <path d='M5 19L19 5'/>,
    [TOOLS.ARROW]: (
        <>
            <path d='M5 19L19 5'/>
            <path d='M10 5h9v9'/>
        </>
    ),
    [TOOLS.RECTANGLE]: (
        <rect
            x='4'
            y='6'
            width='16'
            height='12'
            rx='1.5'
        />
    ),
    [TOOLS.ELLIPSE]: (
        <ellipse
            cx='12'
            cy='12'
            rx='8.5'
            ry='6.5'
        />
    ),
    [TOOLS.TEXT]: (
        <>
            <path d='M5 7V5h14v2'/>
            <path d='M12 5v14'/>
            <path d='M9 19h6'/>
        </>
    ),
    [TOOLS.ERASER]: (
        <>
            <path d='M8.5 19.5L3.9 15a2 2 0 0 1 0-2.8l8.3-8.3a2 2 0 0 1 2.8 0l4.2 4.2a2 2 0 0 1 0 2.8L12 19.5z'/>
            <path d='M8.6 7.5l7.9 7.9'/>
            <path d='M12 19.5h8'/>
        </>
    ),
    fillOff: (
        <rect
            x='5'
            y='5'
            width='14'
            height='14'
            rx='2'
        />
    ),
    fillOn: (
        <rect
            x='5'
            y='5'
            width='14'
            height='14'
            rx='2'
            fill='currentColor'
        />
    ),
};

// Material Design undo/redo glyphs (filled).
const FILL_ICONS = {
    undo: 'M12.5,8C9.85,8 7.45,9 5.6,10.6L2,7V16H11L7.38,12.38C8.77,11.22 10.54,10.5 12.5,10.5C16.04,10.5 19.05,12.81 20.1,16L22.47,15.22C21.08,11.03 17.15,8 12.5,8Z',
    redo: 'M18.4,10.6C16.55,9 14.15,8 11.5,8C6.85,8 2.92,11.03 1.54,15.22L3.9,16C4.95,12.81 7.95,10.5 11.5,10.5C13.45,10.5 15.23,11.22 16.62,12.38L13,16H22V7L18.4,10.6Z',
};

export default function Icon({name, className}) {
    if (FILL_ICONS[name]) {
        return (
            <svg
                className={className}
                viewBox='0 0 24 24'
                fill='currentColor'
                aria-hidden={true}
            >
                <path d={FILL_ICONS[name]}/>
            </svg>
        );
    }
    return (
        <svg
            className={className}
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='1.75'
            strokeLinecap='round'
            strokeLinejoin='round'
            aria-hidden={true}
        >
            {STROKE_ICONS[name]}
        </svg>
    );
}

Icon.propTypes = {
    name: PropTypes.string.isRequired,
    className: PropTypes.string,
};
