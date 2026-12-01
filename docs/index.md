---
title: User Guide
---

# Draw plugin user guide

The Draw plugin adds a drawing canvas to Mattermost. Use it to sketch an idea,
or paste a screenshot and mark it up, then send the result to the channel as an
image. Nothing to install on your computer and no separate app: it lives in the
message box you already use.

<img src="images/annotate.png" alt="Annotating a screenshot of a login page with a circle, an arrow and a highlight" width="1280">

**Contents**

- [Open the drawing canvas](#open-the-drawing-canvas)
- [Draw](#draw)
- [Annotate a screenshot or image](#annotate-a-screenshot-or-image)
- [Undo, redo and start over](#undo-redo-and-start-over)
- [Send your drawing](#send-your-drawing)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Dark themes and small screens](#dark-themes-and-small-screens)
- [Troubleshooting](#troubleshooting)
- [For administrators: installation](#for-administrators-installation)

## Open the drawing canvas

1. Go to the channel or thread where you want to share a drawing.
2. Select the **paperclip** (attachment) button in the message box.
3. Choose **Draw**.

<img src="images/attach-menu.png" alt="The attachment menu showing the Your computer and Draw options" width="575">

The **Draw** window opens with an empty canvas, ready for you to draw.

<img src="images/empty-canvas.png" alt="The Draw window with an empty canvas and the toolbar at the top" width="1280">

## Draw

Click and drag on the canvas to draw. On a touch screen, draw with your finger or a
stylus. A single click or tap leaves a dot.

All the drawing tools are in the toolbar at the top of the window:

<img src="images/toolbar.png" alt="The toolbar: undo, redo, color swatches, custom color, brush size, add image and clear" width="848">

| Tool | What it does |
| --- | --- |
| **Undo / Redo** | Step backwards and forwards through your changes. |
| **Color swatches** | Pick one of 12 brush colors. The selected color has a ring around it. On a blank canvas, white works as an eraser. |
| **Custom color** (rainbow circle) | Opens your system color picker so you can choose any color. |
| **Brush size** | Drag the slider to set the brush from 1 to 50 pixels. The dot to its left previews the size and color. |
| **Add image** | Opens an image from your computer onto the canvas. See [Annotate a screenshot or image](#annotate-a-screenshot-or-image). |
| **Clear canvas** | Erases everything and starts over with a blank canvas. You can undo it. |

You can switch colors and brush sizes as often as you like while you draw:

<img src="images/freehand.png" alt="A quick flow diagram drawn with boxes, arrows and a circle in different colors" width="1280">

## Annotate a screenshot or image

The Draw plugin is a quick way to point something out in a screenshot: circle a
button, underline a sentence, draw an arrow.

**Paste from the clipboard** (version 0.2.0 or later):

1. Copy an image or take a screenshot to your clipboard. For example, use
   <kbd>PrtScn</kbd> on Windows and Linux, or <kbd>⌘</kbd>+<kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>4</kbd> on macOS,
   or right-click an image in your browser and choose **Copy image**.
2. Open the **Draw** window.
3. Press <kbd>Ctrl</kbd>+<kbd>V</kbd> (<kbd>⌘</kbd>+<kbd>V</kbd> on macOS).

**Or open a file:** select **Add image** in the toolbar and pick an image from
your computer.

Then draw on top of it with any color and brush size.

<img src="images/annotate.png" alt="A pasted screenshot annotated with a red circle and arrow around the Log in button and a yellow underline under the tagline" width="1280">

A few things to know:

- **On an empty canvas**, the canvas takes the size of the image, so there are no
  white borders. Screenshots keep their original resolution (up to 2560 pixels
  on the longest side), so text in them stays sharp in the posted image, even
  though the window shows a smaller preview.
- **If you've already drawn something**, the image is placed on top of your
  drawing, scaled to fit inside the canvas.
- Pasting an image while the Draw window is open adds it to the canvas only. It
  isn't also attached to your message.
- To swap the image for a different one, select **Clear canvas** and paste again.

## Undo, redo and start over

- **Undo** reverses your last change: a stroke, a pasted image or a clear. You can
  go back up to 20 steps. For very large images, fewer steps are kept to save
  memory.
- **Redo** brings back what you undid, as long as you haven't drawn anything new
  in the meantime.
- **Clear canvas** removes everything and resets the canvas to its normal size.
  If you clear by mistake, select **Undo**.

## Send your drawing

When you're happy with your drawing, select **Send**. The drawing is posted to
the channel as a PNG image named `drawing.png`, just like any other image you
upload. Everyone in the channel can view it, download it and reply to it.

<img src="images/posted.png" alt="The annotated screenshot posted in the Design Review channel, followed by a message explaining the feedback" width="1280">

- **Send** is available once there's something on the canvas.
- If a thread is open in the right-hand sidebar, the drawing is posted as a reply
  in that thread. Otherwise it's posted to the current channel.
- The image always has a white background, so it looks the same for everyone,
  whatever theme they use.
- To add some text, type a follow-up message after sending, as in the example
  above.

To close the window without posting, select **Cancel**, the **×** button or
press <kbd>Esc</kbd>. Your drawing is discarded when the window closes.

## Keyboard shortcuts

| Action | Windows and Linux | macOS |
| --- | --- | --- |
| Paste an image | <kbd>Ctrl</kbd>+<kbd>V</kbd> | <kbd>⌘</kbd>+<kbd>V</kbd> |
| Undo | <kbd>Ctrl</kbd>+<kbd>Z</kbd> | <kbd>⌘</kbd>+<kbd>Z</kbd> |
| Redo | <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> or <kbd>Ctrl</kbd>+<kbd>Y</kbd> | <kbd>⌘</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd> |
| Close without sending | <kbd>Esc</kbd> | <kbd>Esc</kbd> |

## Dark themes and small screens

The Draw window follows your Mattermost theme, including dark and custom themes.
The canvas itself always stays white, because that's how the image will look
once it's posted.

<img src="images/dark-theme.png" alt="The Draw window in a dark theme with an annotated screenshot" width="1280">

On narrow screens, such as a phone browser or a small window, the Draw window
fills the screen and the toolbar wraps onto several rows.

<img src="images/mobile.png" alt="The Draw window on a phone-sized screen with a smiley face drawn on the canvas" width="320">

The plugin adds to the Mattermost web interface, so it works in web browsers and
in the Mattermost desktop app. It isn't available in the native iOS and Android
apps, which don't run web plugins.

## Troubleshooting

**I don't see Draw in the attachment menu.**
The plugin may not be installed or enabled on your server. Ask your system
administrator. If it was just enabled, reload the page.

**Pasting does nothing.**
Make sure the Draw window is open, and that your clipboard holds an image rather
than a file: some file managers copy a link to the file instead of the image
itself. In that case, use **Add image** instead. Pasting requires plugin version
0.2.0 or later.

**I see "The drawing could not be sent".**
Check your connection and select **Send** again. If it keeps happening, file
uploads may be disabled on your server, or the image may be larger than the
maximum file size your administrator allows.

**I see "That image could not be loaded".**
The file isn't an image your browser can open. Try a PNG or JPEG file.

## For administrators: installation

1. Download the latest `com.mattermost.draw-plugin-*.tar.gz` from the
   [releases page](https://github.com/jespino/mattermost-plugin-draw/releases).
2. In Mattermost, go to **System Console > Plugins > Plugin Management**.
3. Under **Upload Plugin**, select **Choose File**, pick the downloaded file and
   select **Upload**. If uploads are disabled, see the Mattermost documentation on
   [plugin uploads](https://docs.mattermost.com/administration-guide/configure/plugins-configuration-settings.html).
4. Find **Draw Plugin** in the list of installed plugins and select **Enable**.

The plugin has no settings to configure. Drawings are posted as regular file
attachments, so file attachments must be enabled on the server
(**System Console > Site Configuration > File Sharing and Downloads**), and the
**Maximum File Size** setting applies to them.
