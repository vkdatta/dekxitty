// This site's DexIcons config — load after icons.js. Global default is
// 'plasma' (the plurality of your earlier per-icon picks in the old
// myvariation1.js bake); the icons below are the ones that picked something
// else, so they're the only entries that need listing. Everything not named
// here (copy, download, bolt, ... ) inherits 'plasma' from the default.
if (window.Delluna) {
  window.Delluna.configure({
    variant: 'plasma',
    icons: {
      folder: { variant: 'circuit' },
      file: { variant: 'circuit' },
      add:  { variant: 'orbit' },
      select: { variant: 'orbit' },
      trash: { variant: 'orbit' },
      tick: { variant: 'orbit' },
      enter: { variant: 'orbit' },
      'arrow-up': { variant: 'orbit' },
      move: { variant: 'circuit' },
      paste: { variant: 'orbit' },
      'chevron-down': { variant: 'orbit' },
      sort: { variant: 'circuit' },
      selectAll: { variant: 'circuit' },
      edit: { variant: 'circuit' },
      undo: { variant: 'orbit' },
      redo: { variant: 'orbit' },

      // topbar icons — every one except undo/redo uses 'og'. Icon variants are
      // keyed by name, so this applies site-wide (file manager bar, expanded
      // navigation, sidebars ...), not just inside #topbar.
      x:                 { variant: 'og' },  // topbar close
      'home-app-logo':   { variant: 'og' },
      fullscreen:        { variant: 'og' },
      'import-contacts': { variant: 'og' },  // Tom Riddle / voldemort toggle
      'view-object-track': { variant: 'og' },  // sidebar 1
      'view-cozy':       { variant: 'og' },  // sidebar 2
      'open-in-full':    { variant: 'og' },  // expanded navigation
      tune: { variant: 'og' },
      bug:        { variant: 'hud' },
      logout: { variant: 'orbit' },
      settings: { variant: 'circuit' },
      star: { variant: 'orbit' },
      'arrow-right': { variant: 'orbit' },
      'arrow-left': { variant: 'orbit' },
      remove: { variant: 'orbit' },
      backspace: { variant: 'og' },
      'document-scanner': { variant: 'hud' },
      scroll:      { variant: 'hud' },
      table: { variant: 'circuit' },
      'format-color-fill': { variant: 'hud' },
      'text-t':    { variant: 'hud' },
      uppercase: { variant: 'hud' },
      lowercase: { variant: 'hud' },
      'match-case': { variant: 'hud' },
      'text-up': { variant: 'hud' },
      rewind:      { variant: 'og' },
      'align-horizontal-left': { variant: 'orbit' },
      'format-align-left': { variant: 'orbit' },
      'format-align-center': { variant: 'orbit' },
      'format-align-right': { variant: 'orbit' },
      'format-indent-decrease': { variant: 'orbit' },
      'format-indent-increase': { variant: 'orbit' },
      'alternate-email': { variant: 'orbit' },
      'format-bold': { variant: 'orbit' },
      'format-italic': { variant: 'orbit' },
      'format-underlined': { variant: 'orbit' },
      'format-list-bulleted': { variant: 'orbit' },
      'format-list-numbered': { variant: 'orbit' },
      'slab-serif': { variant: 'orbit' },
      switches: { variant: 'circuit' },
      'regular-expression': { variant: 'hud' },
      key: { variant: 'circuit' },
      encrypted: { variant: 'circuit' },
      code: { variant: 'hud' },
      'brackets-curly': { variant: 'hud' },
      'cleaning-services': { variant: 'circuit' },
      'swap-horiz': { variant: 'circuit' },
      'discover-tune': { variant: 'circuit' },
      category: { variant: 'hud' },
      save: { variant: 'hud' },
      bookmark: { variant: 'orbit' },
      swapSaved: { variant: 'orbit' },

      // grand functions / overlay chrome
      apps:        { variant: 'circuit' },
      play:        { variant: 'plasma'  },
      'magnifying-glass': { variant: 'hud'     },
      info:        { variant: 'orbit'   },
      route:       { variant: 'circuit' }
    }
  });
}
