import client from './client';
import {OPEN_ROOT_MODAL, CLOSE_ROOT_MODAL} from './action_types';

export const openRootModal = () => (dispatch) => {
    dispatch({
        type: OPEN_ROOT_MODAL,
    });
};

export const closeRootModal = () => (dispatch) => {
    dispatch({
        type: CLOSE_ROOT_MODAL,
    });
};

export const fileUploadMethodAction = openRootModal;

export function uploadFile(file, name, channelId, clientId) {
    return () => {
        // The server expects channel_id to be sent before the file parts.
        const formData = new FormData();
        formData.append('channel_id', channelId);
        formData.append('client_ids', clientId);
        formData.append('files', file, name);

        return client.uploadFile(formData);
    };
}

export function createPost(post, files = []) {
    return (dispatch, getState) => {
        const state = getState();
        const currentUserId = state.entities.users.currentUserId;

        const timestamp = Date.now();
        const newPost = {
            ...post,
            pending_post_id: post.pending_post_id || `${currentUserId}:${timestamp}`,
            create_at: 0,
            update_at: 0,
            file_ids: files.map((file) => file.id),
        };

        return client.createPost(newPost);
    };
}
