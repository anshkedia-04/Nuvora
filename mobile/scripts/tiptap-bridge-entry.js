import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import TextAlign from '@tiptap/extension-text-align';
import Placeholder from '@tiptap/extension-placeholder';

function post(payload) {
  try {
    const msg = JSON.stringify(payload);
    if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
      window.ReactNativeWebView.postMessage(msg);
    } else if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, '*');
    }
  } catch (e) {
    // ignore serialization issues
  }
}

function getToolbarState(editor) {
  let align = 'left';
  if (editor.isActive({ textAlign: 'center' })) align = 'center';
  else if (editor.isActive({ textAlign: 'right' })) align = 'right';
  else if (editor.isActive({ textAlign: 'justify' })) align = 'justify';

  return {
    bold: editor.isActive('bold'),
    italic: editor.isActive('italic'),
    underline: editor.isActive('underline'),
    h1: editor.isActive('heading', { level: 1 }),
    h2: editor.isActive('heading', { level: 2 }),
    paragraph: editor.isActive('paragraph') && !editor.isActive('heading'),
    bulletList: editor.isActive('bulletList'),
    orderedList: editor.isActive('orderedList'),
    align,
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
  };
}

function getSelectedText(editor) {
  const { from, to } = editor.state.selection;
  if (from === to) return '';
  return editor.state.doc.textBetween(from, to, ' ').trim();
}

const el = document.getElementById('editor');
const editor = new Editor({
  element: el,
  editable: true,
  extensions: [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
    }),
    Underline,
    TextAlign.configure({
      types: ['heading', 'paragraph'],
    }),
    Placeholder.configure({
      placeholder: 'Start writing your document...',
    }),
  ],
  content: { type: 'doc', content: [{ type: 'paragraph' }] },
  onUpdate({ editor: ed }) {
    post({
      type: 'contentChange',
      content: ed.getJSON(),
      text: ed.getText(),
      toolbar: getToolbarState(ed),
    });
  },
  onSelectionUpdate({ editor: ed }) {
    post({
      type: 'selectionChange',
      selectedText: getSelectedText(ed),
      toolbar: getToolbarState(ed),
    });
  },
  onTransaction({ editor: ed }) {
    post({
      type: 'toolbarState',
      toolbar: getToolbarState(ed),
    });
  },
});

function handleCommand(msg) {
  if (!msg || typeof msg !== 'object') return;
  switch (msg.type) {
    case 'setContent': {
      editor.commands.setContent(msg.content || { type: 'doc', content: [{ type: 'paragraph' }] }, false);
      post({
        type: 'contentSynced',
        text: editor.getText(),
        toolbar: getToolbarState(editor),
      });
      break;
    }
    case 'setEditable': {
      editor.setEditable(Boolean(msg.editable));
      break;
    }
    case 'setTheme': {
      const dark = msg.theme === 'dark';
      document.documentElement.classList.toggle('dark', dark);
      document.body.classList.toggle('dark', dark);
      break;
    }
    case 'focus': {
      editor.commands.focus('end');
      break;
    }
    case 'command': {
      const { cmd, value } = msg;
      const chain = editor.chain().focus();
      if (cmd === 'undo') chain.undo().run();
      else if (cmd === 'redo') chain.redo().run();
      else if (cmd === 'toggleBold') chain.toggleBold().run();
      else if (cmd === 'toggleItalic') chain.toggleItalic().run();
      else if (cmd === 'toggleUnderline') chain.toggleUnderline().run();
      else if (cmd === 'toggleHeading') chain.toggleHeading({ level: Number(value || 1) }).run();
      else if (cmd === 'setParagraph') chain.setParagraph().run();
      else if (cmd === 'toggleBulletList') chain.toggleBulletList().run();
      else if (cmd === 'toggleOrderedList') chain.toggleOrderedList().run();
      else if (cmd === 'setTextAlign') chain.setTextAlign(String(value || 'left')).run();
      else if (cmd === 'clearFormatting') chain.unsetAllMarks().clearNodes().run();
      post({ type: 'toolbarState', toolbar: getToolbarState(editor) });
      break;
    }
    case 'insertContent': {
      if (msg.nodes) {
        editor.chain().focus('end').insertContent(msg.nodes).run();
      }
      break;
    }
    case 'replaceSelection': {
      if (msg.nodes) {
        const { from, to } = editor.state.selection;
        if (from !== to) {
          editor.chain().focus().deleteSelection().insertContent(msg.nodes).run();
        } else {
          editor.chain().focus('end').insertContent(msg.nodes).run();
        }
      }
      break;
    }
    default:
      break;
  }
}

window.__nuvoraHandleMessage = function (raw) {
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    handleCommand(parsed);
  } catch (e) {
    // ignore malformed message
  }
};

document.addEventListener('message', (event) => {
  window.__nuvoraHandleMessage(event.data);
});
window.addEventListener('message', (event) => {
  window.__nuvoraHandleMessage(event.data);
});

post({
  type: 'ready',
  toolbar: getToolbarState(editor),
});
