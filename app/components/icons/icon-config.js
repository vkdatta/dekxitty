// This site's Delluna icon config - load after delluna.js. Global default is
// 'og'; the icons below list their own variant.
if (window.Delluna) {
  window.Delluna.configure({
    variant: 'og',
    icons: {
      add:    { variant: 'orbit' },
      remove: { variant: 'orbit' },
      minus:  { variant: 'orbit' },
      undo:   { variant: 'orbit' },
      redo:   { variant: 'orbit' },
    }
  });
}