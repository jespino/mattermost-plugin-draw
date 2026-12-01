import React from 'react';

import client from './client';
import Root from './components/root';
import {fileUploadMethodAction} from './actions';
import reducer from './reducer';

export default class DrawPlugin {
    initialize(registry, store) {
        // Same base URL the Mattermost webapp uses, which also covers subpath deployments.
        client.setUrl(window.location.origin + (window.basename || ''));

        registry.registerRootComponent(Root);

        // Same classes as Mattermost's own "Your computer" item (fa fa-laptop), and
        // the same width, so the icons and labels line up in the attachment menu.
        const icon = (
            <i
                className='fa fa-paint-brush'
                style={{width: '1.0715em', textAlign: 'center'}}
            />
        );
        registry.registerFileUploadMethod(
            icon,
            () => store.dispatch(fileUploadMethodAction()),
            'Draw',
        );

        registry.registerReducer(reducer);
    }
}
