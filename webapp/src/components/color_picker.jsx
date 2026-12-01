import React from 'react';
import PropTypes from 'prop-types';

import styles from './color_picker.css';

export default function ColorPicker({colors, selected, onChange, width}) {
    return (
        <div
            className={styles.picker}
            style={{width}}
            role='radiogroup'
            aria-label='Brush color'
        >
            {colors.map((color) => (
                <button
                    key={color}
                    type='button'
                    role='radio'
                    aria-checked={color === selected}
                    aria-label={color}
                    title={color}
                    className={color === selected ? `${styles.swatch} ${styles.selected}` : styles.swatch}
                    style={{backgroundColor: color, color}}
                    onClick={() => onChange(color)}
                />
            ))}
        </div>
    );
}

ColorPicker.propTypes = {
    colors: PropTypes.arrayOf(PropTypes.string).isRequired,
    selected: PropTypes.string.isRequired,
    onChange: PropTypes.func.isRequired,
    width: PropTypes.number,
};
