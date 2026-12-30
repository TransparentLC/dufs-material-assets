import { createApp } from 'vue';
import { marked } from 'marked';
import { markedHighlight } from 'marked-highlight';
import prism from 'prismjs';

import 'prismjs/themes/prism.css';
import 'prismjs/plugins/line-numbers/prism-line-numbers.js';
import 'prismjs/plugins/line-numbers/prism-line-numbers.css';

import router from './router.js';
import vuetify from './vuetify.js';
import prismLazyload from './prism-lazyload.js';
import i18n from './i18n/index.js';
import app from './app.vue';
import renderer from './marked-renderer.js';
import dialog from './plugins/dialog.js';
import snackbar from './plugins/snackbar.js';

import './markdown-style.css';

marked.use(markedHighlight({
    async: true,
    async highlight(code, lang) {
        if (await prismLazyload(lang)) {
            // How to use line-number plugin with webpack · Issue #1487 · PrismJS/prism
            // https://github.com/PrismJS/prism/issues/1487
            setTimeout(prism.highlightAll);
            return prism.highlight(code, prism.languages[lang], lang);
        } else {
            return code;
        }
    },
}));
marked.use({ renderer });

createApp(app)
    .use(router)
    .use(vuetify)
    .use(dialog, { vuetify })
    .use(snackbar, { vuetify })
    .use(i18n)
    .mount('#app');

/**
 * @param {String} label
 * @param {String} content
 * @param {String} color
 */
const consoleBadge = (label, content, color) => console.log(
    `%c ${label} %c ${content} `,
    'color:#fff;background-color:#555;border-radius:3px 0 0 3px',
    `color:#fff;background-color:${color};border-radius:0 3px 3px 0`
);

consoleBadge('Project', 'dufs-material-assets', '#07c');
consoleBadge('Author', 'TransparentLC', '#f84');
consoleBadge('Commit', `${__COMMIT_HASH__} ${__COMMIT_TIME__}`, '#f48');
consoleBadge('Build With', `${__VUE_VERSION__} + ${__VITE_VERSION__}`, '#4b8');
consoleBadge('Build With', __VUETIFY_VERSION__, '#16b');
consoleBadge('Source', 'https://github.com/TransparentLC/dufs-material-assets', '#000');
