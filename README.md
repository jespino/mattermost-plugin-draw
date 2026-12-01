<h1 align="center">
  <img src="./images/plugin-draw-logo.png" alt="Draw plugin logo" width="200">
  <br/>
  Mattermost Draw Plugin
</h1>

<p align="center">
  Sketch ideas and annotate screenshots without leaving Mattermost.
  <br/>
  <a href="https://jespino.github.io/mattermost-plugin-draw/"><strong>Read the user guide »</strong></a>
</p>

<p align="center">
  <img src="./docs/images/annotate.png" alt="Annotating a screenshot with the Draw plugin" width="800">
</p>

The Draw plugin adds a **Draw** option to the message box's attachment menu. It
opens a canvas where you can draw freehand, or paste a screenshot and mark it up,
and then send the result to the channel as an image.

- Pen, highlighter, line, arrow, rectangle, ellipse, text and eraser tools,
  with Shift for squares, circles and 45° lines, and Alt to draw from the center
- Filled shapes, a color palette with custom colors, and adjustable sizes
- Paste an image from the clipboard (or open one from your computer) and
  annotate it at full resolution
- Undo, redo and keyboard shortcuts for every tool
- Follows your Mattermost theme, including dark themes, and works on small
  screens and touch devices

See the [user guide](https://jespino.github.io/mattermost-plugin-draw/) for a
complete walkthrough with screenshots.

## Installation

1. Go to the [releases page of this GitHub repository](https://github.com/jespino/mattermost-plugin-draw/releases) and download the latest release for your Mattermost server.
2. Upload this file in the Mattermost **System Console > Plugins > Plugin Management** page to install the plugin, and enable it. To learn more about how to upload a plugin, [see the documentation](https://docs.mattermost.com/administration-guide/configure/plugins-configuration-settings.html).
3. Start using your plugin and have fun.

## Development

Run `make dist` to build the plugin bundle in `dist/`. Building requires Go and
Node.js 22.18 or later. Run `make check-style` to lint the webapp.
