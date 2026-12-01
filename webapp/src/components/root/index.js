import {connect} from 'react-redux';
import {bindActionCreators} from 'redux';

import {closeRootModal, uploadFile, createPost} from 'actions';
import {isRootModalVisible} from 'selectors';

import Root from './root';

const mapStateToProps = (state) => ({
    visible: isRootModalVisible(state),
    channelId: state.entities.channels.currentChannelId,
    rootId: state.views.rhs.selectedPostId,
    userId: state.entities.users.currentUserId,
});

const mapDispatchToProps = (dispatch) => bindActionCreators({
    close: closeRootModal,
    uploadFile,
    createPost,
}, dispatch);

export default connect(mapStateToProps, mapDispatchToProps)(Root);
