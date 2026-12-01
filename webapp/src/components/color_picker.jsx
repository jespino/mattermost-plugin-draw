import React from 'react';
import PropTypes from 'prop-types';

import styles from './color_picker.css';

export const PALETTE = [
    {value: '#1b1d22', name: 'Black'},
    {value: '#8a8d98', name: 'Gray'},
    {value: '#ffffff', name: 'White'},
    {value: '#d24b4e', name: 'Red'},
    {value: '#f5841f', name: 'Orange'},
    {value: '#ffbc1f', name: 'Yellow'},
    {value: '#3db887', name: 'Green'},
    {value: '#00a3b4', name: 'Teal'},
    {value: '#1c58d9', name: 'Blue'},
    {value: '#7c4dda', name: 'Purple'},
    {value: '#e0448f', name: 'Pink'},
    {value: '#8b5a2b', name: 'Brown'},
];

export default function ColorPicker({selected, onChange}) {
    const isCustom = !PALETTE.some((color) => color.value === selected);

    return (
        <div
            className={styles.picker}
            role='radiogroup'
            aria-label='Brush color'
        >
            {PALETTE.map((color) => (
                <button
                    key={color.value}
                    type='button'
                    role='radio'
                    aria-checked={color.value === selected}
                    aria-label={color.name}
                    title={color.name}
                    className={color.value === selected ? `${styles.swatch} ${styles.selected}` : styles.swatch}
                    style={{backgroundColor: color.value}}
                    onClick={() => onChange(color.value)}
                />
            ))}
            <label
                title='Custom color'
                className={isCustom ? `${styles.swatch} ${styles.custom} ${styles.selected}` : `${styles.swatch} ${styles.custom}`}
                style={isCustom ? {background: selected} : null}
            >
                <input
                    type='color'
                    className={styles.colorInput}
                    value={selected}
                    aria-label='Custom color'
                    onChange={(e) => onChange(e.target.value)}
                />
            </label>
        </div>
    );
}

ColorPicker.propTypes = {
    selected: PropTypes.string.isRequired,
    onChange: PropTypes.func.isRequired,
};
