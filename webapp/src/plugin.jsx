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

        registry.registerFileUploadMethod(
            <i className='icon fa fa-paint-brush'/>,
            () => store.dispatch(fileUploadMethodAction()),
            'Draw',
        );

        registry.registerReducer(reducer);
    }
}
