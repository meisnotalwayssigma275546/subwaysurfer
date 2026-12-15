(function () {
    'use strict';

    // Unity WebGL's GUIUtility.systemCopyBuffer getter returns an empty string,
    // so CUE can copy *out* of the game but cannot read text pasted *in* from
    // another site. Replay the browser paste as synthetic keypress events,
    // which is how Unity's WebGL keyboard input receives text.

    function isVisibleTextInput(el) {
        if (!el || (el.tagName !== 'INPUT' && el.tagName !== 'TEXTAREA')) {
            return false;
        }
        var rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
        return !!(rect && rect.width > 2 && rect.height > 2);
    }

    function makeKeyPress(ch) {
        var code = ch.charCodeAt(0);
        var ev;
        try {
            ev = new KeyboardEvent('keypress', {
                key: ch,
                char: ch,
                charCode: code,
                keyCode: code,
                which: code,
                bubbles: true,
                cancelable: true,
                composed: true
            });
        } catch (e) {
            ev = document.createEvent('KeyboardEvent');
            if (ev.initKeyboardEvent) {
                ev.initKeyboardEvent('keypress', true, true, window, ch, 0, '', false, '');
            } else {
                ev.initEvent('keypress', true, true);
            }
        }
        // Constructors commonly ignore the legacy charCode/keyCode/which/char
        // fields, so force them on the instance.
        try { Object.defineProperty(ev, 'charCode', { configurable: true, get: function () { return code; } }); } catch (e) {}
        try { Object.defineProperty(ev, 'keyCode', { configurable: true, get: function () { return code; } }); } catch (e) {}
        try { Object.defineProperty(ev, 'which', { configurable: true, get: function () { return code; } }); } catch (e) {}
        try { Object.defineProperty(ev, 'char', { configurable: true, get: function () { return ch; } }); } catch (e) {}
        return ev;
    }

    function gameCanvas() {
        return document.querySelector('#game canvas') ||
            document.querySelector('#game-container canvas') ||
            document.querySelector('canvas');
    }

    function sendChar(ch) {
        var target = gameCanvas() || document.body;
        if (target && target.dispatchEvent) {
            target.dispatchEvent(makeKeyPress(ch));
        }
    }

    function inject(text) {
        // Unity text fields treat Tab as focus navigation; insert spaces and
        // normalise CRLF so pasted code keeps its shape.
        text = String(text).replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
        for (var i = 0; i < text.length; i++) {
            var code = text.charCodeAt(i);
            if (code === 0) {
                continue;
            }
            sendChar(text.charAt(i));
        }
    }

    document.addEventListener('paste', function (e) {
        // Let genuine HTML form fields handle their own paste.
        if (isVisibleTextInput(e.target)) {
            return;
        }

        var text = '';
        if (e.clipboardData) {
            text = e.clipboardData.getData('text/plain') || e.clipboardData.getData('text') || '';
        } else if (window.clipboardData) {
            text = window.clipboardData.getData('Text') || '';
        }
        if (!text) {
            return;
        }

        e.preventDefault();
        e.stopPropagation();
        inject(text);
        if (window.console && console.log) {
            console.log('[classic-paste] injected ' + text.length + ' chars');
        }
    }, true);

    // Copy OUT of the game: the game keeps window.__cueCopyText up to date with the focused CUE text field (selection, or the
    // whole text when nothing is selected). A browser only allows clipboard writes inside the user's copy/cut event, so answer it here.
    function onCopyOrCut(e) {
        var text = window.__cueCopyText;
        if (!text || isVisibleTextInput(e.target) || !e.clipboardData) {
            return;
        }
        try {
            e.clipboardData.setData('text/plain', text);
            e.preventDefault();
            if (window.console && console.log) {
                console.log('[classic-copy] copied ' + text.length + ' chars');
            }
        } catch (err) {}
    }
    document.addEventListener('copy', onCopyOrCut, true);
    document.addEventListener('cut', onCopyOrCut, true);
})();
